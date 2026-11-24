import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'

type Mode = 'splash' | 'tb' | 'skip' | 'twitch'

/** 音浪：开屏广告 + 摇一摇跳转，第九次手会抖 */
export function YinlangApp({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('splash')
  const [round, setRound] = useState(0)
  const done = useGame((s) => s.flags['ad.done'] === true)
  const fired = useRef(false)

  // 第 2 次操作代表「第九次」
  useEffect(() => {
    if (mode !== 'twitch' || fired.current) return
    const t = window.setTimeout(() => {
      fired.current = true
      useGame.getState().setFlag('ad.done', true)
    }, 900)
    return () => window.clearTimeout(t)
  }, [mode])

  const shake = () => {
    playSe('click')
    setMode('tb')
  }

  const closeAd = () => {
    playSe('close')
    const next = round + 1
    setRound(next)
    if (next >= 2) setMode('twitch')
    else setMode('skip')
  }

  return (
    <div className={mode === 'twitch' ? 'yl yl--shake' : 'yl'}>
      <div className="yl__bar">
        <button className="appwin__back" type="button" onClick={onBack} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="yl__title">音浪</span>
      </div>

      {mode === 'splash' || mode === 'twitch' ? (
        <div className="yl__ad">
          <div className="yl__adcard">
            <span className="yl__adlabel">广告</span>
            <h2 className="yl__adtit">摇一摇</h2>
            <p className="yl__adsub">跳转详情 · 发现更多</p>
            <div className="yl__adart" />
            <button className="yl__shake" type="button" onClick={shake} disabled={done}>
              摇一下
            </button>
            <span className="yl__power">音浪 · 让每一次心动都被听见</span>
          </div>
          {round > 0 && mode === 'splash' ? (
            <p className="yl__count">第 {round === 0 ? 1 : 9} 次</p>
          ) : null}
        </div>
      ) : null}

      {mode === 'skip' ? (
        <div className="yl__skip">
          <p>你又看了七次。</p>
          <p className="yl__skip--dim">每一次都是同一个广告，同一句「摇一摇」。</p>
          <button
            className="yl__again"
            type="button"
            onClick={() => {
              playSe('click')
              setMode('splash')
            }}
          >
            再看一次
          </button>
        </div>
      ) : null}

      {mode === 'tb' ? <Taobao onClose={closeAd} /> : null}

      {mode === 'twitch' ? (
        <div className="yl__inner">
          <p className="yl__twitch">我的手刚刚真的自己抽了一下？</p>
        </div>
      ) : null}
    </div>
  )
}

/** 仿淘宝：摇一摇跳过去的那一页 */
function Taobao({ onClose }: { onClose: () => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 900)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <div className="tb">
      <div className="tb__top">
        <span className="tb__search">搜索「冬季新品」</span>
        {ready ? (
          <button className="tb__close" type="button" onClick={onClose} aria-label="关闭">
            ×
          </button>
        ) : null}
      </div>
      <div className="tb__banner">
        <span>双旦狂欢</span>
        <em>全场满 300 减 50</em>
      </div>
      <div className="tb__grid">
        {[
          ['加厚法兰绒睡衣', '¥ 89', '#3a2f4f'],
          ['暖手宝 充电款', '¥ 45', '#4a3524'],
          ['速溶挂耳咖啡 40 包', '¥ 39', '#3c2b22'],
          ['桌面暖风机', '¥ 129', '#2c3a44'],
          ['羊毛围巾', '¥ 68', '#443038'],
          ['加湿器 静音', '¥ 99', '#2b3a35'],
        ].map(([name, price, bg]) => (
          <div key={name} className="tb__card">
            <span className="tb__thumb" style={{ background: bg }} />
            <span className="tb__name">{name}</span>
            <span className="tb__price">{price}</span>
          </div>
        ))}
      </div>
      <div className="tb__nav">
        {['首页', '逛逛', '消息', '购物车', '我的'].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  )
}
