import { caseOfTask } from './reasoning'

export interface TaskItem {
  code: string
  title: string
  from: string
  /** 列表右侧的状态；有 derive 时按标记实时算 */
  state: string
  summary: string
  /** 满足这个标记才出现在列表里；没有就一直有 */
  show?: string
  /** 打开后显示事故报告（而不是简易详情） */
  report?: boolean
  /** 简易详情的内容 */
  detail?: string[]
}

/**
 * 玩家手上的任务。任务列表、OA 申请里的「关联任务」都读这一份，
 * 不再各自硬编码一遍。
 */
export const TASKS: TaskItem[] = [
  {
    code: 'T-20261124-01',
    title: '茶水间烫伤事故',
    from: 'Sylvia · 外勤 3 组组长',
    state: '待处理',
    summary: 'D 级人员生活区茶水间发生二级烫伤，需确认事故定性。',
    report: true,
  },
  {
    code: 'T-20261125-02',
    title: '音浪摇一摇广告异常调查',
    from: 'Sylvia · 外勤 3 组组长',
    state: '进行中',
    summary: '追踪音浪 APP 开屏摇一摇广告的异常，确认其中的模因载体。',
    show: 'task.yinlang',
    detail: [
      '任务背景：D-8832 在未主动摇动手机的情况下，于音浪开屏广告期间出现手部抽搐，休谟指数同步下探。',
      '目标：确认广告内容是否携带模因，并记录触发条件。',
      '备注：站点现实稳定锚覆盖范围内，直接暴露风险较低。',
    ],
  },
]

/** 列表里能看到哪些任务 */
export function visibleTasks(flags: Record<string, unknown>): TaskItem[] {
  return TASKS.filter((t) => !t.show || flags[t.show] === true)
}

/** 状态按进度算：定性提交之后，烫伤事故就结案了 */
export function taskState(t: TaskItem, flags: Record<string, unknown>): string {
  // 推理做完就算归档，不再看“阶段”这种间接信号
  const rc = caseOfTask(t.code)
  if (rc && flags[`reason.${rc.id}.done`] === true) return '已归档'
  if (!t.report) return t.state
  const stage = flags.stage
  return stage === 'track' || stage === 'vax' || stage === 'after' || stage === 'infil'
    ? '已归档'
    : t.state
}
