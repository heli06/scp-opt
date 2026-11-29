import type { Flags } from '../core/types'

export type SubStep =
  | { who: string; text: string }
  | { options: { label: string; reply?: string; goto?: string }[] }
  | { label: string }
  | { jump: string }

/** 两段审讯各自独立，顺序随意，互不影响 */
export const INTERROGATIONS: Record<string, SubStep[]> = {
  d8832: [
    {
      options: [
        {
          label: 'D-8832，我是调查员李原。关于茶水间的事，你具体说说当时什么情况。',
          reply: 'D-8832，我是调查员李原。关于茶水间的事，你具体说说当时什么情况。',
        },
      ],
    },
    { who: 'd8832', text: '领导，我真不是故意的！我当时就是……手抽了一下。' },
    { options: [{ label: '怎么个抽法？', reply: '怎么个抽法？' }] },
    { who: 'd8832', text: '就……我当时在饮水机接水。那个饮水机出水太慢了，我就想顺便听听歌。' },
    {
      who: 'd8832',
      text: '我是想听林晚秋的歌！您知道吗，就那个唱《雨巷》的林晚秋？「音浪」上只有她有无损音质……',
    },
    { options: [{ label: '停停停说重点。你是说音浪对吧。', reply: '停停停说重点。你是说音浪对吧。' }] },
    { who: 'd8832', text: '对对，我就点开了音浪。然后我的手就突然抽了一下。' },
    {
      options: [
        {
          label: '是刚打开的时候就抽了，还是你开始听歌的时候抽了？',
          reply: '是刚打开的时候就抽了，还是你开始听歌的时候抽了？',
        },
      ],
    },
    { who: 'd8832', text: '还没进页面呢，就抽了。就页面还是那个开屏摇一摇广告。' },
    { options: [{ label: '摇一摇广告？', reply: '摇一摇广告？' }] },
    {
      who: 'd8832',
      text: '那个广告特烦人，很灵敏，所以我每次打开都很小心，尽量不动。结果那时候不知道怎么回事，手自己就抽了……我真的不是故意的啊领导！',
    },
    { options: [{ label: '知道了。审讯结束，有空再通知你。', reply: '知道了。审讯结束，有空再通知你。' }] },
  ],

  d9104: [
    {
      options: [
        {
          label: 'D-9104，我是调查员李原。你的伤处理了吗？',
          reply: 'D-9104，我是调查员李原。你的伤处理了吗？',
        },
      ],
    },
    { who: 'd9104', text: '嘶……医生给抹了点药膏，死不了。领导，您是要问老八那孙子吧？' },
    { options: [{ label: '你们平时关系怎么样？', reply: '你们平时关系怎么样？' }] },
    { who: 'd9104', text: '就那样呗，都在这里工作，低头不见抬头见。' },
    { options: [{ label: '没有矛盾吗？', reply: '没有矛盾吗？' }] },
    { who: 'd9104', text: '没，没有……' },

    // 分支：逼问 / 顺着问
    {
      options: [
        { label: '你在试图隐瞒什么。', reply: '你在试图隐瞒什么。', goto: 'press' },
        { label: '没有矛盾是吧。', reply: '没有矛盾是吧。', goto: 'ease' },
      ],
    },
    { label: 'press' },
    { who: 'd9104', text: '就上礼拜他买的一包烤肠，被我摸了一根……他不会因为这个记我仇吧？' },
    { jump: 'join' },
    { label: 'ease' },
    { who: 'd9104', text: '对，对，对。' },
    { label: 'join' },

    { options: [{ label: '你觉得他是故意烫伤你的吗？', reply: '你觉得他是故意烫伤你的吗？' }] },
    {
      who: 'd9104',
      text: '你要说是吧，我觉得他不像那种人啊。你要说不是吧，当时离得那么远，水也能泼过来……哎我也想不清楚了。',
    },
    { options: [{ label: '你看到他手机屏幕上的内容了吗？', reply: '你看到他手机屏幕上的内容了吗？' }] },
    { who: 'd9104', text: '没看清，我很尊重别人隐私的。' },
    { options: [{ label: '关于D-8832，你还有什么想说的？', reply: '关于D-8832，你还有什么想说的？' }] },
    {
      who: 'd9104',
      text: '嗯……他爱听那个什么晚秋的歌。那娘们儿唱歌要死要活的，我就不爱听。老八晚上熄灯了就戴个耳机在那哼哼，跟个傻子似的。',
    },
    { options: [{ label: '审讯结束。有情况再通知你。', reply: '审讯结束。有情况再通知你。' }] },
  ],
}

