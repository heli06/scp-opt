/** 李原自己的微信：好友、桌游群、朋友圈 */

export interface WxLine {
  who: 'me' | 'other' | 'sys' | 'recall'
  name?: string
  text: string
  time?: string
  /** 1/2：这是一张模因图，不是文字气泡 */
  meme?: number
  /** 钓鱼链接卡片（内容从 flags 里取） */
  phish?: boolean
  /** 文件消息（安装包之类） */
  file?: { name: string; size: string; tag?: string }
  /** 这条没发出去 */
  fail?: boolean
}

export const LINA_CHAT: WxLine[] = [
  { who: 'other', name: '莉娜', text: '周末那局还开吗？', time: '11月24日 21:04' },
  { who: 'me', text: '开，老地方。', time: '11月24日 21:07' },
  { who: 'other', name: '莉娜', text: '好，我把新买的卡牌带上。', time: '11月24日 21:08' },
]

export const TUTU_CHAT: WxLine[] = []

export const ZHOU_CHAT: WxLine[] = [
  { who: 'other', name: '老周', text: '李原，你那边的活儿什么时候结？', time: '11月23日 18:20' },
  { who: 'me', text: '快了，先扛着。', time: '11月23日 18:44' },
]

export const BOARD_GROUP: WxLine[] = [
  { who: 'sys', text: '你邀请 莉娜 加入了群聊' },
  { who: 'other', name: '莉娜', text: '我来了我来了', time: '10-02 20:11' },
  { who: 'other', name: '阿泽', text: '这周开《诡镇奇谈》？', time: '10-02 20:12' },
  { who: 'me', text: '行，我带调查员。', time: '10-02 20:13' },
  { who: 'other', name: '莉娜', text: '又是你开局就疯，这次换我当 keeper', time: '10-02 20:15' },
]

/** 兔兔临时拉的三人小组 */
export const TEAM_SEED: WxLine[] = [{ who: 'sys', text: '兔兔邀请 莉娜 加入群聊' }]

/** 剧本里属于微信的会话 id：通知条和桌面图标靠它分流 */
export const WECHAT_THREADS = ['lina', 'team', 'tutu'] as const
export type WechatThread = (typeof WECHAT_THREADS)[number]
export const isWechatThread = (id: string | null | undefined): id is WechatThread =>
  !!id && (WECHAT_THREADS as readonly string[]).includes(id)

export const WX_NAMES: Record<string, string> = {
  me: '李原',
  lina: '莉娜',
  sylvia: '兔兔',
  sys: '',
}

/** 莉娜的朋友圈：判断她喜好的地方 */
export interface Moment {
  text: string
  time: string
  imgs?: string[]
}

export const LINA_MOMENTS: Moment[] = [
  {
    text: '新到的，终于凑齐一套。桌面要被占满了……',
    time: '3 天前',
    imgs: ['手办', '手办'],
  },
  {
    text: '漫展排了三小时，值。',
    time: '上周',
    imgs: ['漫展'],
  },
  {
    text: '这季新番真好看，谁懂啊。',
    time: '上周',
  },
]
