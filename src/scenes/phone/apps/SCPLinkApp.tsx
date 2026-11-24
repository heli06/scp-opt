import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { SCRIPT } from '../../../core/script'
import { useGame } from '../../../core/store'
import { markSeen, unreadOf } from '../../../core/unread'
import { MANUAL, NOTICES, PROFILE } from '../../../data/link'
import { BRIEF } from '../../../data/ch02'
import { replaySub, subState } from '../../../data/interrogation'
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

const PEOPLE: Record<string, { name: string; role?: string; time: string; voice?: boolean }> = {
  sylvia: { name: 'Sylvia', role: '外勤 3 组组长', time: '09:12' },
  d8832: { name: 'D-8832', role: '涉案人员', time: '15:52', voice: true },
  d9104: { name: 'D-9104', role: '受伤人员', time: '15:53', voice: true },
  sys: { name: '系统通知', role: '系统', time: '07:30' },
}

/** 系统通知里的常驻条目 */
const SYS_NOTICES = [
  {
    id: 'anchor',
    from: '设施管理',
    time: '今日 07:30',
    title: '4 号稳定锚例行检修',
    body: '明日 10:00-12:00 期间，本站现实稳定度下调至最低保障水平。请勿在此期间进行异常操作。',
    warn: true,
  },
  {
    id: 'door',
    from: '安保处',
    time: '今日 08:12',
    title: 'B3 区门禁系统升级',
    body: '今晚 22:00 升级，期间请走侧门，刷卡无效。',
    warn: false,
  },
]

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
  const choice = useGame((s) => s.choice)
  const flags = useGame((s) => s.flags)
  const cursor = useGame((s) => s.cursor)

  // OA 表单什么时候出现，看的是玩家权限，不是剧本硬塞
  const oaPanel =
    flags['oa.vax.available'] === true && flags['oa.vax.done'] !== true
      ? 'vaccine'
      : flags['oa.dtest.available'] === true && flags['oa.dtest.submitted'] !== true
        ? 'dtest'
        : null
  const oaSubmitted = flags['oa.dtest.submitted'] === true

  const devParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null
  const [openThread, setOpenThread] = useState<string | null>(() => devParams?.get('thread') ?? null)
  const [openTask, setOpenTask] = useState(() => devParams?.get('task') === '1')
  const [zoom, setZoom] = useState<'f1' | 'f2' | 'f3' | 'hume' | null>(() =>
    devParams?.get('hume') === '1' ? 'hume' : null,
  )
  const [toast, setToast] = useState<string | null>(null)
  const [openEntry, setOpenEntry] = useState<string | null>(null)
  const [openCat, setOpenCat] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [typing, setTyping] = useState(false)
  const alive = useRef(true)
  const bottomRef = useRef<HTMLDivElement>(null)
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

  const prevTab = useRef(tab)
  useEffect(() => {
    if (prevTab.current === tab) return
    prevTab.current = tab
    setOpenThread(null)
    setOpenTask(false)
  }, [tab])



  useEffect(() => {
    if (openTask) seenTask = true
    useGame.getState().setUiOpenTask(openTask)
  }, [openTask])
  useEffect(() => {
    if (tab === 'notice') seenNotice = true
  }, [tab])

  const stepType = SCRIPT[cursor]?.t
  const stepThread = SCRIPT[cursor]?.t === 'phone' ? SCRIPT[cursor].thread : undefined

  useEffect(() => {
    const target = devParams?.get('tap')
    if (!target) return
    const id = window.setTimeout(() => setOpenThread(target), 260)
    return () => window.clearTimeout(id)
  }, [])

  const enterThread = (id: string) => {
    playSe('open')
    setOpenThread(id)
  }

  const sub = openThread ? subState(openThread, flags) : null
  const subLines = openThread && sub ? replaySub(openThread, flags) : null
  const lines = subLines ?? logs[openThread ?? ''] ?? []

  /** 往后找下一句要出现的话，用来决定「正在输入」要停多久 */
  const upcoming = (() => {
    for (let i = cursor + 1; i < SCRIPT.length; i++) {
      const s = SCRIPT[i]
      if (!s) break
      if (s.t === 'setFlag' || s.t === 'mark' || s.t === 'openWall') continue
      if (s.t === 'chat') return s.text
      return ''
    }
    return ''
  })()

  const replyDelay = 900 + Math.min(700, upcoming.length * 20)

  // 有人发消息：只投递，不切界面。谁想什么时候看，由玩家自己决定。
  const pushing = useGame((s) => s.pushing)
  const delivering = useGame((s) => s.delivering)

  useEffect(() => {
    if (!pushing) return
    const t = window.setTimeout(() => {
      if (alive.current) useGame.getState().advance()
    }, pushing.delay)
    return () => window.clearTimeout(t)
  }, [pushing])

  // 投递中：玩家没在看这个会话，消息也照常进未读，一条一条来
  useEffect(() => {
    if (!delivering || !openThread || openThread === thread) return
    if (stepType !== 'chat') return
    const t = window.setTimeout(() => {
      if (alive.current) useGame.getState().advance()
    }, 1200)
    return () => window.clearTimeout(t)
  }, [delivering, stepType, openThread, thread, cursor])

  // 剧本停在某个会话上、玩家也看着它：先亮一下「正在输入」，再让第一条进来。
  // 别人主动发消息的那种，多等两秒，像是对面真的在打字。
  useEffect(() => {
    if (stepType !== 'phone' || !stepThread || openThread !== stepThread) return
    setTyping(true)
    const t = window.setTimeout(() => {
      setTyping(false)
      if (alive.current) useGame.getState().advance()
    }, 620)
    return () => {
      window.clearTimeout(t)
      setTyping(false)
    }
  }, [stepType, stepThread, openThread])

  // 审讯子流程：下一步是对话就等一会儿再放出来
  const subNext = sub && sub.kind === 'chat' && sub.step && 'text' in sub.step ? sub.step.text : ''
  useEffect(() => {
    if (!openThread || !sub || sub.kind !== 'chat') return
    setTyping(true)
    const ms = 900 + Math.min(700, subNext.length * 20)
    const t = window.setTimeout(() => {
      setTyping(false)
      if (alive.current) useGame.getState().tickSub(openThread)
    }, ms)
    return () => {
      window.clearTimeout(t)
      setTyping(false)
    }
  }, [openThread, sub?.cur, sub?.kind, subNext])

  // 主线：停在一条对话上，或者刚答完一个选项，都先等一会儿再推进。
  // 消息本身由进度推导，不推就不会出现，所以「正在输入」必然先于它。
  const answered = stepType === 'choice' && typeof flags[`pick.${cursor}`] === 'number'
  useEffect(() => {
    if (sub || !openThread || openThread !== thread) return
    if (choice) return
    if (stepType !== 'chat' && !answered) return
    setTyping(upcoming.length > 0)
    const t = window.setTimeout(() => {
      setTyping(false)
      if (alive.current) useGame.getState().advance()
    }, replyDelay)
    return () => {
      window.clearTimeout(t)
      setTyping(false)
    }
  }, [cursor, stepType, answered, choice, openThread, thread, replyDelay, upcoming, sub])

  // 滚动：内容变高、或者容器被选项条挤矮，都要重新贴到底
  const stickBottom = () => {
    const el = msgsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }

  useEffect(() => {
    const el = msgsRef.current
    if (!el) return
    const id = requestAnimationFrame(stickBottom)
    // 选项条出现/消失会改变容器高度，内容增长不会 —— 两种都要跟
    const ro = new ResizeObserver(() => stickBottom())
    ro.observe(el)
    return () => {
      cancelAnimationFrame(id)
      ro.disconnect()
    }
  }, [openThread])

  useEffect(() => {
    const id = requestAnimationFrame(stickBottom)
    return () => cancelAnimationFrame(id)
  }, [lines.length, typing])

  useEffect(() => {
    if (!openThread) return
    markSeen(openThread, lines.length + (openThread === 'sys' ? SYS_NOTICES.length : 0))
    // 看过系统通知，剧本才继续
    if (openThread === 'sys' && lines.length > 0 && flags['notice.read'] !== true) {
      useGame.getState().setFlag('notice.read', true)
    }
  }, [openThread, logs, lines.length, flags])

  // 有新消息进来、而且玩家没在看那个会话：闪一条横幅，点它才进（和微信一样）
  const [banner, setBanner] = useState<{ thread: string; text: string } | null>(null)
  const lenRef = useRef<Record<string, number>>({})
  const lenInited = useRef(false)
  useEffect(() => {
    if (!lenInited.current) {
      lenInited.current = true
      for (const k of Object.keys(logs)) lenRef.current[k] = logs[k].length
      return
    }
    let fresh: { thread: string; text: string } | null = null
    for (const k of Object.keys(logs)) {
      const n = logs[k].length
      const prev = lenRef.current[k] ?? 0
      if (n > prev && k !== openThread && k !== 'sys') {
        fresh = { thread: k, text: logs[k][n - 1].text }
      }
      lenRef.current[k] = n
    }
    if (!fresh) return
    setBanner(fresh)
    const t = window.setTimeout(() => setBanner(null), 4200)
    return () => window.clearTimeout(t)
  }, [logs, openThread])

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
  }

  const threads = ['sylvia', ...(added.d8832 ? ['d8832'] : []), ...(added.d9104 ? ['d9104'] : []), 'sys']
  const meta = openThread ? PEOPLE[openThread] : null

  const chatUnread = threads.some((id) => {
    const msgs = logs[id] ?? []
    const base = msgs.length + (id === 'sys' ? SYS_NOTICES.length : 0)
    const pending = id === thread && !msgs.length ? nextLine(cursor) : null
    return unreadOf(id, base + (pending ? 1 : 0)) > 0
  })
  const taskUnread = !seenTask
  const noticeUnread = !seenNotice

  // 搜索：输入编号或名字都能命中还没加入通讯的人
  const q2 = q.trim().toLowerCase()
  const searchHits = q2
    ? BRIEF.people.filter((p) => {
        const id = p.id as 'd8832' | 'd9104'
        if (added[id]) return false
        return p.name.toLowerCase().includes(q2) || p.name.toLowerCase().replace('d-', '').includes(q2)
      })
    : []

  const subOpts =
    sub && sub.kind === 'options' && sub.step && 'options' in sub.step ? sub.step.options : null
  const showSubCard = Boolean(subOpts && sub && sub.cur === 0)
  // 选项只在看着这个会话时出现，否则玩家会在别的页面看到莫名其妙的按钮
  const mainOpts = choice && openThread === thread ? choice.options : null
  const bottomOpts = showSubCard ? null : subOpts ?? mainOpts

  const cats = Array.from(new Set(MANUAL.map((m) => m.cat)))
  const entry = openEntry ? MANUAL.find((m) => m.id === openEntry) : undefined

  const pick = (i: number) => {
    playSe('click')
    if (subOpts && openThread) useGame.getState().pickSub(openThread, i)
    else useGame.getState().choose(i)
  }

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

      {banner && openThread !== banner.thread ? (
        <button
          className="toast"
          type="button"
          onClick={() => {
            playSe('open')
            setOpenThread(banner.thread)
            setBanner(null)
          }}
        >
          <span className="toast__avatar">{PEOPLE[banner.thread]?.name[0] ?? '?'}</span>
          <span className="toast__main">
            <span className="toast__from">{PEOPLE[banner.thread]?.name ?? banner.thread}</span>
            <span className="toast__text">{banner.text}</span>
          </span>
          <span className="toast__time">现在</span>
        </button>
      ) : null}

      <div className="link__body">
        {tab === 'chat' && !openThread ? (
          <div className="link-list">
            <div className="link-search">
              <input
                className="link-search__input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索编号或姓名"
              />
            </div>
            {searchHits.map((p) => (
              <div key={p.id} className="link-hit">
                <span className="link-hit__name">{p.name}</span>
                <span className="link-hit__tag">{p.tag}</span>
                <button
                  className="link-hit__btn"
                  type="button"
                  onClick={() => {
                    pickName(p.id as 'd8832' | 'd9104')
                    setQ('')
                  }}
                >
                  加入通讯
                </button>
              </div>
            ))}
            {threads.map((id) => {
              const p = PEOPLE[id]
              if (!p) return null
              const msgs = logs[id] ?? []
              const last = msgs[msgs.length - 1]
              const pending = id === thread && !last ? nextLine(cursor) : null
              const base = msgs.length + (id === 'sys' ? SYS_NOTICES.length : 0)
              const unreadCount = unreadOf(id, base + (pending ? 1 : 0))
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
                    <span className="link-thread__last">
                      {last?.text ?? pending ?? (id === 'sys' ? SYS_NOTICES[0].title : '暂无消息')}
                    </span>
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
              <span className={meta.voice ? 'link-chat__live' : 'link-chat__online'}>
                {meta.voice ? (
                  <>
                    <i />
                    语音转文字
                  </>
                ) : (
                  '在线'
                )}
              </span>
            </div>
            <div className="link-chat__msgs" ref={msgsRef}>
              {lines.length === 0 && !showSubCard ? (
                <p className="link-empty">{stepThread === openThread ? '正在接通…' : '还没有记录'}</p>
              ) : null}

              {showSubCard ? (
                <div className="subcard">
                  <p className="subcard__title">远程审讯通道</p>
                  <p className="subcard__who">
                    {meta.name} · {meta.role}
                  </p>
                  <p className="subcard__hint">语音转文字已开启</p>
                  <button className="subcard__btn" type="button" onClick={() => pick(0)}>
                    发起审讯
                  </button>
                </div>
              ) : null}

              {openThread === 'sys'
                ? SYS_NOTICES.map((n) => (
                    <div key={n.id} className={n.warn ? 'syscard is-warn' : 'syscard'}>
                      <div className="syscard__row">
                        <span className="syscard__from">{n.from}</span>
                        <span className="syscard__time">{n.time}</span>
                      </div>
                      <h4 className="syscard__title">{n.title}</h4>
                      <p className="syscard__body">{n.body}</p>
                    </div>
                  ))
                : null}

              {lines.map((m, i) =>
                m.file ? (
                  <button
                    key={i}
                    className="filecard"
                    type="button"
                    onClick={() => {
                      if (SCRIPT[cursor]?.t !== 'file') return
                      playSe('click')
                      useGame.getState().advance()
                    }}
                  >
                    <span className="filecard__icon">APK</span>
                    <span className="filecard__main">
                      <span className="filecard__name">{m.file.name}</span>
                      <span className="filecard__meta">
                        {m.file.size}
                        {m.file.tag ? ` · ${m.file.tag}` : ''}
                      </span>
                    </span>
                    <span className="filecard__act">
                      {SCRIPT[cursor]?.t === 'file' ? '打开' : '已安装'}
                    </span>
                  </button>
                ) : m.who === 'sys' ? (
                  <div key={i} className="syscard is-warn">
                    <div className="syscard__row">
                      <span className="syscard__from">OA 审批</span>
                      <span className="syscard__time">刚刚</span>
                    </div>
                    <p className="syscard__body">{m.text}</p>
                  </div>
                ) : (
                  <div key={i} className={m.who === 'me' ? 'link-msg is-me' : 'link-msg'}>
                    {m.who === 'me' ? null : <span className="link-msg__who">{PEOPLE[m.who]?.name ?? m.who}</span>}
                    {m.text}
                  </div>
                ),
              )}

              {typing ? (
                <div className="link-msg link-typing">
                  <span />
                  <span />
                  <span />
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>
          </div>
        ) : null}

        {tab === 'task' && !openTask ? (
          <div className="link-list">
            <button
              className="link-thread"
              type="button"
              onClick={() => {
                playSe('open')
                setOpenTask(true)
              }}
            >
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
                    <button
                      key={i}
                      type="button"
                      className={added[id] ? 'namechip is-added' : 'namechip'}
                      onClick={() => pickName(id)}
                    >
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
            {oaPanel ? (
              <OAPanel form={oaPanel} />
            ) : (
              <>
                {oaSubmitted ? (
                  <div className="oa__done">
                    <p className="oa__doneid">OA-20261125-0087</p>
                    <p className="oa__donestate">已提交 · 等待自动审批系统处理</p>
                  </div>
                ) : null}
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
                <p className="link-empty">其它流程暂未对本编级开放</p>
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

      {bottomOpts?.length ? (
        <div className="link-choice">
          {choice?.prompt && !subOpts ? <p className="link-choice__prompt">{choice.prompt}</p> : null}
          <div className="link-choice__row">
            {bottomOpts.map((o, i) => (
              <button key={o.label} type="button" className="link-choice__btn" onClick={() => pick(i)}>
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
