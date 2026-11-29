import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { useGame } from '../../core/store'
import { SCRIPT } from '../../core/script'
import { inboxCount, pendingThread, totalUnread } from '../../core/inbox'
import {
  AnimeIcon,
  CameraIcon,
  FoodIcon,
  GachaIcon,
  GearIcon,
  GlobeIcon,
  LinaPhoneIcon,
  LinkIcon,
  MailIcon,
  MapIcon,
  PhoneIcon,
  PhotoIcon,
  SmsIcon,
  StoreIcon,
  WaveIcon,
  WeChatIcon,
} from './icons'
import { MailApp } from './apps/MailApp'
import { SCPLinkApp } from './apps/SCPLinkApp'
import { StoreApp } from './apps/StoreApp'
import { YinlangApp } from './apps/YinlangApp'
import { InstallSequence } from './InstallSequence'
import { PhoneToast } from './PhoneToast'
import { Assistant, InstallPet } from './Assistant'
import { ReasoningPanel } from './ReasoningPanel'
import { WeChatApp } from './apps/WeChatApp'
import { LinaPhone } from './apps/LinaPhone'
import { SmsApp } from './apps/SmsApp'
import { playSe } from '../../core/audio'
import { useSceneAudio } from '../../core/useSceneAudio'
import { scale } from '../../core/speed'
import { isWechatThread } from '../../data/wechat'
import wallpaper from '../../assets/wallpaper/bg.jpg'

interface AppDef {
  id: string
  label: string
  Icon: ComponentType
  tint: string
  badge?: number
  /** 只显示红点，不显示数字 */
  dot?: boolean
  longLabel?: boolean
}

const MAIL_APP: AppDef = {
  id: 'mail',
  label: '邮件',
  Icon: MailIcon,
  tint: 'linear-gradient(160deg,#5aa9e6,#1d4e6e)',
}

const LINK_APP: AppDef = {
  id: 'link',
  label: 'SCP-Link',
  Icon: LinkIcon,
  tint: 'linear-gradient(160deg,#2c3138,#0b0d10)',
}

const STORE_APP: AppDef = {
  id: 'store',
  label: '应用商店',
  Icon: StoreIcon,
  tint: 'linear-gradient(160deg,#4f8fd6,#12304f)',
}

const YINLANG_APP: AppDef = {
  id: 'yinlang',
  label: '音浪',
  Icon: WaveIcon,
  tint: 'linear-gradient(160deg,#a83a7c,#33102b)',
}

/** 被钓鱼链接注入出来的东西：莉娜的手机 */
const LINA_APP: AppDef = {
  id: 'lina',
  label: '莉娜的手机',
  Icon: LinaPhoneIcon,
  tint: 'linear-gradient(160deg,#8a6fd8,#2a1a52)',
}

const SMS_APP: AppDef = {
  id: 'sms',
  label: '短信',
  Icon: SmsIcon,
  tint: 'linear-gradient(160deg,#e0a94a,#5a370c)',
}

const GRID_BASE: AppDef[] = [
  MAIL_APP,
  { id: 'anime', label: '追番', Icon: AnimeIcon, tint: 'linear-gradient(160deg,#f0709c,#7a1f42)', badge: 3 },
  { id: 'gacha', label: '原神', Icon: GachaIcon, tint: 'linear-gradient(160deg,#f0b64a,#6b4410)' },
  { id: 'food', label: '外卖', Icon: FoodIcon, tint: 'linear-gradient(160deg,#f2c14e,#8a5c10)' },
  { id: 'photo', label: '相册', Icon: PhotoIcon, tint: 'linear-gradient(160deg,#8794f0,#2a3170)' },
  { id: 'map', label: '地图', Icon: MapIcon, tint: 'linear-gradient(160deg,#5fc98a,#1b5c3a)' },
  { id: 'chat', label: '微信', Icon: WeChatIcon, tint: 'linear-gradient(160deg,#2fbf6a,#0a3d26)', badge: 12 },
]

const DOCK_APPS: AppDef[] = [
  { id: 'call', label: '电话', Icon: PhoneIcon, tint: 'linear-gradient(160deg,#5fd0a0,#14523a)' },
  { id: 'browser', label: '浏览器', Icon: GlobeIcon, tint: 'linear-gradient(160deg,#5aa9e6,#123246)' },
  { id: 'camera', label: '相机', Icon: CameraIcon, tint: 'linear-gradient(160deg,#9aa6b8,#252b34)' },
  { id: 'settings', label: '设置', Icon: GearIcon, tint: 'linear-gradient(160deg,#8a93a0,#1b1f25)' },
]

interface Notice {
  id: string
  app: string
  title: string
  body: string
  tint: string
  mail?: boolean
}

/** 横幅图标直接用桌面那套，玩家在桌面上认过的图形不再换 */
const NOTICE_ICON: Record<string, AppDef['Icon']> = {
  邮件: MAIL_APP.Icon,
  微信: WeChatIcon,
  'SCP-Link': LINK_APP.Icon,
}

