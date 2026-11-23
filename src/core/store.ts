import { create } from 'zustand'
import { SCRIPT } from './script'
import { loadSave } from './save'
import type { FlagValue, Flags, SceneId, Step } from './types'

interface View {
  scene: SceneId
  cinematic: { text: string; sub?: string } | null
  ending: { title: string; lines: string[] } | null
  hint: string | null
}

const END_VIEW: View = {
  scene: 'end',
  cinematic: null,
  ending: { title: '演示结束', lines: [] },
  hint: null,
}

function viewOf(step: Step | undefined): View {
  if (!step) return END_VIEW
  if (step.t === 'cinematic') {
    return { scene: 'cinematic', cinematic: { text: step.text, sub: step.sub }, ending: null, hint: null }
  }
  if (step.t === 'phone') {
    return { scene: 'phone', cinematic: null, ending: null, hint: step.hint ?? null }
  }
  return {
    scene: 'end',
    cinematic: null,
    ending: { title: step.title, lines: step.lines ?? [] },
    hint: null,
  }
}

interface GameStore extends View {
  cursor: number
  flags: Flags
  ready: boolean
  saveable: boolean
  bootNote: string
  boot(): Promise<void>
  advance(): void
  setFlag(key: string, value: FlagValue): void
}

let bootStarted = false

export const useGame = create<GameStore>((set, get) => ({
  ...END_VIEW,
  scene: 'boot',
  cursor: 0,
  flags: {},
  ready: false,
  saveable: false,
  bootNote: '正在连接 SCP-LINK',

  async boot() {
    if (bootStarted) return
    bootStarted = true

    set({ bootNote: '正在读取档案' })
    const result = await loadSave()

    let cursor = 0
    let flags: Flags = {}
    if (result.status === 'ok' && result.data) {
      cursor = Math.min(result.data.cursor, SCRIPT.length - 1)
      flags = result.data.flags ?? {}
    }

    // 开发期调试：?step=N 直接跳到第 N 条指令，省得每次从头点
    if (import.meta.env.DEV) {
      const raw = new URLSearchParams(window.location.search).get('step')
      const forced = raw === null ? Number.NaN : Number.parseInt(raw, 10)
      if (Number.isFinite(forced)) {
        cursor = Math.max(0, Math.min(forced, SCRIPT.length - 1))
      }
    }

    // 读不到存档时不写入，避免用空档覆盖云端已有进度
    const saveable = result.status === 'ok' || result.status === 'new'

    set({
      ...viewOf(SCRIPT[cursor]),
      cursor,
      flags,
      ready: true,
      saveable,
      bootNote: saveable ? '' : '存档不可用，本局进度不会保存',
    })
  },

  advance() {
    const next = get().cursor + 1
    if (next >= SCRIPT.length) {
      set(END_VIEW)
      return
    }
    set({ ...viewOf(SCRIPT[next]), cursor: next })
  },

  setFlag(key, value) {
    set((s) => ({ flags: { ...s.flags, [key]: value } }))
  },
}))
