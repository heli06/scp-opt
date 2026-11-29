import { useEffect, useRef, useState } from 'react'
import { useGame } from '../core/store'
import { SCRIPT } from '../core/script'
import type { Flags } from '../core/types'

/** 只带第一幕的结果，不含大肥鱼 */
const PLAYED: Flags = { 'link.installed': true, 'mail.destroyed': true }
/** 装过大肥鱼 */
const WITH_PET: Flags = { ...PLAYED, 'pet.installed': true }
/** 两个 D 级人员已加进通讯 */
const WITH_CONTACTS: Flags = {
  ...WITH_PET,
  'ch02.added': true,
  'ch02.added.d8832': true,
  'ch02.added.d9104': true,
}

/** 第三幕：音浪任务已经下发 */
const WITH_TASK: Flags = { ...WITH_CONTACTS, stage: 'track', 'meme.unlocked': true, 'task.yinlang': true }

/** 第四幕结束时的完整状态：第五、六幕的检查点都从它派生 */
const DONE4: Flags = {
      ...WITH_TASK,
      stage: 'infil',
      'reason.pantry.done': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
      'app.yinlang': true,
      'ad.done': true,
      'oa.phish.available': true,
      'oa.phish.done': true,
      'phish.type': '二次元周边',
      'phish.link': '【限时】原神新手办发售！点开看看 →',
      'phish.sent': true,
      'phish.sent.ok': true,
      'app.lina': true,
      'read.lina.ding_main': true,
      'read.lina.ding_boss': true,
      'read.lina.wx_zhou': true,
      'read.lina.wx_group': true,
      'read.lina.diary': true,
      'read.lina.tufu': true,
      'read.lina.all': true,
      'reason.yinlang.done': true,
      'pet.said.pantry': true,
      'pet.said.diary': true,
      'pet.said.tufu': true,
      'pet.said.group': true,
      'pet.said.reason2': true,
      'oa.team.available': true,
      'oa.team.submitted': true,
      'oa.team.rejected': true,
      'sms.permit': true,
      'sms.expired': true,
      'sms.thanks': true,
      'oa.hypno.available': true,
      'oa.hypno.done': true,
    }

/** 第四幕九楼白天：S1 已完成，模因那两段还没开始 */
const DONE_S1: Flags = {
  ...DONE4,
  'oa.hypno.available': false,
  'oa.hypno.done': false,
  'sms.expired': false,
}

/** 第六幕结束：稳定锚重启完成，李原在病房醒来前的完整状态 */
const DONE6: Flags = {
  ...DONE4,
  'wx.team': true,
  'task.mail': true,
  'read.mail.all': true,
  'reason.mail.done': true,
  'mail.pro.read': true,
  'mail.report': true,
  'link.locked': true,
  'mail.mcd': true,
  'mail.read.mcd': true,
  'mail.refuse': true,
  'wx.tutu': true,
  'skill.installed': true,
  'link.restored': true,
  'key.got': true,
}

