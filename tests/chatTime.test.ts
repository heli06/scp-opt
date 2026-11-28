import { describe, expect, it } from 'vitest'
import { dayKeyOf, gapOf, minuteOf, stampOf } from '../src/core/chatTime'

describe('chatTime', () => {
  it('解析绝对日期和分钟', () => {
    expect(minuteOf('11月26日 08:12')).toBe(492)
    expect(dayKeyOf('11月26日 08:12')).toBe(1126)
    expect(dayKeyOf('10-02 20:11')).toBe(1002)
  })

  it('跨天插日期，间隔够 5 分钟才插时间', () => {
    expect(gapOf(stampOf('11月26日 08:12'), stampOf('11月26日 08:13'))).toBe(null)
    expect(gapOf(stampOf('11月26日 08:12'), stampOf('11月26日 08:20'))).toBe('time')
    expect(gapOf(stampOf('11月26日 23:50'), stampOf('11月27日 08:00'))).toBe('day')
  })
})
