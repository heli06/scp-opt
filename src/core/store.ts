import { create } from 'zustand'
import { SCRIPT } from './script'
import { loadSave, persistNow } from './save'
import { SYS_NOTICES } from '../data/sys'
import { THREADS } from '../data/link'
import { scale, chatPause, getTextSpeed, setTextSpeed } from './speed'
import { minuteOf } from './chatTime'
import { blankCount, caseOf } from '../data/reasoning'
import { firstWrong, slotsOf, wrongCount } from './reason'
import { INTERROGATIONS, appendPath, nextOf, replaySub, subState, walkTo } from '../data/interrogation'
import {
  SAVE_VERSION,
  type ChoiceOption,
  type CinematicStyle,
  type FlagValue,
  type Flags,
  type LinkTab,
  type MapEvent,
  type SceneId,
  type Step,
} from './types'

export interface ChatLine {
  who: string
  text: string
  /** 这条消息在剧情里的时间；由当前 phone 指令的 at 推出来 */
  at?: string
  file?: { name: string; size: string; tag?: string }
  /** 这条消息没能发出去（剧情用：信号被切断） */
  fail?: boolean
}

/** 标签表：剧情跳转靠它定位 */
const LABELS: Record<string, number> = {}
SCRIPT.forEach((s, i) => {
  if (s.t === 'label') LABELS[s.id] = i
})

export type ChatLogs = Record<string, ChatLine[]>

interface View {
  scene: SceneId
  cinematic: { lines: string[]; sub?: string; style?: CinematicStyle } | null
  ending: { title: string; lines: string[]; bad?: boolean } | null
  hint: string | null
  map: { sceneId: string; spawn: string } | null
  minigame: { kind: 'drone' | 'finale'; hint?: string } | null
  bubble: { text: string; comm: boolean; narr: boolean; who?: string; at?: { x: number; y: number } } | null
  waiting: { event: MapEvent; zone?: string; thread?: string } | null
  phoneApp: string | null
  phoneAt: string | null
  linkTab: LinkTab
  linkForm: string | null
  thread: string | null
  logs: ChatLogs
  choice: { prompt?: string; options: ChoiceOption[] } | null
  installing: boolean
  installKind: 'pet' | 'skill'
  waitingFlag: string | null
}

const EMPTY: View = {
  scene: 'boot',
  cinematic: null,
  ending: null,
  hint: null,
  map: null,
  minigame: null,
  bubble: null,
  waiting: null,
  phoneApp: null,
  phoneAt: null,
  linkTab: 'chat',
  linkForm: null,
  thread: null,
  logs: {},
  choice: null,
  installing: false,
  installKind: 'pet',
  waitingFlag: null,
}

const END_VIEW: View = { ...EMPTY, scene: 'end', ending: { title: '演示结束', lines: [] } }

function viewOf(step: Step): View {
  switch (step.t) {
    case 'cinematic': {
      const lines = step.lines && step.lines.length ? step.lines : step.text ? [step.text] : []
      return { ...EMPTY, scene: 'cinematic', cinematic: { lines, sub: step.sub, style: step.style } }
    }
    case 'phone':
      return {
        ...EMPTY,
        scene: 'phone',
        hint: step.hint ?? null,
        phoneApp: step.app ?? null,
        phoneAt: step.at ?? null,
        linkTab: step.tab ?? 'chat',
        linkForm: step.form ?? null,
        thread: step.thread ?? null,
      }
    case 'map':
      return { ...EMPTY, scene: 'map', map: { sceneId: step.scene, spawn: step.spawn } }
    case 'minigame':
      return { ...EMPTY, scene: 'minigame', minigame: { kind: step.kind, hint: step.hint } }
    case 'takeover':
      return { ...EMPTY, scene: 'takeover' }
    case 'badend':
      return {
        ...EMPTY,
        scene: 'end',
        ending: { title: step.title ?? '记忆清除', lines: step.lines ?? [], bad: true },
      }
    case 'end':
      return { ...EMPTY, scene: 'end', ending: { title: step.title, lines: step.lines ?? [] } }
    default:
      return END_VIEW
  }
}

/** 最近一条 phone 指令所决定的手机画面 */
function phoneBase(idx: number): View {
  // 往回找最近的一条 phone 决定「哪个应用、哪个页签」；
  // 会话则看「离这一步最近的一次声明」——它可能写在选项上，也可能写在 push 上。
  let thread: string | null = null
  for (let i = idx; i >= 0; i--) {
    const s = SCRIPT[i]
    if (!s) continue
    if (thread === null && 'thread' in s && typeof s.thread === 'string') thread = s.thread
    if (s.t === 'phone') {
      const v = viewOf(s)
      return { ...v, thread: v.thread ?? thread }
    }
  }
  return { ...EMPTY, scene: 'phone', thread }
}

