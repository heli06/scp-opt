import type { Step } from './types'
import ch01 from '../content/ch01.json'

/** 当前启用的章节脚本。M1 会把多章串成一条流程。 */
export const SCRIPT: Step[] = (ch01 as { steps: Step[] }).steps
