import type { Step } from './types'
import ch01 from '../content/ch01.json'
import ch02 from '../content/ch02.json'
import ch03 from '../content/ch03.json'
import ch04 from '../content/ch04.json'
import ch05 from '../content/ch05.json'
import ch06 from '../content/ch06.json'

const steps = (m: unknown) => (m as { steps: Step[] }).steps

/** 章节按顺序拼成一条流程 */
export const SCRIPT: Step[] = [...steps(ch01), ...steps(ch02), ...steps(ch03), ...steps(ch04), ...steps(ch05), ...steps(ch06)]

/** 章节起始位置，调试跳转与检查点用 */
export const CHAPTERS = [
  { id: 'ch01', label: '第一幕', start: 0 },
  { id: 'ch02', label: '第二幕', start: steps(ch01).length },
  { id: 'ch03', label: '第三幕', start: steps(ch01).length + steps(ch02).length },
  { id: 'ch04', label: '第四幕', start: steps(ch01).length + steps(ch02).length + steps(ch03).length },
  { id: 'ch05', label: '第五幕', start: steps(ch01).length + steps(ch02).length + steps(ch03).length + steps(ch04).length },
  { id: 'ch06', label: '第六幕', start: steps(ch01).length + steps(ch02).length + steps(ch03).length + steps(ch04).length + steps(ch05).length },
]
