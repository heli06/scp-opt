/** 李原自己的微信：好友、群聊、一个空的朋友圈 */

import type { Flags } from '../core/types'

export interface WxLine {
  who: 'me' | 'other' | 'sys' | 'recall'
  name?: string
  text: string
  time?: string
  /** 一条用文字占位的表情消息 */
  sticker?: boolean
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
  { who: 'me', text: '母鸡卡最新一集你看了不，越来越离谱了', time: '11月21日 22:35' },
  { who: 'other', name: '莉娜', text: '还在加班呢', time: '11月21日 22:41' },
  { who: 'me', text: '音浪工作强度这么高吗', time: '11月21日 22:43' },
  { who: 'other', name: '莉娜', text: '强度还是其次……真想跳槽了', time: '11月21日 22:47' },
  { who: 'other', name: '莉娜', text: '我来看漫展啦！人好多啊', time: '11月22日 14:18' },
  { who: 'me', text: '帮我看看有没有温迪的周边，有的话帮我带两个', time: '11月22日 14:21' },
  { who: 'other', name: '莉娜', text: 'OKOK~', time: '11月22日 14:22' },
  { who: 'other', name: '莉娜', text: '周末那局还开吗？', time: '11月24日 21:04' },
  { who: 'me', text: '开，老地方。', time: '11月24日 21:07' },
  { who: 'other', name: '莉娜', text: '好，我把新买的卡牌带上。', time: '11月24日 21:08' },
]

/** 入职前就有的兔兔单人聊天：静态历史，排在 ch06 救援消息前面 */
export const TUTU_CHAT: WxLine[] = [
  { who: 'other', name: '兔兔', text: '之前的事情都处理完了？', time: '11月24日 22:41' },
  { who: 'me', text: '嗯', time: '11月24日 22:42' },
  { who: 'other', name: '兔兔', text: '要开始新生涯了，高不高兴？', time: '11月24日 22:43' },
  { who: 'me', text: '不想被记忆清除，也没别的路可以选了', time: '11月24日 22:45' },
  { who: 'other', name: '兔兔', text: '看开点，至少我能当你领导不是吗？', time: '11月24日 22:47' },
  { who: 'me', text: '那可就太糟糕了', time: '11月24日 22:49' },
]

export const ZHOU_CHAT: WxLine[] = [
  { who: 'other', name: '老周', text: '李原，你那边的活儿什么时候结？', time: '11月23日 18:20' },
  { who: 'me', text: '快了，先扛着。', time: '11月23日 18:44' },
]

export const GROUP_NAME = '我们都是奶龙'

export type GroupGate = 'group.day1' | 'group.day2' | 'group.day3' | 'after.start'

export interface GroupReply {
  /** 按钮文案，也是玩家发出去的那句 */
  label: string
  /** 回复后才出现的一串追问 */
  follow: WxLine[]
}

export interface GroupBatch {
  id: string
  /** 这一批什么时候解锁；不写表示从开局就显示 */
  gate?: GroupGate
  /** 第一条消息带 time，聊天页会像真实微信一样插时间条 */
  lines: WxLine[]
  reply?: GroupReply
}