/** 按会话重放脚本，重建每个会话的历史（含玩家选过的台词） */
export function collectLogs(idx: number, flags: Flags): ChatLogs {
  const logs: ChatLogs = {}
  let current: string | null = null
  let day = ''
  let min = 0
  let clock = false
  const pad = (n: number) => String(n).padStart(2, '0')
  const push = (line: ChatLine) => {
    if (!current) return
    if (!logs[current]) logs[current] = []
    if (clock) {
      const h = Math.floor(min / 60) % 24
      const m = Math.floor(min % 60)
      logs[current].push({ ...line, at: `${day} ${pad(h)}:${pad(m)}` })
      min += 0.5
      return
    }
    logs[current].push(line)
  }
  // 按「真正走过的路径」重放，而不是按索引从头扫到尾。
  // 否则跳过一段剧情后，那段里的对话仍会被算进历史（坏结局前的嘲讽就踩过这个坑）。
  let i = 0
  let guard = 0
  while (i <= idx && i < SCRIPT.length && guard++ < 5000) {
    const s = SCRIPT[i]
    if (!s) break

    if (s.t === 'phone') {
      current = s.thread ?? null
      if (s.at) {
        day = s.at.replace(/\s*\d{1,2}:\d{2}.*$/, '').trim()
        min = minuteOf(s.at)
        clock = true
      } else {
        clock = false
      }
      i += 1
      continue
    }
    if (s.t === 'push') {
      current = s.thread
      if (s.at) {
        day = s.at.replace(/\s*\d{1,2}:\d{2}.*$/, '').trim()
        min = minuteOf(s.at)
        clock = true
      }
      i += 1
      continue
    }

    if (s.t === 'chat') {
      push({ who: s.who, text: s.text })
      i += 1
      continue
    }
    if (s.t === 'recall') {
      const target = s.thread ?? current
      const list = target ? logs[target] : undefined
      if (list) {
        if (s.kind === 'meme') {
          // 销毁模因图：每张图的原位置换成一条灰色撤回提示
          for (let j = 0; j < list.length; j++) {
            if (/^［模因图 #[12]］$/.test(list[j].text)) {
              list[j] = { who: 'recall', text: '你撤回了一条消息' }
            }
          }
        } else if (list.length) {
          list.pop()
          list.push({ who: 'recall', text: 'Sylvia 撤回了一条消息' })
        }
      }
      i += 1
      continue
    }
    if (s.t === 'file') {
      push({ who: s.who, text: '', file: { name: s.name, size: s.size, tag: s.tag } })
      i += 1
      continue
    }
    if (s.t === 'choice') {
      // 选项写明了属于哪个会话，玩家这句话就记到那个会话里
      if (s.thread) current = s.thread
      const pick = flags[`pick.${i}`]
      if (typeof pick === 'number') {
        const opt = s.options[pick]
        if (opt?.reply) push({ who: 'me', text: opt.reply, fail: opt.fail === true })
        // 选过的分支按跳转走，没走到的分支不进历史
        const to = opt?.goto ? LABELS[opt.goto] : undefined
        if (to !== undefined) {
          i = to
          continue
        }
      }
      i += 1
      continue
    }
    if (s.t === 'jump') {
      const to = LABELS[s.to]
      i = to === undefined ? i + 1 : to
      continue
    }

    i += 1
  }
  return logs
}

function viewForIndex(idx: number, flags: Flags): View {
  return { ...baseView(idx), logs: collectLogs(idx, flags), choice: choiceOf(idx, flags) }
}

/** 停在投递步骤上时，重新挂上计时器（读档、跳转用） */
function pushOf(idx: number): { thread: string; delay: number } | null {
  const s = SCRIPT[idx]
  if (!s || s.t !== 'push') return null
  return { thread: s.thread, delay: s.delay ?? 2000 }
}

/** 选项是否还等着玩家点：点过就不再显示 */
function choiceOf(idx: number, flags: Flags): View['choice'] {
  const s = SCRIPT[idx]
  if (!s || s.t !== 'choice') return null
  if (typeof flags[`pick.${idx}`] === 'number') return null
  return { prompt: s.prompt, options: s.options }
}

function baseView(idx: number): View {
  const step = SCRIPT[idx]
  if (!step) return END_VIEW

  if (
    step.t === 'chat' ||
    step.t === 'choice' ||
    step.t === 'install' ||
    step.t === 'waitFlag' ||
    step.t === 'push' ||
    step.t === 'file'
  ) {
    const base = phoneBase(idx)
    return {
      ...base,
      logs: collectLogs(idx, {}),
      // 技能包要玩家自己在聊天里点「安装」，不自动开始
      installing: step.t === 'install' && (step.kind ?? 'pet') !== 'skill',
      installKind: step.t === 'install' ? step.kind ?? 'pet' : 'pet',
      waitingFlag: step.t === 'waitFlag' ? step.key : null,
      waiting: null,
    }
  }

  if (step.t === 'bubble' || step.t === 'wait') {
    let base: View | null = null
    for (let i = idx; i >= 0; i--) {
      const s = SCRIPT[i]
      if (s && s.t === 'map') {
        base = { ...EMPTY, scene: 'map', map: { sceneId: s.scene, spawn: s.spawn } }
        break
      }
    }
    if (!base) base = { ...EMPTY, scene: 'map' }
    if (step.t === 'bubble') {
      return {
        ...base,
        bubble: { text: step.text, comm: step.comm === true, narr: step.narr === true, who: step.who, at: step.at },
        waiting: null,
      }
    }
    return { ...base, bubble: null, waiting: { event: step.event, zone: step.zone } }
  }

  return viewOf(step)
}

