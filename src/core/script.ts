import type { Step } from './types'
import ch01 from '../content/ch01.json'
import ch02 from '../content/ch02.json'
import ch03 from '../content/ch03.json'
import ch04 from '../content/ch04.json'
import ch05 from '../content/ch05.json'
import ch06 from '../content/ch06.json'
import ch07 from '../content/ch07.json'

const steps = (m: unknown) => (m as { steps: Step[] }).steps

/** 章节按顺序拼成一条流程 */
export const SCRIPT: Step[] = [...steps(ch01), ...steps(ch02), ...steps(ch03), ...steps(ch04), ...steps(ch05), ...steps(ch06), ...steps(ch07)]

/** 章节起始位置，调试跳转与检查点用 */
const CHAPTER_LEN = [ch01, ch02, ch03, ch04, ch05, ch06, ch07].map((m) => steps(m).length)
const CHAPTER_START = CHAPTER_LEN.map((_, i) => CHAPTER_LEN.slice(0, i).reduce((n, len) => n + len, 0))

export const CHAPTERS = [
  { id: 'ch01', label: '第一幕', start: CHAPTER_START[0] },
  { id: 'ch02', label: '第二幕', start: CHAPTER_START[1] },
  { id: 'ch03', label: '第三幕', start: CHAPTER_START[2] },
  { id: 'ch04', label: '第四幕', start: CHAPTER_START[3] },
  { id: 'ch05', label: '第五幕', start: CHAPTER_START[4] },
  { id: 'ch06', label: '第六幕', start: CHAPTER_START[5] },
  { id: 'ch07', label: '第七幕', start: CHAPTER_START[6] },
]
