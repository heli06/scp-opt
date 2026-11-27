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

  const markRead = () => {
    if (!open) return
    const st = useGame.getState()
    if (st.flags[open.flag] !== true) st.setFlag(open.flag, true)
    // 五份记录都看过就算读完；屠夫名片是补充线索，不再卡流程
    const all = DOCS.every((d) => useGame.getState().flags[d.flag] === true)
    if (all && useGame.getState().flags['read.lina.all'] !== true) {
      useGame.getState().setFlag('read.lina.all', true)
    }
  }

  // 打开时先看一眼：内容不满一屏就永远不会有滚动事件，直接算读完
  useEffect(() => {
    const el = bodyRef.current
    if (!open || !el) return
    if (el.scrollHeight <= el.clientHeight + 8) markRead()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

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
            <dt>签名</dt>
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
            markRead()
          }}
        >
          {open.key === 'ding_main' ? (
            <button
              className="lina__tufu"
              type="button"
              onClick={() => {
                playSe('open')
                useGame.getState().setFlag('read.lina.tufu', true)
                setProfile(true)
              }}
            >
              <span className="link-thread__avatar" style={{ background: '#3a4f66' }}>
                屠
              </span>
              <span className="lina__tufu-main">
                <span className="lina__tufu-name">屠夫 · 技术 VP</span>
                <span className="lina__tufu-hint">司马系统项目主导人</span>
              </span>
              <span className="lina__tufu-go">看资料 ›</span>
            </button>
          ) : null}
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
    const open = (key: string) => {
      playSe('open')
      setDoc(key)
    }

    // 钉钉：蓝色顶栏 + 四个页签 + 群公告条
    if (app === 'ding') {
      return (
        <div className="lina">
          <div className="ding__bar">
            <button className="appwin__back ding__back" type="button" onClick={() => setApp('home')} aria-label="返回">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <span className="ding__title">钉钉</span>
            <span className="ding__plus">＋</span>
          </div>
          <div className="ding__notice">群公告：司马系统已全量部署，请各位同事及时查看效能报告</div>
          <div className="ding__list">
            {list.map((d) => (
              <button key={d.key} className="ding__row link-thread" type="button" onClick={() => open(d.key)}>
                <span className="link-thread__avatar" style={{ background: '#2f6df0' }}>
                  {d.title[0]}
                </span>
                <span className="ding__row-main">
                  <span className="ding__row-top">
                    <span className="link-thread__name">{d.title}</span>
                    {flags[d.flag] === true ? <span className="lina__done">已看</span> : null}
                  </span>
                  <span className="ding__row-sub">{d.sub}</span>
                </span>
                {d.key === 'ding_main' ? <span className="ding__tag">群主</span> : null}
              </button>
            ))}
          </div>
          <div className="ding__tabs">
            {['消息', '文档', '通讯录', '我的'].map((t, i) => (
              <span key={t} className={i === 0 ? 'ding__tab is-on' : 'ding__tab'}>
                {t}
              </span>
            ))}
          </div>
        </div>
      )
    }

    // 日记：按月分组的卡片列表，点进去看正文
    if (app === 'diary') {
      const doc = list[0]
      const days = (doc?.lines ?? []).filter((l) => l.t === 'day')
      return (
        <div className="lina">
          <div className="diary__bar">
            <button className="appwin__back" type="button" onClick={() => setApp('home')} aria-label="返回">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <span className="appwin__title">日记</span>
            <span className="appwin__spacer" />
          </div>
          <p className="diary__month">十一月</p>
          {days.map((d, i) => (
            <button
              key={i}
              className="diary__card"
              type="button"
              onClick={() => open('diary')}
            >
              <span className="diary__date">{d.text}</span>
              <span className="diary__excerpt">
                {doc.lines.filter((l) => l.t === 'entry')[i]?.text ?? ''}
              </span>
              {doc && flags[doc.flag] === true ? <span className="lina__done">已看</span> : null}
            </button>
          ))}
        </div>
      )
    }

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
            <button key={d.key} className="link-thread" type="button" onClick={() => open(d.key)}>
              <span className="link-thread__avatar" style={{ background: '#1aad19' }}>
                {d.title[0]}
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
