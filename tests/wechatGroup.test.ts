import { describe, expect, it } from 'vitest'
import { GROUP_BATCHES, LINA_CHAT, TUTU_CHAT, groupView } from '../src/data/wechat'
import { SCRIPT } from '../src/core/script'
import { PROFILE } from '../src/data/link'
import { INBOX } from '../src/data/mails'

const has = (lines: { text: string }[], text: string) => lines.some((l) => l.text === text)

describe('微信群聊：批次可见性', () => {
  it('开局只有入会前批次，并且可以回复', () => {
    const g = groupView({})
    expect(g.lines[0].text).toContain('怎么最近都没来群里聊天')
    expect(has(g.lines, '今天天气真好，为什么要上班')).toBe(false)
    expect(g.canReply?.batchId).toBe('pre')
  })

  it('第一天解锁后累积显示，回复按钮只给第一天', () => {
    const g = groupView({ 'group.day1': true })
    expect(has(g.lines, '今天天气真好，为什么要上班')).toBe(true)
    expect(has(g.lines, '周哥死了')).toBe(false)
    expect(g.canReply?.batchId).toBe('day1')
  })

  it('第二天没有回复项，旧选项消失', () => {
    const g = groupView({ 'group.day1': true, 'group.day2': true })
    expect(g.canReply).toBeNull()
    expect(has(g.lines, '给我等着！')).toBe(true)
    expect(g.lines[g.lines.length - 1]).toMatchObject({ text: '［奶蛙吃瓜］', sticker: true })
  })

  it('第三天恢复回复项，日后谈再出现', () => {
    const g3 = groupView({ 'group.day1': true, 'group.day2': true, 'group.day3': true })
    expect(g3.canReply?.batchId).toBe('day3')

    const gAfter = groupView({ 'group.day1': true, 'group.day2': true, 'group.day3': true, 'after.start': true })
    expect(gAfter.canReply?.batchId).toBe('after')
    expect(has(gAfter.lines, '周哥死了')).toBe(true)
  })

  it('只解锁后面的批次时，前面的历史也一起显示', () => {
    const g = groupView({ 'group.day3': true })
    expect(has(g.lines, '今天天气真好，为什么要上班')).toBe(true)
    expect(has(g.lines, '给我等着！')).toBe(true)
  })
})

describe('微信群聊：回复与追问', () => {
  it('回复后插入玩家气泡和追问，并记录追问块', () => {
    const g = groupView({ 'group.pick.pre': 0 })
    const start = g.blocks.pre.start
    expect(g.lines[start - 1]).toMatchObject({ who: 'me', text: '找了份新工作，就要入职了' })
    expect(g.lines[start].text).toBe('什么工作，base哪儿')
    expect(g.blocks.pre.count).toBe(9)
    expect(g.canReply).toBeNull()
  })

  it('没回复就不出现追问', () => {
    const g = groupView({})
    expect(has(g.lines, '什么工作，base哪儿')).toBe(false)
    expect(g.blocks.pre).toBeUndefined()
  })

  it('旧批次回复保留，最新未回复批次仍有按钮', () => {
    const g = groupView({ 'group.pick.pre': 0, 'group.day1': true })
    expect(has(g.lines, '群友的生活真是蒸蒸日上呀')).toBe(true)
    expect(g.canReply?.batchId).toBe('day1')
  })

  it('后续批次出现后，旧批次的按钮不再出现', () => {
    const g = groupView({ 'group.pick.pre': 0, 'group.day1': true, 'group.day2': true })
    expect(g.canReply).toBeNull()
  })

  it('0 号回复也能被识别', () => {
    const g = groupView({ 'group.day3': true, 'group.pick.day3': 0 })
    expect(has(g.lines, '原怎么突然冒出这一句，莫名其妙的')).toBe(true)
    expect(g.canReply).toBeNull()
  })

  it('不修改传入的 flags', () => {
    const flags = { 'group.pick.pre': 0 }
    groupView(flags)
    expect(flags).toEqual({ 'group.pick.pre': 0 })
  })
})

