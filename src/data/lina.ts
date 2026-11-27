import { TU_FU_OFFICE } from './site'

/**
 * 莉娜的手机（只读）。文案照 raw/3，只调整了时间。
 *
 * 时间线锚定在主线之前：
 *   11月16日 周一 —— 司马系统部署当天
 *   11月18日 周三 —— 同事开始变化
 *   11月20日 周五 —— 摸鱼群解散、莉娜察觉不对
 *   11月24日 周二 15:30 —— 茶水间烫伤
 *   11月25日 周三 —— 李原接手音浪调查
 */

export interface RFile {
  name: string
  tag?: string
}

export type RLine =
  | { t: 'day'; text: string }
  | { t: 'msg'; time: string; who: string; text: string; file?: RFile; profile?: string }
  | { t: 'sys'; text: string }
  | { t: 'entry'; text: string; strike?: boolean }

export interface RDoc {
  key: string
  app: 'ding' | 'wechat' | 'diary'
  title: string
  sub: string
  /** 聊天气泡用哪套视觉；日记没有 */
  chat?: 'ding' | 'wx'
  /** 群聊：消息里显示发送者昵称 */
  group?: boolean
  /** 群公告：只在该群聊页顶部显示 */
  notice?: string
  /** 读过之后额外置的标记（日记周五篇用来触发大肥鱼） */
  mark?: string
  lines: RLine[]
  /** 读到底之后置的标记 */
  flag: string
}

const D1 = '11月16日 周一'
const D3 = '11月18日 周三'
const D5 = '11月20日 周五'

