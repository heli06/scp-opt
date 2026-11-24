/**
 * 大肥鱼的逐步指引：按剧本指令位置 + 当前界面给。
 * 简单步骤只留一条，复杂的最多三条。
 */
const TABLE: { at: number; tips: string[] }[] = [
  { at: 25, tips: ['点一下屏幕，字幕会一行行出来。'] },
  { at: 26, tips: ['点桌面上的 SCP-Link。'] },
  { at: 27, tips: ['点最上面 Sylvia 那条会话。'] },
  { at: 29, tips: ['她说完就轮到你，点下面的按钮说话。'] },
  { at: 36, tips: ['点下面任意一句就行，她会接下去。'] },
  { at: 41, tips: ['点「安装」。'] },
  { at: 42, tips: ['等她装完，不用点。'] },
  { at: 43, tips: ['点下面的按钮接着聊。'] },
  { at: 47, tips: ['点开 SCP-Link，切到「任务」。'] },
  { at: 48, tips: ['点列表里那条「茶水间烫伤事故」。', '就是「任务」页唯一的那一条。'] },
  {
    at: 51,
    tips: [
      '通讯里已经有人了，点进去就能审。',
      '加了一个就能审一个，不用等两个都加。',
      '回「通讯」页，点 D-8832 或 D-9104 任意一个。',
    ],
  },
  { at: 53, tips: ['两段都审完了，Sylvia 在等你。', '切到「通讯」，点 Sylvia。'] },
  { at: 56, tips: ['选一个定性。', '想清楚再点，选错了会出事。'] },
  { at: 58, tips: ['想一想休谟曲线掉下去的那一秒，谁在做什么。'] },
  { at: 60, tips: ['把你的推理说完。'] },
  { at: 63, tips: ['问她模因是什么。'] },
  {
    at: 69,
    tips: ['去 OA 填申请，三栏都要选。', '关联任务选「音浪摇一摇广告异常调查」。'],
  },
  { at: 71, tips: ['申请被驳回了，回去找 Sylvia。'] },
  { at: 89, tips: ['OA 里申请模因疫苗，看完那张图。'] },
  { at: 91, tips: ['去应用商店下载音浪。'] },
  { at: 94, tips: ['打开音浪，看看那个开屏广告。'] },
  { at: 97, tips: ['回去把结果告诉 Sylvia。'] },
]

/** 报告详情打开时的专属提示，覆盖同位置的通用提示 */
const TASK_DETAIL: Record<number, string[]> = {
  48: ['报告里有两个蓝色的编号，点一下就能加进通讯。', 'D-8832 或 D-9104，点任意一个就行。'],
}

export function hintsAt(cursor: number, taskOpen = false): string[] {
  if (taskOpen) {
    for (let i = cursor; i >= 44; i--) {
      const t = TASK_DETAIL[i]
      if (t) return t
    }
  }

  let found: string[] | null = null
  for (const h of TABLE) {
    if (h.at <= cursor) found = h.tips
    else break
  }
  return found ?? ['我还没什么可说的，先跟着剧情走吧～']
}
