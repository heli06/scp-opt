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
  /** 需要加粗的段落下标 */
  bold?: number[]
  attachments?: MailAttachment[]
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
    bold: [5],
    body: [
      '李原 先生：',
      '经评估委员会审议，你已被纳入SCP基金会人员编制。',
      '你的初始权限配置如下：\n安全许可等级：2级（受限）\n人员编级：C级',
      '请于 今日 14:00 前 抵达以下地址完成报到手续：\nSCP基金会 · 杭州分站\n杭州市西湖区 栖霞岭路 117号',
      '你的对外身份为「斯丹康普企业咨询有限公司」（Standard Compliance Protocols Solutions）合规顾问；工牌与名片将在报到时发放。',
      '从今往后，我们将一起收容不可解释之物，守护可解释的世界。',
      '另：附件为基金会内部通讯工具 SCP-Link 的安装包。请在报到前完成安装。该工具为你日后接收任务指令的唯一渠道。\n本邮件将在你下载附件后自动销毁。',
    ],
    attachments: [{ name: 'SCP-Link_v3.7.1', size: '42.3 MB', downloadable: true }],
  },
  {
    id: 'card',
    from: '华商银行信用卡中心',
    address: 'creditcard@huashang-bank.com',
    subject: '【逾期提醒】您的信用卡账单已逾期 3 天',
    time: '今天 07:15',
    preview: '应还金额 8,642.00 元，最低还款额 864.20 元，请尽快处理。',
    body: [
      '尊敬的 李原 先生：',
      '您尾号 4471 的信用卡本期账单已逾期 3 天。',
      '本期应还金额：8,642.00 元\n最低还款额：864.20 元\n到期还款日：本月 20 日\n当前已产生利息：31.28 元',
      '逾期记录将按规定报送征信系统。如已还款，请忽略本邮件。',
      '华商银行信用卡中心',
    ],
  },
  {
    id: 'jobs',
    from: '直聘网',
    address: 'noreply@zhipin-mail.com',
    subject: '为你推荐 5 个匹配职位（杭州）',
    time: '昨天 21:40',
    preview: '销售专员 4-8K · 房产经纪人 5-12K · 电话销售 3-6K',
    body: [
      '李原，你好：',
      '根据你的简历，我们为你推荐以下职位：',
      '· 销售专员｜某建材公司｜4-8K（无责底薪 3000 + 提成）｜杭州·余杭\n· 房产经纪人｜某连锁中介｜5-12K（前三个月保底）｜杭州·拱墅\n· 电话销售｜某教育机构｜3-6K｜杭州·西湖',
      '以上岗位均接受无经验，入职即缴五险。点击下方按钮直接与企业沟通。',
      '— 直聘网 求职助手',
    ],
  },
  {
    id: 'headhunter',
    from: '诚猎咨询 · 顾问 周衡',
    address: 'zhouheng@chenglie-hr.com',
    subject: '安全总监助理｜上市建筑集团｜20-25K·14薪',
    time: '昨天 16:02',
    preview: '集团总部编制，直接向安全总监汇报，配车，本周内定人。',
    body: [
      '李原，你好：',
      '有个机会觉得挺合适你。',
      '客户是省内一家上市建筑集团，总部编制，安全总监助理岗。直接向集团安全总监汇报，参与重点项目的安全体系搭建，配车、通讯补贴，14 薪，薪资能谈到 20-25K。',
      '他们的要求是：能长期跟项目现场，对项目安全生产负第一责任，抗压能力强，能适应阶段性高强度节奏。有调查或应急处置背景的优先。',
      '集团这边比较急，本周内定人。合同三年，入职有岗前培训，培训费按服务期分摊。',
      '感兴趣的话，今天下午可以安排一轮面谈。',
      '诚猎咨询 · 周衡',
    ],
  },
]
