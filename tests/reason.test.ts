import { describe, expect, it } from 'vitest'
import { CASES, blankCount, caseOf } from '../src/data/reasoning'
import { canReason, filledCount, firstWrong, isDone, isFull, slotsOf, wrongCount } from '../src/core/reason'

const fill = (id: string, values: (string | null)[]) => ({ [`reason.${id}.slots`]: JSON.stringify(values) })

describe('推理数据完整性', () => {
  for (const c of CASES) {
    it(`${c.id} 的答案数等于空位数，答案都在词库里`, () => {
      expect(c.answers.length).toBe(blankCount(c))
      for (const a of c.answers) expect(c.bank).toContain(a)
    })
  }
})

describe('推理判定', () => {
  const c = caseOf('mail')!

  it('空卷宗不完整', () => {
    expect(slotsOf({}, c.id).length).toBe(blankCount(c))
    expect(filledCount({}, c.id)).toBe(0)
    expect(isFull({}, c)).toBe(false)
    expect(isDone({}, c.id)).toBe(false)
  })

  it('错一处就指得出来', () => {
    const wrong = c.answers.map((a) => (a === 'MCD' ? '司马' : a))
    const f = fill(c.id, wrong)
    expect(wrongCount(f, c.id)).toBe(1)
    expect(firstWrong(f, c.id)).toBe(3)
    expect(isFull(f, c)).toBe(true)
    expect(isDone(f, c.id)).toBe(false)
  })

  it('全对 + 解锁条件满足才能开始', () => {
    const f = fill(c.id, c.answers)
    const flags = { ...f, 'read.mail.all': true }
    expect(wrongCount(f, c.id)).toBe(0)
    expect(canReason(flags, c)).toBe(true)
    expect(canReason({ ...f }, c)).toBe(false)
  })
})