interface GameStore extends View {
  cursor: number
  flags: Flags
  /** 任务报告详情是否打开，大肥鱼靠它判断玩家在第几层 */
  uiOpenTask: boolean
  /** 玩家此刻正在看哪个会话（没有就是 null）；通知条靠它判断要不要弹 */
  viewThread: string | null
  /** 剪贴板：OA 生成的钓鱼链接，微信里「粘贴」用它 */
  clipboard: string | null
  setClipboard(v: string | null): void
  /** 玩家是不是正看着「通知」页签（系统通知在那页也算看到了） */
  viewNotice: boolean
  /** 通知条被点开时，请求 SCP-Link 直接打开这个会话 */
  openReq: string | null
  /** 正在等待投递的消息（不改界面） */
  pushing: { thread: string; delay: number } | null
  /** 投递进行中：消息会自己进会话，不要求玩家打开 */
  delivering: boolean
  /** 下一次自动推进的时间点；不存定时器，只存时间 */
  /** 待执行的推进一步（队列） */
  pending: Pending[]
  ready: boolean
  saveable: boolean
  bootNote: string
  /** boot → 标题页 → 游戏；标题页期间不渲染游戏场景，也不自动推进 */
  screen: 'boot' | 'title' | 'game'
  /** 有没有可以继续的进度；读档失败/新档时为 false */
  hasSave: boolean
  startNew(): void
  startContinue(): void
  backToTitle(): void
  /** 设置页改文字速度后立刻写进存档 */
  persistTextSpeed(): void
  boot(): Promise<void>
  advance(): void
  choose(index: number): void
  finishInstall(): void
  restart(): void
  /** 坏结局回到上一个选择；没有记录时返回 false */
  retryBadEnd(): boolean
  setFlag(key: string, value: FlagValue): void
  setUiOpenTask(v: boolean): void
  setViewThread(v: string | null): void
  setViewNotice(v: boolean): void
  setOpenReq(v: string | null): void
  /** 打开哪一份推理卷宗；null 表示关着 */
  reasonOpen: string | null
  setReasonOpen(v: string | null): void
  /** 正在看日后谈的档案；看档案时先把大肥鱼收起来 */
  docOpen: boolean
  setDocOpen(v: boolean): void
  setReasonSlot(caseId: string, index: number, word: string | null): void
  /** 提交：返回还错几处；0 表示通过，并把完成标记写进去 */
  submitReason(caseId: string): number
  /** 技能包：玩家点了卡片上的「安装」才开始 */
  startInstall(): void
  /** 大肥鱼帮忙修一处（从左到右第一个错），返回改的是第几空；没改返回 -1 */
  helpReason(caseId: string): number
  /** 某个「标记点」在剧本里的位置；从剧本里找，不依赖玩家是怎么走到这儿的 */
  markOf(key: string): number
  /** 推进一格审讯子流程（只在下一步是对话时有效） */
  tickSub(thread: string): void
  /** 审讯里选了一句 */
  pickSub(thread: string, index: number): void
  jump(step: number, extra?: Flags, mode?: 'reset' | 'merge'): void
  notify(event: MapEvent, arg?: string): void
}

let bootStarted = false

/**
 * 哪些指令会改变屏幕。
 * 用 Record<Step['t'], boolean> 是为了让「新增一种指令」时编译器强制你表态，
 * 而不是靠 advance() 里的 if 猜。
 */
const CHANGES_SCREEN: Record<Step['t'], boolean> = {
  phone: true,
  map: true,
  minigame: true,
  takeover: true,
  bubble: true,
  wait: true,
  cinematic: true,
  install: true,
  end: true,
  badend: true,
  chat: false,
  choice: false,
  file: false,
  push: false,
  setFlag: false,
  mark: false,
  waitFlag: false,
  openWall: false,
  label: false,
  jump: false,
  recall: false,
}

/**
 * 「什么时候走下一步」也是一种状态，存成时间点，不存定时器。
 * 好处：关页面、切后台、刷新都不会丢；测试里把 at 调到过去就能瞬间快进。
 *
 * 用队列而不是单个槽位：投递、审讯、对话三处都会排期，
 * 单槽位会被后写的人覆盖（「有结果了没」就是这么丢的）。
 */
export interface Pending {
  /** 同一个 owner 重排时替换，不同 owner 各自排队 */
  owner: string
  kind: 'advance' | 'sub'
  thread?: string
  /** 排期时的光标；光标变了说明这条已过期 */
  cursor: number
  at: number
  /** 到点之前要不要显示「正在输入」 */
  speaks: boolean
}

/** 不占画面、也不该挡住「下一步是什么」判断的控制步 */
const SKIPPED_STEPS = new Set<Step['t']>(['setFlag', 'mark', 'jump', 'label', 'openWall', 'recall'])

