import { describe, expect, it, vi } from 'vitest'

// store 会加载存档 SDK，测试里不需要真的连播放页
vi.mock('@66rpg/lumimaker-sdk', () => ({ default: {}, configure: () => {} }))

import { SCRIPT } from '../src/core/script'
import { clearPicksFrom, collectLogs, resolve } from '../src/core/store'

describe('resolve：跳过不该停的步骤', () => {
  it('phone 后面隔着 mark 接 waitFlag 时，不能停在 phone 上', () => {
    const idx = SCRIPT.findIndex(
      (s, i) => s.t === 'phone' && s.tab === 'task' && SCRIPT[i + 1]?.t === 'mark' && SCRIPT[i + 2]?.t === 'waitFlag',
    )
    expect(idx).toBeGreaterThan(0)
    const r = resolve(idx, {})
    expect(SCRIPT[r.idx].t).toBe('waitFlag')
  })

  it('等待标记已经满足时继续往下走', () => {
    const idx = SCRIPT.findIndex(
      (s, i) => s.t === 'phone' && s.tab === 'task' && SCRIPT[i + 1]?.t === 'mark' && SCRIPT[i + 2]?.t === 'waitFlag',
    )
    const first = resolve(idx, {})
    const wait = SCRIPT[first.idx]
    expect(wait.t).toBe('waitFlag')
    const key = wait.t === 'waitFlag' ? wait.key : ''
    const r = resolve(idx, { [key]: true })
    expect(r.idx).toBeGreaterThan(first.idx)
  })
})

describe('collectLogs：会话历史和玩家选择', () => {
  it('第一条莉娜消息带上 11月26日 08:12', () => {
    const at = SCRIPT.findIndex((s) => s.t === 'chat' && s.text === '原你个王八蛋！')
    expect(at).toBeGreaterThan(0)
    const logs = collectLogs(at, {})
    // 第四章末尾莉娜会话里已经有钓鱼卡片/模因卡片，这里按内容找第五章那条
    const line = logs.lina?.find((l) => l.text === '原你个王八蛋！')
    expect(line?.at).toBe('11月26日 08:12')
  })

  it('选过的台词进对应会话，没选的分支不进历史', () => {
    const choiceAt = SCRIPT.findIndex(
      (s) => s.t === 'choice' && s.options.some((o) => o.label === '突然骂人干什么？'),
    )
    expect(choiceAt).toBeGreaterThan(0)
    const later = SCRIPT.findIndex((s) => s.t === 'chat' && s.text.includes('手环走了一万步'))
    const logs = collectLogs(later, { [`pick.${choiceAt}`]: 0 })
    expect(logs.lina?.some((l) => l.text === '突然骂人干什么？')).toBe(true)
  })
})

describe('clearPicksFrom', () => {
  it('只清回滚点之后的选择', () => {
    const out = clearPicksFrom({ 'pick.2': 0, 'pick.10': 1, other: true }, 5)
    expect(out['pick.2']).toBe(0)
    expect(out['pick.10']).toBeUndefined()
    expect(out.other).toBe(true)
  })
})

describe('发送失败', () => {
  const failIdx = SCRIPT.findIndex(
    (s) => s.t === 'choice' && s.options.some((o) => o.fail === true),
  )

  it('带 fail 的选项：记录里是「我」发的，并标了失败', () => {
    expect(failIdx).toBeGreaterThan(0)
    const step = SCRIPT[failIdx]
    if (step.t !== 'choice') throw new Error('not a choice')
    const thread = step.thread ?? ''
    const logs = collectLogs(failIdx, { [`pick.${failIdx}`]: 0 })
    const mine = (logs[thread] ?? []).filter((l) => l.who === 'me' && l.fail === true)
    expect(mine.length).toBe(1)
    expect(mine[0].text).toBe(step.options[0].reply)
  })

  it('普通选项不会带失败标记', () => {
    const idx = SCRIPT.findIndex(
      (s) => s.t === 'choice' && !!s.thread && !s.options.some((o) => o.fail === true),
    )
    expect(idx).toBeGreaterThan(0)
    const step = SCRIPT[idx]
    if (step.t !== 'choice') throw new Error('not a choice')
    const logs = collectLogs(idx, { [`pick.${idx}`]: 0 })
    expect((logs[step.thread ?? ''] ?? []).some((l) => l.fail === true)).toBe(false)
  })
})

describe('第七幕 · 日后谈', () => {
  it('ch06 的 end 改成跳到 ch07.start', () => {
    const jumpIdx = SCRIPT.findIndex((s) => s.t === 'jump' && s.to === 'ch07.start')
    expect(jumpIdx).toBeGreaterThan(0)
    expect(SCRIPT.some((s) => s.t === 'label' && s.id === 'ch07.start')).toBe(true)
    const resolved = resolve(jumpIdx, {})
    expect(SCRIPT[resolved.idx].t).toBe('cinematic')
  })

  it('三个 ch07 检查点都在', () => {
    for (const key of ['cp.ch07.start', 'cp.ch07.lina', 'cp.ch07.tutu']) {
      expect(SCRIPT.some((s) => s.t === 'mark' && s.key === key)).toBe(true)
    }
  })

  it('先等通报和 SCP 文档，再推莉娜和兔兔', () => {
    const noticeAt = SCRIPT.findIndex((s) => s.t === 'waitFlag' && s.key === 'read.after.notice')
    const docAt = SCRIPT.findIndex((s) => s.t === 'waitFlag' && s.key === 'read.after.doc')
    const linaAt = SCRIPT.findIndex((s) => s.t === 'chat' && s.text === '拜你所赐，我被裁员了')
    expect(noticeAt).toBeGreaterThan(0)
    expect(docAt).toBeGreaterThan(noticeAt)
    expect(linaAt).toBeGreaterThan(docAt)
  })

  it('选项只有一句，不产生分支', () => {
    const zhi = SCRIPT.findIndex(
      (s) => s.t === 'choice' && s.options.length === 1 && s.options[0].label === '吱',
    )
    expect(zhi).toBeGreaterThan(0)
    const ch07Choices = SCRIPT.filter(
      (s, i) => s.t === 'choice' && i > SCRIPT.findIndex((x) => x.t === 'mark' && x.key === 'cp.ch07.start'),
    )
    expect(ch07Choices.every((s) => s.t !== 'choice' || s.options.length === 1)).toBe(true)
  })

  it('兔兔的最后一句进历史，后面只剩自由探索', () => {
    const secretAt = SCRIPT.findIndex((s) => s.t === 'chat' && s.text === 'A secret makes a woman woman~')
    expect(secretAt).toBeGreaterThan(0)
    const logs = collectLogs(secretAt, {})
    expect(logs.tutu?.some((l) => l.text === 'A secret makes a woman woman~')).toBe(true)
    const last = SCRIPT[SCRIPT.length - 1]
    expect(last.t).toBe('phone')
    if (last.t === 'phone') {
      expect(last.app).toBe('chat')
      expect(last.thread).toBe('tutu')
    }
  })

  it('坏结局还在', () => {
    expect(SCRIPT.some((s) => s.t === 'badend' && s.id === 'mcd')).toBe(true)
  })
})
