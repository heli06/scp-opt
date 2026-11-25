import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'
import { DOCS, TU_FU, docOf } from '../../../data/lina'

/** 莉娜的手机：只读 */
export function LinaPhone({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const [app, setApp] = useState<'home' | 'ding' | 'wechat' | 'diary'>('home')
  const [doc, setDoc] = useState<string | null>(null)
  const [profile, setProfile] = useState(false)
  const bodyRef = useRef<HTMLDivElement | null>(null)

  const open = doc ? docOf(doc) : undefined

  // 读完（滚到底）才算看过
  useEffect(() => {
    if (!open) return
    const el = bodyRef.current
    if (!el) return
    if (flags['read.lina.all'] !== true) {
      const done = DOCS.every((d) => useGame.getState().flags[d.flag] === true)
      if (done && useGame.getState().flags['read.lina.tufu'] === true) {
        useGame.getState().setFlag('read.lina.all', true)
      }
    }
  }, [flags, open])

  if (profile) {
    return (
      <div className="lina">
        <div className="appwin__bar">
          <button className="appwin__back" type="button" onClick={() => setProfile(false)} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="appwin__title">名片</span>
          <span className="appwin__spacer" />
        </div>
        <div className="lina__card">
          <p className="lina__card-name">{TU_FU.name}</p>
          <p className="lina__card-title">{TU_FU.title}</p>
          <dl className="lina__card-meta">
            <dt>办公室</dt>
            <dd>{TU_FU.office}</dd>
            <dt>备注</dt>
            <dd>{TU_FU.note}</dd>
          </dl>
        </div>
      </div>
    )
  }

  if (open) {
    return (
      <div className="lina">
        <div className="appwin__bar">
          <button className="appwin__back" type="button" onClick={() => setDoc(null)} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="appwin__title">{open.title}</span>
          <span className="appwin__spacer" />
        </div>
        <p className="lina__sub">{open.sub}</p>
        <div
          className="lina__body"
          ref={bodyRef}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight < el.scrollHeight - 12) return
            if (useGame.getState().flags[open.flag] === true) return
            playSe('click')
            useGame.getState().setFlag(open.flag, true)
            const done = DOCS.every((d) => useGame.getState().flags[d.flag] === true)
            if (done && useGame.getState().flags['read.lina.tufu'] === true) {
              useGame.getState().setFlag('read.lina.all', true)
            }
          }}
        >
          {open.lines.map((l, i) => {
            if (l.t === 'day') return <p key={i} className="lina__day">{l.text}</p>
            if (l.t === 'sys') return <p key={i} className="lina__sys">{l.text}</p>
            if (l.t === 'entry')
              return (
                <p key={i} className={l.strike ? 'lina__entry is-strike' : 'lina__entry'}>
                  {l.text}
                </p>
              )
            return (
              <div key={i} className="lina__msg">
                <p className="lina__msg-head">
                  <span className="lina__msg-time">{l.time}</span>
                  {l.profile === 'tufu' ? (
                    <button
                      className="lina__msg-who is-link"
                      type="button"
                      onClick={() => {
                        playSe('open')
                        useGame.getState().setFlag('read.lina.tufu', true)
                        setProfile(true)
                      }}
                    >
                      {l.who}
                    </button>
                  ) : (
                    <span className="lina__msg-who">{l.who}</span>
                  )}
                </p>
                <p className="lina__msg-text">{l.text}</p>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (app !== 'home') {
    const list = DOCS.filter((d) => d.app === app)
    const title = app === 'ding' ? '钉钉' : app === 'wechat' ? '微信' : '日记'
    return (
      <div className="lina">
        <div className="appwin__bar">
          <button className="appwin__back" type="button" onClick={() => setApp('home')} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="appwin__title">{title}</span>
          <span className="appwin__spacer" />
        </div>
        <div className="link-list">
          {list.map((d) => (
            <button
              key={d.key}
              className="link-thread"
              type="button"
              onClick={() => {
                playSe('open')
                setDoc(d.key)
              }}
            >
              <span className="link-thread__avatar link-thread__avatar--task">
                {d.app === 'diary' ? '记' : d.title[0]}
              </span>
              <span className="link-thread__main">
                <span className="link-thread__row">
                  <span className="link-thread__name">{d.title}</span>
                  {flags[d.flag] === true ? <span className="lina__done">已看</span> : null}
                </span>
                <span className="link-thread__last">{d.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="lina">
      <div className="appwin__bar">
        <button className="appwin__back" type="button" onClick={onBack} aria-label="关闭">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="appwin__title">莉娜的手机</span>
        <span className="appwin__spacer" />
      </div>
      <div className="home__grid lina__grid">
        <button className="app" type="button" onClick={() => { playSe('open'); setApp('ding') }}>
          <span className="app__icon" style={{ background: '#2f6df0' }}>
            钉
          </span>
          <span className="app__label">钉钉</span>
        </button>
        <button className="app" type="button" onClick={() => { playSe('open'); setApp('wechat') }}>
          <span className="app__icon" style={{ background: '#1aad19' }}>
            微
          </span>
          <span className="app__label">微信</span>
        </button>
        <button className="app" type="button" onClick={() => { playSe('open'); setApp('diary') }}>
          <span className="app__icon" style={{ background: '#c9a227' }}>
            记
          </span>
          <span className="app__label">日记</span>
        </button>
      </div>
    </div>
  )
}
