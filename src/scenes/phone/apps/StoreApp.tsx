import { useEffect, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'

/** 应用商店：只有一个能下载的东西 */
export function StoreApp({ onBack }: { onBack: () => void }) {
  const installed = useGame((s) => s.flags['app.yinlang'] === true)
  const [pct, setPct] = useState<number | null>(null)

  useEffect(() => {
    if (pct === null) return
    if (pct >= 100) {
      const t = window.setTimeout(() => useGame.getState().setFlag('app.yinlang', true), 360)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setPct((p) => Math.min(100, (p ?? 0) + 6 + Math.random() * 12)), 90)
    return () => window.clearTimeout(t)
  }, [pct])

  return (
    <div className="store">
      <div className="store__bar">
        <button className="appwin__back" type="button" onClick={onBack} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="store__title">应用商店</span>
      </div>

      <div className="store__body">
        <h3 className="store__sec">为你推荐</h3>
        <div className="store__item">
          <span className="store__icon">
            <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M8 22v6M13 17v18M19 12v26M25 16v22M31 20v14M37 24v8M42 27v3" />
            </svg>
          </span>
          <span className="store__main">
            <span className="store__name">音浪</span>
            <span className="store__desc">无损音质 · 发现你的心动</span>
            <span className="store__meta">4.8 分 · 2.3 亿次安装 · 128 MB</span>
          </span>
          <button
            className={installed ? 'store__btn is-done' : 'store__btn'}
            type="button"
            disabled={installed || pct !== null}
            onClick={() => {
              playSe('click')
              setPct(0)
            }}
          >
            {installed ? '已安装' : pct === null ? '获取' : `${Math.round(pct)}%`}
          </button>
        </div>
      </div>
    </div>
  )
}
