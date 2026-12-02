export type SceneId = 'boot' | 'cinematic' | 'phone' | 'map' | 'minigame' | 'takeover' | 'end'

export type FlagValue = string | number | boolean
export type Flags = Record<string, FlagValue>

export type CinematicStyle = 'subtitle' | 'type' | 'mss19' | 'elevator' | 'pet'
export type MapEvent = 'arrive' | 'bump' | 'act'
export type LinkTab = 'chat' | 'task' | 'notice' | 'oa' | 'me'

export interface ChoiceOption {
  label: string
  reply?: string
  /** 这句发出去会变成「发送失败」（剧情用） */
  fail?: boolean
  /** 选到它就进坏结局 */
  badEnd?: true | string
  /** 选完之后跳到这个标签 */
  goto?: string
}

export type Step =
  | { t: 'cinematic'; text?: string; lines?: string[]; sub?: string; style?: CinematicStyle }
  | {
      t: 'phone'
      hint?: string
      app?: string
      tab?: LinkTab
      thread?: string
      /** 这一场对话的起始时间，如 11月26日 08:12 */
      at?: string
      form?: string
      /** 不等玩家操作，进手机后过一会儿自动往下走（别人主动发来消息时用） */
      auto?: boolean
    }
  | { t: 'map'; scene: string; spawn: string }
  /** 实时小游戏：无人机引诱、电击枪防守 */
  | { t: 'minigame'; kind: 'drone' | 'finale'; hint?: string }
  /** 夺权演出：SCP-Link 内部被逐层改写，播完自动继续 */
  | { t: 'takeover' }
  | {
      t: 'bubble'
      text: string
      comm?: boolean
      narr?: boolean
      who?: string
      /** 气泡锚在哪个格坐标；不写就跟着玩家 */
      at?: { x: number; y: number }
    }
  | { t: 'wait'; event: MapEvent; zone?: string; /** act 等待时地图上按钮的字 */ label?: string; /** act 按钮锚在哪个格坐标 */ at?: { x: number; y: number } }
  /** 撤回消息：默认撤回当前会话最后一条；kind=meme 时撤回微信里所有模因图 */
  | { t: 'recall'; thread?: string; kind?: 'last' | 'meme' }
  | { t: 'openWall'; wall: string }
  | { t: 'setFlag'; key: string; value: FlagValue }
  | { t: 'mark'; key: string }
  /** 只投递消息，不改界面：过一会儿把下面几条对话送到那个会话里 */
  | { t: 'push'; thread: string; delay?: number; /** 这批消息的时间，如 11月26日 08:24 */ at?: string }
  /** 剧情跳转用 */
  | { t: 'label'; id: string }
  | { t: 'jump'; to: string }
  /** 聊天里的一条文件卡片 */
  | { t: 'file'; who: string; name: string; size: string; tag?: string }
  | {
      t: 'chat'
      who: string
      text: string
      /** 标了 click 就停在这儿，等玩家点一下才继续（坏结局前的最后几句话） */
      hold?: 'click'
    }
  /** thread：这个选项属于谁的会话。玩家在那个会话里才会看到它 */
  | { t: 'choice'; prompt?: string; thread?: string; options: ChoiceOption[] }
  | { t: 'install'; kind?: 'pet' | 'skill' }
  | { t: 'waitFlag'; key: string }
  | { t: 'badend'; id?: string; title?: string; lines?: string[] }
  | { t: 'end'; title: string; lines?: string[] }

import type { TextSpeed } from './speed'

export interface SaveData {
  v: number
  cursor: number
  flags: Flags
  /** 文字速度偏好，旧存档没有时按 normal */
  textSpeed?: TextSpeed
}

export const SAVE_VERSION = 1