/** 往后找下一步真正会出现的指令；中间的记录/跳转类步骤直接看过去 */
function peekStep(from: number): Step | undefined {
  for (let i = from; i < SCRIPT.length; i++) {
    const s = SCRIPT[i]
    if (!s) return undefined
    if (SKIPPED_STEPS.has(s.t)) continue
    return s
  }
  return undefined
}

/** 往后找下一条真正会出现的对话；遇到别的指令就停 */
function peekChat(from: number): string {
  const s = peekStep(from)
  return s?.t === 'chat' ? s.text : ''
}

let timerSlot: ReturnType<typeof setTimeout> | undefined

function clearTimeoutSlot(): void {
  if (timerSlot) {
    clearTimeout(timerSlot)
    timerSlot = undefined
  }
}

/** 排一条等待；同 owner 覆盖，不同 owner 排队 */
function setPending(p: Omit<Pending, 'cursor'> & { cursor?: number }): void {
  const st = useGame.getState()
  const entry: Pending = { ...p, cursor: p.cursor ?? st.cursor }
  const rest = st.pending.filter((x) => x.owner !== entry.owner)
  useGame.setState({ pending: [...rest, entry] })

  // 只保留最早那条的定时器，到点由 tickPending 统一处理
  clearTimeoutSlot()
  const next = [...rest, entry].sort((a, b) => a.at - b.at)[0]
  const ms = Math.max(0, next.at - Date.now())
  timerSlot = setTimeout(() => {
    timerSlot = undefined
    tickPending()
  }, ms + 12)
}

/** 清掉某类等待；不传就全清 */
function clearPending(owner?: string): void {
  const st = useGame.getState()
  const left = owner ? st.pending.filter((p) => !p.owner.startsWith(owner)) : []
  if (left.length !== st.pending.length) useGame.setState({ pending: left })
  if (left.length === 0) clearTimeoutSlot()
}

/**
 * 停在某一步之后，下一拍什么时候来。
 * 对话 → 对话：按**刚显示的这句**的字数留够阅读时间；
 * 对话 → 选项：不拖，快点把按钮交出来；
 * 对话 → 别的步骤（投递、文件卡片、等标记、切场景）：也快点走过去，由那一步自己安排；
 * hold:'click'：不动，等玩家点。
 */
function scheduleNext(idx: number): void {
  const s = SCRIPT[idx]
  if (!s || s.t !== 'chat' || s.hold === 'click') {
    clearPending('chat')
    return
  }
  const next = peekStep(idx + 1)
  const quick = chatPause('')
  if (next?.t === 'chat') {
    setPending({
      owner: 'chat',
      kind: 'advance',
      at: Date.now() + chatPause(s.text),
      speaks: true,
    })
    return
  }
  // 选项、投递、文件卡片等都不需要「对方正在输入」，520ms 就够
  setPending({ owner: 'chat', kind: 'advance', at: Date.now() + quick, speaks: false })
}

/**
 * 读档后把「正在等待的那一拍」接回来。
 * pending 不存进存档，所以这里只从 cursor + flags 推导，不恢复旧定时器。
 * 覆盖：已选但未推进的选项、审讯里等下一句/已回答、push、普通对话。
 */
function resumeAfterLoad(): void {
  const st = useGame.getState()
  const step = SCRIPT[st.cursor]

  // 选项已经选过，只差对面那句话：直接往下走
  if (step?.t === 'choice' && typeof st.flags[`pick.${st.cursor}`] === 'number') {
    st.advance()
    return
  }

  // 审讯子流程不在主 cursor 里：停在「对方说话」或「玩家刚答完」时补一拍
  if (st.flags['ch02.done'] !== true) {
    for (const id of Object.keys(INTERROGATIONS)) {
      const cur = useGame.getState()
      const sub = subState(id, cur.flags)
      if (!sub) continue
      if (sub.done) {
        const settled = settle(cur.flags, id)
        if (settled !== cur.flags) useGame.setState({ flags: settled })
        if (settled['ch02.done'] === true && cur.flags['ch02.done'] !== true) {
          cur.setFlag('ch02.done', true)
        }
        continue
      }
      if (sub.kind === 'chat' || sub.kind === 'answered') cur.tickSub(id)
    }
  }

  const now = useGame.getState()
  const push = pushOf(now.cursor)
  if (push) {
    setPending({
      owner: 'push',
      kind: 'advance',
      at: Date.now() + scale(push.delay),
      speaks: true,
    })
    return
  }
  scheduleNext(now.cursor)
}