export const GROUP_BATCHES: GroupBatch[] = [
  {
    id: 'pre',
    lines: [
      { who: 'other', name: '许许', text: '@莉娜 @原 怎么最近都没来群里聊天', time: '11月24日 21:22' },
      { who: 'other', name: '莉娜', text: '忙疯了' },
      { who: 'other', name: '莉娜', text: '最近同事一个比一个能卷，我都不好意思下班' },
      { who: 'other', name: '咪罗', text: '不会集体吃菌子中毒了吧' },
      { who: 'other', name: '莉娜', text: '还别说我们食堂最近确实做了菌子……' },
      { who: 'other', name: '兔兔', text: '看我买的新包~' },
      { who: 'other', name: '咪罗', text: '［奶蛙点赞］', sticker: true },
      { who: 'other', name: '莉娜', text: '哇好看！' },
    ],
    reply: {
      label: '找了份新工作，就要入职了',
      follow: [
        { who: 'other', name: '坤坤', text: '什么工作，base哪儿' },
        { who: 'me', text: '斯丹康普企业咨询有限公司，base在杭州' },
        { who: 'other', name: '坤坤', text: '好绕口的名字，外企吗？有英文名吗？' },
        { who: 'me', text: 'Standard Compliance Protocols Solutions' },
        { who: 'other', name: '坤坤', text: '听着像是做合规业务的' },
        { who: 'other', name: '兔兔', text: '悄咪咪透露下，我是原的上司' },
        { who: 'other', name: '许许', text: '［奶蛙震惊］', sticker: true },
        { who: 'other', name: '许许', text: '这后面到底有什么交易' },
        { who: 'other', name: '咪罗', text: '群友的生活真是蒸蒸日上呀' },
      ],
    },
  },
  {
    id: 'day1',
    gate: 'group.day1',
    lines: [
      { who: 'other', name: '咪罗', text: '今天天气真好，为什么要上班', time: '11月25日 08:52' },
      { who: 'other', name: '坤坤', text: '今天天气真好，为什么要上班' },
      { who: 'other', name: '许许', text: '今天天气真好，为什么要上班' },
      { who: 'other', name: '兔兔', text: '今天天气真好，我还真的不用上班' },
      { who: 'other', name: '咪罗', text: '［奶蛙无语］', sticker: true },
    ],
    reply: {
      label: '怎么会有人给人派任务，自己在外面玩',
      follow: [
        { who: 'other', name: '兔兔', text: '谁让你不是领导呢，领导就是只说不做' },
        { who: 'other', name: '许许', text: '羡慕' },
        { who: 'other', name: '莉娜', text: '羡慕' },
        { who: 'other', name: '咪罗', text: '羡慕' },
        { who: 'other', name: '坤坤', text: '羡慕' },
        { who: 'other', name: '坤坤', text: '［奶蛙羡慕］', sticker: true },
      ],
    },
  },
  {
    id: 'day2',
    gate: 'group.day2',
    lines: [
      { who: 'other', name: '莉娜', text: '卧槽怎么回事', time: '11月26日 08:03' },
      { who: 'other', name: '莉娜', text: '我刚起床一动没动，手环步数计数怎么这么多？！' },
      { who: 'other', name: '咪罗', text: '灵异事件！' },
      { who: 'other', name: '许许', text: '一定是有人偷了莉娜手环出去跑步然后又偷偷还给莉娜' },
      { who: 'other', name: '坤坤', text: '不会是梦游了吧？' },
      { who: 'other', name: '莉娜', text: '……我大概知道谁干的了' },
      { who: 'other', name: '莉娜', text: '给我等着！' },
      { who: 'other', name: '咪罗', text: '［奶蛙吃瓜］', sticker: true },
    ],
  },
  {
    id: 'day3',
    gate: 'group.day3',
    lines: [
      { who: 'other', name: '莉娜', text: '周哥死了', time: '11月26日 23:48' },
      { who: 'other', name: '许许', text: '是那个你入职就带你的那个同事吗？' },
      { who: 'other', name: '坤坤', text: '怎么会？' },
      { who: 'other', name: '莉娜', text: '在工位上猝死了。活活累死的' },
      { who: 'other', name: '兔兔', text: '音浪科技怎么这么坏啊' },
      { who: 'other', name: '咪罗', text: '莉娜也要注意身体啊' },
      { who: 'other', name: '莉娜', text: '没事，应该都快结束了' },
      { who: 'other', name: '许许', text: '这话怎么听着这么可怕啊' },
    ],
    reply: {
      label: '让我们一起，成为英雄吧！',
      follow: [
        { who: 'other', name: '坤坤', text: '原怎么突然冒出这一句，莫名其妙的' },
        { who: 'other', name: '许许', text: '［奶蛙问号］', sticker: true },
      ],
    },
  },
  {
    id: 'after',
    gate: 'after.start',
    lines: [
      { who: 'other', name: '莉娜', text: '我要喜提N+1了', time: '11月28日 20:10' },
      { who: 'other', name: '许许', text: '啊' },
      { who: 'other', name: '许许', text: '啥？' },
      { who: 'other', name: '坤坤', text: '怎么会？' },
      { who: 'other', name: '莉娜', text: '没事，我挺高兴的' },
      { who: 'other', name: '莉娜', text: '刚刚部门领导找我说这事，我都忍着不笑' },
      { who: 'other', name: '咪罗', text: '莉娜也算部门大动脉吧' },
      { who: 'other', name: '莉娜', text: '只是毛细血管罢了' },
      { who: 'other', name: '莉娜', text: '我买了张游轮票。各位可以蹲我直播~' },
      { who: 'other', name: '兔兔', text: '好好休息！' },
      { who: 'other', name: '咪罗', text: '［奶蛙挥手］', sticker: true },
    ],
    reply: {
      label: '好好休息！',
      follow: [],
    },
  },
]

/** 已回复批次在完整历史里的追问块：从 start 开始，共 count 条 */
export interface GroupBlock {
  start: number
  count: number
}

export interface GroupView {
  /** 完整历史，包含已回复的玩家气泡和全部追问 */
  lines: WxLine[]
  /** 每个已回复批次的追问块位置，界面用它做逐条显示 */
  blocks: Record<string, GroupBlock>
  /** 最新一批、且还没回复时给出的按钮 */
  canReply: { batchId: string; reply: GroupReply } | null
}

export function groupView(flags: Flags): GroupView {
  // 以最后解锁的批次为水位，之前的批次全部显示
  let last = -1
  GROUP_BATCHES.forEach((b, i) => {
    if (!b.gate || flags[b.gate] === true) last = i
  })

  const lines: WxLine[] = []
  const blocks: Record<string, GroupBlock> = {}
  const visible = GROUP_BATCHES.slice(0, last + 1)

  for (const batch of visible) {
    lines.push(...batch.lines)
    // 0 也是合法回复，必须用 typeof 判断，不能看 truthy
    if (typeof flags[`group.pick.${batch.id}`] === 'number' && batch.reply) {
      lines.push({ who: 'me', text: batch.reply.label })
      blocks[batch.id] = { start: lines.length, count: batch.reply.follow.length }
      lines.push(...batch.reply.follow)
    }
  }

  // 只有最新一批还能回；旧批次的按钮随下一批出现而消失
  const latest = visible[visible.length - 1]
  const canReply =
    latest?.reply && typeof flags[`group.pick.${latest.id}`] !== 'number'
      ? { batchId: latest.id, reply: latest.reply }
      : null

  return { lines, blocks, canReply }
}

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
