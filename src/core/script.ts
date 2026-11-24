import type { Step } from './types'
import ch01 from '../content/ch01.json'
import ch02 from '../content/ch02.json'

/** 章节按顺序拼成一条流程；每章 JSON 里的 steps 直接展开 */
export const SCRIPT: Step[] = [
  ...(ch01 as { steps: Step[] }).steps,
  ...(ch02 as { steps: Step[] }).steps,
]

/** 章节起始位置，调试跳步时用得上 */
export const CHAPTERS = [
  { id: 'ch01', start: 0 },
  { id: 'ch02', start: (ch01 as { steps: Step[] }).steps.length },
]
