import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { MANUAL, NOTICES, PROFILE, TASK, THREADS, type LinkMessage } from '../../../data/link'

type Tab = 'chat' | 'task' | 'notice' | 'oa' | 'me'

const OA_ITEMS = [
  { id: 'meme', label: '模因使用申请' },
  { id: 'vaccine', label: '模因疫苗接种' },
  { id: 'hypno', label: '远程精神催眠' },
  { id: 'staff', label: '人员与工位查询' },
  { id: 'room', label: '会议室安排' },
  { id: 'device', label: '设备借用' },
]

const TABS: { id: Tab; label: string }[] = [
  { id: 'chat', label: '通讯' },
  { id: 'task', label: '任务' },
  { id: 'notice', label: '通知' },
  { id: 'oa', label: 'OA' },
  { id: 'me', label: '我的' },
]

export function SCPLinkApp({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('chat')
  const [openThread, setOpenThread] = useState<string | null>(null)
  const [openEntry, setOpenEntry] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<LinkMessage[]>(THREADS[0].messages)
  const [asked, setAsked] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(t)
  }, [toast])

  const thread = openThread ? THREADS.find((t) => t.id === openThread) : undefined
  const entry = openEntry ? MANUAL.find((m) => m.id === openEntry) : undefined

  const reply = (opt: { reply: string; answer: string }) => {
    setAsked(true)
    setMsgs((m) => [...m, { me: true, text: opt.reply }])
    window.setTimeout(() => {
      if (!alive.current) return
      setMsgs((m) => [...m, { text: opt.answer }])
    }, 900)
  }

  const cats = Array.from(new Set(MANUAL.map((m) => m.cat)))

  return (
    <div className="link">
      <div className="link__top">
        <button className="link__back" type="button" onClick={onBack} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="link__logo">SCP-LINK</span>
        <span className="link__lv">LV.2 · C级</span>
        <span className="link__dot" />
      </div>

      <div className="link__body">
        {tab === 'chat' && !thread ? (
          <div className="link-list">
            {THREADS.map((t) => (
              <button key={t.id} className="link-thread" type="button" onClick={() => setOpenThread(t.id)}>
                <span className="link-thread__avatar">{t.name[0]}</span>
                <span className="link-thread__main">
                  <span className="link-thread__row">
                    <span className="link-thread__name">
                      {t.name}
                      {t.role ? <em className="link-thread__role">{t.role}</em> : null}
                    </span>
                    <span className="link-thread__time">{t.time}</span>
                  </span>
                  <span className="link-thread__last">{t.messages[t.messages.length - 1]?.text}</span>
                </span>
                {t.unread > 0 ? <span className="link-thread__badge">{t.unread}</span> : null}
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'chat' && thread ? (
          <div className="link-chat">
            <div className="link-chat__head">
              <button className="link-chat__back" type="button" onClick={() => setOpenThread(null)}>
                ‹ 返回
              </button>
              <span>{thread.name}</span>
            </div>
            <div className="link-chat__msgs">
              {msgs.map((m, i) => (
                <div key={i} className={m.me ? 'link-msg is-me' : 'link-msg'}>
                  {m.text}
                </div>
              ))}
            </div>
            {thread.options && !asked ? (
              <div className="link-chat__opts">
                {thread.options.map((o) => (
                  <button key={o.label} type="button" className="link-opt" onClick={() => reply(o)}>
                    {o.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'task' ? (
          <div className="link-pane">
            <div className="link-task">
              <div className="link-task__row">
                <span className="link-task__code">{TASK.code}</span>
                <span className="link-task__status">{TASK.status}</span>
              </div>
              <h3 className="link-task__title">{TASK.title}</h3>
              <p className="link-task__brief">{TASK.brief}</p>
              <ul className="link-task__steps">
                {TASK.steps.map((s) => (
                  <li key={s.text} className={s.done ? 'is-done' : ''}>
                    <span className="link-task__tick">{s.done ? '✓' : '·'}</span>
                    {s.text}
                  </li>
                ))}
              </ul>
            </div>
            <p className="link-empty">暂无其它指派任务</p>
          </div>
        ) : null}

        {tab === 'notice' ? (
          <div className="link-pane">
            {NOTICES.map((n) => (
              <div key={n.id} className={n.level === 'warn' ? 'link-notice is-warn' : 'link-notice'}>
                <div className="link-notice__row">
                  <span className="link-notice__from">{n.from}</span>
                  <span className="link-notice__time">{n.time}</span>
                </div>
                <h4 className="link-notice__title">{n.title}</h4>
                <p className="link-notice__body">{n.body}</p>
              </div>
            ))}
          </div>
        ) : null}

        {tab === 'oa' ? (
          <div className="link-pane">
            <div className="link-oa">
              {OA_ITEMS.map((item) => (
                <button
                  key={item.id}
                  className="link-oa__item"
                  type="button"
                  onClick={() => {
                    playSe('deny')
                    setToast('权限不足 · 需部门主管授权')
                  }}
                >
                  <span className="link-oa__label">{item.label}</span>
                  <span className="link-oa__lock">未开放</span>
                </button>
              ))}
            </div>
            <p className="link-empty">你的编级暂未获得流程发起权限</p>
          </div>
        ) : null}

        {tab === 'me' ? (
          <div className="link-pane">
            <div className="link-card">
              {PROFILE.map((p) => (
                <div key={p.k} className="link-row">
                  <span className="link-row__k">{p.k}</span>
                  <span className="link-row__v">{p.v}</span>
                </div>
              ))}
            </div>

            <h4 className="link-sub">新人手册</h4>
            {cats.map((c) => (
              <div key={c} className="link-manual">
                <span className="link-manual__cat">{c}</span>
                <div className="link-manual__items">
                  {MANUAL.filter((m) => m.cat === c).map((m) => (
                    <button
                      key={m.id}
                      className="link-manual__item"
                      type="button"
                      onClick={() => {
                        playSe('click')
                        setOpenEntry(m.id)
                      }}
                    >
                      <span className="link-manual__term">{m.term}</span>
                      <span className="link-manual__short">{m.short}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="link__tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'link-tab is-on' : 'link-tab'}
            onClick={() => {
              playSe('click')
              setTab(t.id)
              setOpenThread(null)
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {entry ? (
        <div className="link-sheet" onClick={() => setOpenEntry(null)}>
          <div className="link-sheet__card" onClick={(e) => e.stopPropagation()}>
            <span className="link-sheet__cat">{entry.cat}</span>
            <h3 className="link-sheet__term">{entry.term}</h3>
            <p className="link-sheet__short">{entry.short}</p>
            <p className="link-sheet__body">{entry.body}</p>
            <button className="link-sheet__close" type="button" onClick={() => setOpenEntry(null)}>
              关闭
            </button>
          </div>
        </div>
      ) : null}

      {toast ? <div className="link-toast">{toast}</div> : null}
    </div>
  )
}
