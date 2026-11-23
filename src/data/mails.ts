export interface MailAttachment {
  name: string
  size: string
  downloadable?: boolean
}

export interface Mail {
  id: string
  from: string
  address: string
  subject: string
  time: string
  preview: string
  unread?: boolean
  body?: string[]
  attachments?: MailAttachment[]
  system?: boolean
}

export const INBOX: Mail[] = [
  {
    id: 'assignment',
    from: '▓▒░ 0x7F3A ░▒▓',
    address: 'noreply@scp-foundation.cn',
    subject: '人员调令 — 李原 / 杭州分站报到',
    time: '今天 08:47',
    preview: '经评估委员会审议，你已被纳入SCP基金会人员编制。',
    unread: true,
    body: [
      '李原 先生：',
      '经评估委员会审议，你已被纳入SCP基金会人员编制。',
      '你的初始权限配置如下：\n安全许可等级：2级（受限）\n人员编级：C级',
      '请于 今日 14:00 前 抵达以下地址完成报到手续：\nSCP基金会 · 杭州分站\n杭州市西湖区 栖霞岭路 117号',
      '从今往后，我们将一起收容不可解释之物，守护可解释的世界。',
      '另：附件为基金会内部通讯工具 SCP-Link 的安装包。请在报到前完成安装。该工具为你日后接收任务指令的唯一渠道。\n本邮件将在你下载附件后自动销毁。',
    ],
    attachments: [{ name: 'SCP-Link_v3.7.1', size: '42.3 MB', downloadable: true }],
  },
  {
    id: 'hr',
    from: '行政部',
    address: 'admin@scp-foundation.cn',
    subject: '关于本季度绩效考核口径调整的说明',
    time: '昨天 17:12',
    preview: '为进一步提升组织效能，本季度起考核口径调整为……',
    body: [
      '各位同事：',
      '为进一步提升组织效能，本季度起考核口径调整为「单位工时内的可量化产出」。',
      '相关细则将在下周例会说明。请各位提前梳理本岗位的可量化指标。',
      '行政部',
    ],
  },
  {
    id: 'maintenance',
    from: '后勤保障组',
    address: 'logistics@scp-foundation.cn',
    subject: '【通知】三层东侧饮水机检修',
    time: '昨天 09:30',
    preview: '三层东侧饮水机将于今日下午检修，预计停用两小时。',
    body: [
      '三层东侧饮水机将于今日下午 14:00—16:00 检修，期间请使用西侧饮水点。',
      '带来不便，敬请谅解。',
    ],
  },
]
