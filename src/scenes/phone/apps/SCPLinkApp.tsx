import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { SCRIPT } from '../../../core/script'
import { useGame } from '../../../core/store'
import { MANUAL, NOTICES, PROFILE } from '../../../data/link'
import { BRIEF } from '../../../data/ch02'
import { drawCCTV, drawHume } from './cctv'
import { OAPanel } from './OAPanel'
import type { LinkTab } from '../../../core/types'

const TABS: { id: LinkTab; label: string }[] = [
  { id: 'chat', label: '通讯' },
  { id: 'task', label: '任务' },
  { id: 'notice', label: '通知' },
  { id: 'oa', label: 'OA' },
  { id: 'me', label: '我的' },
]

const PEOPLE: Record<string, { name: string; role?: string; time: string }> = {
  sylvia: { name: 'Sylvia', role: '外勤 3 组组长', time: '09:12' },
  d8832: { name: 'D-8832', role: '审讯通道', time: '15:52' },
  d9104: { name: 'D-9104', role: '审讯通道', time: '15:53' },
  sys: { name: '站点广播', role: '系统', time: '07:30' },
}

const SYS_LINES = [
  { who: 'sys', text: '【设施管理】4 号稳定锚将于明日 10:00-12:00 例行检修，期间本站现实稳定度下调至最低保障水平。' },
  { who: 'sys', text: '【安保处】B3 区门禁系统今晚 22:00 升级，升级期间请走侧门，刷卡无效。' },
]

// 已读状态放在组件外：切页签、重开应用都不丢，刷新页面才重置
const seenCounts: Record<string, number> = {}
let seenTask = false
let seenNotice = false

/** 找当前这一段里还没送达的第一句，用来做列表预览 */
function nextLine(from: number): string | null {
  for (let i = from + 1; i < SCRIPT.length; i++) {
    const s = SCRIPT[i]
    if (!s) break
    if (s.t === 'phone') return null
    if (s.t === 'chat') return s.text
  }
  return null
}

function Shot({ kind, className }: { kind: 'f1' | 'f2' | 'f3' | 'hume'; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (kind === 'hume') drawHume(c)
    else drawCCTV(c, Number(kind[1]) as 1 | 2 | 3)
  }, [kind])
  return <canvas ref={ref} className={className} />
}

