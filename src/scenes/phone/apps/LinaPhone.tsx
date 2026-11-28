import { useEffect, useRef, useState, type ReactNode } from 'react'
import { playSe } from '../../../core/audio'
import { dayKeyOf, minuteOf } from '../../../core/chatTime'
import { useGame } from '../../../core/store'
import { DOCS, TU_FU, docOf, type RDoc } from '../../../data/lina'
import { avatarOf } from './avatars'
import {
  AlbumIcon,
  CalendarIcon,
  DiaryIcon,
  DingIcon,
  SettingsIcon,
  TabChatIcon,
  TabDocIcon,
  TabMeIcon,
  TabPeopleIcon,
  WxIcon,
} from './linaIcons'
import linaWall from '../../../assets/wallpaper/lina-wall.jpg'

type LinaApp = 'home' | 'ding' | 'wechat' | 'diary'
type DingTab = 'msg' | 'docs' | 'contacts' | 'me'
type WxTab = 'chat' | 'contacts' | 'find' | 'me'

/** 装饰图标：撑满桌面，点了给明确反馈 */
const DECOR = [
  { id: 'album', label: '相册', tint: 'linear-gradient(160deg,#8b7ae8,#332c6e)', Icon: AlbumIcon },
  { id: 'calendar', label: '日历', tint: 'linear-gradient(160deg,#e06a52,#5c2418)', Icon: CalendarIcon },
  { id: 'settings', label: '设置', tint: 'linear-gradient(160deg,#6c7885,#1d2329)', Icon: SettingsIcon },
]

/** 会话列表上的最后时间：11/20 10:31 */
function lastStamp(d: RDoc): string {
  let day = ''
  let time = ''
  for (const l of d.lines) {
    if (l.t === 'day') day = l.text
    if (l.t === 'msg') time = l.time
  }
  const key = dayKeyOf(day)
  const date = key === null ? '' : `${Math.floor(key / 100)}/${String(key % 100).padStart(2, '0')}`
  return [date, time].filter(Boolean).join(' ')
}

/** 会话列表上的一行预览 */
function previewOf(d: RDoc): string {
  for (let i = d.lines.length - 1; i >= 0; i--) {
    const l = d.lines[i]
    if (l.t === 'sys') return l.text
    if (l.t !== 'msg') continue
    const body = l.file ? `[文件] ${l.file.name}` : l.text
    if (d.group && !l.who.endsWith('莉娜')) return `${l.who}：${body}`
    return body
  }
  return d.sub
}

function Ava({
  name,
  kind,
  size,
  onClick,
}: {
  name: string
  kind: 'ding' | 'wx'
  size?: 'lg'
  onClick?: () => void
}) {
  const a = avatarOf(name)
  const cls = ['ava', `ava--${kind}`, size === 'lg' ? 'ava--lg' : '', onClick ? 'ava--btn' : '']
    .filter(Boolean)
    .join(' ')
  const body = <span className="ava__text">{a.text}</span>
  if (onClick) {
    return (
      <button
        type="button"
        className={`${cls} is-link`}
        data-test={`avatar-${a.text}`}
        style={{ background: a.bg, color: a.fg }}
        onClick={onClick}
        aria-label={`查看${name}的资料`}
      >
        {body}
      </button>
    )
  }
  return (
    <span className={cls} style={{ background: a.bg, color: a.fg }}>
      {body}
    </span>
  )
}

/** 聊天流：钉钉每条都有头像，微信只在组首显示 */
function Chat({ doc, onProfile }: { doc: RDoc; onProfile: () => void }) {
  const kind = doc.chat ?? 'wx'
  const rows: ReactNode[] = []
  let prevWho = ''
  let prevMin = -1

  doc.lines.forEach((l, i) => {
    if (l.t === 'day') {
      prevWho = ''
      prevMin = -1
      const next = doc.lines.slice(i + 1).find((x) => x.t === 'msg')
      rows.push(
        <p key={i} className="chat__day">
          {l.text}
          {next && next.t === 'msg' ? ` ${next.time}` : ''}
        </p>,
      )
      return
    }
    if (l.t === 'sys') {
      rows.push(
        <p key={i} className="chat__sys">
          {l.text}
        </p>,
      )
      return
    }
    if (l.t !== 'msg') return

    const min = minuteOf(l.time)
    const gap = prevMin >= 0 && (min - prevMin >= 5 || min < prevMin)
    const same = prevWho === l.who && !gap
    const mine = l.who.endsWith('莉娜')
    const showAva = kind === 'ding' ? true : !same
    const showName = !mine && doc.group === true && !same

    if (gap) {
      rows.push(
        <p key={`t${i}`} className="chat__time">
          {l.time}
        </p>,
      )
    }

    prevWho = l.who
    prevMin = min

    rows.push(
      <div key={i} className={mine ? 'chat__row is-me' : 'chat__row'}>
        {showAva ? (
          mine ? (
            <Ava name="莉娜" kind={kind} />
          ) : l.who === '屠夫' ? (
            <Ava name="屠夫" kind={kind} onClick={onProfile} />
          ) : (
            <Ava name={l.who} kind={kind} />
          )
        ) : (
          <span className="chat__ava-hold" />
        )}
        <div className="chat__main">
          {showName ? <span className="chat__name">{l.who}</span> : null}
          {l.file ? (
            <div className="chat__file">
              <span className="chat__file-ic">ENC</span>
              <span className="chat__file-main">
                <span className="chat__file-name">{l.file.name}</span>
                <span className="chat__file-tag">{l.file.tag ?? '文件'}</span>
              </span>
            </div>
          ) : (
            <div className="chat__bubble">{l.text}</div>
          )}
        </div>
      </div>,
    )
  })

  return <>{rows}</>
}

