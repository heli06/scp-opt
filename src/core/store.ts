import { create } from 'zustand'
import { SCRIPT } from './script'
import { canPersist, clearLocal, loadBest, persistNow } from './save'
import { resetSeen } from './unread'
import { appendPath, nextOf, subState, walkTo } from '../data/interrogation'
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
  file?: { name: string; size: string; tag?: string }
}

/** 标签表：剧情跳转靠它定位 */
const LABELS: Record<string, number> = {}
SCRIPT.forEach((s, i) => {
  if (s.t === 'label') LABELS[s.id] = i
})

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
    if (s.t === 'push') {
      current = s.thread
      continue
    }
    if (s.t === 'chat') {
      push({ who: s.who, text: s.text })
      continue
    }
    if (s.t === 'file') {
      push({ who: s.who, text: '', file: { name: s.name, size: s.size, tag: s.tag } })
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
  return { ...baseView(idx), logs: collectLogs(idx, flags), choice: choiceOf(idx, flags) }
}

/** 停在投递步骤上时，重新挂上计时器（读档、跳转用） */
function pushOf(idx: number): { thread: string; delay: number } | null {
  const s = SCRIPT[idx]
  if (!s || s.t !== 'push') return null
  return { thread: s.thread, delay: s.delay ?? 2000 }
}

/** 选项是否还等着玩家点：点过就不再显示 */
function choiceOf(idx: number, flags: Flags): View['choice'] {
  const s = SCRIPT[idx]
  if (!s || s.t !== 'choice') return null
  if (typeof flags[`pick.${idx}`] === 'number') return null
  return { prompt: s.prompt, options: s.options }
}