const NOTICES: Notice[] = [
  {
    id: 'game',
    app: '原神',
    title: '体力已回满',
    body: '当前体力：160/160',
    tint: 'linear-gradient(160deg,#f0b64a,#6b4410)',
  },
  {
    id: 'mail',
    app: '邮件',
    title: '人员调令 — 李原 / 杭州分站报到',
    body: '▓▒░ 0x7F3A ░▒▓',
    tint: 'linear-gradient(160deg,#5aa9e6,#1d4e6e)',
    mail: true,
  },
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

function AppIcon({
  app,
  onOpen,
  isNew,
  locked,
}: {
  app: AppDef
  onOpen: (id: string) => void
  isNew?: boolean
  locked?: boolean
}) {
  const Icon = app.Icon
  const cls = ['app', isNew ? 'is-new' : '', locked ? 'is-locked' : ''].filter(Boolean).join(' ')
  return (
    <button className={cls} type="button" onClick={() => onOpen(app.id)}>
      <span className="app__icon" style={{ backgroundImage: app.tint }}>
        {locked ? (
          <svg className="app__lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="5" y="10" width="14" height="10" rx="2" />
            <path d="M8 10V7a4 4 0 018 0v3" />
          </svg>
        ) : null}
        <Icon />
        {app.dot ? (
          <span className="app__badge app__badge--dot" />
        ) : app.badge ? (
          <span className="app__badge">{app.badge}</span>
        ) : null}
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
  const phoneApp = useGame((s) => s.phoneApp)
  const activeThread = useGame((s) => s.thread)
  const installing = useGame((s) => s.installing)
  const installKind = useGame((s) => s.installKind)
  const thread = activeThread
  const openReq = useGame((s) => s.openReq)
  const reasonOpen = useGame((s) => s.reasonOpen)
  const setReasonOpen = useGame((s) => s.setReasonOpen)
  const docOpen = useGame((s) => s.docOpen)
  const logs = useGame((s) => s.logs)
  const cursorNow = useGame((s) => s.cursor)

  const time = useClock()
  const installed = flags['link.installed'] === true
  const destroyed = flags['mail.destroyed'] === true
  const petReady = flags['pet.installed'] === true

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
  const [noticeIdx, setNoticeIdx] = useState(-1)
  const installedAtMount = useRef(installed)

  // 进手机就是序章曲；离开时（回到地图）由那边的场景接手续上
  useSceneAudio({ bgm: 'prologue' })

  // 剧本要求打开哪个应用，就跟着切换。只在 phoneApp 变化时切一次：
  // 对话/选项推进时 activeThread 会变，不能因此把玩家从微信拽回 SCP-Link。
  useEffect(() => {
    if (phoneApp) setOpenId(phoneApp)
  }, [phoneApp])

  // 别人主动发来消息：先把手机（桌面或原应用）亮出来，再自动往下走，
  // 不让「等一条消息」变成需要玩家乱点的停顿
  useEffect(() => {
    const step = SCRIPT[cursorNow]
    if (step?.t !== 'phone' || step.auto !== true) return
    const t = window.setTimeout(() => useGame.getState().advance(), scale(520))
    return () => window.clearTimeout(t)
  }, [cursorNow])

  // 点了通知条：微信的会话开微信，SCP-Link 的会话开 SCP-Link
  useEffect(() => {
    if (!openReq) return
    setOpenId(isWechatThread(openReq) ? 'chat' : 'link')
  }, [openReq])

  // 通知排队：先一条无关的推送，再滑入报到邮件
  useEffect(() => {
    if (installed || flags['mail.opened'] === true) return
    const a = window.setTimeout(() => setNoticeIdx(0), 900)
    const b = window.setTimeout(() => setNoticeIdx(1), 4400)
    const c = window.setTimeout(() => setNoticeIdx(-1), 13000)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
      window.clearTimeout(c)
    }
  }, [installed, flags])

  useEffect(() => {
    if (noticeIdx >= 0) playSe('notice')
  }, [noticeIdx])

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

  const handleDownload = useCallback(() => setPhase('terminal'), [])

  // 剧本直接打开某个应用时，图标必须存在（读档/跳步时标记可能还没写）
  // SCP-Link 图标上的未读：当前会话还差几条没看；
  // 还没进会话时，往后看一眼下一个要打开的会话
  const nextThread = pendingThread(cursorNow)
  // 角标数所有会话的未读之和；还没开始对话时，给剧本等着的那条留一个
  const linkUnread = (() => {
    const total = totalUnread(logs, flags)
    if (total > 0) return total
    const t = thread ?? nextThread
    if (!t) return 0
    return inboxCount(t, logs, flags) === 0 ? 1 : 0
  })()

  const extras = [
    STORE_APP,
    ...(flags['app.yinlang'] === true || phoneApp === 'yinlang' ? [YINLANG_APP] : []),
    // 只给红点不给数字：外部和内部的算法再对齐，也没必要让玩家在小图标上读两位数
    ...(installed || phoneApp === 'link' ? [{ ...LINK_APP, dot: linkUnread > 0 }] : []),
    ...(flags['app.lina'] === true ? [LINA_APP] : []),
    ...(flags['sms.permit'] === true || flags['app.sms'] === true ? [SMS_APP] : []),
  ]
  const grid = [...GRID_BASE, ...extras]
  const openApp = openId ? [...GRID_BASE, ...extras, ...DOCK_APPS].find((a) => a.id === openId) : undefined
  const notice = noticeIdx >= 0 ? NOTICES[noticeIdx] : undefined

  const closeApp = useCallback(() => {
    playSe('close')
    setOpenId(null)
    // 关掉应用时把「剧本要求打开的应用」也清掉，否则下次点通知时值没变、界面不动
    if (useGame.getState().phoneApp) useGame.setState({ phoneApp: null })
    // 短信只是通知：读完按返回，剧情进到桌面，玩家自己去找兔兔
    const st = useGame.getState()
    const step = SCRIPT[st.cursor]
    if (step?.t === 'phone' && step.app === 'sms') st.advance()
  }, [])

  const openMail = () => {
    playSe('open')
    setNoticeIdx(-1)
    setOpenId('mail')
    if (flags['mail.opened'] !== true) setFlag('mail.opened', true)
  }

  const linkLocked = flags['link.locked'] === true && flags['link.restored'] !== true
  const [note, setNote] = useState('')

  const openAppById = (id: string) => {
    if (id === 'link' && linkLocked) {
      playSe('click')
      setNote('权限已冻结')
      window.setTimeout(() => setNote(''), 1400)
      return
    }
    if (id === 'mail') {
      openMail()
      return
    }
    playSe('open')
    setOpenId(id)

    // 剧本停在桌面时，点开 SCP-Link 就是这一拍的动作，直接推进
    const st = useGame.getState()
    const step = SCRIPT[st.cursor]
    if (id === 'link' && step?.t === 'phone' && !step.app) st.advance()
  }

  return (
    <div className="phone">
      <div className="phone__wall" style={{ backgroundImage: `url(${wallpaper})` }} />
      <div className="phone__scrim" />
      <div className="phone__vignette" />

      <PhoneToast />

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
              locked={app.id === 'link' && linkLocked}
            />
          ))}
        </div>

        {note ? <div className="home__note">{note}</div> : null}

      <div className="home__dock">
          {DOCK_APPS.map((app) => (
            <AppIcon key={app.id} app={app} onOpen={openAppById} />
          ))}
        </div>
      </div>

      {notice ? (
        <button
          key={notice.id}
          className={notice.mail ? 'notice is-mail' : 'notice'}
          type="button"
          onClick={notice.mail ? openMail : () => setNoticeIdx(-1)}
        >
          <span className="notice__icon" style={{ backgroundImage: notice.tint }}>
            {(() => {
              const I = NOTICE_ICON[notice.app]
              return I ? <I /> : notice.app
            })()}
          </span>
          <span className="notice__text">
            <span className="notice__from">
              {notice.app} · {notice.body}
            </span>
            <span className="notice__subject">{notice.title}</span>
          </span>
        </button>
      ) : null}

      {hint && !petReady ? <div className="home__hint">{hint}</div> : null}

      {petReady && !installing && !docOpen ? <Assistant ball={openId !== null} /> : null}

      <div className="home-bar" onClick={closeApp} />

      {openApp ? (
        <div
          className={
            phase === 'closing' ? 'appwin is-closing' : phase === 'terminal' ? 'appwin is-hidden' : 'appwin'
          }
        >
          {openApp.id === 'mail' ? (
            <MailApp
              onBack={closeApp}
              onDownload={handleDownload}
              wiping={phase === 'wipe' || phase === 'closing'}
              destroyed={destroyed}
            />
          ) : openApp.id === 'link' ? (
            <SCPLinkApp onBack={closeApp} />
          ) : openApp.id === 'store' ? (
            <StoreApp onBack={closeApp} />
          ) : openApp.id === 'yinlang' ? (
            <YinlangApp onBack={closeApp} />
          ) : openApp.id === 'chat' ? (
            <WeChatApp onBack={closeApp} />
          ) : openApp.id === 'lina' ? (
            <LinaPhone onBack={closeApp} />
          ) : openApp.id === 'sms' ? (
            <SmsApp onBack={closeApp} />
          ) : (
            <>
              <div className="appwin__bar">
                <button className="appwin__back" type="button" onClick={closeApp} aria-label="返回">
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
              <div className="appwin__home" onClick={closeApp}>
                <span />
              </div>
            </>
          )}
        </div>
      ) : null}

      {phase === 'terminal' ? <InstallSequence onDone={() => setPhase('wipe')} /> : null}

      {/* 装完留在原地：桌面上多一个图标就够了，不用把玩家踢回桌面 */}
      {installing ? <InstallPet kind={installKind} onDone={() => useGame.getState().finishInstall()} /> : null}

      {reasonOpen ? (
        <ReasoningPanel caseId={reasonOpen} onClose={() => setReasonOpen(null)} />
      ) : null}
    </div>
  )
}
