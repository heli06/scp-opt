/**
 * 推理卷宗：一份案件 = 几句话 + 若干空 + 一个词库 + 标准答案。
 * 新增案件只加数据，不碰界面。
 */
export interface ReasonCase {
  id: string
  /** 挂在哪个任务下（任务列表那一行会显示「推理」） */
  taskCode: string
  title: string
  /** 句子模板：用 {1} {2} 标空，序号从 1 开始，按出现顺序 */
  sentences: string[]
  /** 与空一一对应的答案 */
  answers: string[]
  /** 候选词，可重复取用 */
  bank: string[]
  /** 全部填对后写进卷宗的结论 */
  conclusion: string
  /** 解锁条件：这些标记都为真，才能开始推理 */
  needs: string[]
}

export const CASES: ReasonCase[] = [
  {
    id: 'pantry',
    taskCode: 'T-20261124-01',
    title: '茶水间烫伤事故 · 现场复盘',
    sentences: [
      '{1}在{2}接水时，右手{3}里的热水泼洒至{4}手臂。',
      '泼水动作发生的精确时间是{5}，此时{6}的{7}所持有的{8}展示的是{9}。',
      '在这个时间点，{10}检测器捕捉到{11}有轻微{12}。',
      '据此推断这是一起{13}。',
    ],
    answers: [
      'D-8832',
      '茶水间',
      '保温杯',
      'D-9104',
      '15:30:01',
      'D-8832',
      '左手',
      '手机',
      '音浪的摇一摇广告',
      '休谟指数',
      '休谟指数',
      '下降',
      '异常事件',
    ],
    bank: [
      'D-8832',
      'D-9104',
      '茶水间',
      '左手',
      '右手',
      '保温杯',
      '手机',
      '15:29:58',
      '15:30:01',
      '15:30:05',
      '音浪的摇一摇广告',
      '林晚秋的歌',
      '休谟指数',
      '下降',
      '上升',
      '异常事件',
      '普通违规',
    ],
    conclusion: '异常事件 · 模因载体经视觉触发，与休谟指数下降同步',
    needs: ['ch02.done'],
  },
]

export function caseOf(id: string): ReasonCase | undefined {
  return CASES.find((c) => c.id === id)
}

/** 某个任务对应的卷宗 */
export function caseOfTask(code: string): ReasonCase | undefined {
  return CASES.find((c) => c.taskCode === code)
}

/** 空的总数 */
export function blankCount(c: ReasonCase): number {
  return c.answers.length
}

/** 把带 {n} 的句子拆成「文字/空」的片段，方便渲染 */
export type Piece = { text: string } | { blank: number }

export function piecesOf(sentence: string): Piece[] {
  const out: Piece[] = []
  const re = /\{(\d+)\}/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(sentence))) {
    if (m.index > last) out.push({ text: sentence.slice(last, m.index) })
    out.push({ blank: Number(m[1]) - 1 })
    last = m.index + m[0].length
  }
  if (last < sentence.length) out.push({ text: sentence.slice(last) })
  return out
}