export function LinaPhone({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const [app, setApp] = useState<LinaApp>('home')
  const [doc, setDoc] = useState<string | null>(null)
  const [profile, setProfile] = useState(false)
  const [dingTab, setDingTab] = useState<DingTab>('msg')
  const [wxTab, setWxTab] = useState<WxTab>('chat')
  const [toast, setToast] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)

  const cur = doc ? docOf(doc) : undefined

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 1900)
    return () => window.clearTimeout(t)
  }, [toast])

  const markRead = (): boolean => {
    if (!cur) return false
    const st = useGame.getState()
    const first = st.flags[cur.flag] !== true
    if (first) st.setFlag(cur.flag, true)
    if (cur.mark && useGame.getState().flags[cur.mark] !== true) st.setFlag(cur.mark, true)
    // 日记三篇共用一个标记：读完任意一篇就算这一类看过了
    const all = DOCS.every((d) => useGame.getState().flags[d.flag] === true)
    if (all && useGame.getState().flags['read.lina.all'] !== true) {
      useGame.getState().setFlag('read.lina.all', true)
    }
    return first
  }

  // 打开时先看一眼：内容不满一屏就永远不会有滚动事件，直接算读完
  useEffect(() => {
    const el = bodyRef.current
    if (!cur || !el) return
    if (el.scrollHeight <= el.clientHeight + 8) markRead()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc])

  const openDoc = (key: string) => {
    playSe('open')
    setDoc(key)
  }

  const backToHome = () => setApp('home')

  /* ---------- 屠夫的个人资料 ---------- */
  if (profile) {
    return (
      <div className="lina">
        <div className="appwin__bar">
          <button className="appwin__back" type="button" onClick={() => setProfile(false)} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="appwin__title">个人资料</span>
          <span className="appwin__spacer" />
        </div>
        <div className="prof">
          <Ava name="屠夫" kind="ding" size="lg" />
          <p className="prof__name">{TU_FU.name}</p>
          <p className="prof__title">{TU_FU.title}</p>
          <dl className="prof__meta">
            <dt>部门</dt>
            <dd>{TU_FU.dept}</dd>
            <dt>办公地点</dt>
            <dd>{TU_FU.office}</dd>
            <dt>签名</dt>
            <dd>{TU_FU.note}</dd>
          </dl>
          <button
            className="prof__msg"
            type="button"
            onClick={() => setToast('发消息需要更高的企业权限')}
          >
            发消息
          </button>
          <p className="prof__note">只读镜像 · 修改会同步到真实设备</p>
        </div>
        {toast ? <div className="lina__toast">{toast}</div> : null}
      </div>
    )
  }

  /* ---------- 聊天记录 / 日记正文 ---------- */
  if (cur) {
    const isDiary = cur.app === 'diary'
    return (
      <div className="lina">
        <div className={cur.chat === 'ding' ? 'ding__bar' : 'appwin__bar'}>
          <button
            className={cur.chat === 'ding' ? 'appwin__back ding__back' : 'appwin__back'}
            type="button"
            onClick={() => setDoc(null)}
            aria-label="返回"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className={cur.chat === 'ding' ? 'chat__title' : 'appwin__title'}>
            {cur.title.replace(/（\d+人）$/, '')}
          </span>
          <span className="appwin__spacer" />
          {cur.group ? (
            <span className="chat__count">{cur.title.match(/（(.+?)）/)?.[1] ?? '群聊'}</span>
          ) : null}
        </div>

        {cur.notice ? (
          <div className="chat__notice">
            <span className="chat__notice-tag">群公告</span>
            <span className="chat__notice-text">{cur.notice}</span>
          </div>
        ) : null}

        <div
          className={isDiary ? 'lina__body diary__body' : `lina__body chat chat--${cur.chat}`}
          ref={bodyRef}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight < el.scrollHeight - 12) return
            const st = useGame.getState()
            if (st.flags[cur.flag] === true && (!cur.mark || st.flags[cur.mark] === true)) return
            playSe('click')
            markRead()
          }}
        >
          {isDiary ? (
            <>
              <p className="diary__head">{cur.title}</p>
              {cur.lines.map((l, i) =>
                l.t === 'entry' ? (
                  <p key={i} className={l.strike ? 'diary__entry is-strike' : 'diary__entry'}>
                    {l.text}
                  </p>
                ) : null,
              )}
            </>
          ) : (
            <Chat doc={cur} onProfile={() => setProfile(true)} />
          )}
        </div>
      </div>
    )
  }

  /* ---------- 桌面 ---------- */
  if (app === 'home') {
    return (
      <div className="lina">
        <div className="lina__wall" style={{ backgroundImage: `url(${linaWall})` }} />
        <div className="lina__shade" />
        <div className="appwin__bar lina__bar">
          <button className="appwin__back" type="button" onClick={onBack} aria-label="关闭">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="appwin__title">莉娜的手机</span>
          <span className="appwin__spacer" />
        </div>
        <div className="lina__home">
          <div className="lina__grid home__grid">
            <button
              className="app"
              type="button"
              onClick={() => {
                playSe('open')
                setApp('ding')
                setDingTab('msg')
              }}
            >
              <span className="app__icon" style={{ background: '#1a6fe0' }}>
                <DingIcon />
              </span>
              <span className="app__label">钉钉</span>
            </button>
            <button
              className="app"
              type="button"
              onClick={() => {
                playSe('open')
                setApp('wechat')
                setWxTab('chat')
              }}
            >
              <span className="app__icon" style={{ background: '#1aad19' }}>
                <WxIcon />
              </span>
              <span className="app__label">微信</span>
            </button>
            <button
              className="app"
              type="button"
              onClick={() => {
                playSe('open')
                setApp('diary')
              }}
            >
              <span className="app__icon" style={{ background: '#c9a227' }}>
                <DiaryIcon />
              </span>
              <span className="app__label">日记</span>
            </button>
            {DECOR.map((d) => (
              <button
                key={d.id}
                className="app"
                type="button"
                onClick={() => {
                  playSe('deny')
                  setToast('这台设备上没有可用的内容')
                }}
              >
                <span className="app__icon" style={{ backgroundImage: d.tint }}>
                  <d.Icon />
                </span>
                <span className="app__label">{d.label}</span>
              </button>
            ))}
          </div>
        </div>
        {toast ? <div className="lina__toast">{toast}</div> : null}
      </div>
    )
  }

  /* ---------- 钉钉 ---------- */
  if (app === 'ding') {
    const list = DOCS.filter((d) => d.app === 'ding')
    const tabs: { id: DingTab; label: string }[] = [
      { id: 'msg', label: '消息' },
      { id: 'docs', label: '文档' },
      { id: 'contacts', label: '通讯录' },
      { id: 'me', label: '我的' },
    ]
    const allPeople = ['屠夫', '余斌', '阿凯', '大刘', '小王', '老周']

    return (
      <div className="lina">
        <div className="ding__bar">
          <button className="appwin__back ding__back" type="button" onClick={backToHome} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="ding__title">钉钉</span>
          <span className="ding__plus">＋</span>
        </div>

        {dingTab === 'msg' ? (
          <div className="ding__list">
            {list.map((d) => (
              <button key={d.key} className="ding__row link-thread" type="button" onClick={() => openDoc(d.key)}>
                <Ava name={d.group ? '群聊' : d.title} kind="ding" />
                <span className="ding__row-main">
                  <span className="ding__row-top">
                    <span className="ding__row-name">{d.title}</span>
                    <span className="ding__row-time">{lastStamp(d)}</span>
                  </span>
                  <span className="ding__row-sub">{previewOf(d)}</span>
                </span>
                {flags[d.flag] === true ? <span className="lina__done">已看</span> : null}
              </button>
            ))}
          </div>
        ) : null}

        {dingTab === 'docs' ? (
          <div className="ding__empty">
            <p>暂无文档</p>
            <span>企业文档功能需要管理员开通</span>
          </div>
        ) : null}

        {dingTab === 'contacts' ? (
          <div className="ding__list">
            <p className="ding__sect">技术研发中心</p>
            {allPeople.map((p) => (
              <div key={p} className="ding__row is-static">
                <Ava name={p} kind="ding" />
                <span className="ding__row-main">
                  <span className="ding__row-name">{p}</span>
                  <span className="ding__row-sub">{p === '屠夫' ? '技术 VP' : '技术研发中心'}</span>
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {dingTab === 'me' ? (
          <div className="ding__me">
            <Ava name="莉娜" kind="ding" size="lg" />
            <p className="ding__me-name">莉娜</p>
            <p className="ding__me-id">前端开发 · 音浪科技</p>
            <p className="ding__me-note">账号状态：在职</p>
          </div>
        ) : null}

        <div className="ding__tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={dingTab === t.id ? 'ding__tab is-on' : 'ding__tab'}
              onClick={() => {
                playSe('click')
                setDingTab(t.id)
              }}
            >
              <span className="ding__tab-ic">
                {t.id === 'msg' ? (
                  <TabChatIcon />
                ) : t.id === 'docs' ? (
                  <TabDocIcon />
                ) : t.id === 'contacts' ? (
                  <TabPeopleIcon />
                ) : (
                  <TabMeIcon />
                )}
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  /* ---------- 微信 ---------- */
  if (app === 'wechat') {
    const list = DOCS.filter((d) => d.app === 'wechat')
    const tabs: { id: WxTab; label: string }[] = [
      { id: 'chat', label: '微信' },
      { id: 'contacts', label: '通讯录' },
      { id: 'find', label: '发现' },
      { id: 'me', label: '我' },
    ]

    return (
      <div className="lina">
        <div className="wx__top">
          <button className="appwin__back" type="button" onClick={backToHome} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="wx__title">
            {wxTab === 'chat' ? '微信' : wxTab === 'contacts' ? '通讯录' : wxTab === 'find' ? '发现' : '我'}
          </span>
          <span className="appwin__spacer" />
        </div>

        {wxTab === 'chat' ? (
          <div className="wx__list">
            {list.map((d) => (
              <button key={d.key} className="wx__row link-thread" type="button" onClick={() => openDoc(d.key)}>
                <Ava name={d.group ? '群聊' : d.title} kind="wx" />
                <span className="wx__row-main">
                  <span className="wx__row-top">
                    <span className="wx__row-name">{d.title}</span>
                    <span className="wx__row-time">{lastStamp(d)}</span>
                  </span>
                  <span className="wx__row-last">{previewOf(d)}</span>
                </span>
                {flags[d.flag] === true ? <span className="lina__done">已看</span> : null}
              </button>
            ))}
          </div>
        ) : null}

        {wxTab === 'contacts' ? (
          <div className="wx__list">
            <p className="wx__group">我的好友</p>
            {['老周', '阿凯', '大刘', '小王', '余斌'].map((n) => (
              <div key={n} className="wx__row is-static">
                <Ava name={n} kind="wx" />
                <span className="wx__row-main">
                  <span className="wx__row-name">{n}</span>
                  <span className="wx__row-last">{n === '老周' ? '后端老员工' : '音浪科技同事'}</span>
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {wxTab === 'find' ? (
          <div className="wx__list">
            <div className="wx__row is-static">
              <span className="wx__row-name">朋友圈</span>
            </div>
            <p className="wx__empty">暂无更新</p>
          </div>
        ) : null}

        {wxTab === 'me' ? (
          <div className="wx__me">
            <Ava name="莉娜" kind="wx" size="lg" />
            <div className="wx__me-main">
              <p className="wx__me-name">莉娜</p>
              <p className="wx__me-id">微信号：lina_yinlang</p>
            </div>
          </div>
        ) : null}

        <div className="wx__tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={wxTab === t.id ? 'wx__tab is-on' : 'wx__tab'}
              onClick={() => {
                playSe('click')
                setWxTab(t.id)
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  /* ---------- 日记 ---------- */
  const list = DOCS.filter((d) => d.app === 'diary')
  return (
    <div className="lina">
      <div className="diary__bar">
        <button className="appwin__back" type="button" onClick={backToHome} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="appwin__title">日记</span>
        <span className="appwin__spacer" />
      </div>
      <p className="diary__month">十一月</p>
      <div className="diary__list">
        {list.map((d) => {
          const first = d.lines.find((l) => l.t === 'entry')
          return (
            <button key={d.key} className="diary__card" data-test="diary-card" type="button" onClick={() => openDoc(d.key)}>
              <span className="diary__date">{d.title}</span>
              <span className="diary__excerpt">{first && first.t === 'entry' ? first.text : ''}</span>
              <span className="diary__meta">{d.sub}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
