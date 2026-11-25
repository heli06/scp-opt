import type { Flags } from './types'
import { blankCount, caseOf, type ReasonCase } from '../data/reasoning'

/** 已填的词：存在一条 JSON 字符串里，跟着存档走 */
export function slotsOf(flags: Flags, id: string): (string | null)[] {
  const c = caseOf(id)
  if (!c) return []
  const raw = flags[`reason.${id}.slots`]
  let list: (string | null)[] = []
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) list = parsed.map((v) => (typeof v === 'string' ? v : null))
    } catch {
      list = []
    }
  }
  return Array.from({ length: blankCount(c) }, (_, i) => list[i] ?? null)
}

export function filledCount(flags: Flags, id: string): number {
  return slotsOf(flags, id).filter((v) => v !== null).length
}

/** 填错了几处（只统计已填的） */
export function wrongCount(flags: Flags, id: string): number {
  const c = caseOf(id)
  if (!c) return 0
  const slots = slotsOf(flags, id)
  let n = 0
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] !== null && slots[i] !== c.answers[i]) n += 1
  }
  return n
}

/** 从左到右第一个错的空；没有就返回 -1 */
export function firstWrong(flags: Flags, id: string): number {
  const c = caseOf(id)
  if (!c) return -1
  const slots = slotsOf(flags, id)
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] !== null && slots[i] !== c.answers[i]) return i
  }
  return -1
}

export function isDone(flags: Flags, id: string): boolean {
  return flags[`reason.${id}.done`] === true
}

/** 前置条件都满足了吗（审讯做完之类） */
export function canReason(flags: Flags, c: ReasonCase): boolean {
  return c.needs.every((k) => flags[k] === true)
}

/** 填满了才能提交 */
export function isFull(flags: Flags, c: ReasonCase): boolean {
  return filledCount(flags, c.id) === blankCount(c)
}
