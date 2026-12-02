/** 系统通知里的常驻条目 */
export interface SysNotice {
  id: string
  from: string
  time: string
  title: string
  body: string
  warn: boolean
}

export const SYS_NOTICES: SysNotice[] = [
  {
    id: 'anchor',
    from: '设施管理',
    time: '今日 07:30',
    title: '4 号稳定锚例行检修',
    body: '11月27日 10:00-12:00 期间，本站对异常的防护力度将不可避免下降。请勿在此期间进行异常操作。',
    warn: true,
  },
  {
    id: 'door',
    from: '安保处',
    time: '今日 08:12',
    title: 'B3 区门禁系统升级',
    body: '今晚 22:00 升级，期间请走侧门，刷卡无效。',
    warn: false,
  },
]