describe('微信群聊：奶蛙文字占位', () => {
  it('默认历史和追问里都有奶蛙占位', () => {
    const g = groupView({
      'group.day1': true,
      'group.day2': true,
      'group.day3': true,
      'after.start': true,
      'group.pick.pre': 0,
      'group.pick.day1': 0,
      'group.pick.day3': 0,
    })
    expect(g.lines.filter((l) => l.sticker).map((l) => l.text)).toEqual([
      '［奶蛙点赞］',
      '［奶蛙震惊］',
      '［奶蛙无语］',
      '［奶蛙羡慕］',
      '［奶蛙吃瓜］',
      '［奶蛙问号］',
      '［奶蛙挥手］',
    ])
  })
})

describe('微信群聊：时间与剧情位置', () => {
  it('每批第一条消息带具体时间', () => {
    expect(GROUP_BATCHES.map((b) => b.lines[0].time)).toEqual([
      '11月24日 21:22',
      '11月25日 08:52',
      '11月26日 08:03',
      '11月26日 23:48',
      '11月28日 20:10',
    ])
  })

  it('三个开关都在剧本里，且没有任何 group 等待', () => {
    const hasFlag = (key: string) => SCRIPT.some((s) => s.t === 'setFlag' && s.key === key)
    expect(hasFlag('group.day1')).toBe(true)
    expect(hasFlag('group.day2')).toBe(true)
    expect(hasFlag('group.day3')).toBe(true)
    expect(SCRIPT.filter((s) => s.t === 'waitFlag' && s.key.startsWith('group.'))).toHaveLength(0)
  })

  it('第二天在莉娜私聊之前，第三天在无人机之后', () => {
    const flagAt = (key: string) => SCRIPT.findIndex((s) => s.t === 'setFlag' && s.key === key)
    const chatAt = (text: string) => SCRIPT.findIndex((s) => s.t === 'chat' && s.text === text)

    expect(flagAt('group.day2')).toBeGreaterThan(0)
    expect(flagAt('group.day2')).toBeLessThan(chatAt('原你个王八蛋！'))

    const drone = SCRIPT.findIndex((s) => s.t === 'minigame' && s.kind === 'drone')
    expect(flagAt('group.day3')).toBeGreaterThan(drone)
  })
})

describe('兔兔历史', () => {
  it('六句历史按原顺序排列，时间在入会前', () => {
    expect(TUTU_CHAT.map((l) => l.text)).toEqual([
      '之前的事情都处理完了？',
      '嗯',
      '要开始新生涯了，高不高兴？',
      '不想被记忆清除，也没别的路可以选了',
      '看开点，至少我能当你领导不是吗？',
      '那可就太糟糕了',
    ])
    expect(TUTU_CHAT[0].time).toBe('11月24日 22:41')
  })
})

describe('莉娜聊天历史', () => {
  it('开头有加班/跳槽铺垫，随后是漫展和温迪周边作为二次元线索', () => {
    expect(LINA_CHAT.slice(0, 7).map((l) => l.text)).toEqual([
      '母鸡卡最新一集你看了不，越来越离谱了',
      '还在加班呢',
      '音浪工作强度这么高吗',
      '强度还是其次……真想跳槽了',
      '我来看漫展啦！人好多啊',
      '帮我看看有没有温迪的周边，有的话帮我带两个',
      'OKOK~',
    ])
    expect(LINA_CHAT[0].time).toBe('11月21日 22:35')
    expect(LINA_CHAT[4].time).toBe('11月22日 14:18')
  })
})

describe('伪装公司前置线索', () => {
  it('调令邮件和个人档案都提前提到斯丹康普', () => {
    const mail = INBOX.find((m) => m.id === 'assignment')
    expect((mail?.body ?? []).join('')).toContain('斯丹康普企业咨询有限公司')
    expect(PROFILE.some((p) => p.k === '对外身份' && p.v.includes('斯丹康普'))).toBe(true)
  })
})
