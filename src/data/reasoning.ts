import { TU_FU_OFFICE } from './site'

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
  {
    id: 'yinlang',
    taskCode: 'T-20261125-02',
    title: '音浪科技 · 现场复盘',
    sentences: [
      '音浪科技的技术VP{1}在音浪主导推进了{2}系统，表面理由是{3}。',
      '在该系统部署后，莉娜的同事普遍变得{4}。甚至连{5}都解散了。',
      '音浪摇一摇广告的异常，似乎来自{6}系统导出的{7}。这个脚本有效降低了广告的{8}。',
      '{9}的办公室在{10}办公室。下一步调查可以从这里开始。',
    ],
    answers: [
      '屠夫',
      '司马',
      '效能透明化',
      '狼性',
      '摸鱼群',
      '司马',
      '脚本',
      '跳出率',
      '屠夫',
      TU_FU_OFFICE,
    ],
    bank: [
      '铁匠',
      '渔夫',
      '屠夫',
      '司南',
      '司马',
      '诸葛',
      '效能透明化',
      '狼性',
      '佛系',
      '摸鱼群',
      '技术交流群',
      '脚本',
      '跳出率',
      '触达率',
      '7楼B区2号',
      '8楼A区5号',
      TU_FU_OFFICE,
    ],
    conclusion: '司马系统 · 模因经脚本注入广告页传播',
    needs: ['read.lina.all'],
  },
  {
    id: 'mail',
    taskCode: 'T-20261127-01',
    title: '屠明远邮件 · 关系梳理',
    sentences: [
      '屠夫真名{1}，因为公司{2}不达标，以及个人{3}问题，承受极大压力。',
      '在{4}公司的推销邮件诱惑下，屠夫采购了{5}系统用以降本增效。',
      '该系统实际上是一种{6}，它会让公司员工不顾后果地工作，就连屠夫本人也受到影响。',
      '屠夫试图采购“最好的版本”的司马系统，目前该系统版本{7}。',
    ],
    answers: ['屠明远', '利润率', '证券交易亏损', 'MCD', '司马', '模因异常', '仍在开发'],
    bank: [
      '周正',
      '屠明远',
      '利润率',
      '证券交易亏损',
      'MCD',
      '司马',
      '降本增效',
      '模因异常',
      '仍在开发',
      '已经完成',
    ],
    conclusion: 'MCD · 司马系统是模因异常的投放渠道',
    needs: ['read.mail.all'],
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
