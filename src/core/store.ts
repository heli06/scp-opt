import { create } from 'zustand'
import { SCRIPT } from './script'
import { loadSave, persistNow } from './save'
import {
  SAVE_VERSION,
  type CinematicStyle,
  type FlagValue,
  type Flags,
  type MapEvent,
  type SceneId,
  type Step,
} from './types'

interface View {
  scene: SceneId
  cinematic: { lines: string[]; sub?: string; style?: CinematicStyle } | null
  ending: { title: string; lines: string[] } | null
  hint: string | null
  map: { sceneId: string; spawn: string } | null
  bubble: { text: string; comm: boolean; narr: boolean; who?: string } | null
  waiting: { event: MapEvent; zone?: string } | null
}

const END_VIEW: View = {
  scene: 'end',
  cinematic: null,
  ending: { title: '演示结束', lines: [] },
  hint: null,
  map: null,
  bubble: null,
  waiting: null,
}

const EMPTY: View = {
  scene: 'boot',
  cinematic: null,
  ending: null,
  hint: null,
  map: null,
  bubble: null,
  waiting: null,
}

function viewOf(step: Step): View {
  switch (step.t) {
    case 'cinematic': {
      const lines = step.lines && step.lines.length ? step.lines : step.text ? [step.text] : []
      return {
        ...EMPTY,
        scene: 'cinematic',
        cinematic: { lines, sub: step.sub, style: step.style },
      }
    }
    case 'phone':
      return { ...EMPTY, scene: 'phone', hint: step.hint ?? null }
    case 'map':
      return { ...EMPTY, scene: 'map', map: { sceneId: step.scene, spawn: step.spawn } }
    case 'end':
      return { ...EMPTY, scene: 'end', ending: { title: step.title, lines: step.lines ?? [] } }
    default:
      return END_VIEW
  }
}

/** 进入某条指令时应该呈现的画面。气泡与等待指令需要沿用之前的地图。 */
function viewForIndex(idx: number): View {
  const step = SCRIPT[idx]
  if (!step) return END_VIEW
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
  ready: boolean
  saveable: boolean
  bootNote: string
  boot(): Promise<void>
  advance(): void
  restart(): void
  setFlag(key: string, value: FlagValue): void
  notify(event: MapEvent, arg?: string): void
}

let bootStarted = false

/** 跳过不产生画面的指令（openWall / setFlag），顺带把副作用写进 flags */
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
    break
  }
  return { idx: i, flags: f }
}

export const useGame = create<GameStore>((set, get) => ({
  ...EMPTY,
  cursor: 0,
  flags: {},
  ready: false,
  saveable: false,
  bootNote: '正在连接 SCP-LINK',

  async boot() {
    if (bootStarted) return
    bootStarted = true

    const params = new URLSearchParams(window.location.search)
    const wantReset = params.get('reset') === '1'

    set({ bootNote: '正在读取档案' })
    const result = await loadSave()

    let cursor = 0
    let flags: Flags = {}
    if (!wantReset && result.status === 'ok' && result.data) {
      cursor = Math.min(result.data.cursor, SCRIPT.length - 1)
      flags = result.data.flags ?? {}
    }

    if (import.meta.env.DEV) {
      const raw = params.get('step')
      const forced = raw === null ? Number.NaN : Number.parseInt(raw, 10)
      if (Number.isFinite(forced)) {
        cursor = Math.max(0, Math.min(forced, SCRIPT.length - 1))
      }
    }

    let resolved = resolve(cursor, flags)
    if (import.meta.env.DEV && params.get('shifted') === '1') {
      resolved = { ...resolved, flags: { ...resolved.flags, 'map.shifted': true } }
    }
    const saveable = result.status === 'ok' || result.status === 'new'

    set({
      ...viewForIndex(resolved.idx),
      cursor: resolved.idx,
      flags: resolved.flags,
      ready: true,
      saveable,
      bootNote: saveable ? '' : '存档不可用，本局进度不会保存',
    })

    if (wantReset && saveable) {
      void persistNow({ v: SAVE_VERSION, cursor: 0, flags: {} })
    }
  },

  advance() {
    const { cursor, flags } = get()
    const resolved = resolve(cursor + 1, flags)
    const next = SCRIPT[resolved.idx]

    if (!next) {
      set({ ...END_VIEW, cursor: resolved.idx, flags: resolved.flags })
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

    set({ ...viewOf(next), cursor: resolved.idx, flags: resolved.flags })
  },

  restart() {
    const resolved = resolve(0, {})
    const step = SCRIPT[resolved.idx]
    set({
      ...(step ? viewOf(step) : END_VIEW),
      cursor: resolved.idx,
      flags: resolved.flags,
    })
  },

  setFlag(key, value) {
    set((s) => ({ flags: { ...s.flags, [key]: value } }))
  },

  notify(event, arg) {
    const w = get().waiting
    if (!w || w.event !== event) return
    // 撞墙不看站位，只看动作
    if (event !== 'bump' && w.zone && arg !== w.zone) return
    get().advance()
  },
}))
