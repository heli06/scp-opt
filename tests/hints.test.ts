import { describe, expect, it } from 'vitest'
import { hintsAt } from '../src/data/hints'

describe('大肥鱼提示', () => {
  it('检查点把 stage 写旧时，仍按钓鱼标记给提示', () => {
    const tips = hintsAt(200, { stage: 'after', 'oa.phish.available': true })
    expect(tips.join('')).not.toContain('回去把结果告诉')
    expect(tips.join('')).toContain('OA')
  })

  it('正常 infil 阶段也给钓鱼提示', () => {
    const tips = hintsAt(200, { stage: 'infil', 'oa.phish.available': true })
    expect(tips.join('')).toContain('钓鱼')
  })

  it('钓鱼线索指向莉娜聊天记录，不再指向朋友圈', () => {
    const tips = hintsAt(200, { stage: 'infil', 'oa.phish.available': true }).join('')
    expect(tips).toContain('聊天记录')
    expect(tips).not.toContain('朋友圈')
  })
})
