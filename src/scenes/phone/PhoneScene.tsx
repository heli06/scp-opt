import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useGame } from '../../core/store'
import {
  CalendarIcon,
  CameraIcon,
  ChatIcon,
  FileIcon,
  GearIcon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  PhoneIcon,
  PhotoIcon,
  PlayIcon,
  WaveIcon,
} from './icons'
import { MailApp } from './apps/MailApp'
import { InstallSequence } from './InstallSequence'

interface AppDef {
  id: string
  label: string
  Icon: ComponentType
  tint: string
  badge?: number
  longLabel?: boolean
}

const MAIL_APP: AppDef = {
  id: 'mail',
  label: '邮件',
  Icon: MailIcon,
  tint: 'linear-gradient(160deg,#3a83a6,#16323f)',
}

const LINK_APP: AppDef = {
  id: 'link',
  label: 'SCP-Link安装成功',
  Icon: LinkIcon,
  tint: 'linear-gradient(160deg,#2c3138,#0b0d10)',
  longLabel: true,
}

const GRID_BASE: AppDef[] = [
  MAIL_APP,
  { id: 'chat', label: '微信', Icon: ChatIcon, tint: 'linear-gradient(160deg,#2fa06a,#0d4a30)' },
  { id: 'yinlang', label: '音浪', Icon: WaveIcon, tint: 'linear-gradient(160deg,#a83a7c,#33102b)' },
  { id: 'calendar', label: '日历', Icon: CalendarIcon, tint: 'linear-gradient(160deg,#38424f,#151a20)' },
  { id: 'files', label: '文件', Icon: FileIcon, tint: 'linear-gradient(160deg,#4a4638,#1d1b15)' },
  { id: 'phone', label: '电话', Icon: PhoneIcon, tint: 'linear-gradient(160deg,#3d4a52,#151b1f)' },
  { id: 'camera', label: '相机', Icon: CameraIcon, tint: 'linear-gradient(160deg,#414852,#161a1f)' },
]

const DOCK_APPS: AppDef[] = [
  { id: 'douyin', label: '抖音', Icon: PlayIcon, tint: 'linear-gradient(160deg,#2b313c,#101319)' },
  { id: 'photo', label: '相册', Icon: PhotoIcon, tint: 'linear-gradient(160deg,#4b5c70,#1a222c)' },
  { id: 'browser', label: '浏览器', Icon: GlobeIcon, tint: 'linear-gradient(160deg,#32719f,#122430)' },
  { id: 'settings', label: '设置', Icon: GearIcon, tint: 'linear-gradient(160deg,#3b424a,#14171b)' },
]

type Phase = 'idle' | 'terminal' | 'wipe' | 'closing'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function AppIcon({ app, onOpen, isNew }: { app: AppDef; onOpen: (id: string) => void; isNew?: boolean }) {
  const Icon = app.Icon
  return (
    <button className={isNew ? 'app is-new' : 'app'} type="button" onClick={() => onOpen(app.id)}>
      <span className="app__icon" style={{ backgroundImage: app.tint }}>
        <Icon />
        {app.badge ? <span className="app__badge">{app.badge}</span> : null}
      </span>
      <span className={app.longLabel ? 'app__label app__label--long' : 'app__label'}>{app.label}</span>
    </button>
  )
}