function baseView(idx: number): View {
  const step = SCRIPT[idx]
  if (!step) return END_VIEW

  if (
    step.t === 'chat' ||
    step.t === 'choice' ||
    step.t === 'install' ||
    step.t === 'waitFlag' ||
    step.t === 'push' ||
    step.t === 'file'
  ) {
    const base = phoneBase(idx)
    return {
      ...base,
      logs: collectLogs(idx, {}),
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
  /** 正在等待投递的消息（不改界面） */
  pushing: { thread: string; delay: number } | null
  /** 投递进行中：消息会自己进会话，不要求玩家打开 */
  delivering: boolean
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

/**
 * 投递计时器放在数据层，不挂在任何页面上。
 * 玩家关掉 SCP-Link、切到别的应用，消息照常送达。
 */
let pushTimer: ReturnType<typeof setTimeout> | undefined
let deliverTimer: ReturnType<typeof setTimeout> | undefined
// 每个会话一个兜底计时器：两段审讯可能同时挂着，不能互相清掉
const subTimers = new Map<string, ReturnType<typeof setTimeout>>()

function armPush(idx: number, delay: number): void {
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushTimer = undefined
    const st = useGame.getState()
    if (st.cursor === idx) st.advance()
  }, delay)
}

/** 后续几条消息的兜底推进：界面自己会走，这里只防「没人看着就断了」 */
function armDeliver(idx: number): void {
  if (deliverTimer) clearTimeout(deliverTimer)
  deliverTimer = setTimeout(() => {
    deliverTimer = undefined
    const st = useGame.getState()
    if (st.cursor === idx) st.advance()
  }, 2200)
}

/**
 * 审讯的兜底推进：玩家可能刚说完就退回列表，界面上的计时器会跟着组件一起没掉。
 * 这里按路径做守卫，界面自己走过就什么都不做。
 */
function armSub(thread: string): void {
  const prev = subTimers.get(thread)
  if (prev) clearTimeout(prev)
  const pathAt = String(useGame.getState().flags[`sub.${thread}.path`] ?? '')
  const t = setTimeout(() => {
    subTimers.delete(thread)
    const st = useGame.getState()
    if (String(st.flags[`sub.${thread}.path`] ?? '') !== pathAt) return
    st.tickSub(thread)
  }, 2600)
  subTimers.set(thread, t)
}

function clearTimers(): void {
  if (pushTimer) clearTimeout(pushTimer)
  if (deliverTimer) clearTimeout(deliverTimer)
  for (const t of subTimers.values()) clearTimeout(t)
  subTimers.clear()
  pushTimer = undefined
  deliverTimer = undefined
}

function resolve(idx: number, flags: Flags): { idx: number; flags: Flags } {
  let i = idx
  let f = flags
  let guard = 0
  for (;;) {
    if (++guard > 4000) break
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
    if (step.t === 'label') {
      i += 1
      continue
    }
    // 条件已经满足的等待不该再挡住流程（来回跳章时最容易踩到）
    if (step.t === 'waitFlag' && f[step.key] === true) {
      i += 1
      continue
    }
    if (step.t === 'jump') {
      const to = LABELS[step.to]
      if (to === undefined) break
      i = to
      continue
    }
    // 只负责显示画面的 phone，后面紧跟等待标记时不算一个停顿点，
    // 直接跳到等待上，否则标记来了也没人在听。
    if (step.t === 'phone' && SCRIPT[i + 1]?.t === 'waitFlag') {
      i += 1
      continue
    }
    break
  }
  return { idx: i, flags: f }
}

/** 一段审讯走完就记一笔；两段都走完，主线才继续 */
function settle(flags: Flags, thread: string): Flags {
  const st = subState(thread, flags)
  if (!st || !st.done) return flags
  const out: Flags = { ...flags, [`ch02.done.${thread}`]: true }
  if (out['ch02.done.d8832'] === true && out['ch02.done.d9104'] === true) out['ch02.done'] = true
  return out
}

export const useGame = create<GameStore>((set, get) => ({
  ...EMPTY,
  cursor: 0,
  flags: {},
  uiOpenTask: false,
  pushing: null,
  delivering: false,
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

    clearTimers()
    const bootPush = pushOf(resolved.idx)
    if (bootPush) armPush(resolved.idx, bootPush.delay)
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: bootPush,
      delivering: bootPush !== null,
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
    const { cursor, flags } = get()
    const resolved = resolve(cursor + 1, flags)
    const next = SCRIPT[resolved.idx]

    if (!next) {
      set({
        ...END_VIEW,
        logs: collectLogs(resolved.idx, resolved.flags),
        cursor: resolved.idx,
        flags: resolved.flags,
        pushing: null,
        delivering: false,
      })
      return
    }

    // 投递：只挂一个计时器，界面完全不动
    if (next.t === 'push') {
      if (deliverTimer) {
        clearTimeout(deliverTimer)
        deliverTimer = undefined
      }
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        logs: collectLogs(resolved.idx, resolved.flags),
        thread: next.thread,
        pushing: { thread: next.thread, delay: next.delay ?? 2000 },
        delivering: true,
      })
      armPush(resolved.idx, next.delay ?? 2000)
      return
    }

    // 对话和选项本身不决定界面：界面由最近一条 phone 指令定，
    // 这里保持不动，免得玩家正看着聊天页却被切回任务页
    if (next.t === 'chat' || next.t === 'choice' || next.t === 'file') {
      const stillDelivering = get().delivering && next.t === 'chat'
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        logs: collectLogs(resolved.idx, resolved.flags),
        choice: choiceOf(resolved.idx, resolved.flags),
        pushing: null,
        delivering: stillDelivering,
      })
      // 玩家没在看的时候，后续几条也得自己往下走
      if (stillDelivering) armDeliver(resolved.idx)
      else if (deliverTimer) {
        clearTimeout(deliverTimer)
        deliverTimer = undefined
      }
      return
    }

    // 画面与消息全部由进度推导，这里只移动进度
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: null,
      delivering: false,
    })
  },

  choose(index) {
    const { cursor, flags } = get()
    const step = SCRIPT[cursor]
    if (!step || step.t !== 'choice') return
    const opt = step.options[index]
    if (!opt) return

    // 只记录选了哪一句；下一句什么时候出现由界面上的计时器决定
    const next: Flags = { ...flags, [`pick.${cursor}`]: index }

    if (opt.badEnd) {
      let target = -1
      for (let i = SCRIPT.length - 1; i >= 0; i--) {
        if (SCRIPT[i]?.t === 'badend') {
          target = i
          break
        }
      }
      if (target >= 0) {
        get().jump(target)
        return
      }
    }

    // 分支：选完直接跳过去，屏幕依然保持原样
    if (opt.goto) {
      const target = LABELS[opt.goto]
      if (target !== undefined) {
        const r = resolve(target, next)
        set({
          cursor: r.idx,
          flags: r.flags,
          logs: collectLogs(r.idx, r.flags),
          choice: choiceOf(r.idx, r.flags),
          pushing: null,
          delivering: false,
        })
        return
      }
    }

    // 回答之后只更新记录与选项，屏幕保持原样
    if (deliverTimer) {
      clearTimeout(deliverTimer)
      deliverTimer = undefined
    }
    set({
      cursor,
      flags: next,
      logs: collectLogs(cursor, next),
      choice: choiceOf(cursor, next),
      pushing: null,
      delivering: false,
    })
  },

  finishInstall() {
    const { flags } = get()
    // 装完立刻切到「看简报」阶段，否则大肥鱼还在教玩家怎么装自己
    set({ installing: false, flags: { ...flags, 'pet.installed': true, stage: 'brief' } })
    get().advance()
  },

  restart() {
    clearLocal()
    clearTimers()
    const resolved = resolve(0, {})
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: null,
      delivering: false,
    })
  },

  setUiOpenTask(v) {
    set({ uiOpenTask: v })
  },

  tickSub(thread) {
    const flags = get().flags
    const st = subState(thread, flags)
    // 停着等玩家选的时候不推进；其余两种（他说完 / 我说完）才往下走
    if (!st || st.kind === 'done' || st.kind === 'options') return

    let nextIdx: number
    if (st.kind === 'answered' && st.step && 'options' in st.step) {
      const pick = Number(flags[`sub.${thread}.pick.${st.cur}`])
      nextIdx = nextOf(thread, st.cur, st.step.options[pick]?.goto)
    } else {
      nextIdx = nextOf(thread, st.cur)
    }

    const walked = appendPath(walkTo(flags, thread, st.cur), thread, nextIdx)
    const next = settle(walked, thread)
    set({ flags: next })
    if (next['ch02.done'] === true && flags['ch02.done'] !== true) get().setFlag('ch02.done', true)
    if (next['ch02.done'] !== true) armSub(thread)
  },

  pickSub(thread, index) {
    const flags = get().flags
    const st = subState(thread, flags)
    if (!st || st.kind !== 'options' || !st.step || !('options' in st.step)) return
    // 只记下选了哪句；对面什么时候回，交给界面上的计时器
    const withPick: Flags = { ...flags, [`sub.${thread}.pick.${st.cur}`]: index }
    set({ flags: walkTo(withPick, thread, st.cur) })
    armSub(thread)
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

    clearTimers()
    const jumpPush = pushOf(resolved.idx)
    if (jumpPush) armPush(resolved.idx, jumpPush.delay)
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: jumpPush,
      delivering: jumpPush !== null,
    })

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