export function SCPLinkApp({ onBack }: { onBack: () => void }) {
  const tab = useGame((s) => s.linkTab)
  const thread = useGame((s) => s.thread)
  const logs = useGame((s) => s.logs)
  const linkForm = useGame((s) => s.linkForm)
  const choice = useGame((s) => s.choice)
  const flags = useGame((s) => s.flags)
  const cursor = useGame((s) => s.cursor)

  const devParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null
  const [openThread, setOpenThread] = useState<string | null>(() => devParams?.get('thread') ?? null)
  const [openTask, setOpenTask] = useState(() => devParams?.get('task') === '1')
  const [zoom, setZoom] = useState<'f1' | 'f2' | 'f3' | 'hume' | null>(() =>
    devParams?.get('hume') === '1' ? 'hume' : null,
  )
  const [toast, setToast] = useState<string | null>(null)
  const [openEntry, setOpenEntry] = useState<string | null>(null)
  const [openCat, setOpenCat] = useState<string | null>(null)
  const alive = useRef(true)
  const msgsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2000)
    return () => window.clearTimeout(t)
  }, [toast])

  // 切换页签就收起详情（值没变时不重置，兼容 StrictMode 的重复挂载）
  const prevTab = useRef(tab)
  useEffect(() => {
    if (prevTab.current === tab) return
    prevTab.current = tab
    setOpenThread(null)
    setOpenTask(false)
  }, [tab])

  // 需要做选择时，把对应的详情页打开，别让玩家对着列表点按钮
  useEffect(() => {
    if (!choice) return
    if (tab === 'task') setOpenTask(true)
    if (tab === 'chat' && thread && !openThread) setOpenThread(thread)
  }, [choice, tab, thread, openThread])

  // 打开过就算已读
  useEffect(() => {
    if (openTask) seenTask = true
  }, [openTask])
  useEffect(() => {
    if (tab === 'notice') seenNotice = true
  }, [tab])

  const stepType = SCRIPT[cursor]?.t
  const stepThread = SCRIPT[cursor]?.t === 'phone' ? SCRIPT[cursor].thread : undefined

  const enterThread = (id: string) => {
    playSe('open')
    setOpenThread(id)
  }

  // 开发期模拟「点了某个会话」，用来验证自动接通
  useEffect(() => {
    const target = devParams?.get('tap')
    if (!target) return
    const id = window.setTimeout(() => setOpenThread(target), 260)
    return () => window.clearTimeout(id)
  }, [])

  // 剧本停在这个会话上、玩家也确实看着它 —— 对话就开始往下走。
  // 这样「先点进去、脚本后到」也能接上，不会卡在空白会话里。
  const isChatStep = stepType === 'chat'
  useEffect(() => {
    if (stepType !== 'phone' || !stepThread || openThread !== stepThread) return
    const t = window.setTimeout(() => {
      if (alive.current) useGame.getState().advance()
    }, 460)
    return () => window.clearTimeout(t)
  }, [stepType, stepThread, openThread])

  const lines = openThread === 'sys' ? SYS_LINES : openThread ? logs[openThread] ?? [] : []

  useEffect(() => {
    if (!isChatStep || choice || !openThread || openThread !== thread || openThread === 'sys') return
    const last = lines[lines.length - 1]
    const ms = 520 + Math.min(1250, (last?.text.length ?? 0) * 32)
    const t = window.setTimeout(() => {
      if (alive.current) useGame.getState().advance()
    }, ms)
    return () => window.clearTimeout(t)
  }, [cursor, isChatStep, choice, openThread, thread, lines.length])

  // 打开会话先落到底部，之后来新消息跟随；玩家往上翻历史时不打断
  const openedRef = useRef<string | null>(null)
  useEffect(() => {
    const el = msgsRef.current
    if (!el) return
    const fresh = openedRef.current !== openThread
    openedRef.current = openThread
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160
    if (fresh || nearBottom) el.scrollTop = el.scrollHeight
  }, [openThread, lines.length])

  // 已读计数：只有真正看过的条数才算已读
  useEffect(() => {
    if (!openThread) return
    seenCounts[openThread] = openThread === 'sys' ? SYS_LINES.length : logs[openThread]?.length ?? 0
  }, [openThread, logs])

  const added = {
    d8832: flags['ch02.added.d8832'] === true,
    d9104: flags['ch02.added.d9104'] === true,
  }

  const pickName = (id: 'd8832' | 'd9104') => {
    const st = useGame.getState()
    if (st.flags[`ch02.added.${id}`] === true) return
    playSe('click')
    st.setFlag(`ch02.added.${id}`, true)
    setToast(`已将 ${id === 'd8832' ? 'D-8832' : 'D-9104'} 加入通讯`)
    const next = { ...st.flags, [`ch02.added.${id}`]: true }
    if (next['ch02.added.d8832'] === true && next['ch02.added.d9104'] === true) {
      window.setTimeout(() => useGame.getState().setFlag('ch02.added', true), 760)
    }
  }

  const threads = ['sylvia', ...(added.d8832 ? ['d8832'] : []), ...(added.d9104 ? ['d9104'] : []), 'sys']
  const meta = openThread ? PEOPLE[openThread] : null

  const chatUnread = threads.some((id) => {
    const msgs = id === 'sys' ? SYS_LINES : logs[id] ?? []
    const pending = id === thread && !msgs.length ? nextLine(cursor) : null
    return msgs.length + (pending ? 1 : 0) > (seenCounts[id] ?? 0)
  })
  const taskUnread = !seenTask
  const noticeUnread = !seenNotice
  const cats = Array.from(new Set(MANUAL.map((m) => m.cat)))
  const entry = openEntry ? MANUAL.find((m) => m.id === openEntry) : undefined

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
        {tab === 'chat' && !openThread ? (
          <div className="link-list">
            {threads.map((id) => {
              const p = PEOPLE[id]
              if (!p) return null
              const msgs = id === 'sys' ? SYS_LINES : logs[id] ?? []
              const last = msgs[msgs.length - 1]
              const pending = id === thread && !last ? nextLine(cursor) : null
              const unreadCount = msgs.length + (pending ? 1 : 0) - (seenCounts[id] ?? 0)
              const unread = unreadCount > 0
              return (
                <button key={id} className="link-thread" type="button" onClick={() => enterThread(id)}>
                  <span className="link-thread__avatar">{p.name[0]}</span>
                  <span className="link-thread__main">
                    <span className="link-thread__row">
                      <span className="link-thread__name">
                        {p.name}
                        {p.role ? <em className="link-thread__role">{p.role}</em> : null}
                      </span>
                      <span className="link-thread__time">{p.time}</span>
                    </span>
                    <span className="link-thread__last">{last?.text ?? pending ?? '暂无消息'}</span>
                  </span>
                  {unread ? <span className="link-thread__badge">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
                </button>
              )
            })}
          </div>
        ) : null}

        {tab === 'chat' && openThread && meta ? (
          <div className="link-chat">
            <div className="link-chat__head">
              <button className="link-chat__back" type="button" onClick={() => setOpenThread(null)}>
                ‹ 通讯
              </button>
              <span className="link-chat__who">{meta.name}</span>
              <span className="link-chat__live">
                <i />
                语音转文字
              </span>
            </div>
            <div className="link-chat__msgs" ref={msgsRef}>
              {lines.length === 0 ? (
                <p className="link-empty">{stepThread === openThread ? '正在接通…' : '还没有记录'}</p>
              ) : (
                lines.map((m, i) => (
                  <div key={i} className={m.who === 'me' ? 'link-msg is-me' : 'link-msg'}>
                    {m.who === 'me' ? null : <span className="link-msg__who">{PEOPLE[m.who]?.name ?? m.who}</span>}
                    {m.text}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {tab === 'task' && !openTask ? (
          <div className="link-list">
            <button className="link-thread" type="button" onClick={() => { playSe('open'); setOpenTask(true) }}>
              <span className="link-thread__avatar link-thread__avatar--task">T</span>
              <span className="link-thread__main">
                <span className="link-thread__row">
                  <span className="link-thread__name">{BRIEF.title}</span>
                  <span className="link-thread__time">{BRIEF.state}</span>
                </span>
                <span className="link-thread__last">
                  {BRIEF.code} · {BRIEF.summary}
                </span>
              </span>
            </button>
            <p className="link-empty">暂无其它任务</p>
          </div>
        ) : null}

        {tab === 'task' && openTask ? (
          <div className="link-pane">
            <button className="link-chat__back link-chat__back--top" type="button" onClick={() => setOpenTask(false)}>
              ‹ 任务列表
            </button>

            <div className="report">
              <div className="report__head">
                <span className="report__code">{BRIEF.code}</span>
                <span className="report__state">{BRIEF.state}</span>
              </div>
              <h3 className="report__title">{BRIEF.title}</h3>

              <dl className="report__meta">
                <dt>发件人</dt>
                <dd>
                  {BRIEF.from} · {BRIEF.fromTitle}
                </dd>
                <dt>优先级</dt>
                <dd>{BRIEF.priority}</dd>
                <dt>状态</dt>
                <dd>{BRIEF.state}</dd>
              </dl>
            </div>

            <section className="report__sec">
              <h4>事故概述</h4>
              <p>
                {BRIEF.overview.split(/(D-\d{4})/g).map((p, i) => {
                  const m = /^D-(\d{4})$/.exec(p)
                  if (!m) return <span key={i}>{p}</span>
                  const id = `d${m[1]}` as 'd8832' | 'd9104'
                  return (
                    <button key={i} type="button" className={added[id] ? 'namechip is-added' : 'namechip'} onClick={() => pickName(id)}>
                      {p}
                    </button>
                  )
                })}
              </p>
            </section>

            <section className="report__sec">
              <h4>现场影像记录</h4>
              {BRIEF.frames.map((f, i) => (
                <figure key={f.id} className="report__fig">
                  <button type="button" className="shot" onClick={() => setZoom(('f' + (i + 1)) as 'f1')}>
                    <Shot kind={('f' + (i + 1)) as 'f1'} className="shot__cv" />
                  </button>
                  <figcaption>
                    <span className="report__figlabel">
                      {f.label} {f.time}
                    </span>
                    {f.cap}
                  </figcaption>
                </figure>
              ))}
            </section>

            <section className="report__sec">
              <h4>环境监测数据</h4>
              <table className="report__table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>休谟指数</th>
                  </tr>
                </thead>
                <tbody>
                  {BRIEF.env.map((e) => (
                    <tr key={e.time}>
                      <td>{e.time}</td>
                      <td className={e.value === '98.0' ? 'is-low' : undefined}>{e.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="shot shot--wide" onClick={() => setZoom('hume')}>
                <Shot kind="hume" className="shot__cv" />
              </button>
            </section>

            <section className="report__sec">
              <h4>任务目标</h4>
              <p>{BRIEF.goal}</p>
            </section>

            <section className="report__sec">
              <h4>备注</h4>
              <p className="report__note">{BRIEF.note}</p>
            </section>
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
            {linkForm ? (
              <OAPanel form={linkForm} />
            ) : (
              <>
                <div className="link-oa">
                  {['模因使用申请', '模因疫苗接种', '远程精神催眠', '人员与工位查询', '会议室安排', '设备借用'].map(
                    (label) => (
                      <button
                        key={label}
                        className="link-oa__item"
                        type="button"
                        onClick={() => {
                          playSe('deny')
                          setToast('权限不足 · 需部门主管授权')
                        }}
                      >
                        <span className="link-oa__label">{label}</span>
                        <span className="link-oa__lock">未开放</span>
                      </button>
                    ),
                  )}
                </div>
                <p className="link-empty">你的编级暂未获得流程发起权限</p>
              </>
            )}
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
            {cats.map((c) => {
              const items = MANUAL.filter((m) => m.cat === c)
              const on = openCat === c
              return (
                <div key={c} className="link-manual">
                  <button
                    className={on ? 'link-manual__head is-on' : 'link-manual__head'}
                    type="button"
                    onClick={() => {
                      playSe('click')
                      setOpenCat(on ? null : c)
                    }}
                  >
                    <span className="link-manual__cat">{c}</span>
                    <em className="link-manual__count">{items.length}</em>
                    <i className="link-manual__arrow">{on ? '−' : '+'}</i>
                  </button>
                  {on ? (
                    <div className="link-manual__items">
                      {items.map((m) => (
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
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </div>

      {choice ? (
        <div className="link-choice">
          {choice.prompt ? <p className="link-choice__prompt">{choice.prompt}</p> : null}
          <div className="link-choice__row">
            {choice.options.map((o, i) => (
              <button
                key={o.label}
                type="button"
                className="link-choice__btn"
                onClick={() => {
                  playSe('click')
                  useGame.getState().choose(i)
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="link__tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'link-tab is-on' : 'link-tab'}
            onClick={() => {
              playSe('click')
              useGame.setState({ linkTab: t.id })
            }}
          >
            {t.label}
            {(t.id === 'chat' && chatUnread) || (t.id === 'task' && taskUnread) || (t.id === 'notice' && noticeUnread) ? (
              <em className="link-tab__dot" />
            ) : null}
          </button>
        ))}
      </div>

      {zoom ? (
        <div className="shot-zoom" onClick={() => setZoom(null)}>
          <Shot kind={zoom} className="shot-zoom__cv" />
          <span className="shot-zoom__hint">点击关闭</span>
        </div>
      ) : null}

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
