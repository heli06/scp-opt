import { describe, expect, it } from 'vitest'
import { GLOSSARY, MANUAL, TERMS } from '../src/data/glossary'
import { GUIDE } from '../src/data/ch02'

describe('术语总表', () => {
  it('id 唯一，分类只有三种', () => {
    const ids = GLOSSARY.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const g of GLOSSARY) expect(['组织', '异常', '技术']).toContain(g.cat)
  })

  it('每条都同时有手册文案和大肥鱼文案', () => {
    for (const g of GLOSSARY) {
      expect(g.term.trim()).not.toBe('')
      expect(g.petTerm.trim()).not.toBe('')
      expect(g.short.trim()).not.toBe('')
      expect(g.body.trim()).not.toBe('')
      expect(g.answer.trim()).not.toBe('')
    }
  })

  it('手册和大肥鱼覆盖同一批条目', () => {
    expect(MANUAL).toHaveLength(GLOSSARY.length)
    expect(TERMS).toHaveLength(GLOSSARY.length)
    expect(MANUAL.map((m) => m.id)).toEqual(GLOSSARY.map((g) => g.id))
    expect(TERMS.map((t) => t.id)).toEqual(GLOSSARY.map((g) => g.id))
  })

  it('大肥鱼推荐的词条都能在词表里找到', () => {
    for (const stage of Object.values(GUIDE)) {
      for (const name of stage.suggest) {
        expect(TERMS.some((t) => t.q === name)).toBe(true)
      }
    }
  })
})
