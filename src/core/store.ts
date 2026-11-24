import { create } from 'zustand'
import { SCRIPT } from './script'
import { canPersist, clearLocal, loadBest, persistNow } from './save'
import { resetSeen } from './unread'
import { INTERROGATIONS, subState } from '../data/interrogation'
import {
  SAVE_VERSION,
  type ChoiceOption,
  type CinematicStyle,
  type FlagValue,
  type Flags,
  type LinkTab,
  type MapEvent,
  type SceneId,
  type Step,
} from './types'

export interface ChatLine {
  who: string
  text: string
}

export type ChatLogs = Record<string, ChatLine[]>

interface View {
  scene: SceneId
  cinematic: { lines: string[]; sub?: string; style?: CinematicStyle } | null
  ending: { title: string; lines: string[]; bad?: boolean } | null
  hint: string | null
  map: { sceneId: string; spawn: string } | null
  bubble: { text: string; comm: boolean; narr: boolean; who?: string } | null
  waiting: { event: MapEvent; zone?: string } | null
  phoneApp: string | null
  linkTab: LinkTab
  linkForm: string | null
  thread: string | null
  logs: ChatLogs
  choice: { prompt?: string; options: ChoiceOption[] } | null
  installing: boolean
  waitingFlag: string | null
}

const EMPTY: View = {
  scene: 'boot',
  cinematic: null,
  ending: null,
  hint: null,
  map: null,
  bubble: null,
  waiting: null,
  phoneApp: null,
  linkTab: 'chat',
  linkForm: null,
  thread: null,
  logs: {},
  choice: null,
  installing: false,
  waitingFlag: null,
}

const END_VIEW: View = { ...EMPTY, scene: 'end', ending: { title: '演示结束', lines: [] } }

function viewOf(step: Step): View {
  switch (step.t) {
    case 'cinematic': {
      const lines = step.lines && step.lines.length ? step.lines : step.text ? [step.text] : []
      return { ...EMPTY, scene: 'cinematic', cinematic: { lines, sub: step.sub, style: step.style } }
    }
    case 'phone':
      return {
        ...EMPTY,
        scene: 'phone',
        hint: step.hint ?? null,
        phoneApp: step.app ?? null,
        linkTab: step.tab ?? 'chat',
        linkForm: step.form ?? null,
        thread: step.thread ?? null,
      }
    case 'map':
      return { ...EMPTY, scene: 'map', map: { sceneId: step.scene, spawn: step.spawn } }
    case 'badend':
      return {
        ...EMPTY,
        scene: 'end',
        ending: { title: step.title ?? '记忆清除', lines: step.lines ?? [], bad: true },
      }
    case 'end':
      return { ...EMPTY, scene: 'end', ending: { title: step.title, lines: step.lines ?? [] } }
    default:
      return END_VIEW
  }
}

/** 最近一条 phone 指令所决定的手机画面 */
function phoneBase(idx: number): View {
  for (let i = idx; i >= 0; i--) {
    const s = SCRIPT[i]
    if (s && s.t === 'phone') return viewOf(s)
  }
  return { ...EMPTY, scene: 'phone' }
}

/** 按会话重放脚本，重建每个会话的历史（含玩家选过的台词） */
function collectLogs(idx: number, flags: Flags): ChatLogs {
  const logs: ChatLogs = {}
  let current: string | null = null
  const push = (line: ChatLine) => {
    if (!current) return
    if (!logs[current]) logs[current] = []
    logs[current].push(line)
  }
  for (let i = 0; i <= idx; i++) {
    const s = SCRIPT[i]
    if (!s) continue
    if (s.t === 'phone') {
      current = s.thread ?? null
      continue
    }
    if (s.t === 'chat') {
      push({ who: s.who, text: s.text })
      continue
    }
    if (s.t === 'choice') {
      const pick = flags[`pick.${i}`]
      if (typeof pick === 'number') {
        const opt = s.options[pick]
        if (opt?.reply) push({ who: 'me', text: opt.reply })
      }
    }
  }
  return logs
}

function viewForIndex(idx: number, flags: Flags): View {
  return { ...baseView(idx), logs: collectLogs(idx, flags) }
}

function baseView(idx: number): View {
  const step = SCRIPT[idx]
  if (!step) return END_VIEW

  if (step.t === 'chat' || step.t === 'choice' || step.t === 'install' || step.t === 'waitFlag') {
    const base = phoneBase(idx)
    return {
      ...base,
      logs: collectLogs(idx, {}),
      choice: step.t === 'choice' ? { prompt: step.prompt, options: step.options } : null,
      installing: step.t === 'install',
      waitingFlag: step.t === 'waitFlag' ? step.key : null,
    }
  }

  if (step.t === 'bubble' || step.t === 'wait') {
    let base: View | null = null
    for (let i = idx; i >= 0; i--) {
      const s = SCRIPT[i]
      if (s && s.t === 'map') {
        base = { ...EMPTY, scene: 'map', map: { sceneId: s.scene, spawn: s.spawn } }
        break
      }
    }
    if (!base) base = { ...EMPTY, scene: 'map' }
    if (step.t === 'bubble') {
      return {
        ...base,
        bubble: { text: step.text, comm: step.comm === true, narr: step.narr === true, who: step.who },
        waiting: null,
      }
    }
    return { ...base, bubble: null, waiting: { event: step.event, zone: step.zone } }
  }

  return viewOf(step)
}

