import type { Flags } from '../core/types'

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
