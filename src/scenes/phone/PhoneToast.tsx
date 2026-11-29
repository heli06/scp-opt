import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { useGame } from '../../core/store'
import { isWechatThread } from '../../data/wechat'
import { WeChatIcon } from './icons'

/** 和微信 App 里一致的首字头像 */
function avatarOf(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return { text: name.slice(-1), background: `hsl(${h} 38% 34%)` }
}

const NAMES: Record<string, string> = {
  sylvia: 'Sylvia',
  d8832: 'D-8832',
  d9104: 'D-9104',
  sys: '系统通知',
  lina: '莉娜',
  team: '临时行动组',
  tutu: '兔兔',
}

const PERMIT_SMS =
  '李原先生您好，您的临时访问许可已生效。有效期至今日 18:00，凭本短信与证件从南门进入。'

interface ToastMsg {
  thread?: string
  from: string
  text: string
  sms?: boolean
  wx?: boolean
}

/**
 * 手机级通知条：只要新消息不是当前正在看的那个会话，就弹出来。
 * 和微信一样——在桌面、在别的应用里都能看到，点一下才进去。
 */
export function PhoneToast() {
  const logs = useGame((s) => s.logs)
  const flags = useGame((s) => s.flags)
  const viewThread = useGame((s) => s.viewThread)
  const viewNotice = useGame((s) => s.viewNotice)
  const storyThread = useGame((s) => s.thread)
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  const lenRef = useRef<Record<string, number>>({})
  const inited = useRef(false)
  /** null = 还没比较过；true/false = 上次看到的短信状态 */
  const smsRef = useRef<boolean | null>(null)

  useEffect(() => {
    if (!inited.current) {
      inited.current = true
      for (const k of Object.keys(logs)) lenRef.current[k] = logs[k].length
      return
    }
    let fresh: ToastMsg | null = null
    for (const k of Object.keys(logs)) {
      const n = logs[k].length
      const prev = lenRef.current[k] ?? 0
      if (n > prev && k !== viewThread) {
        const line = logs[k][n - 1]
        // 自己发出去的消息（包括模因图卡片）不该弹成别人的通知
        if (line.who === 'me') {
          lenRef.current[k] = n
          continue
        }
        fresh = {
          thread: k,
          from: NAMES[k] ?? k,
          text: line.file ? `[文件] ${line.file.name}` : line.text,
          wx: isWechatThread(k),
        }
      }
      lenRef.current[k] = n
    }
    if (!fresh) return
    setMsg(fresh)
  }, [logs, viewThread])

  // 剧情正在等的会话：横幅一直留着，直到点开或剧情走到别的会话；
  // 其余通知仍然过一会儿自己收起来
  useEffect(() => {
    if (!msg || msg.sms) return
    if (msg.thread && msg.thread === storyThread) return
    const t = window.setTimeout(() => setMsg(null), 4200)
    return () => window.clearTimeout(t)
  }, [msg, storyThread])

  // 看到了就不再打扰：进了那个会话，或者在看能显示这条内容的通知页
  useEffect(() => {
    if (!msg?.thread) return
    if (viewThread === msg.thread || (msg.thread === 'sys' && viewNotice)) setMsg(null)
  }, [msg, viewThread, viewNotice])

  // 访客许可短信：到达时弹横幅；刷新读档不重复弹
  const smsPermit = flags['sms.permit'] === true
  useEffect(() => {
    if (smsRef.current === null) {
      smsRef.current = smsPermit
      return
    }
    if (!smsPermit || smsRef.current) {
      smsRef.current = smsPermit
      return
    }
    smsRef.current = true
    setMsg({ from: '音浪科技 · 访客中心', text: PERMIT_SMS, sms: true })
  }, [smsPermit])

  if (!msg) return null

  const avatar = msg.wx ? avatarOf(msg.from) : null

  return (
    <button
      className={msg.wx ? 'toast toast--wx' : 'toast'}
      type="button"
      onClick={() => {
        playSe('open')
        if (msg.sms) {
          useGame.setState({ phoneApp: 'sms' })
        } else if (msg.thread) {
          useGame.getState().setOpenReq(msg.thread)
        }
        setMsg(null)
      }}
    >
      <span className="toast__avatar" style={avatar ? { background: avatar.background } : undefined}>
        {avatar ? avatar.text : msg.from.slice(0, 1)}
        {msg.wx ? (
          <span className="toast__badge">
            <WeChatIcon />
          </span>
        ) : null}
      </span>
      <span className="toast__main">
        <span className="toast__from">{msg.from}</span>
        <span className="toast__text">{msg.text}</span>
      </span>
      <span className="toast__time">现在</span>
    </button>
  )
}
