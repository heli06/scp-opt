/**
 * 术语总表：新人手册（正式解释）和大肥鱼（口语解释）共用一份条目，
 * 两边只改各自的文案，不再各写一套，避免出现「一边有、一边没有」。
 */

export type GlossaryCat = '组织' | '异常' | '技术'

export interface GlossaryEntry {
  id: string
  cat: GlossaryCat
  /** 手册里的正式名 */
  term: string
  /** 大肥鱼口语里的叫法 */
  petTerm: string
  /** 手册一行摘要 */
  short: string
  /** 手册正文 */
  body: string
  /** 大肥鱼的口语解释 */
  answer: string
  /** 大肥鱼解锁所需的阶段；空表示一开始就有 */
  need?: string
  /** 大肥鱼还需要这个标记为真才解锁 */
  flag?: string
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'foundation',
    cat: '组织',
    term: 'SCP 基金会',
    petTerm: 'SCP 基金会',
    short: '控制（Secure）、收容（Contain）、保护（Protect）',
    body: '一个秘密组织。它的使命是识别并收容那些违背自然法则的异常，以维持人类社会的“常态”。\n「收容」不等于消灭。大多数异常无法被摧毁，只能被隔离、研究与管理。我们站在黑暗中，是为了让光明延续。',
    answer:
      '一个到处抓怪东西、然后把它们关起来的组织。对外隐藏自己，所以你在外面的搜索引擎里查不到。',
  },
  {
    id: 'site',
    cat: '组织',
    term: '站点 (Site)',
    petTerm: '站点',
    short: '基金会用于收容与研究异常的实体设施',
    body: '通常以政府机构、企业或研究所为伪装。Site-19是最大的收容设施，而Site-01则是O5议会的绝对安全区。\n杭州分站（Site-CN-██）隐藏在栖霞岭路117号，从外部看，它只是一条再普通不过的小巷。',
    answer:
      '就是我们上班的地方啦。从外面看是家公司，其实在悄悄拯救世界~',
  },
  {
    id: 'clearance',
    cat: '组织',
    term: '安全许可等级',
    petTerm: '安全许可等级',
    short: '0 到 5 级，决定你能访问的数据深度',
    body: '0级为公开信息，5级仅限O5议会。大部分研究员和外勤特工持有2级或3级权限。\n注意：权限基于“须知”原则。越权访问不仅会触发系统锁死，还可能引来安保人员的物理介入。',
    answer:
      '0 到 5 级，数字越大能调用的数据接口越深。主人现在是 2 级，能看的东西……不多。别试着我帮你越权，系统会直接切断连接的。',
  },
  {
    id: 'class',
    cat: '组织',
    term: '人员编级',
    petTerm: '人员编级',
    short: 'A 到 E 级，决定你在高危环境中的生存概率',
    body: 'A级为战略核心，严禁接触异常；C级为普通文职或低危研究人员。\n编级决定可进入的区域与可接触的项目；D 级人员另见条目。',
    answer: 'A 到 E 级。A 级是战略核心，C 级是坐办公室的，D 级是……用来测试的。',
  },
  {
    id: 'dclass',
    cat: '组织',
    term: 'D 级人员',
    petTerm: 'D 级人员',
    short: '用于高危测试的可消耗人员；本分部多为外包',
    body: 'Class-D 通常用于高危测试与探索。官方口径为“可消耗人员”，月末的“记忆消除”往往意味着物理抹除。\n本分部因当局限制，无法使用死囚，只能以外包临时工的形式补充；按规不得投入真正的高危测试。',
    answer:
      '用于高危测试和探索的人员。手册上是这么写的。\n但在中国分部，D级人员似乎等同于外包临时工。',
    need: 'intro',
  },
  {
    id: 'anomaly',
    cat: '异常',
    term: 'SCP 项目',
    petTerm: 'SCP 项目',
    short: '被编号并纳入收容协议的异常实体',
    body: '编号代表基金会对其异常性质的确认。按收容难度分为 Safe、Euclid、Keter 等分级，详见各自条目。\n数字越小，通常代表其被收容的时间越早，潜在威胁也越深远。',
    answer: '被编上号收容下来的东西。它们大多数没法被销毁，只能当祖宗一样供着管起来。',
  },
  {
    id: 'safe',
    cat: '异常',
    term: 'Safe（安全级）',
    petTerm: 'Safe（安全级）',
    short: '收容措施可靠，但不等于无害',
    body: '收容措施已被验证可靠，只要维持现状就不会主动引发异常效应。\n注意：Safe 只描述收容难度，不描述危险程度——触发条件被满足时，它一样会出事。',
    answer:
      '把它锁进盒子里扔在一边，什么事都不会发生。但这不代表它无害哦，只是它需要特定的触发条件。别手欠去乱按开关就行。',
  },
  {
    id: 'euclid',
    cat: '异常',
    term: 'Euclid（欧几里得级）',
    petTerm: 'Euclid（欧几里得级）',
    short: '行为不可完全预测，需要持续监控',
    body: '收容措施通常有效，但项目的行动或性质无法完全预测。多用于有自主意识、或机制尚未摸清的异常，需要长期监控与应急预案。',
    answer:
      '锁进盒子里，你完全不知道它下一秒会干嘛。通常是有自己想法的活物，或者机制还没被我们搞明白的东西。得派人死死盯着。',
  },
  {
    id: 'keter',
    cat: '异常',
    term: 'Keter（凯特级）',
    petTerm: 'Keter（凯特级）',
    short: '极难收容，收容失效风险高',
    body: '收容难度极高，项目会持续尝试突破收容，维持成本与风险都很大。发现 Keter 级收容失效，优先撤离，不要试图单独处理。',
    answer:
      '锁进盒子里，它会想尽办法把盒子给撑爆。收容成本极高，而且随时可能越狱。主人，如果档案上印着这个词，建议你先找好逃生路线。',
  },
  {
    id: 'breach',
    cat: '异常',
    term: '收容失效',
    petTerm: '收容失效',
    short: '异常突破收容措施，脱离控制',
    body: '全站广播拉响长鸣。短促警报代表局势已被特遣队控制；持续长鸣代表站点沦陷，请立即寻找掩体或撤离，不要等待上级指令。',
    answer: '被关着的东西跑出来了。广播拉长鸣就是，听见就跑，别管什么服务器数据了，保命要紧。',
  },
  {
    id: 'meme',
    cat: '技术',
    term: '模因 (Memetic)',
    petTerm: '模因',
    short: '具备自我复制与传染特性的异常信息',
    body: '载体可以是文字、图像、旋律甚至一个念头。它不需要物理接触，只要被“理解”就会感染宿主的心智，操纵宿主的行为。',
    answer:
      '看一眼、听一句就会改变你心智的东西。可能是一张图、一句话、一段调子，被影响的人自己完全察觉不到。\n所以 Sylvia 让你来问我——这个词本身也算半个模因，你得先知道它存在，系统才允许你“看见”它。',
    need: 'track',
    flag: 'meme.unlocked',
  },
  {
    id: 'vaccine',
    cat: '技术',
    term: '模因疫苗',
    petTerm: '模因疫苗',
    short: '用于抵抗模因感染的逆模因制剂',
    body: '形式通常是让你预先接触一段无害的模因代码或图片，使神经系统建立防御机制。接种过程可能伴随强烈的认知排异反应，但这是避免心智被彻底改写的唯一手段。',
    answer:
      '提前接触一段无害的模因，让脑子具备对模因的抗性。接种时会有点难受，但比被人洗脑强。',
    need: 'vax',
  },
  {
    id: 'hume',
    cat: '技术',
    term: '休谟指数 (Hume)',
    petTerm: '休谟指数',
    short: '衡量局部现实强度的单位',
    body: '正常基准值为100。低于80说明现实结构正在变薄，普通人也可能引发异常；低于50则意味着现实极度脆弱，随时可能发生空间坍塌或现实重构。',
    answer:
      '用来衡量某一区域是否足够正常~基准值是100，数字越小这个地方越危险，越容易发生超自然的事情哦~',
    need: 'brief',
  },
  {
    id: 'anchor',
    cat: '技术',
    term: '斯克兰顿现实稳定锚',
    petTerm: '稳定锚',
    short: '强制维持局部休谟指数的装置 (SRA)',
    body: '通过抽取平行宇宙的现实密度来填补当前区域的“现实空洞”。运行时，区域内的现实扭曲效应会被强制压制。\n警告：锚点需要定期冷却，停机期间该区域将完全暴露于现实扭曲威胁之下。',
    answer: '一台压制现实扭曲的机器。开着的时候方圆百米内怪事会变少，检修的时候就不保证了。',
  },
]

/** 新人手册条目 */
export interface ManualEntry {
  id: string
  cat: GlossaryCat
  term: string
  short: string
  body: string
}

export const MANUAL: ManualEntry[] = GLOSSARY.map((g) => ({
  id: g.id,
  cat: g.cat,
  term: g.term,
  short: g.short,
  body: g.body,
}))

/** 大肥鱼词条 */
export interface Term {
  id: string
  q: string
  a: string
  cat: GlossaryCat
  need?: string
  flag?: string
}

export const TERMS: Term[] = GLOSSARY.map((g) => ({
  id: g.id,
  q: g.petTerm,
  a: g.answer,
  cat: g.cat,
  need: g.need,
  flag: g.flag,
}))