interface GameStore extends View {
  cursor: number
  flags: Flags
  /** 任务报告详情是否打开，大肥鱼靠它判断玩家在第几层 */
  uiOpenTask: boolean
  ready: boolean
  saveable: boolean
  bootNote: string
  boot(): Promise<void>
  advance(): void
  choose(index: number): void
  finishInstall(): void
  restart(): void
  setFlag(key: string, value: FlagValue): void
  setUiOpenTask(v: boolean): void
  /** 推进一格审讯子流程（只在下一步是对话时有效） */
  tickSub(thread: string): void
  /** 审讯里选了一句 */
  pickSub(thread: string, index: number): void
  jump(step: number, extra?: Flags, mode?: 'reset' | 'merge'): void
  notify(event: MapEvent, arg?: string): void
}

let bootStarted = false

function resolve(idx: number, flags: Flags): { idx: number; flags: Flags } {
  let i = idx
  let f = flags
  for (;;) {
    const step = SCRIPT[i]
    if (!step) break
    if (step.t === 'openWall') {
      f = { ...f, [`wall.${step.wall}`]: true }
      i += 1
      continue
    }
    if (step.t === 'setFlag') {
      f = { ...f, [step.key]: step.value }
      i += 1
      continue
    }
    if (step.t === 'mark') {
      f = { ...f, [`mark.${step.key}`]: i }
      i += 1
      continue
    }
    break
  }
  return { idx: i, flags: f }
}

/** 一段审讯走完就记一笔；两段都走完，主线才继续 */
function settle(flags: Flags, thread: string): Flags {
  const steps = INTERROGATIONS[thread]
  if (!steps) return flags
  const cur = Number(flags[`sub.${thread}.cur`] ?? 0)
  if (cur < steps.length) return flags
  const out: Flags = { ...flags, [`ch02.done.${thread}`]: true }
  if (out['ch02.done.d8832'] === true && out['ch02.done.d9104'] === true) out['ch02.done'] = true
  return out
}

/** 把一条消息追加到指定会话 */
function pushLine(logs: ChatLogs, thread: string | null, line: ChatLine): ChatLogs {
  const key = thread ?? 'sys'
  const prev = logs[key] ?? []
  return { ...logs, [key]: [...prev, line] }
}