/** 唯一的推进器：只认时间，不认谁挂的定时器 */
function tickPending(): void {
  const st = useGame.getState()
  const now = Date.now()

  // 光标停在投递步却没有任何排期（被谁清掉了）：补一条，不能一直空着
  const step = SCRIPT[st.cursor]
  if (step?.t === 'push' && !st.pending.some((p) => p.owner === 'push')) {
    setPending({
      owner: 'push',
      kind: 'advance',
      at: now + (step.delay ?? 2000),
      speaks: true,
    })
    return
  }

  const due = st.pending.filter((p) => p.at <= now)
  if (due.length === 0) return

  // 一次只推一格：取最早的那条
  const first = due.sort((a, b) => a.at - b.at)[0]
  const rest = st.pending.filter((p) => p !== first)

  // 光标已经变了 → 这条是过期排期，丢掉
  if (first.cursor !== st.cursor) {
    useGame.setState({ pending: rest })
    return
  }

  useGame.setState({ pending: rest })
  if (first.kind === 'sub' && first.thread) st.tickSub(first.thread)
  else st.advance()
}

export function resolve(idx: number, flags: Flags): { idx: number; flags: Flags } {
  let i = idx
  let f = flags
  let guard = 0
  for (;;) {
    if (++guard > 4000) break
    const step = SCRIPT[i]
    if (!step) break
    if (step.t === 'openWall') {
      f = { ...f, [`wall.${step.wall}`]: true }
      i += 1
      continue
    }
    if (step.t === 'setFlag') {
      f = { ...f, [step.key]: step.value }
      i += 1
      continue
    }
    if (step.t === 'mark') {
      f = { ...f, [`mark.${step.key}`]: i }
      i += 1
      continue
    }
    if (step.t === 'recall') {
      i += 1
      continue
    }
    if (step.t === 'label') {
      i += 1
      continue
    }
    // 条件已经满足的等待不该再挡住流程（来回跳章时最容易踩到）
    if (step.t === 'waitFlag' && f[step.key] === true) {
      i += 1
      continue
    }
    if (step.t === 'jump') {
      const to = LABELS[step.to]
      if (to === undefined) break
      i = to
      continue
    }
    // 只负责显示画面的 phone，后面跟着等待标记时不算一个停顿点，
    // 直接跳到等待上，否则标记来了也没人在听。
    // 中间可能夹着 mark / setFlag（检查点、章节切换），要一起看过去。
    if (step.t === 'phone') {
      let j = i + 1
      while (j < SCRIPT.length) {
        const n = SCRIPT[j]
        if (n && (n.t === 'mark' || n.t === 'setFlag' || n.t === 'label' || n.t === 'openWall')) j += 1
        else break
      }
      if (SCRIPT[j]?.t === 'waitFlag') {
        i += 1
        continue
      }
    }
    break
  }
  return { idx: i, flags: f }
}

/**
 * 清掉「回滚点之后」的选择记录。
 * 否则选项会认为自己已经被回答过，界面不再显示按钮，流程就卡死在那里。
 */
export function clearPicksFrom(flags: Flags, from: number): Flags {
  const out: Flags = { ...flags }
  for (const k of Object.keys(out)) {
    if (!k.startsWith('pick.')) continue
    const idx = Number(k.slice(5))
    if (Number.isFinite(idx) && idx >= from) delete out[k]
  }
  return out
}

/** 会话来自两张表：SCP-Link 线程 + 审讯对象，另有系统通知 */
const SEEN_IDS = ['sys', ...THREADS.map((t) => t.id), ...Object.keys(INTERROGATIONS)]

/** 把到此刻为止的内容全部记为已读（跳转、开新局时用） */
function markAllSeen(flags: Flags, idx: number): Flags {
  const logs = collectLogs(idx, flags)
  const out: Flags = { ...flags }
  for (const id of SEEN_IDS) {
    const sub = replaySub(id, flags).length
    const count = id === 'sys' ? (logs.sys?.length ?? 0) + SYS_NOTICES.length : sub || (logs[id]?.length ?? 0)
    out[`seen.${id}`] = count
  }
  return out
}

/** 一段审讯走完就记一笔；两段都走完，主线才继续 */
function settle(flags: Flags, thread: string): Flags {
  const st = subState(thread, flags)
  if (!st || !st.done) return flags
  const out: Flags = { ...flags, [`ch02.done.${thread}`]: true }
  if (out['ch02.done.d8832'] === true && out['ch02.done.d9104'] === true) out['ch02.done'] = true
  return out
}

