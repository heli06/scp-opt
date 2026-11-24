import { useState } from 'react'
import { useGame } from '../core/store'
import type { Flags } from '../core/types'

const BASE: Flags = {
  'link.installed': true,
  'mail.destroyed': true,
  'pet.installed': true,
  'ch02.added': true,
  'ch02.added.d8832': true,
  'ch02.added.d9104': true,
}

const CHECKPOINTS: { label: string; step: number; flags?: Flags }[] = [
  { label: '第一幕 · 开场', step: 0, flags: {} },
  { label: '第二幕 · 开场', step: 25, flags: BASE },
  { label: '第二幕 · Sylvia 对话', step: 27, flags: { ...BASE, stage: 'intro' } },
  { label: '第二幕 · 安装大肥鱼', step: 41, flags: { ...BASE, 'pet.installed': false, stage: 'install' } },
  { label: '第二幕 · 任务简报', step: 48, flags: { ...BASE, stage: 'add' } },
  {
    label: '第二幕 · 事故报告',
    step: 50,
    flags: { ...BASE, 'ch02.added': false, 'ch02.added.d8832': false, 'ch02.added.d9104': false, stage: 'add' },
  },
  { label: '第二幕 · 审讯 D-8832', step: 51, flags: { ...BASE, stage: 'call' } },
  { label: '第二幕 · 审讯 D-9104', step: 65, flags: { ...BASE, stage: 'call' } },
  { label: '第三幕 · 定性', step: 86, flags: { ...BASE, stage: 'verdict' } },
  { label: '第三幕 · 追问异常', step: 88, flags: { ...BASE, stage: 'verdict' } },
  { label: '第三幕 · OA 申请', step: 99, flags: { ...BASE, stage: 'track' } },
  { label: '第三幕 · 模因疫苗', step: 119, flags: { ...BASE, stage: 'vax' } },
  { label: '第三幕 · 下载音浪', step: 122, flags: { ...BASE, stage: 'vax' } },
  { label: '第三幕 · 看广告', step: 125, flags: { ...BASE, 'app.yinlang': true, stage: 'vax' } },
  { label: '第三幕 · 收尾', step: 127, flags: { ...BASE, 'app.yinlang': true, 'ad.done': true, stage: 'after' } },
]

export function DebugMenu() {
  const [open, setOpen] = useState(false)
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
                useGame.getState().jump(c.step, c.flags ?? BASE)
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
