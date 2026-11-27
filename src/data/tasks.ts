import { caseOfTask } from './reasoning'

export interface TaskItem {
  code: string
  title: string
  from: string
  /** 列表右侧的状态；有 derive 时按标记实时算 */
  state: string
  summary: string
  priority?: string
  /** 任务背景 */
  background?: string
  /** 任务目标 */
  goal?: string
  /** 补充说明，没有就不显示这一节 */
  note?: string
  /** 满足这个标记才出现在列表里；没有就一直有 */
  show?: string
  /** 打开后显示事故报告（而不是简易详情） */
  report?: boolean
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
    priority: '中',
    summary: '已确认摇一摇广告携带模因，需渗透音浪科技查清来源。',
    show: 'task.yinlang',
    background:
      '音浪 APP 的开屏摇一摇广告已被确认为模因载体。注入广告页的脚本疑似由音浪科技内部系统导出。',
    goal: '渗透音浪科技，查清模因脚本的来源与负责人。',
  },
  {
    code: 'T-20261127-01',
    title: '屠明远邮件分析',
    from: 'Sylvia · 外勤 3 组组长',
    state: '进行中',
    priority: '高',
    summary: '爬虫实时抓取屠明远邮件往来，梳理 MCD 与司马系统的关系。',
    show: 'task.mail',
    background:
      '特遣队从音浪数据中心导出了大量数据。屠明远的邮件往来由爬虫实时抓取，只读同步到任务面板。',
    goal: '读完六封邮件，梳理 MCD 与司马系统的关系，并把结论归档。',
    note: '邮件为只读缓存，权限冻结后仍可查看。',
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