export const useGame = create<GameStore>((set, get) => ({
  ...EMPTY,
  cursor: 0,
  flags: {},
  uiOpenTask: false,
  viewThread: null,
  viewNotice: false,
  clipboard: null,
  openReq: null,
  reasonOpen: null,
  docOpen: false,
  pushing: null,
  delivering: false,
  pending: [],
  ready: false,
  saveable: false,
  bootNote: '正在连接 SCP-LINK',
  screen: 'boot',
  hasSave: false,

  async boot() {
    if (bootStarted) return
    bootStarted = true

    const params = new URLSearchParams(window.location.search)
    const wantReset = params.get('reset') === '1'

    set({ bootNote: '正在读取档案' })
    const result = await loadSave()

    let cursor = 0
    let flags: Flags = {}
    // 版本不匹配的旧档不硬读：宁可当新档，也不要让光标落在错误的步骤上
    const validSave = result.status === 'ok' && !!result.data && result.data.v === SAVE_VERSION
    if (!wantReset && validSave && result.data) {
      cursor = Math.min(result.data.cursor, SCRIPT.length - 1)
      flags = result.data.flags ?? {}
    }
    // 文字速度是存档里的偏好，旧档没有就按正常速度
    const savedSpeed = validSave && result.data ? result.data.textSpeed : undefined
    setTextSpeed(savedSpeed === 'slow' || savedSpeed === 'fast' ? savedSpeed : 'normal')

    if (import.meta.env.DEV) {
      const raw = params.get('step')
      const forced = raw === null ? Number.NaN : Number.parseInt(raw, 10)
      if (Number.isFinite(forced)) cursor = Math.max(0, Math.min(forced, SCRIPT.length - 1))
    }

    let resolved = resolve(cursor, flags)
    if (import.meta.env.DEV) {
      const forced: Flags = { ...resolved.flags }
      if (params.get('shifted') === '1') forced['map.shifted'] = true
      if (params.get('pet') === '1') forced['pet.installed'] = true
      if (params.get('ins') === '1') {
        forced['link.installed'] = true
        forced['mail.destroyed'] = true
      }
      if (params.get('added') === '1') {
        forced['ch02.added.d8832'] = true
        forced['ch02.added.d9104'] = true
        forced['ch02.added'] = true
      }
      resolved = { ...resolved, flags: forced }
    }
    // 只要浏览器能写本地，就算能存档；云端不可用也不影响本机续玩
    const saveable = result.status === 'ok' || result.status === 'new'
    const hasSave = !wantReset && validSave
    const skipTitle =
      import.meta.env.DEV &&
      (params.get('cp') !== null || params.get('step') !== null || params.get('skipTitle') === '1')
    const screen: 'title' | 'game' = skipTitle ? 'game' : 'title'
    const bootPush = screen === 'game' ? pushOf(resolved.idx) : null

    set({
      pending: [],
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: bootPush,
      delivering: bootPush !== null,
      ready: true,
      saveable,
      screen,
      hasSave,
      bootNote: saveable ? '' : '存档不可用，本局进度不会保存',
    })

    // 标题页期间不排下一句；等玩家点开始/继续后再恢复
    if (screen === 'game') resumeAfterLoad()

    if (wantReset && saveable) {
      void persistNow({ v: SAVE_VERSION, cursor: 0, flags: {}, textSpeed: getTextSpeed() })
    }
  },

  startNew() {
    clearPending()
    const resolved = resolve(0, {})
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: null,
      delivering: false,
      pending: [],
      uiOpenTask: false,
      viewThread: null,
      viewNotice: false,
      clipboard: null,
      openReq: null,
      reasonOpen: null,
      docOpen: false,
      installing: false,
      installKind: 'pet',
      screen: 'game',
      hasSave: true,
    })
    if (get().saveable) void persistNow({ v: SAVE_VERSION, cursor: resolved.idx, flags: resolved.flags, textSpeed: getTextSpeed() })
    scheduleNext(resolved.idx)
  },

  startContinue() {
    const { cursor, flags } = get()
    const resolved = resolve(cursor, flags)
    const push = pushOf(resolved.idx)
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: push,
      delivering: push !== null,
      pending: [],
      screen: 'game',
      hasSave: true,
    })
    resumeAfterLoad()
  },

  persistTextSpeed() {
    const { cursor, flags, saveable } = get()
    if (saveable) void persistNow({ v: SAVE_VERSION, cursor, flags, textSpeed: getTextSpeed() })
  },

  backToTitle() {
    const { cursor, flags, saveable } = get()
    clearPending()
    if (saveable) void persistNow({ v: SAVE_VERSION, cursor, flags, textSpeed: getTextSpeed() })
    set({
      screen: 'title',
      hasSave: true,
      pushing: null,
      delivering: false,
      pending: [],
      choice: null,
      waitingFlag: null,
      installing: false,
      installKind: 'pet',
    })
  },

  advance() {
    const { cursor, flags } = get()
    const resolved = resolve(cursor + 1, flags)
    const next = SCRIPT[resolved.idx]

    if (!next) {
      set({
        ...END_VIEW,
        logs: collectLogs(resolved.idx, resolved.flags),
        cursor: resolved.idx,
        flags: resolved.flags,
        pushing: null,
        delivering: false,
      })
      return
    }

    // 投递：只排一个时间点，界面完全不动
    if (next.t === 'push') {
      set({
        cursor: resolved.idx,
        flags: resolved.flags,
        logs: collectLogs(resolved.idx, resolved.flags),
        thread: next.thread,
        pushing: { thread: next.thread, delay: next.delay ?? 2000 },
        delivering: true,
      })
      setPending({
        owner: 'push',
        kind: 'advance',
        at: Date.now() + scale(next.delay ?? 2000),
        speaks: true,
      })
      return
    }

    // 对话和选项本身不决定界面：界面由最近一条 phone 指令定，
    // 这里保持不动，免得玩家正看着聊天页却被切回任务页
    if (!CHANGES_SCREEN[next.t]) {
      const from = get()
      // 从过场直接落到「phone → waitFlag」时，resolve 会跳过 phone，
      // 画面还停在上一幕；先把手机亮出来，玩家才看得到通知页。
      const phoneView = from.scene === 'phone' ? null : phoneBase(resolved.idx)
      set({
        ...(phoneView ?? {}),
        cursor: resolved.idx,
        flags: resolved.flags,
        logs: collectLogs(resolved.idx, resolved.flags),
        choice: choiceOf(resolved.idx, resolved.flags),
        pushing: null,
        delivering: get().delivering && next.t === 'chat',
        // 会话归属也要跟着走：选项自己写明了属于谁，界面才知道该在哪个会话里显示它
        thread: phoneBase(resolved.idx).thread,
        // 等待也要在这里挂上：这条路径不改画面，但必须有人听着
        waitingFlag: next.t === 'waitFlag' ? next.key : null,
        waiting: null,
      })
      // 每一句对话都排下一拍，玩家看不看都一样；
      // 例外是 hold:'click'（坏结局最后几句），等玩家点了才走。
      scheduleNext(resolved.idx)
      return
    }

    // 画面与消息全部由进度推导，这里只移动进度
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: null,
      delivering: false,
    })
  },

  choose(index) {
    const { cursor, flags } = get()
    const step = SCRIPT[cursor]
    if (!step || step.t !== 'choice') return
    const opt = step.options[index]
    if (!opt) return

    // 只记录选了哪一句；下一句什么时候出现由界面上的计时器决定
    const next: Flags = { ...flags, [`pick.${cursor}`]: index }

    if (opt.badEnd) {
      const want = typeof opt.badEnd === 'string' ? opt.badEnd : null
      let target = -1
      for (let i = SCRIPT.length - 1; i >= 0; i--) {
        const st = SCRIPT[i]
        if (st?.t === 'badend' && (want === null || st.id === want)) {
          target = i
          break
        }
      }
      if (target >= 0) {
        // 保留走到这里为止的进度，记下来源选项，坏结局页才能回滚
        get().jump(target, { ...next, 'badend.from': cursor }, 'merge')
        return
      }
    }

    // 分支：选完直接跳过去，屏幕依然保持原样
    if (opt.goto) {
      const target = LABELS[opt.goto]
      if (target !== undefined) {
        const r = resolve(target, next)
        set({
          cursor: r.idx,
          flags: r.flags,
          logs: collectLogs(r.idx, r.flags),
          choice: choiceOf(r.idx, r.flags),
          pushing: null,
          delivering: false,
        })
        // 跳到的是一句话，就按说话节奏往下走
        scheduleNext(r.idx)
        return
      }
    }

    // 回答之后：自己的台词立刻出现，对面那句按它自己的字数等
    const upcoming = peekChat(cursor + 1)
    set({
      cursor,
      flags: next,
      logs: collectLogs(cursor, next),
      choice: choiceOf(cursor, next),
      pushing: null,
      delivering: false,
    })
    setPending({
      owner: 'choice',
      kind: 'advance',
      at: Date.now() + chatPause(upcoming),
      speaks: upcoming.length > 0,
    })
  },

  startInstall() {
    set({ installing: true })
  },

  finishInstall() {
    const { flags, cursor } = get()
    const step = SCRIPT[cursor]
    const kind = step?.t === 'install' ? step.kind ?? 'pet' : 'pet'
    if (kind === 'skill') {
      set({ installing: false, flags: { ...flags, 'skill.installed': true } })
      get().advance()
      return
    }
    // 装完立刻切到「看简报」阶段，否则大肥鱼还在教玩家怎么装自己
    set({ installing: false, flags: { ...flags, 'pet.installed': true, stage: 'brief' } })
    get().advance()
  },

  restart() {
    const resolved = resolve(0, {})
    set({
      ...viewForIndex(resolved.idx, resolved.flags),
      cursor: resolved.idx,
      flags: resolved.flags,
      pushing: null,
      delivering: false,
      pending: [],
    })
  },

  retryBadEnd() {
    const from = get().flags['badend.from']
    if (typeof from !== 'number') return false
    // merge 会清掉这个选项及其之后的 pick，选项重新出现
    get().jump(from, {}, 'merge')
    return true
  },

  setUiOpenTask(v) {
    set({ uiOpenTask: v })
  },

  setClipboard(v) {
    set({ clipboard: v })
  },

  setViewNotice(v) {
    if (get().viewNotice !== v) set({ viewNotice: v })
  },

  setViewThread(v) {
    if (get().viewThread !== v) set({ viewThread: v })
  },

  setOpenReq(v) {
    set({ openReq: v })
  },

  setReasonOpen(v) {
    set({ reasonOpen: v })
  },

  setDocOpen(v) {
    if (get().docOpen !== v) set({ docOpen: v })
  },

  setReasonSlot(caseId, index, word) {
    const c = caseOf(caseId)
    if (!c || index < 0 || index >= blankCount(c)) return
    const next = slotsOf(get().flags, caseId).slice()
    next[index] = word
    set((s) => ({ flags: { ...s.flags, [`reason.${caseId}.slots`]: JSON.stringify(next) } }))
  },

  submitReason(caseId) {
    const c = caseOf(caseId)
    if (!c) return 0
    const flags = get().flags
    const slots = slotsOf(flags, caseId)
    const full = slots.every((v) => v !== null)
    const wrong = wrongCount(flags, caseId)
    if (!full || wrong > 0) return Math.max(wrong, full ? 1 : 1)
    get().setFlag(`reason.${caseId}.done`, true)
    return 0
  },

  helpReason(caseId) {
    const c = caseOf(caseId)
    if (!c) return -1
    const i = firstWrong(get().flags, caseId)
    if (i < 0) return -1
    get().setReasonSlot(caseId, i, c.answers[i])
    return i
  },

  markOf(key) {
    for (let i = SCRIPT.length - 1; i >= 0; i--) {
      const s = SCRIPT[i]
      if (s && s.t === 'mark' && s.key === key) return i
    }
    return -1
  },

  tickSub(thread) {
    const flags = get().flags
    const st = subState(thread, flags)
    // 停着等玩家选的时候不推进；其余两种（他说完 / 我说完）才往下走
    if (!st || st.kind === 'done' || st.kind === 'options') return

    let nextIdx: number
    if (st.kind === 'answered' && st.step && 'options' in st.step) {
      const pick = Number(flags[`sub.${thread}.pick.${st.cur}`])
      nextIdx = nextOf(thread, st.cur, st.step.options[pick]?.goto)
    } else {
      nextIdx = nextOf(thread, st.cur)
    }

    const walked = appendPath(walkTo(flags, thread, st.cur), thread, nextIdx)
    const next = settle(walked, thread)
    set({ flags: next })
    if (next['ch02.done'] === true && flags['ch02.done'] !== true) get().setFlag('ch02.done', true)

    // 还有下一步就排个时间；走完了就停
    const after = subState(thread, next)
    if (after && !after.done) {
      setPending({
        owner: `sub:${thread}`,
        kind: 'sub',
        thread,
        at: Date.now() + chatPause(after.nextText ?? ''),
        speaks: Boolean(after.nextText),
      })
    }
  },

  pickSub(thread, index) {
    const flags = get().flags
    const st = subState(thread, flags)
    if (!st || st.kind !== 'options' || !st.step || !('options' in st.step)) return
    // 只记下选了哪句；对面什么时候回，由数据层的等待时间决定
    const withPick: Flags = { ...flags, [`sub.${thread}.pick.${st.cur}`]: index }
    const walked = walkTo(withPick, thread, st.cur)
    set({ flags: walked })
    const after = subState(thread, walked)
    if (after && !after.done) {
      setPending({
        owner: `sub:${thread}`,
        kind: 'sub',
        thread,
        at: Date.now() + chatPause(after.nextText ?? ''),
        speaks: Boolean(after.nextText),
      })
    }
  },

  setFlag(key, value) {
    set((s) => ({ flags: { ...s.flags, [key]: value } }))
    const w = get().waitingFlag
    if (w && key === w && value === true) {
      set({ waitingFlag: null })
      get().advance()
    }
  },

  /**
   * 跳到某一刻。
   * - reset：用传入的标记**完全替换**旧存档（相当于从这一刻开新档），检查点用这个
   * - merge：保留现有标记，只覆盖传入的部分（坏结局重来用，要保住玩家做过的选择）
   */
  jump(step, extra, mode = 'reset') {
    const base = mode === 'merge' ? get().flags : {}
    const merged = { ...base, ...(extra ?? {}) }
    const resolved = resolve(Math.max(0, Math.min(step, SCRIPT.length - 1)), merged)
    // 回滚：把这一刻之后的选择记录抹掉，选项才会重新出现
    const mergedFlags =
      mode === 'merge' ? clearPicksFrom(resolved.flags, resolved.idx) : resolved.flags

    // 跳到某一刻时，之前的内容一律算作已读：
    // 否则从「定性」开始会被 Sylvia 的十几条历史消息刷屏
    const flags = markAllSeen(mergedFlags, resolved.idx)
    const jumpPush = pushOf(resolved.idx)
    set({
      ...viewForIndex(resolved.idx, flags),
      cursor: resolved.idx,
      flags,
      pushing: jumpPush,
      delivering: jumpPush !== null,
      pending: [],
      screen: 'game',
    })
    // 落在某句对话上就接着往下播，不然跳过来会停在半句
    resumeAfterLoad()

    const now = get()
    if (now.saveable) {
      void persistNow({ v: SAVE_VERSION, cursor: now.cursor, flags: now.flags, textSpeed: getTextSpeed() })
    }
  },

  notify(event, arg) {
    const w = get().waiting
    if (!w || w.event !== event) return
    if (event !== 'bump' && w.zone && arg !== w.zone) return
    get().advance()
  },
}))

// 唯一的时钟：只看时间点，谁挂的等待都一样
if (typeof window !== 'undefined') window.setInterval(tickPending, 120)