const LABELS: Record<string, Record<string, number>> = {}
for (const [id, steps] of Object.entries(INTERROGATIONS)) {
  const map: Record<string, number> = {}
  steps.forEach((s, i) => {
    if ('label' in s) map[s.label] = i
  })
  LABELS[id] = map
}

/** 跳过标签与跳转，算出真正该停的那一步 */
function land(steps: SubStep[], from: number, map: Record<string, number>): number {
  let i = from
  let guard = 0
  while (i < steps.length && guard++ < 200) {
    const s = steps[i]
    if ('label' in s) {
      i += 1
      continue
    }
    if ('jump' in s) {
      const to = map[s.jump]
      i = to === undefined ? i + 1 : to
      continue
    }
    break
  }
  return i
}

export interface SubState {
  steps: SubStep[]
  cur: number
  done: boolean
  /** answered = 玩家刚说完，对面还没开口 */
  kind: 'chat' | 'options' | 'answered' | 'done'
  step?: SubStep
  /** 下一步要出现的那句话，用来决定「正在输入」停多久 */
  nextText?: string
}

function pathOf(thread: string, flags: Flags): number[] {
  const raw = flags[`sub.${thread}.path`]
  if (typeof raw !== 'string' || !raw) return []
  return raw
    .split(',')
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n))
}

export function subState(thread: string, flags: Flags): SubState | null {
  const steps = INTERROGATIONS[thread]
  if (!steps) return null
  const path = pathOf(thread, flags)
  const cur = path.length ? path[path.length - 1] : land(steps, 0, LABELS[thread])
  if (cur >= steps.length) return { steps, cur, done: true, kind: 'done' }

  const step = steps[cur]
  const textOf = (idx: number) => {
    const s = steps[idx]
    return s && 'text' in s ? s.text : ''
  }

  if ('options' in step) {
    const pick = flags[`sub.${thread}.pick.${cur}`]
    const picked = typeof pick === 'number'
    const next = picked ? nextOf(thread, cur, step.options[pick]?.goto) : cur
    return {
      steps,
      cur,
      done: false,
      kind: picked ? 'answered' : 'options',
      step,
      nextText: picked ? textOf(next) : '',
    }
  }

  return { steps, cur, done: false, kind: 'chat', step, nextText: textOf(nextOf(thread, cur)) }
}

type Line = { who: string; text: string; file?: { name: string; size: string; tag?: string }; fail?: boolean }

/** 按走过的路径重放，得到这个会话的完整记录 */
export function replaySub(thread: string, flags: Flags): Line[] {
  const steps = INTERROGATIONS[thread]
  if (!steps) return []
  const out: Line[] = []
  for (const i of pathOf(thread, flags)) {
    const s = steps[i]
    if (!s) continue
    if ('text' in s) {
      out.push({ who: s.who, text: s.text })
      continue
    }
    if ('options' in s) {
      const pick = flags[`sub.${thread}.pick.${i}`]
      if (typeof pick === 'number') {
        const opt = s.options[pick]
        if (opt?.reply) out.push({ who: 'me', text: opt.reply })
      }
    }
  }
  return out
}

/** 下一步该停在哪：对话就往后走一格，选项交给 goto */
export function nextOf(thread: string, from: number, goto?: string): number {
  const steps = INTERROGATIONS[thread]
  const map = LABELS[thread] ?? {}
  if (!steps) return from
  if (goto) {
    const to = map[goto]
    if (to !== undefined) return land(steps, to, map)
  }
  return land(steps, from + 1, map)
}

export function appendPath(flags: Flags, thread: string, idx: number): Flags {
  const path = pathOf(thread, flags)
  return { ...flags, [`sub.${thread}.path`]: [...path, idx].join(',') }
}

/** 把「当前停的这一步」也写进路径，否则重放时会漏掉这一步 */
export function walkTo(flags: Flags, thread: string, idx: number): Flags {
  const path = pathOf(thread, flags)
  if (path[path.length - 1] === idx) return flags
  return { ...flags, [`sub.${thread}.path`]: [...path, idx].join(',') }
}

export function pathOfThread(thread: string, flags: Flags): number[] {
  return pathOf(thread, flags)
}