export function PhoneScene() {
  const hint = useGame((s) => s.hint)
  const flags = useGame((s) => s.flags)
  const advance = useGame((s) => s.advance)
  const setFlag = useGame((s) => s.setFlag)

  const time = useClock()
  const installed = flags['link.installed'] === true
  const destroyed = flags['mail.destroyed'] === true

  const [openId, setOpenId] = useState<string | null>(() => {
    if (!import.meta.env.DEV) return null
    const id = new URLSearchParams(window.location.search).get('app')
    const ids = [...GRID_BASE, LINK_APP, ...DOCK_APPS].map((a) => a.id)
    return id && ids.includes(id) ? id : null
  })
  const [phase, setPhase] = useState<Phase>(() => {
    if (!import.meta.env.DEV) return 'idle'
    const p = new URLSearchParams(window.location.search).get('phase')
    return p === 'terminal' || p === 'wipe' ? (p as Phase) : 'idle'
  })
  const [notice, setNotice] = useState(false)
  const installedAtMount = useRef(installed)

  // 首次进入桌面：邮件通知从顶部滑入
  useEffect(() => {
    if (installed || flags['mail.opened'] === true) return
    const show = window.setTimeout(() => setNotice(true), 900)
    const hide = window.setTimeout(() => setNotice(false), 6400)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
    }
  }, [installed, flags])

  // 安装后续：擦除正文 → 上滑关窗 → 写入状态并推进剧情
  useEffect(() => {
    if (phase === 'wipe') {
      const t = window.setTimeout(() => setPhase('closing'), 2100)
      return () => window.clearTimeout(t)
    }
    if (phase === 'closing') {
      const t = window.setTimeout(() => {
        setFlag('link.installed', true)
        setFlag('mail.destroyed', true)
        setOpenId(null)
        setPhase('idle')
        advance()
      }, 640)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [phase, advance, setFlag])

  const grid = installed ? [...GRID_BASE, LINK_APP] : GRID_BASE
  const openApp = openId ? [...GRID_BASE, LINK_APP, ...DOCK_APPS].find((a) => a.id === openId) : undefined

  const openMail = () => {
    setNotice(false)
    setOpenId('mail')
    if (flags['mail.opened'] !== true) setFlag('mail.opened', true)
  }

  const openAppById = (id: string) => {
    if (id === 'mail') {
      openMail()
      return
    }
    setOpenId(id)
  }

  return (
    <div className="phone">
      <div className="phone__wall" />
      <div className="phone__vignette" />

      <div className="statusbar">
        <span className="statusbar__time">{time}</span>
        <span className="statusbar__right">
          <span className="statusbar__signal">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="statusbar__batt">
            <i />
          </span>
        </span>
      </div>

      <div className="home">
        <div className="home__grid">
          {grid.map((app) => (
            <AppIcon
              key={app.id}
              app={app}
              onOpen={openAppById}
              isNew={app.id === 'link' && !installedAtMount.current}
            />
          ))}
        </div>

        <div className="home__dock">
          {DOCK_APPS.map((app) => (
            <AppIcon key={app.id} app={app} onOpen={openAppById} />
          ))}
        </div>
      </div>

      {notice ? (
        <button className="notice" type="button" onClick={openMail}>
          <span className="notice__icon">
            <MailIcon />
          </span>
          <span className="notice__text">
            <span className="notice__from">邮件 · ▓▒░ 0x7F3A ░▒▓</span>
            <span className="notice__subject">人员调令 — 李原 / 杭州分站报到</span>
          </span>
        </button>
      ) : null}

      {hint ? <div className="home__hint">{hint}</div> : null}

      <div className="home-bar" onClick={() => setOpenId(null)} />

      {openApp ? (
        <div
          className={
            phase === 'closing' ? 'appwin is-closing' : phase === 'terminal' ? 'appwin is-hidden' : 'appwin'
          }
        >
          {openApp.id === 'mail' ? (
            <MailApp
              onBack={() => setOpenId(null)}
              onDownload={() => setPhase('terminal')}
              wiping={phase === 'wipe' || phase === 'closing'}
              destroyed={destroyed}
            />
          ) : (
            <>
              <div className="appwin__bar">
                <button className="appwin__back" type="button" onClick={() => setOpenId(null)} aria-label="返回">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                <span className="appwin__title">{openApp.label}</span>
                <span className="appwin__spacer" />
              </div>
              <div className="appwin__body">
                <div className="appwin__card">
                  <p className="appwin__ph">占位页面</p>
                  <p className="appwin__desc">「{openApp.label}」的真实内容将在后续章节接入。</p>
                </div>
              </div>
              <div className="appwin__home" onClick={() => setOpenId(null)}>
                <span />
              </div>
            </>
          )}
        </div>
      ) : null}

      {phase === 'terminal' ? <InstallSequence onDone={() => setPhase('wipe')} /> : null}
    </div>
  )
}