const CHECKPOINTS: { label: string; mark: string; flags?: Flags }[] = [
  { label: '第一幕 · 开场', mark: 'cp.ch01', flags: {} },
  { label: '第二幕 · 开场', mark: 'cp.ch02', flags: PLAYED },
  { label: '第二幕 · Sylvia 对话', mark: 'cp.ch02.talk', flags: { ...PLAYED, stage: 'intro' } },
  { label: '第二幕 · 安装大肥鱼', mark: 'cp.ch02.install', flags: { ...PLAYED, stage: 'install' } },
  { label: '第二幕 · 任务简报', mark: 'cp.ch02.brief', flags: { ...WITH_PET, stage: 'add' } },
  { label: '第二幕 · 审讯阶段', mark: 'cp.ch02.call', flags: { ...WITH_CONTACTS, stage: 'call' } },
  {
    label: '第三幕 · 推理',
    mark: 'cp.ch03.reason',
    flags: { ...WITH_CONTACTS, stage: 'verdict', 'ch02.done': true },
  },
  {
    label: '第三幕 · OA 申请',
    mark: 'cp.ch03.oa',
    flags: { ...WITH_TASK, 'reason.pantry.done': true },
  },
  {
    label: '第三幕 · 模因疫苗',
    mark: 'cp.ch03.vax',
    flags: {
      ...WITH_TASK,
      stage: 'vax',
      'reason.pantry.done': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
    },
  },
  {
    label: '第三幕 · 下载音浪',
    mark: 'cp.ch03.download',
    flags: {
      ...WITH_TASK,
      stage: 'vax',
      'reason.pantry.done': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
    },
  },
  {
    label: '第三幕 · 看广告',
    mark: 'cp.ch03.ad',
    flags: {
      ...WITH_TASK,
      stage: 'vax',
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
    },
  },
  {
    label: '第三幕 · 收尾',
    mark: 'cp.ch03.after',
    flags: {
      ...WITH_TASK,
      stage: 'after',
      'reason.pantry.done': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
      'app.yinlang': true,
      'ad.done': true,
    },
  },
  {
    label: '第四幕 · 钓鱼取证',
    mark: 'cp.ch04.phish',
    flags: {
      ...WITH_TASK,
      stage: 'infil',
      'reason.pantry.done': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
      'app.yinlang': true,
      'ad.done': true,
    },
  },
  {
    label: '第四幕 · 九楼',
    mark: 'cp.ch04.floor9',
    flags: DONE_S1,
  },
  {
    label: '第四幕 · 当天傍晚',
    mark: 'cp.ch04.evening',
    flags: { ...DONE_S1, 'sms.expired': true },
  },
  {
    label: '第四幕 · 夜探',
    mark: 'cp.ch04.night',
    flags: DONE4,
  },
  { label: '第五幕 · 莉娜质问', mark: 'cp.ch05.start', flags: { ...DONE4 } },
  { label: '第五幕 · 三人小组', mark: 'cp.ch05.team', flags: { ...DONE4, 'wx.team': true } },
  { label: '第五幕 · 数据中心', mark: 'cp.ch05.night', flags: { ...DONE4, 'wx.team': true } },
  { label: '第五幕 · 无人机', mark: 'cp.ch05.drone', flags: { ...DONE4, 'wx.team': true } },
  {
    label: '第六幕 · 邮件任务',
    mark: 'cp.ch06.mail',
    flags: { ...DONE4, 'wx.team': true, 'task.mail': true },
  },
  {
    label: '第六幕 · 夺权',
    mark: 'cp.ch06.takeover',
    flags: {
      ...DONE4,
      'wx.team': true,
      'task.mail': true,
      'read.mail.all': true,
      'reason.mail.done': true,
      'mail.pro.read': true,
      'mail.report': true,
    },
  },
  {
    label: '第六幕 · 求援',
    mark: 'cp.ch06.rescue',
    flags: {
      ...DONE4,
      'wx.team': true,
      'task.mail': true,
      'read.mail.all': true,
      'reason.mail.done': true,
      'mail.pro.read': true,
      'mail.report': true,
      'link.locked': true,
      'mail.mcd': true,
      'mail.read.mcd': true,
      'mail.refuse': true,
      'wx.tutu': true,
    },
  },
  {
    label: '第六幕 · 电击枪',
    mark: 'cp.ch06.taser',
    flags: {
      ...DONE4,
      'wx.team': true,
      'task.mail': true,
      'read.mail.all': true,
      'reason.mail.done': true,
      'mail.pro.read': true,
      'mail.report': true,
      'link.locked': true,
      'mail.mcd': true,
      'mail.read.mcd': true,
      'mail.refuse': true,
      'wx.tutu': true,
      'skill.installed': true,
      'link.restored': true,
    },
  },
  {
    label: '第六幕 · 稳定锚',
    mark: 'cp.ch06.anchor',
    flags: DONE6,
  },
  {
    label: '第七幕 · 醒来',
    mark: 'cp.ch07.start',
    flags: { ...DONE6, 'after.start': true },
  },
  {
    label: '第七幕 · 莉娜',
    mark: 'cp.ch07.lina',
    flags: {
      ...DONE6,
      'after.start': true,
      'read.after.notice': true,
      'read.after.doc': true,
      'after.docs.read': true,
    },
  },
  {
    label: '第七幕 · 兔兔',
    mark: 'cp.ch07.tutu',
    flags: {
      ...DONE6,
      'after.start': true,
      'read.after.notice': true,
      'read.after.doc': true,
      'after.docs.read': true,
      'after.lina': true,
    },
  },
]

/** 检查点落在剧本的哪一步：按 mark 找，剧本插步骤不会错位 */
function stepOf(c: { mark: string }): number {
  const at = useGame.getState().markOf(c.mark)
  return at < 0 ? 0 : at
}

/** 空降到某一步会跳过之前的 setFlag，这里按剧本顺序补回来 */
function flagsBefore(idx: number, extra?: Flags): Flags {
  const flags: Flags = {}
  for (let i = 0; i < idx; i++) {
    const st = SCRIPT[i]
    if (st && st.t === 'setFlag') flags[st.key] = st.value
    if (st && st.t === 'openWall') flags[`wall.${st.wall}`] = true
  }
  return Object.assign(flags, extra ?? {})
}

export function DebugMenu() {
  const [open, setOpen] = useState(false)

  // ?cp=3 直接跳到第 3 个检查点，方便复现（等读档完成再跳，否则会被存档覆盖）
  const ready = useGame((s) => s.ready)
  const applied = useRef(false)

  // 给冒烟测试用：检查点清单和它们实际落在第几步
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as Record<string, unknown>
    w.__cpMarks = CHECKPOINTS.map((c) => ({ label: c.label, mark: c.mark, step: useGame.getState().markOf(c.mark) }))
  }, [])
  useEffect(() => {
    if (!import.meta.env.DEV || !ready || applied.current) return
    const cp = new URLSearchParams(window.location.search).get('cp')
    if (cp === null) return
    const c = /^\d+$/.test(cp) ? CHECKPOINTS[Number(cp)] : CHECKPOINTS.find((x) => x.mark === cp || x.label === cp)
    if (!c) return
    applied.current = true
    const at = stepOf(c)
    useGame.getState().jump(at, flagsBefore(at, c.flags))
  }, [ready])

  if (!import.meta.env.DEV) return null
  if (new URLSearchParams(window.location.search).get('debug') !== '1') return null

  return (
    <div className="dbg">
      <button className="dbg__btn" type="button" onClick={() => setOpen((o) => !o)}>
        {open ? '×' : '≡'}
      </button>
      {open ? (
        <div className="dbg__panel">
          <p className="dbg__title">检查点</p>
          {CHECKPOINTS.map((c) => (
            <button
              key={c.label}
              className="dbg__item"
              type="button"
              onClick={() => {
                const at = stepOf(c)
                useGame.getState().jump(at, flagsBefore(at, c.flags))
                // 去掉地址里的 step，免得刷新后又跳一次
                const url = new URL(window.location.href)
                url.searchParams.delete('step')
                window.history.replaceState(null, '', url.toString())
                setOpen(false)
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