export const useGame = create<GameStore>((set, get) => ({
  ...EMPTY,
  cursor: 0,
  flags: {},
  uiOpenTask: false,
  ready: false,
  saveable: false,
  bootNote: '正在连接 SCP-LINK',

  async boot() {
    if (bootStarted) return
    bootStarted = true

    const params = new URLSearchParams(window.location.search)
    const wantReset = params.get('reset') === '1'

    set({ bootNote: '正在读取档案' })
    const result = await loadBest()

    let cursor = 0
    let flags: Flags = {}
    if (!wantReset && result.status === 'ok' && result.data) {
      cursor = Math.min(result.data.cursor, SCRIPT.length - 1)
      flags = result.data.flags ?? {}
    }

    if (import.meta.env.DEV) {
      const raw = params.get('step')
      const forced = raw === null ? Number.NaN : Number.parseInt(raw, 10)
      if (Number.isFinite(forced)) cursor = Math.max(0, Math.min(forced, SCRIPT.length - 1))
    }

    let resolved = resolve(cursor, flags)
    if (import.meta.env.DEV) {
      const forced: Flags = { ...resolved.flags }
      if (params.get('shifted') === '1') forced['map.shifted'] = true
      if (params.get('pet') === '1') forced['pet.installed'] = true
      if (params.get('ins') === '1') {
        forced['link.installed'] = true
        forced['mail.destroyed'] = true
      }
      if (params.get('added') === '1') {
        forced['ch02.added.d8832'] = true
        forced['ch02.added.d9104'] = true
        forced['ch02.added'] = true
      }
      resolved = { ...resolved, flags: forced }
    }
    // 只要浏览器能写本地，就算能存档；云端不可用也不影响本机续玩
    const saveable = canPersist() || result.status === 'ok' || result.status === 'new'

    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      ready: true,
      saveable,
      bootNote: saveable ? '' : '存档不可用，本局进度不会保存',
    })

    if (wantReset && saveable) {
      clearLocal()
      void persistNow({ v: SAVE_VERSION, cursor: 0, flags: {} })
    }
  },

  advance() {
    const { cursor, flags, logs, thread } = get()
    const resolved = resolve(cursor + 1, flags)
    const next = SCRIPT[resolved.idx]

    if (!next) {
      set({ ...END_VIEW, logs, cursor: resolved.idx, flags: resolved.flags })
      return
    }

    if (next.t === 'chat') {
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        thread: thread ?? 'sys',
        logs: pushLine(logs, thread, { who: next.who, text: next.text }),
        choice: null,
        installing: false,
        waitingFlag: null,
        bubble: null,
      })
      return
    }

    if (next.t === 'choice') {
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        choice: { prompt: next.prompt, options: next.options },
        installing: false,
        waitingFlag: null,
      })
      return
    }

    if (next.t === 'install') {
      set({ cursor: resolved.idx, flags: resolved.flags, installing: true, choice: null, waitingFlag: null })
      return
    }

    if (next.t === 'waitFlag') {
      set({ cursor: resolved.idx, flags: resolved.flags, waitingFlag: next.key, choice: null })
      return
    }

    if (next.t === 'bubble') {
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        bubble: { text: next.text, comm: next.comm === true, narr: next.narr === true, who: next.who },
        waiting: null,
      })
      return
    }

    if (next.t === 'wait') {
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        bubble: null,
        waiting: { event: next.event, zone: next.zone },
      })
      return
    }

    // 切场景时只换画面，聊天记录必须保留
    set({
      ...viewOf(next),
      logs,
      choice: null,
      installing: false,
      waitingFlag: null,
      cursor: resolved.idx,
      flags: resolved.flags,
    })
  },

  choose(index) {
    const { cursor, thread, logs } = get()
    const step = SCRIPT[cursor]
    if (!step || step.t !== 'choice') return
    const opt = step.options[index]
    if (!opt) return
    // 记下选了什么，读档重放历史时才补得回这一句
    set({ flags: { ...get().flags, [`pick.${cursor}`]: index } })
    if (opt.reply) set({ logs: pushLine(logs, thread, { who: 'me', text: opt.reply }) })

    if (opt.badEnd) {
      let target = -1
      for (let i = SCRIPT.length - 1; i >= 0; i--) {
        if (SCRIPT[i]?.t === 'badend') {
          target = i
          break
        }
      }
      set({ choice: null })
      if (target >= 0) get().jump(target)
      return
    }

    set({ choice: null })
    get().advance()
  },

  finishInstall() {
    const { flags } = get()
    // 装完立刻切到「看简报」阶段，否则大肥鱼还在教玩家怎么装自己
    set({ installing: false, flags: { ...flags, 'pet.installed': true, stage: 'brief' } })
    get().advance()
  },

  restart() {
    clearLocal()
    const resolved = resolve(0, {})
    set({ ...viewForIndex(resolved.idx, resolved.flags), cursor: resolved.idx, flags: resolved.flags, logs: {} })
  },

  setUiOpenTask(v) {
    set({ uiOpenTask: v })
  },

  tickSub(thread) {
    const flags = get().flags
    const st = subState(thread, flags)
    if (!st || st.kind !== 'chat') return
    const next = settle({ ...flags, [`sub.${thread}.cur`]: st.cur + 1 }, thread)
    set({ flags: next })
    if (next['ch02.done'] === true && flags['ch02.done'] !== true) get().setFlag('ch02.done', true)
  },

  pickSub(thread, index) {
    const flags = get().flags
    const st = subState(thread, flags)
    if (!st || st.kind !== 'options' || !st.step || !('options' in st.step)) return
    get().setFlag(`sub.${thread}.pick.${st.cur}`, index)
    const next = settle({ ...get().flags, [`sub.${thread}.cur`]: st.cur + 1 }, thread)
    set({ flags: next })
    if (next['ch02.done'] === true && flags['ch02.done'] !== true) get().setFlag('ch02.done', true)
  },

  setFlag(key, value) {
    set((s) => ({ flags: { ...s.flags, [key]: value } }))
    const w = get().waitingFlag
    if (w && key === w && value === true) {
      set({ waitingFlag: null })
      get().advance()
    }
  },

  /**
   * 跳到某一刻。
   * - reset：用传入的标记**完全替换**旧存档（相当于从这一刻开新档），检查点用这个
   * - merge：保留现有标记，只覆盖传入的部分（坏结局重来用，要保住玩家做过的选择）
   */
  jump(step, extra, mode = 'reset') {
    const base = mode === 'merge' ? get().flags : {}
    const merged = { ...base, ...(extra ?? {}) }
    const resolved = resolve(Math.max(0, Math.min(step, SCRIPT.length - 1)), merged)

    if (mode === 'reset') resetSeen()

    set({ ...viewForIndex(resolved.idx, resolved.flags), cursor: resolved.idx, flags: resolved.flags })

    if (get().saveable) {
      void persistNow({ v: SAVE_VERSION, cursor: resolved.idx, flags: resolved.flags })
    }
  },

  notify(event, arg) {
    const w = get().waiting
    if (!w || w.event !== event) return
    if (event !== 'bump' && w.zone && arg !== w.zone) return
    get().advance()
  },
}))