export const DOCS: RDoc[] = [
  {
    key: 'ding_main',
    app: 'ding',
    chat: 'ding',
    group: true,
    title: '音浪科技-技术研发大群（42人）',
    sub: '群主：屠夫（技术VP）',
    notice: '司马系统已全量部署，请各位同事及时查看效能报告',
    flag: 'read.lina.ding_main',
    lines: [
      { t: 'day', text: D1 },
      {
        t: 'msg',
        time: '09:15',
        who: '屠夫',
        profile: 'tufu',
        text: '@所有人 同步个事。今年咱们研发线的重点OKR——“效能透明化”，经过前期的多方协调和推进，今天终于落地了。新系统“司马”已全量部署。',
      },
      {
        t: 'msg',
        time: '09:16',
        who: '屠夫',
        profile: 'tufu',
        text: '这套系统直接底层接了咱们的OA、CRM、考勤、代码提交记录、会议录音和钉钉通讯。主要是为了生成效能报告，做人员盘点用。大家正常推进手头业务就行，不用有心理负担。',
      },
      { t: 'msg', time: '09:28', who: '测试-小王', text: '以后绩效评估也是以这个系统为主吗？' },
      { t: 'msg', time: '09:28', who: '屠夫', profile: 'tufu', text: '会作为参考，但不会作为唯一评判标准，谁干了活大家都是看在眼里的。' },
      { t: 'msg', time: '09:33', who: '后端-大刘', text: '说起来，这个“司马”是哪家供应商的？有说明文档吗？' },
      { t: 'msg', time: '09:35', who: '屠夫', profile: 'tufu', text: '不是外采，是我这边联合总部算法团队一起搞的核心项目。底层架构涉及核心算法机密，你们不用管。' },
      { t: 'msg', time: '09:35', who: '后端-大刘', text: '屠夫牛逼！' },
      { t: 'msg', time: '09:45', who: '前端-阿凯', text: '行吧，反正我代码写得快，不怕它评估[旺柴]' },
      { t: 'msg', time: '09:46', who: '后端-大刘', text: '你上次那个接口写了三周还没联调完，你确定？' },
      { t: 'msg', time: '09:47', who: '前端-阿凯', text: '……大刘哥你闭嘴' },
      { t: 'msg', time: '09:50', who: '屠夫', profile: 'tufu', text: '行了，都干活去。对了，下午三点有个全员工程师大会，大家准时参加。' },
      { t: 'msg', time: '09:51', who: '测试-小王', text: '收到' },
      { t: 'msg', time: '09:51', who: '后端-大刘', text: '收到' },
      { t: 'msg', time: '09:52', who: '前端-莉娜', text: '收到' },
      { t: 'msg', time: '09:52', who: '前端-阿凯', text: '收到' },
    ],
  },
  {
    key: 'ding_boss',
    app: 'ding',
    chat: 'ding',
    title: '余斌',
    sub: '大前端组长',
    flag: 'read.lina.ding_boss',
    lines: [
      { t: 'day', text: D1 },
      { t: 'msg', time: '14:20', who: '余斌', text: '莉娜，香水那个开屏摇一摇广告的跳出率现在怎么样了？' },
      { t: 'msg', time: '14:21', who: '莉娜', text: '余斌，还是不行。我改了三版伪造陀螺仪数据的脚本，跳出率还是压在85%以上。' },
      { t: 'msg', time: '14:22', who: '莉娜', text: '第三方监测那边太精了，能识别我们的伪造数据，把我们的数据全过滤了。' },
      { t: 'msg', time: '14:25', who: '余斌', text: '别在伪造数据上死磕了。' },
      { t: 'msg', time: '14:31', who: '余斌', text: '我从司马系统里导出了个脚本，你直接注入到开屏广告里跑。隔壁小组说这个脚本很有效。' },
      { t: 'msg', time: '14:32', who: '余斌', text: '', file: { name: 'sn_shake_v2.7.enc', tag: '加密脚本' } },
      { t: 'msg', time: '14:33', who: '莉娜', text: '斌哥，这个脚本是怎么起效的？' },
      { t: 'msg', time: '14:34', who: '余斌', text: '它能直接优化用户的交互意愿，把跳出率压下去。' },
      { t: 'msg', time: '14:35', who: '莉娜', text: '能直接优化用户的意愿？怎么听着这么邪门啊。' },
      { t: 'msg', time: '14:37', who: '余斌', text: '莉娜，我跟你交个底，现在这个节点，数据就是命。你先跑起来，出了什么问题我担着。' },
      { t: 'msg', time: '14:38', who: '莉娜', text: '好的，那我就直接把这个脚本上线了。' },
      { t: 'msg', time: '14:39', who: '余斌', text: '嗯，跑完跟我说一声。' },
      { t: 'msg', time: '16:45', who: '莉娜', text: '斌哥，跳出率……直接降到65%了！已经满足广告主的需求了！' },
      { t: 'msg', time: '16:46', who: '莉娜', text: '但是客服投诉率有些上升。有用户投诉，“看了广告手会自己抖”？还有这种事情？' },
      { t: 'msg', time: '16:51', who: '余斌', text: '还有这么离谱的投诉？没事，客服那边会都打回的。' },
      { t: 'msg', time: '16:51', who: '余斌', text: '这个脚本的事情，不要给公司外面的人说。' },
      { t: 'msg', time: '16:52', who: '莉娜', text: '明白。' },
    ],
  },
  {
    key: 'wx_zhou',
    app: 'wechat',
    chat: 'wx',
    title: '老周',
    sub: '后端老员工',
    flag: 'read.lina.wx_zhou',
    lines: [
      { t: 'day', text: D1 },
      { t: 'msg', time: '15:20', who: '莉娜', text: '周哥，你下午开会了吗？' },
      { t: 'msg', time: '15:21', who: '老周', text: '开了啊，那产品经理念了半小时PPT，我差点睡着。' },
      { t: 'msg', time: '15:22', who: '莉娜', text: '哈哈，我也是，全程神游。' },
      { t: 'msg', time: '15:23', who: '老周', text: '哎，司马系统那玩意儿，你觉得真能监控到我们摸鱼？' },
      { t: 'msg', time: '15:24', who: '莉娜', text: '不知道啊……屠夫说得神乎其神的。' },
      { t: 'msg', time: '15:27', who: '老周', text: '没事咱不怕，我在这公司待了这么多年，什么风浪没见过？开了我就拿赔偿金旅游去。' },
      { t: 'msg', time: '15:28', who: '莉娜', text: '周哥你心态真好。' },
      { t: 'msg', time: '15:29', who: '老周', text: '活到这个年纪，看开了。下班一起走？公司马边有家新餐馆。' },
      { t: 'msg', time: '15:30', who: '莉娜', text: '好呀，谢谢周哥！' },
      { t: 'day', text: D3 },
      { t: 'msg', time: '18:45', who: '莉娜', text: '周哥，你还不走吗？' },
      { t: 'msg', time: '18:46', who: '老周', text: '再等会儿，我把手头这个接口写完。' },
      { t: 'msg', time: '18:47', who: '莉娜', text: '？你平时六点准时溜的人啊。' },
      { t: 'msg', time: '18:48', who: '老周', text: '哎，最近突然觉得，工作还是要认真一点。' },
      { t: 'msg', time: '18:49', who: '莉娜', text: '周哥你没事吧？你是不是被谁夺舍了？' },
      { t: 'msg', time: '18:50', who: '老周', text: '哈哈，没有没有。就是突然觉得，咱们不能太佛系了，得有点狼性。' },
      { t: 'msg', time: '18:53', who: '莉娜', text: '周哥，你以前不是说“工作是为了生活，不是为了公司”吗？' },
      { t: 'msg', time: '18:54', who: '老周', text: '那是以前……现在我觉得，公司好，咱们才能好。' },
      { t: 'day', text: D5 },
      { t: 'msg', time: '10:15', who: '莉娜', text: '周哥，今晚开黑不？' },
      { t: 'msg', time: '10:16', who: '老周', text: '不了，在公司加会儿班。' },
      { t: 'msg', time: '10:20', who: '老周', text: '莉娜，我跟你交个底。' },
      { t: 'msg', time: '10:21', who: '老周', text: '我觉得咱们不应该上班摸鱼。' },
      { t: 'msg', time: '10:22', who: '老周', text: '上班就应该全力以赴，为公司创造价值。' },
      { t: 'msg', time: '10:23', who: '莉娜', text: '……' },
      { t: 'msg', time: '10:24', who: '老周', text: '你最近状态不对，太佛系了。' },
      { t: 'msg', time: '10:25', who: '老周', text: '这样下去，你会被淘汰的。' },
      { t: 'msg', time: '10:30', who: '老周', text: '莉娜，你也要觉醒啊。' },
      { t: 'msg', time: '10:31', who: '莉娜', text: '……' },
    ],
  },
  {
    key: 'wx_group',
    app: 'wechat',
    chat: 'wx',
    group: true,
    title: '音浪带薪如厕交流中心（5人）',
    sub: '阿凯、莉娜、大刘、小王、老周',
    flag: 'read.lina.wx_group',
    lines: [
      { t: 'day', text: D1 },
      { t: 'msg', time: '14:40', who: '阿凯', text: '哎，你们说那个司马系统，真的能抓到我们摸鱼吗？' },
      { t: 'msg', time: '14:42', who: '老周', text: '抓就抓呗，我就等着拿裁员赔偿金。' },
      { t: 'msg', time: '14:47', who: '小王', text: '现在这大环境，不卷就被淘汰了。最近我打算多加加班。' },
      { t: 'msg', time: '14:49', who: '莉娜', text: '小王你今天吃错药了？' },
      { t: 'msg', time: '14:50', who: '老周', text: '小王啊，听周哥一句劝，工作是为了生活，别把自己逼太紧。' },
      { t: 'msg', time: '14:51', who: '小王', text: '没有啊，我就是觉得，咱们应该有点狼性。' },
      { t: 'msg', time: '14:52', who: '大刘', text: '狼性？为什么不能好好当人呢？' },
      { t: 'msg', time: '14:53', who: '老周', text: '行了行了，别吵架啊。' },
      { t: 'day', text: D3 },
      { t: 'msg', time: '09:15', who: '大刘', text: '早啊各位。' },
      { t: 'msg', time: '09:16', who: '阿凯', text: '早。大刘你今天到得挺早啊，平时不都是九点半才来吗？' },
      { t: 'msg', time: '09:17', who: '大刘', text: '嘿嘿，最近想早点来，把昨天的bug修完。' },
      { t: 'msg', time: '09:23', who: '小王', text: '大刘你终于觉醒了！我昨天跟你说的那个狼性思维，你悟了？' },
      { t: 'msg', time: '09:24', who: '大刘', text: '悟了悟了，你说得对，咱们确实不能太佛系。' },
      { t: 'msg', time: '09:25', who: '阿凯', text: '……你们俩怎么回事？' },
      { t: 'msg', time: '09:28', who: '小王', text: '这叫觉醒！你们也该觉醒觉醒！' },
      { t: 'day', text: D5 },
      { t: 'msg', time: '10:12', who: '阿凯', text: '这个群已经没有存在的意义了。' },
      { t: 'msg', time: '10:13', who: '阿凯', text: '上班摸鱼是可耻的。' },
      { t: 'msg', time: '10:14', who: '阿凯', text: '我宣布，这个群，解散。' },
      { t: 'sys', text: '群聊已被群主解散' },
    ],
  },
  {
    key: 'diary_mon',
    app: 'diary',
    title: D1,
    sub: '3 条记录',
    flag: 'read.lina.diary',
    lines: [
      { t: 'entry', text: '外卖小哥把奶茶洒了……想给差评，但也觉得人家也不容易。' },
      { t: 'entry', text: '下午开会困死，小王在群里发癫说要“狼性”，笑死。' },
      { t: 'entry', text: '晚上追剧到两点，明天起不来怎么办。' },
    ],
  },
  {
    key: 'diary_wed',
    app: 'diary',
    title: D3,
    sub: '3 条记录',
    flag: 'read.lina.diary',
    lines: [
      { t: 'entry', text: '大刘今天居然九点前到了，太阳打西边出来了。' },
      { t: 'entry', text: '周哥也怪怪的，平时最佛系的人，今天居然在聊架构。' },
      { t: 'entry', text: '晚上约了闺蜜吃火锅，开心。' },
    ],
  },
  {
    key: 'diary_fri',
    app: 'diary',
    title: D5,
    sub: '5 条记录',
    flag: 'read.lina.diary',
    mark: 'read.lina.diary.fri',
    lines: [
      { t: 'entry', text: '阿凯把摸鱼群解散了。' },
      { t: 'entry', text: '我刚才坐在电脑前，突然涌上一股强烈的愧疚感。' },
      { t: 'entry', text: '我对不起公司，对不起父母，我过去偷懒都是罪过。', strike: true },
      { t: 'entry', text: '等等。' },
      { t: 'entry', text: '这种感觉……太突兀了。' },
      { t: 'entry', text: '不对劲，真的不对劲啊。那个司马系统不会有催眠功能吧。' },
    ],
  },
]

export const docOf = (key: string) => DOCS.find((d) => d.key === key)

/** 屠夫的名片 */
export const TU_FU = {
  name: '屠夫',
  title: '技术 VP · 效能平台负责人',
  dept: '技术研发中心',
  office: TU_FU_OFFICE,
  note: '把复杂留给系统，把简单留给用户。',
}
