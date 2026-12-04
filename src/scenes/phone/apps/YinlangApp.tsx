import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { scale } from '../../../core/speed'
import { useGame } from '../../../core/store'
import { IS_IQIYI } from '../../../core/platform'

type Mode = 'ad' | 'tb' | 'skip' | 'twitch'

const COUNTDOWN = 3

/** 音浪：开屏香水广告，摇不摇都会往下走 */
export function YinlangApp({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('ad')
  const [round, setRound] = useState(0)
  const [left, setLeft] = useState(COUNTDOWN)
  const done = useGame((s) => s.flags['ad.done'] === true)
  const fired = useRef(false)

  // 倒计时：数完就自动结束这次广告，不摇也行
  useEffect(() => {
    if (mode !== 'ad') return
    setLeft(COUNTDOWN)
    const timer = window.setInterval(() => {
      setLeft((n) => {
        if (n <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return n - 1
      })
    }, scale(1000))
    return () => window.clearInterval(timer)
  }, [mode, round])

  useEffect(() => {
    if (mode !== 'ad' || left !== 0) return
    finishAd(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, mode])

  useEffect(() => {
    if (mode !== 'twitch' || fired.current) return
    const t = window.setTimeout(() => {
      fired.current = true
      useGame.getState().setFlag('ad.done', true)
    }, scale(900))
    return () => window.clearTimeout(t)
  }, [mode])

  function finishAd(viaShake: boolean) {
    const next = round + 1
    setRound(next)
    if (next >= 2) setMode('twitch')
    else if (viaShake) setMode('tb')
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

      {mode === 'ad' || mode === 'twitch' ? (
        <div className="yl__ad">
          <div className="yl__adcard">
            <span className="yl__adlabel">广告</span>

            <div className="yl__bottle">
              <span className="yl__cap" />
              <span className="yl__flask" />
              <span className="yl__shine" />
            </div>

            <h2 className="yl__brand">暮汐</h2>
            <p className="yl__sub">夜雾 · 淡香水</p>
            <p className="yl__line">雾气散去之前，先让别人记住你。</p>

            <button className="yl__shake" type="button" onClick={() => { playSe('click'); finishAd(true) }} disabled={done}>
              摇一摇 · 了解详情
            </button>

            <div className="yl__foot">
              <span className="yl__power">音量广告位</span>
              <span className="yl__clock">{left > 0 ? `${left}s 后关闭` : '即将关闭'}</span>
            </div>
          </div>
        </div>
      ) : null}

      {mode === 'skip' ? (
        <div className="yl__skip">
          <p>你又看了七次。</p>
          <p className="yl__skip--dim">每一次都是同一支香水广告，同一句「摇一摇」。</p>
          <button
            className="yl__again"
            type="button"
            onClick={() => {
              playSe('click')
              setMode('ad')
            }}
          >
            再看一次
          </button>
        </div>
      ) : null}

      {mode === 'tb' ? <Taobao onClose={() => setMode('skip')} /> : null}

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
        <span className="tb__search">搜索「暮汐 夜雾」</span>
        {ready ? (
          <button className="tb__close" type="button" onClick={onClose} aria-label="关闭">
            ×
          </button>
        ) : null}
      </div>
      {!IS_IQIYI ? (
        <>
          <div className="tb__banner">
            <span>暮汐官方旗舰店</span>
            <em>限时满 300 减 50</em>
          </div>
          <div className="tb__grid">
            {[
              ['暮汐 夜雾 淡香水 50ml', '¥ 328', '#2b1a3f'],
              ['暮汐 拾光 香氛蜡烛', '¥ 168', '#3a2a24'],
              ['暮汐 夜雾 旅行装 10ml', '¥ 89', '#241a33'],
              ['暮汐 丝绒香膏', '¥ 129', '#33203a'],
              ['暮汐 沐浴露', '¥ 68', '#232a3a'],
              ['暮汐 礼盒装', '¥ 458', '#2a1f2b'],
            ].map(([name, price, bg]) => (
              <div key={name} className="tb__card">
                <span className="tb__thumb" style={{ background: bg }} />
                <span className="tb__name">{name}</span>
                <span className="tb__price">{price}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <div className="tb__nav">
        {['首页', '逛逛', '消息', '购物车', '我的'].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  )
}
