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

const CHECKPOINTS: { label: string; step: number; flags?: Flags }[] = [
  { label: '第一幕 · 开场', step: 0, flags: {} },
  { label: '第二幕 · 开场', step: 25, flags: PLAYED },
  { label: '第二幕 · Sylvia 对话', step: 27, flags: { ...PLAYED, stage: 'intro' } },
  { label: '第二幕 · 安装大肥鱼', step: 41, flags: { ...PLAYED, stage: 'install' } },
  { label: '第二幕 · 任务简报', step: 47, flags: { ...WITH_PET, stage: 'add' } },
  { label: '第二幕 · 审讯阶段', step: 48, flags: { ...WITH_CONTACTS, stage: 'call' } },
  {
    label: '第三幕 · 推理',
    step: 50,
    flags: { ...WITH_CONTACTS, stage: 'verdict', 'ch02.done': true },
  },
  {
    label: '第三幕 · OA 申请',
    step: 58,
    flags: { ...WITH_TASK, 'reason.pantry.done': true },
  },
  {
    label: '第三幕 · 模因疫苗',
    step: 81,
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
    step: 84,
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
    step: 85,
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
    step: 87,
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
    step: 91,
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
    label: '第四幕 · 夜探',
    step: 141,
    flags: {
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
      'oa.team.available': true,
      'oa.team.submitted': true,
      'oa.team.rejected': true,
      'sms.permit': true,
      'sms.expired': true,
      'oa.hypno.available': true,
      'oa.hypno.done': true,
    },
  },
]

export function DebugMenu() {
  const [open, setOpen] = useState(false)

  // ?cp=3 直接跳到第 3 个检查点，方便复现（等读档完成再跳，否则会被存档覆盖）
  const ready = useGame((s) => s.ready)
  const applied = useRef(false)
  useEffect(() => {
    if (!import.meta.env.DEV || !ready || applied.current) return
    const cp = new URLSearchParams(window.location.search).get('cp')
    if (cp === null) return
    const c = CHECKPOINTS[Number(cp)]
    if (!c) return
    applied.current = true
    // 跳转只是「空降到第 N 步」，会跳过之前所有 setFlag。
    // 这里先把标记按剧本顺序重放一遍，再补上检查点自己写的，避免漏标记导致死锁。
    const flags: Flags = {}
    for (let i = 0; i < c.step; i++) {
      const st = SCRIPT[i]
      if (st && st.t === 'setFlag') flags[st.key] = st.value
    }
    Object.assign(flags, c.flags ?? {})
    useGame.getState().jump(c.step, flags)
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
                // 和 ?cp= 一样：先重放之前的 setFlag，再落点
                const flags: Flags = {}
                for (let i = 0; i < c.step; i++) {
                  const st = SCRIPT[i]
                  if (st && st.t === 'setFlag') flags[st.key] = st.value
                }
                Object.assign(flags, c.flags ?? {})
                useGame.getState().jump(c.step, flags)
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
