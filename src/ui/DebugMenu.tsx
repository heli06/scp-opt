import { useEffect, useRef, useState } from 'react'
import { useGame } from '../core/store'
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

const CHECKPOINTS: { label: string; step: number; flags?: Flags }[] = [
  { label: '第一幕 · 开场', step: 0, flags: {} },
  { label: '第二幕 · 开场', step: 25, flags: PLAYED },
  { label: '第二幕 · Sylvia 对话', step: 27, flags: { ...PLAYED, stage: 'intro' } },
  { label: '第二幕 · 安装大肥鱼', step: 41, flags: { ...PLAYED, stage: 'install' } },
  { label: '第二幕 · 任务简报', step: 48, flags: { ...WITH_PET, stage: 'add' } },
  { label: '第二幕 · 审讯阶段', step: 49, flags: { ...WITH_CONTACTS, stage: 'call' } },
  { label: '第三幕 · 定性', step: 54, flags: { ...WITH_CONTACTS, stage: 'verdict' } },
  { label: '第三幕 · 追问异常', step: 56, flags: { ...WITH_CONTACTS, stage: 'verdict' } },
  {
    label: '第三幕 · OA 申请',
    step: 67,
    flags: { ...WITH_CONTACTS, stage: 'track', 'meme.unlocked': true },
  },
  {
    label: '第三幕 · 模因疫苗',
    step: 91,
    flags: { ...WITH_CONTACTS, stage: 'vax', 'meme.unlocked': true, 'oa.dtest.submitted': true, 'notice.read': true },
  },
  {
    label: '第三幕 · 下载音浪',
    step: 92,
    flags: { ...WITH_CONTACTS, stage: 'vax', 'meme.unlocked': true, 'oa.dtest.submitted': true, 'notice.read': true },
  },
  {
    label: '第三幕 · 看广告',
    step: 93,
    flags: {
      ...WITH_CONTACTS,
      stage: 'vax',
      'meme.unlocked': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
    },
  },
  {
    label: '第三幕 · 收尾',
    step: 95,
    flags: {
      ...WITH_CONTACTS,
      stage: 'after',
      'meme.unlocked': true,
      'oa.dtest.submitted': true,
      'notice.read': true,
      'oa.vax.done': true,
      'app.yinlang': true,
      'ad.done': true,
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
    useGame.getState().jump(c.step, c.flags ?? {})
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
                useGame.getState().jump(c.step, c.flags ?? {})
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
