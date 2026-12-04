import type { Flags } from '../core/types'
import { SCRIPT } from '../core/script'

/** 用「剧情标记」而不是写死的下标，脚本增删行也不会错位 */
function markAt(key: string): number {
  const i = SCRIPT.findIndex((s) => s.t === 'mark' && s.key === key)
  return i < 0 ? Number.POSITIVE_INFINITY : i
}
const CH05 = markAt('cp.ch05.start')
const CH06 = markAt('cp.ch06.mail')
const CH07 = markAt('cp.ch07.start')

/**
 * 大肥鱼的指引：看「玩家已经做完了什么」，不看剧情走到第几条。
 * 这样玩家回头翻记录、跳来跳去，她说的都是当下真正该做的事。
 */
export function hintsAt(cursor: number, flags: Flags): string[] {
  const stage = String(flags['stage'] ?? 'intro')

  if (cursor < 25) return ['跟着剧情走，点一下屏幕继续。']

  const addD8 = flags['ch02.added.d8832'] === true
  const addD9 = flags['ch02.added.d9104'] === true
  const doneD8 = flags['ch02.done.d8832'] === true
  const doneD9 = flags['ch02.done.d9104'] === true

  if (stage === 'intro') {
    return ['Sylvia 在「通讯」里等你，点最上面那条会话。', '她说完了就轮到你，点下面的按钮回话。']
  }

  if (stage === 'install') {
    return ['Sylvia 发了个安装包，点下面的「安装」。', '装好我会出现在桌面上～']
  }

  if (stage === 'brief' || stage === 'add') {
    const needAdd = [!addD8, !addD9].filter(Boolean).length
    const needDo = [!doneD8, !doneD9].filter(Boolean).length

    if (needDo === 2 && needAdd === 2) {
      return [
        '去「任务」看简报，报告里有两个蓝色编号。',
        '点编号就能加进通讯，加一个就能审一个。',
        '也可以在通讯页顶部的搜索框里输 8832 或 9104。',
      ]
    }
    if (needAdd > 0) {
      const who = !addD8 ? 'D-8832' : 'D-9104'
      return [`还有 ${who} 没加进通讯。`, '点报告里的编号，或者去通讯页搜编号。']
    }
    if (needDo === 2) {
      return ['两个人都加好了，去「通讯」点他们的会话。', '点进去按「发起审讯」就行。']
    }
    if (needDo === 1) {
      const who = !doneD8 ? 'D-8832' : 'D-9104'
      return [`还剩 ${who} 没审。`, `回「通讯」页点 ${who} 的会话，接着问完。`]
    }
    return ['两段都审完了，Sylvia 马上会来找你。']
  }

  // 第五幕：早上收尾 → 夜里行动 → 数据中心（这一段原来没有分支，提示会一直停在 9 楼）
  if (cursor >= CH05 && cursor < CH06) {
    if (flags['ch05.ask.sylvia'] === true) {
      return ['去「通讯」找 Sylvia，把昨天的事说清楚。', '她知道了才好安排下一步。']
    }
    if (flags['wx.team'] !== true) {
      return ['莉娜还在等你解释。看手机，回她的话。']
    }
    return ['今晚要进数据中心，跟着兔兔的安排走。', '该动手的时候，界面里会告诉我。']
  }

  // 第七幕：先看通知里的两份文件，再回微信；点完「知道了」就是自由探索
  if (cursor >= CH07) {
    if (flags['pet.said.after'] === true) {
      return [`${__GAME_WORD__}结束了，随便逛逛吧。`, 'SCP-Link 的通知里还能翻到通报和 SCP 文档。']
    }
    if (flags['after.done'] === true) {
      return ['点一下大肥鱼的「知道了」，然后就自由了。']
    }
    if (flags['read.after.notice'] !== true || flags['read.after.doc'] !== true) {
      return ['SCP-Link 的通知里有新通报和一份 SCP 文档。', '两份都点开看看。']
    }
    if (flags['after.lina'] !== true) {
      return ['莉娜在微信里找你。']
    }
    return ['兔兔还有话要说。']
  }

  // 第六幕：看邮件 → 推理 → 汇报（发不出去）→ MCD 邮件 → 密钥 → 稳定锚
  if (cursor >= CH06) {
    if (flags['task.mail'] !== true) {
      return ['兔兔在通讯里等你。', '先看看她发来的消息。']
    }
    if (flags['read.mail.all'] !== true) {
      return ['任务简报里有爬虫抓的邮件。', '全看完才能开始推理。']
    }
    if (flags['reason.mail.done'] !== true) {
      return ['邮件看完了，去任务里做推理。']
    }
    if (flags['mail.pro.read'] !== true) {
      return ['推理完了，爬虫又抓到一封新邮件。', '回任务简报看看。']
    }
    if (flags['mail.report'] !== true) {
      return ['斯丹康普是基金会的伪装公司。', '赶紧给 Sylvia 汇报。']
    }
    if (flags['mail.mcd'] !== true) {
      return ['消息好像没发出去……', '先别急，看看手机还有什么动静。']
    }
    if (flags['mail.refuse'] !== true) {
      return ['收件箱里有一封 MCD 发来的邮件。', '看完再决定怎么回。']
    }
    if (flags['skill.pending'] === true && flags['skill.installed'] !== true) {
      return ['回微信，把兔兔发的 skill 包装上。', '装完大肥鱼才能恢复 SCP-Link 权限。']
    }
    if (flags['key.got'] !== true) {
      return ['去会议室找站点主管，要稳定锚的临时密钥。']
    }
    return ['去稳定锚大厅，刷卡重启。']
  }

  // 第四幕：钓鱼取证 → 夜探
  if (stage === 'infil' || flags['oa.phish.available'] === true) {
    if (flags['oa.phish.done'] !== true) {
      return [
        '这次得用非常规手段。去 OA 申请「钓鱼攻击工具」。',
        '伪造类型要按莉娜的喜好挑——先翻翻你和她的聊天记录。',
      ]
    }
    if (flags['phish.sent.ok'] !== true) {
      return ['链接在剪贴板里了。打开微信，发给莉娜。', '发之前先确认类型选对了，选错她不会点。']
    }
    if (flags['read.lina.all'] !== true) {
      return ['桌面上多了「莉娜的手机」。', '钉钉、微信、日记都看完，别忘了点一下屠夫的头像。']
    }
    if (flags['reason.yinlang.done'] !== true) {
      return ['去「任务」列表，点音浪那条右边的「推理」。']
    }
    if (flags['oa.team.rejected'] !== true) {
      return ['把结论告诉 Sylvia。']
    }
    if (flags['sms.permit'] !== true) {
      return ['等她把现场的安排发给你。']
    }
    if (flags['oa.hypno.done'] !== true) {
      return ['夜里进不去，去 OA 申请「远程精神催眠 + 同步模因」。']
    }
    return ['9 楼走廊有保安巡逻。', '等他走远，或者从他背后绕过去。']
  }

  if (stage === 'verdict' && flags['oa.rejected'] === true) {
    return ['OA 把你打回来了。', '去「通讯」里找 Sylvia 商量下一步。']
  }

  if (stage === 'verdict' || stage === 'track') {
    if (stage === 'track') return ['去 OA 填一张测试申请。', '三栏都要选，关联任务选音浪那条。']
    return ['Sylvia 在问你话，照着你想的说。', '拿不准的话，就去看看休谟曲线掉下去的那一秒。']
  }

  if (stage === 'vax') {
    if (flags['oa.vax.done'] !== true) {
      return ['去 OA 申请模因疫苗，看完那张图就算接种了。']
    }
    if (flags['app.yinlang'] !== true) {
      return ['去桌面上的「应用商店」下载音浪。']
    }
    return ['打开音浪，看看那个开屏广告。']
  }

  if (stage === 'after') {
    return ['回去把结果告诉 Sylvia。']
  }

  return ['跟着剧情走吧，有事就点我。']
}
