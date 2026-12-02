export interface LinkMessage {
  me?: boolean
  system?: boolean
  text: string
}

export interface LinkThread {
  id: string
  name: string
  role?: string
  time: string
  unread: number
  messages: LinkMessage[]
  options?: { label: string; reply: string; answer: string }[]
}

export const THREADS: LinkThread[] = [
  {
    id: 'tutu',
    name: '兔兔',
    role: '代理组长',
    time: '08:52',
    unread: 2,
    messages: [
      { text: '报到邮件收到了吧。' },
      { text: '我是兔兔，你的直属组长。以后所有指令都从这里发。' },
    ],
    options: [
      {
        label: '收到了。',
        reply: '收到了。',
        answer: '很好。到了栖霞岭路 117 号，进巷子以后听我指引。',
      },
      {
        label: '发件人为什么是一串乱码？',
        reply: '发件人为什么是一串乱码？',
        answer: '该问的别问。到了栖霞岭路 117 号，进巷子以后听我指引。',
      },
    ],
  },
  {
    id: 'broadcast',
    name: '站点广播',
    role: '系统',
    time: '07:30',
    unread: 0,
    messages: [
      { system: true, text: '本日站点运行正常。请勿在走廊奔跑。' },
      { system: true, text: '4 号稳定锚将于 11月27日 10:00 检修，详情见「通知」。' },
    ],
  },
  {
    id: 'it',
    name: 'IT 服务台',
    time: '昨天',
    unread: 0,
    messages: [{ text: '设备报修请提交工单，紧急情况请致电分机 8804。' }],
  },
]

export const NOTICES = [
  {
    id: 'anchor',
    from: '设施管理',
    title: '稳定锚 4 号机检修预告',
    time: '今天 09:10',
    body: '11月27日 10:00–12:00 对 4 号稳定锚进行例行检修，期间本站对异常的防护力度将不可避免下降。请避免在此时段进行模因相关操作。',
    level: 'warn' as const,
  },
  {
    id: 'welcome',
    from: '人力资源',
    title: '欢迎加入 SCP 基金会',
    time: '今天 08:47',
    body: '你的账号已激活。建议先阅读「我的 → 新人手册」，了解常用术语。工作期间如遇异常，请第一时间联系直属上级。',
    level: 'info' as const,
  },
]

export const TASK = {
  code: 'CN-HZ-2609-014',
  title: '入职引导',
  status: '进行中',
  brief:
    '按报到通知前往杭州分站。抵达前保持 SCP-Link 在线，途中所有行动指令以本系统为准。\n\n注意：巷内结构存在非常规偏移，以现场指引为准，不要自行探索。',
  steps: [
    { text: '接收报到通知', done: true },
    { text: '安装 SCP-Link', done: true },
    { text: '抵达杭州分站', done: false },
  ],
}

export const PROFILE = [
  { k: '姓名', v: '李原' },
  { k: '工号', v: 'HZ-0417' },
  { k: '安全许可', v: '2 级（受限）' },
  { k: '人员编级', v: 'C 级' },
  { k: '所属单位', v: '杭州分站 · 外勤 3 组' },
  { k: '对外身份', v: '斯丹康普企业咨询 · 合规顾问' },
  { k: '直属上级', v: 'Sylvia（外勤 3 组组长）' },
]
