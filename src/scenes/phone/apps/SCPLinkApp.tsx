import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { SCRIPT } from '../../../core/script'
import { useGame } from '../../../core/store'
import { seenKey, seenOf } from '../../../core/unread'
import { inboxCount, inboxLines, pendingLine } from '../../../core/inbox'
import { SYS_NOTICES } from '../../../data/sys'
import { MANUAL, NOTICES, PROFILE } from '../../../data/link'
import { AFTER_DOCS } from '../../../data/after'
import { AfterDocSheet } from './AfterDocSheet'
import { BRIEF } from '../../../data/ch02'
import { taskState, visibleTasks } from '../../../data/tasks'
import { caseOfTask } from '../../../data/reasoning'
import { MailCrawl, MAIL_TASK_CODE } from './MailCrawl'
import { canReason, isDone } from '../../../core/reason'
import { replaySub, subState } from '../../../data/interrogation'
import { drawCCTV, drawHume } from './cctv'
import { OAPanel } from './OAPanel'
import { isWechatThread } from '../../../data/wechat'
import { ChatInput } from './ChatInput'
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





/** 找当前这一段里还没送达的第一句，用来做列表预览 */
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
  const pendingList = useGame((s) => s.pending)

  const devParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null
  // OA 首页永远是入口列表；点哪一项才进哪个表单
  const [oaForm, setOaForm] = useState<string | null>(null)
  const [openThread, setOpenThread] = useState<string | null>(() => {
    // 从横幅/大肥鱼跳进来时直接落在会话上，不要先闪一下列表
    const req = useGame.getState().openReq
    return req && !isWechatThread(req) ? req : devParams?.get('thread') ?? null
  })
  const [openTask, setOpenTask] = useState<string | null>(() =>
    devParams?.get('task') === '1' ? BRIEF.code : null,
  )
  const [zoom, setZoom] = useState<'f1' | 'f2' | 'f3' | 'hume' | null>(() =>
    devParams?.get('hume') === '1' ? 'hume' : null,
  )
  const [toast, setToast] = useState<string | null>(null)
  const [openEntry, setOpenEntry] = useState<string | null>(null)
  const [openCat, setOpenCat] = useState<string | null>(null)
  const [q, setQ] = useState('')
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
    setOpenTask(null)
  }, [tab])

  useEffect(() => {
    useGame.getState().setUiOpenTask(openTask !== null)
    if (openTask && flags['seen.task'] !== true) useGame.getState().setFlag('seen.task', true)
  }, [openTask, flags])
  useEffect(() => {
    if (tab === 'notice' && flags['seen.notice'] !== true) useGame.getState().setFlag('seen.notice', true)
  }, [tab, flags])

  const step = SCRIPT[cursor]
  const stepType = step?.t
  // 只有剧本明确要求打开 SCP-Link 时，才跟随它的 thread 并自动推进。
  // 否则在「phone app:"chat"」时手动点开 SCP-Link，会被当成 SCP-Link 会话，
  // 120ms 后 advance() 到最后的 END_VIEW（显示“演示结束”）。
  const stepThread = step?.t === 'phone' && step.app === 'link' ? step.thread : undefined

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

  // 投递与推进都由 store 负责计时，页面关掉也照常送达；
  // 界面只把「还没送达的那条」当预览显示，并在等待时打「正在输入」的点。
  const holdClick =
    SCRIPT[cursor]?.t === 'chat' ? SCRIPT[cursor].hold === 'click' : false

  // 剧本指到某个会话：先把应用切到那个会话，否则停在旧页签上会卡住
  useEffect(() => {
    if (stepType === 'phone' && stepThread && openThread !== stepThread) setOpenThread(stepThread)
  }, [stepType, stepThread, openThread])

  // 大肥鱼气泡里的「去给 Sylvia 汇报」：直接切到通讯页并打开那个会话
  const jumpReq = useGame((s) => s.openReq)
  useEffect(() => {
    if (!jumpReq || isWechatThread(jumpReq)) return
    useGame.setState({ linkTab: 'chat' })
    setOpenThread(jumpReq)
    useGame.getState().setOpenReq(null)
  }, [jumpReq])

  // 剧本指到某个会话：那是「打开就有的历史」，直接显示，不打「正在输入」
  useEffect(() => {
    if (stepType !== 'phone' || !stepThread || openThread !== stepThread) return
    const t = window.setTimeout(() => {
      if (alive.current) useGame.getState().advance()
    }, 120)
    return () => window.clearTimeout(t)
  }, [stepType, stepThread, openThread])

  // 所有对话都由数据层的等待推进，界面只管显示——玩家在哪一页都不影响剧情走。
  // 唯一要等玩家的：标了 hold:'click' 的那几句（坏结局前的最后几句话）。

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
  }, [lines.length, pendingList.length])

  useEffect(() => {
    if (!openThread) return
    const total = lines.length + (openThread === 'sys' ? SYS_NOTICES.length : 0)
    if (seenOf(flags, openThread) !== total) useGame.getState().setFlag(seenKey(openThread), total)
    // 看过系统通知，剧本才继续
    if (openThread === 'sys' && lines.length > 0 && flags['notice.read'] !== true) {
      useGame.getState().setFlag('notice.read', true)
    }
  }, [openThread, logs, lines.length, flags])

  // 告诉通知层「玩家现在看着哪个会话」；退出应用时清空
  useEffect(() => {
    useGame.getState().setViewThread(openThread)
    return () => useGame.getState().setViewThread(null)
  }, [openThread])

  // 「通知」页签也算看到了系统通知
  useEffect(() => {
    useGame.getState().setViewNotice(tab === 'notice')
    return () => useGame.getState().setViewNotice(false)
  }, [tab])

  // 通知条被点开：直接进对应会话
  const openReq = useGame((s) => s.openReq)
  useEffect(() => {
    if (!openReq || isWechatThread(openReq)) return
    setOpenThread(openReq)
    useGame.getState().setOpenReq(null)
  }, [openReq])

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

  // 任务列表和 OA 的「关联任务」读同一份数据
  const tasks = visibleTasks(flags)
  const openTaskItem = openTask ? tasks.find((t) => t.code === openTask) ?? null : null
  const stateOf = (t: (typeof tasks)[number]) => taskState(t, flags)

  // 卷宗对应的推理：当前打开的任务决定显示什么
  const detailCase = openTask ? caseOfTask(openTask) : null
  const detailReady = detailCase ? canReason(flags, detailCase) : false
  const detailDone = detailCase ? isDone(flags, detailCase.id) : false
  const reasonBlock = (head = false) =>
    detailCase ? (
      <section className={`report__sec report__sec--reason${head ? ' is-head' : ''}`}>
        <h4>证据链</h4>
        <p className="report__note">
          {detailDone
            ? '梳理已完成，结论已归档。'
            : detailReady
              ? '证据已归档，可以把经过理一遍。'
              : '证据不足 · 还差一些记录'}
        </p>
        <button
          type="button"
          className={detailReady ? 'report__reason' : 'report__reason is-off'}
          disabled={!detailReady}
          data-test="task-reason"
          onClick={() => useGame.getState().setReasonOpen(detailCase.id)}
        >
          {detailDone ? '查看结论' : '梳理案情'}
        </button>
      </section>
    ) : null

  // OA 首页的流程入口：可用性由标记决定，点进去才填表
  const dtestOn = flags['oa.dtest.available'] === true && flags['oa.dtest.submitted'] !== true
  const vaxOn = flags['oa.vax.available'] === true && flags['oa.vax.done'] !== true
  // 生成物已经存在时，即使 done 也要能重开去复制；否则刷新后剪贴板丢了就死档
  const phishOpen =
    flags['oa.phish.available'] === true &&
    (flags['oa.phish.done'] !== true || flags['phish.link'] !== undefined)
  const hypnoOpen =
    flags['oa.hypno.available'] === true &&
    (flags['oa.hypno.done'] !== true || flags['meme.made'] !== undefined)
  const oaItems: { key: string; label: string; on: boolean; hint: string; form: string }[] = [
    {
      key: 'phish',
      label: '钓鱼攻击工具',
      on: phishOpen,
      hint: flags['oa.phish.done'] === true ? '已生成 · 再次复制' : phishOpen ? '可申请' : '未开放',
      form: 'phish',
    },
    {
      key: 'team',
      label: '机动特遣队支援申请',
      on: flags['oa.team.available'] === true && flags['oa.team.submitted'] !== true,
      hint:
        flags['oa.team.submitted'] === true
          ? '已提交'
          : flags['oa.team.available'] === true
            ? '可申请'
            : '未开放',
      form: 'team',
    },
    {
      key: 'dtest',
      label: 'D 级人员测试申请',
      on: dtestOn,
      hint: flags['oa.dtest.submitted'] === true ? '已提交' : dtestOn ? '可申请' : '未开放',
      form: 'dtest',
    },
    {
      key: 'vax',
      label: '模因疫苗接种',
      on: vaxOn,
      hint: flags['oa.vax.done'] === true ? '已接种' : vaxOn ? '可接种' : '未开放',
      form: 'vaccine',
    },
    {
      key: 'hyp',
      label: '远程精神催眠 + 同步模因',
      on: hypnoOpen,
      hint:
        flags['oa.hypno.done'] === true
          ? '已批准 · 再次复制'
          : flags['oa.hypno.available'] === true
            ? '可申请'
            : '未开放',
      form: 'hypno',
    },
    { key: 'who', label: '人员与工位查询', on: false, hint: '未开放', form: '' },
    { key: 'meet', label: '会议室安排', on: false, hint: '未开放', form: '' },
  ]
  const meta = openThread ? PEOPLE[openThread] : null

  // 未读只保留一套算法：和桌面图标共用 core/inbox
  const unreadOfThread = (id: string) => {
    const pending = id === thread && inboxLines(id, logs, flags).length === 0 ? 1 : 0
    return Math.max(0, inboxCount(id, logs, flags) + pending - seenOf(flags, id))
  }

  // 通讯列表里直接显示审讯阶段，避免“暂无消息”让人以为点进去也没内容
  const interrogationStatus = (id: string) => {
    if (id !== 'd8832' && id !== 'd9104') return null
    const sub = subState(id, flags)
    if (!sub) return null
    if (sub.done) return { label: '已审讯', tone: 'is-done', preview: '审讯已完成' }
    const progress = replaySub(id, flags).length
    if (!progress) return { label: '待审讯', tone: 'is-wait', preview: '待审讯 · 点进去开始' }
    return { label: '审讯中', tone: 'is-live', preview: '审讯中 · 继续' }
  }

  const chatUnread = threads.some((id) => unreadOfThread(id) > 0)
  const taskUnread = flags['seen.task'] !== true
  const noticeUnread = flags['seen.notice'] !== true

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
  const afterDoc = openEntry ? AFTER_DOCS.find((d) => d.id === openEntry) : undefined
  const entry = openEntry && !afterDoc ? MANUAL.find((m) => m.id === openEntry) : undefined

  // 日后谈的两份文件：读完关掉弹层才算「点开过」，微信消息不会压着文档弹出来
  const closeEntry = () => {
    const doc = openEntry ? AFTER_DOCS.find((d) => d.id === openEntry) : undefined
    if (doc) useGame.getState().setFlag(doc.flag, true)
    setOpenEntry(null)
  }

  // 看档案时把大肥鱼收起来，别挡住正文
  useEffect(() => {
    useGame.getState().setDocOpen(afterDoc !== undefined)
    return () => useGame.getState().setDocOpen(false)
  }, [afterDoc])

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
              const msgs = inboxLines(id, logs, flags)
              const last = msgs[msgs.length - 1]
              const pending = id === thread && !last ? pendingLine(cursor) : null
              const status = interrogationStatus(id)
              const unreadCount = unreadOfThread(id)
              const unread = unreadCount > 0
              return (
                <button key={id} className="link-thread" type="button" onClick={() => enterThread(id)}>
                  <span className="link-thread__avatar">{p.name[0]}</span>
                  <span className="link-thread__main">
                    <span className="link-thread__row">
                      <span className="link-thread__name">
                        {p.name}
                        {p.role ? <em className="link-thread__role">{p.role}</em> : null}
                        {status ? (
                          <em className={`link-thread__status ${status.tone}`}>{status.label}</em>
                        ) : null}
                      </span>
                      <span className="link-thread__time">{p.time}</span>
                    </span>
                    <span className="link-thread__last">
                      {last?.text ?? pending ?? status?.preview ?? (id === 'sys' ? SYS_NOTICES[0].title : '暂无消息')}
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
                ) : m.who === 'recall' ? (
                  <p key={i} className="link-recall">{m.text}</p>
                ) : m.who === 'sys' ? (
                  <div key={i} className="syscard is-warn">
                    <div className="syscard__row">
                      <span className="syscard__from">OA 审批</span>
                      <span className="syscard__time">刚刚</span>
                    </div>
                    <p className="syscard__body">{m.text}</p>
                  </div>
                ) : m.fail ? (
                  <div key={i} className="link-failwrap">
                    <span className="link-fail-dot">!</span>
                    <div className="link-failcol">
                      <div className="link-msg is-me">{m.text}</div>
                      <span className="link-fail">发送失败</span>
                    </div>
                  </div>
                ) : (
                  <div key={i} className={m.who === 'me' ? 'link-msg is-me' : 'link-msg'}>
                    {m.who === 'me' ? null : <span className="link-msg__who">{PEOPLE[m.who]?.name ?? m.who}</span>}
                    {m.text}
                  </div>
                ),
              )}

              {choice?.prompt && openThread === thread && !subOpts ? (
                <p className="link-aside">{choice.prompt}</p>
              ) : null}

              {pendingList.some(
                (p) =>
                  p.speaks &&
                  (p.thread ? p.thread === openThread : Boolean(openThread) && thread === openThread),
              ) ? (
                <div className="link-msg link-typing">
                  <span />
                  <span />
                  <span />
                </div>
              ) : null}

              {holdClick && openThread === thread ? (
                <button
                  className="link-continue"
                  type="button"
                  onClick={() => {
                    playSe('click')
                    useGame.getState().advance()
                  }}
                >
                  点击继续
                </button>
              ) : null}

              <div ref={bottomRef} />
            </div>
          </div>
        ) : null}

        {tab === 'task' && !openTask ? (
          <div className="link-list">
            {tasks.map((t) => {
              const rc = caseOfTask(t.code)
              const rid = rc && canReason(flags, rc) && !isDone(flags, rc.id) ? rc.id : null
              return (
                <div key={t.code} className="task-card">
                  <button
                    className="task-card__main"
                    data-test="task-card"
                    type="button"
                    onClick={() => {
                      playSe('open')
                      setOpenTask(t.code)
                    }}
                  >
                    <span className="link-thread__avatar link-thread__avatar--task">T</span>
                    <span className="task-card__body">
                      <span className="task-card__row">
                        <span className="task-card__title">{t.title}</span>
                        <span className={stateOf(t) === '已归档' ? 'task-card__state is-done' : 'task-card__state'}>
                          {stateOf(t)}
                        </span>
                      </span>
                      <span className="task-card__code">{t.code}</span>
                      <span className="task-card__summary">{t.summary}</span>
                    </span>
                  </button>
                  {rid ? (
                    <div className="task-card__foot">
                      <button
                        type="button"
                        className="task-card__go"
                        data-test="task-reason"
                        onClick={() => {
                          playSe('open')
                          setOpenTask(t.code)
                        }}
                      >
                        去推理
                      </button>
                    </div>
                  ) : null}
                </div>
              )
            })}
            {tasks.length === 0 ? <p className="link-empty">暂无任务</p> : null}
          </div>
        ) : null}

        {tab === 'task' && openTask ? (
          <div className="link-pane">
            <button className="link-chat__back link-chat__back--top" type="button" onClick={() => setOpenTask(null)}>
              ‹ 任务列表
            </button>

            {openTask !== BRIEF.code ? (
              <>
                <TaskHead
                  code={openTask}
                  state={openTaskItem ? stateOf(openTaskItem) : ''}
                  title={openTaskItem?.title ?? ''}
                  from={openTaskItem?.from ?? ''}
                  priority={openTaskItem?.priority ?? '中'}
                />

                {reasonBlock(true)}

                {openTaskItem?.background ? (
                  <section className="report__sec">
                    <h4>任务背景</h4>
                    <p className="report__text">{openTaskItem.background}</p>
                  </section>
                ) : null}

                {openTaskItem?.goal ? (
                  <section className="report__sec">
                    <h4>任务目标</h4>
                    <p>{openTaskItem.goal}</p>
                  </section>
                ) : null}

                {openTaskItem?.note ? (
                  <section className="report__sec">
                    <h4>备注</h4>
                    <p className="report__note">{openTaskItem.note}</p>
                  </section>
                ) : null}

                {openTask === MAIL_TASK_CODE ? <MailCrawl /> : null}

                {reasonBlock()}
              </>
            ) : (
            <>
            <TaskHead
              code={BRIEF.code}
              state={openTaskItem ? stateOf(openTaskItem) : BRIEF.state}
              title={BRIEF.title}
              from={`${BRIEF.from} · ${BRIEF.fromTitle}`}
              priority={BRIEF.priority}
            />

            {reasonBlock(true)}

            <section className="report__sec">
              <h4>事故概述</h4>
              <p className="report__text">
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

            {reasonBlock()}
            </>
            )}
          </div>
        ) : null}

        {tab === 'notice' ? (
          <div className="link-pane">
            {flags['after.start'] === true
              ? AFTER_DOCS.map((d) => (
                  <button
                    key={d.id}
                    className="link-notice is-tap"
                    type="button"
                    onClick={() => {
                      playSe('open')
                      setOpenEntry(d.id)
                    }}
                  >
                    <div className="link-notice__row">
                      <span className="link-notice__from">{d.from}</span>
                      <span className="link-notice__time">{d.time}</span>
                    </div>
                    <h4 className="link-notice__title">{d.term}</h4>
                    <p className="link-notice__body">{d.preview}</p>
                    <span className="link-notice__more">
                      {flags[d.flag] === true ? '已读 · 再次查看' : '查看全文 ›'}
                    </span>
                  </button>
                ))
              : null}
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
            {oaForm ? (
              <>
                <button
                  className="link-chat__back link-chat__back--top"
                  type="button"
                  onClick={() => setOaForm(null)}
                >
                  ‹ OA 首页
                </button>
                <OAPanel
                  form={oaForm}
                  tasks={tasks.map((t) => `${t.code} ${t.title}`)}
                  onClose={() => setOaForm(null)}
                />
              </>
            ) : (
              <>
                <div className="link-oa">
                  {oaItems.map((it) => (
                    <button
                      key={it.key}
                      className={it.on ? 'link-oa__item is-on' : 'link-oa__item'}
                      type="button"
                      onClick={() => {
                        if (!it.on || !it.form) {
                          playSe('deny')
                          setToast('权限不足 · 需部门主管授权')
                          return
                        }
                        playSe('open')
                        setOaForm(it.form)
                      }}
                    >
                      <span className="link-oa__label">{it.label}</span>
                      <span className={it.on ? 'link-oa__lock is-ok' : 'link-oa__lock'}>{it.hint}</span>
                    </button>
                  ))}
                </div>

                {/* 我的申请：提交过的都留档，通过或驳回都在这儿 */}
                {(() => {
                  const log: { name: string; state: string; note: string }[] = []
                  if (flags['oa.dtest.submitted'] === true) {
                    log.push({
                      name: 'D 级人员测试申请',
                      state: flags['oa.rejected'] === true ? '已驳回' : '已通过',
                      note: flags['oa.rejected'] === true ? '理由：降本增效，优先级不高' : '已批复 D 级人员配额',
                    })
                  }
                  if (flags['oa.vax.done'] === true) {
                    log.push({ name: '模因疫苗', state: '已完成', note: '载体已观看' })
                  }
                  if (flags['oa.phish.done'] === true) {
                    log.push({
                      name: '钓鱼攻击工具',
                      state: '已生成',
                      note: `伪装类型：${String(flags['phish.type'] ?? '')}`,
                    })
                  }
                  if (flags['oa.team.submitted'] === true) {
                    log.push({
                      name: '机动特遣队支援申请',
                      state: flags['oa.team.rejected'] === true ? '已驳回' : '审批中',
                      note: flags['oa.team.rejected'] === true ? '理由：建议获得更深入证据' : '等待自动审批',
                    })
                  }
                  if (flags['oa.hypno.done'] === true) {
                    log.push({ name: '远程精神催眠 / 同步模因', state: '已通过', note: '限时长：一晚' })
                  }
                  if (log.length === 0) return null
                  return (
                    <>
                      <p className="link-oa__sect">我的申请</p>
                      <div className="link-oa__log">
                        {log.map((r, i) => (
                          <div key={i} className="link-oa__rec">
                            <span className="link-oa__rec-main">
                              <span className="link-oa__rec-name">{r.name}</span>
                              <span className="link-oa__rec-note">{r.note}</span>
                            </span>
                            <span
                              className={
                                r.state === '已驳回' ? 'link-oa__rec-state is-bad' : 'link-oa__rec-state'
                              }
                            >
                              {r.state}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )
                })()}

                <p className="link-empty">未开放的流程需要主管授权</p>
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
          <div className="link-choice__row">
            {bottomOpts.map((o, i) => (
              <button key={o.label} type="button" data-test="choice" className="link-choice__btn" onClick={() => pick(i)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'chat' && openThread ? <ChatInput cls="link-input" /> : null}



      {/* 进了会话就像真 App 一样收起底部页签，避免选项栏 + 输入栏 + 页签三层堆在底部 */}
      <div className={tab === 'chat' && openThread ? 'link__tabs is-hidden' : 'link__tabs'}>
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

      {afterDoc ? <AfterDocSheet doc={afterDoc} onClose={closeEntry} /> : null}

      {entry ? (
        <div className="link-sheet" onClick={closeEntry}>
          <div className="link-sheet__card" onClick={(e) => e.stopPropagation()}>
            <span className="link-sheet__cat">{entry.cat}</span>
            <h3 className="link-sheet__term">{entry.term}</h3>
            <p className="link-sheet__short">{entry.short}</p>
            <p className="link-sheet__body">{entry.body}</p>
            <button className="link-sheet__close" type="button" onClick={closeEntry}>
              关闭
            </button>
          </div>
        </div>
      ) : null}

      {toast ? <div className="link-toast">{toast}</div> : null}
    </div>
  )
}

/** 任务详情的公共头部：两种详情只在这里共用一次，正文各自渲染 */
function TaskHead({
  code,
  state,
  title,
  from,
  priority,
}: {
  code: string
  state: string
  title: string
  from: string
  priority: string
}) {
  return (
    <div className="report">
      <div className="report__head">
        <span className="report__code">{code}</span>
        <span className="report__state">{state}</span>
      </div>
      <h3 className="report__title">{title}</h3>
      <dl className="report__meta">
        <dt>发件人</dt>
        <dd>{from}</dd>
        <dt>优先级</dt>
        <dd>{priority}</dd>
        <dt>状态</dt>
        <dd>{state}</dd>
      </dl>
    </div>
  )
}
