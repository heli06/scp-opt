export type SceneId = 'boot' | 'cinematic' | 'phone' | 'map' | 'end'

export type FlagValue = string | number | boolean
export type Flags = Record<string, FlagValue>

export type CinematicStyle = 'subtitle' | 'type'

export type MapEvent = 'arrive' | 'bump'

export type Step =
  | { t: 'cinematic'; text?: string; lines?: string[]; sub?: string; style?: CinematicStyle }
  | { t: 'phone'; hint?: string }
  | { t: 'map'; scene: string; spawn: string }
  | { t: 'bubble'; text: string; comm?: boolean; narr?: boolean; who?: string }
  | { t: 'wait'; event: MapEvent; zone?: string }
  | { t: 'openWall'; wall: string }
  | { t: 'setFlag'; key: string; value: FlagValue }
  | { t: 'end'; title: string; lines?: string[] }

export interface SaveData {
  v: number
  cursor: number
  flags: Flags
}

export const SAVE_VERSION = 1
