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

export interface ManualEntry {
  id: string
  cat: string
  term: string
  short: string
  body: string
}

export const MANUAL: ManualEntry[] = [
  {
    id: 'foundation',
    cat: '组织',
    term: 'SCP 基金会',
    short: '收容异常、维持常态的国际组织',
    body: '对外不存在。它的工作是找出那些无法用常理解释的东西，把它们关起来，让普通人继续过普通的日子。\n「收容」不是消灭，是共存——大多数异常无法被消灭，只能被管理。',
  },
  {
    id: 'site',
    cat: '组织',
    term: '站点',
    short: '基金会在各地的实体设施',
    body: '按编号区分，有的建在沙漠里，有的就在市区。杭州分站设在栖霞岭路 117 号，从外面看只是一条再普通不过的小巷。',
  },
  {
    id: 'clearance',
    cat: '组织',
    term: '安全许可等级',
    short: '1 到 5 级，数字越大能看的资料越多',
    body: '新人通常从 2 级开始。看到不该看的文件，系统会直接把你的权限锁掉，不会警告。',
  },
  {
    id: 'class',
    cat: '组织',
    term: '人员编级',
    short: 'A 到 E 级，决定你在高风险场合的位置',
    body: 'C 级是普通文职人员。D 级用于测试和探索——手册上没有这句话，但所有人都知道。',
  },
  {
    id: 'anomaly',
    cat: '异常',
    term: 'SCP 项目',
    short: '被编号收容的异常事物',
    body: '编号一旦给定，就代表基金会承认它无法被消除。编号越小，通常越古老、越危险。',
  },
  {
    id: 'breach',
    cat: '异常',
    term: '收容失效',
    short: '异常脱离控制',
    body: '发生时全站广播会拉长鸣。短促代表已控制，持续长鸣代表立刻撤离，不用等通知。',
  },
  {
    id: 'meme',
    cat: '技术',
    term: '模因',
    short: '看一眼就会改变你的信息',
    body: '载体可能是一张图、一句话、一段旋律，甚至一次心跳的节奏。被影响的人往往察觉不到自己变了。',
  },
  {
    id: 'vaccine',
    cat: '技术',
    term: '模因疫苗',
    short: '提前接种的模因抗体',
    body: '形式通常是让你先看一张无害的模因图，让神经系统记住这类干扰的形状。接种过程不舒服，但比中招强。',
  },
  {
    id: 'hume',
    cat: '技术',
    term: '休谟指数',
    short: '局部现实的稳定读数',
    body: '正常值 1.00。低于 0.9 说明附近有东西在改写现实，低于 0.7 建议立刻离开。',
  },
  {
    id: 'anchor',
    cat: '技术',
    term: '稳定锚',
    short: '压制局部现实的装置',
    body: '运行时，方圆百米内的异常效应会被削弱到可接受范围。它需要定期检修，检修期间该区域不再受保护——这句话请记住。',
  },
  {
    id: 'sinan',
    cat: '本作',
    term: '司马系统',
    short: '基金会内部的信息管理系统',
    body: '所有人都用它，没人说得清它是什么时候上线的，也没人见过它的维护人员。',
  },
]

export const NOTICES = [
  {
    id: 'anchor',
    from: '设施管理',
    title: '稳定锚 4 号机检修预告',
    time: '今天 09:10',
    body: '11月27日 10:00–12:00 对 4 号稳定锚进行例行检修，期间本站现实稳定度将下调至最低保障水平。请避免在此时段进行模因相关操作。',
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
  { k: '直属上级', v: 'Sylvia（外勤 3 组组长）' },
]
