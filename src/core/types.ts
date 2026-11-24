export type SceneId = 'boot' | 'cinematic' | 'phone' | 'map' | 'end'

export type FlagValue = string | number | boolean
export type Flags = Record<string, FlagValue>

export type CinematicStyle = 'subtitle' | 'type'
export type MapEvent = 'arrive' | 'bump' | 'talk'
export type LinkTab = 'chat' | 'task' | 'notice' | 'oa' | 'me'

export interface ChoiceOption {
  label: string
  reply?: string
  /** 选到它就进坏结局 */
  badEnd?: boolean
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
      form?: string
      /** 别人主动发来消息：直接进入这个会话，不用玩家点 */
      auto?: boolean
    }
  | { t: 'map'; scene: string; spawn: string }
  | { t: 'bubble'; text: string; comm?: boolean; narr?: boolean; who?: string }
  | { t: 'wait'; event: MapEvent; zone?: string }
  /** 等玩家主动来找这个人说话（不是"她已经开着"，必须是之后主动点进来/点汇报） */
  | { t: 'waitTalk'; thread: string }
  | { t: 'openWall'; wall: string }
  | { t: 'setFlag'; key: string; value: FlagValue }
  | { t: 'mark'; key: string }
  /** 只投递消息，不改界面：过一会儿把下面几条对话送到那个会话里 */
  | { t: 'push'; thread: string; delay?: number }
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
  | { t: 'choice'; prompt?: string; options: ChoiceOption[] }
  | { t: 'install' }
  | { t: 'waitFlag'; key: string }
  | { t: 'badend'; title?: string; lines?: string[] }
  | { t: 'end'; title: string; lines?: string[] }

export interface SaveData {
  v: number
  cursor: number
  flags: Flags
}

export const SAVE_VERSION = 1
