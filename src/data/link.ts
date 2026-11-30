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
    short: '控制（Secure）、收容（Contain）、保护（Protect）',
    body: '对外宣称不存在。它的使命是识别并收容那些违背自然法则的异常，以维持人类社会的“常态”。\n「收容」不等于消灭。大多数异常无法被摧毁，只能被隔离、研究与管理。我们站在黑暗中，是为了让光明延续。',
  },
  {
    id: 'site',
    cat: '组织',
    term: '站点 (Site)',
    short: '基金会用于收容与研究异常的实体设施',
    body: '通常以政府机构、企业或研究所为伪装。Site-19是最大的收容设施，而Site-01则是O5议会的绝对安全区。\n杭州分站（Site-CN-██）隐藏在栖霞岭路117号，从外部看，它只是一条再普通不过的小巷。',
  },
  {
    id: 'clearance',
    cat: '组织',
    term: '安全许可等级',
    short: '0 到 5 级，决定你能访问的数据深度',
    body: '0级为公开信息，5级仅限O5议会。大部分研究员和外勤特工持有2级或3级权限。\n注意：权限基于“须知”原则。越权访问不仅会触发系统锁死，还可能引来安保人员的物理介入。',
  },
  {
    id: 'class',
    cat: '组织',
    term: '人员编级',
    short: 'A 到 E 级，决定你在高危环境中的生存概率',
    body: 'A级为战略核心，严禁接触异常；C级为普通文职或低危研究人员。\nD级人员（Class-D）是“可消耗品”，通常由死囚构成，用于高危测试。手册上不会写，但月末的“记忆消除”往往意味着物理抹除。但在中国分部，由于当局拒绝此类合作，所以只能以外包形式获得测试人员，这些测试人员也不能用于高危测试。',
  },
  {
    id: 'anomaly',
    cat: '异常',
    term: 'SCP 项目',
    short: '被编号并纳入收容协议的异常实体',
    body: '编号代表基金会对其异常性质的确认。项目按威胁程度分为Safe（易收容）、Euclid（需进一步研究）和Keter（极难收容）。\n数字越小，通常代表其被收容的时间越早，潜在威胁也越深远。',
  },
  {
    id: 'breach',
    cat: '异常',
    term: '收容失效',
    short: '异常突破收容措施，脱离控制',
    body: '全站广播拉响长鸣。短促警报代表局势已被特遣队控制；持续长鸣代表站点沦陷，请立即寻找掩体或撤离，不要等待上级指令。',
  },
  {
    id: 'meme',
    cat: '技术',
    term: '模因 (Memetic)',
    short: '具备自我复制与传染特性的异常信息',
    body: '载体可以是文字、图像、旋律甚至一个念头。它不需要物理接触，只要被“理解”就会感染宿主的心智，并促使宿主将其传播给下一个人。',
  },
  {
    id: 'vaccine',
    cat: '技术',
    term: '模因疫苗',
    short: '用于抵抗模因感染的逆模因制剂',
    body: '形式通常是让你预先接触一段无害的模因代码或图片，使神经系统建立防御机制。接种过程可能伴随强烈的认知排异反应，但这是避免心智被彻底改写的唯一手段。',
  },
  {
    id: 'hume',
    cat: '技术',
    term: '休谟指数 (Hume)',
    short: '衡量局部现实强度的单位',
    body: '正常基准值为100。低于80说明现实结构正在变薄，普通人也可能引发异常；低于50则意味着现实极度脆弱，随时可能发生空间坍塌或现实重构。',
  },
  {
    id: 'anchor',
    cat: '技术',
    term: '斯克兰顿现实稳定锚',
    short: '强制维持局部休谟指数的装置 (SRA)',
    body: '通过抽取平行宇宙的现实密度来填补当前区域的“现实空洞”。运行时，区域内的现实扭曲效应会被强制压制。\n警告：锚点需要定期冷却，停机期间该区域将完全暴露于现实扭曲威胁之下。',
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
  { k: '对外身份', v: '斯丹康普企业咨询有限公司 · 合规顾问' },
  { k: '直属上级', v: 'Sylvia（外勤 3 组组长）' },
]
