export type SceneId = 'boot' | 'cinematic' | 'phone' | 'map' | 'end'

export type FlagValue = string | number | boolean
export type Flags = Record<string, FlagValue>

/** 剧情指令。M0 只有三种，后续按需扩展。 */
export type Step =
  | { t: 'cinematic'; text: string; sub?: string }
  | { t: 'phone'; hint?: string }
  | { t: 'end'; title: string; lines?: string[] }

export interface SaveData {
  v: number
  cursor: number
  flags: Flags
}

export const SAVE_VERSION = 1
