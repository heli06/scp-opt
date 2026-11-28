import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { useGame } from '../../core/store'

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
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  const lenRef = useRef<Record<string, number>>({})
  const inited = useRef(false)
  // 定时器放在 ref 里：依赖变化会重跑 effect，把定时器清掉就再也不会隐藏了
  const hideRef = useRef<number | undefined>(undefined)
  /** null = 还没比较过；true/false = 上次看到的短信状态 */
  const smsRef = useRef<boolean | null>(null)

  const hideLater = () => {
    if (hideRef.current) window.clearTimeout(hideRef.current)
    hideRef.current = window.setTimeout(() => {
      hideRef.current = undefined
      setMsg(null)
    }, 4200)
  }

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
        fresh = { thread: k, from: NAMES[k] ?? k, text: line.file ? `[文件] ${line.file.name}` : line.text }
      }
      lenRef.current[k] = n
    }
    if (!fresh) return
    setMsg(fresh)
    hideLater()
  }, [logs, viewThread])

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
    hideLater()
  }, [smsPermit])

  // 看到了就不再打扰：进了那个会话，或者在看能显示这条内容的通知页
  const seen =
    msg !== null &&
    msg.thread !== undefined &&
    (viewThread === msg.thread || (msg.thread === 'sys' && viewNotice))
  if (!msg || seen) return null

  return (
    <button
      className="toast"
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
      <span className="toast__avatar">{msg.from.slice(0, 1)}</span>
      <span className="toast__main">
        <span className="toast__from">{msg.from}</span>
        <span className="toast__text">{msg.text}</span>
      </span>
      <span className="toast__time">现在</span>
    </button>
  )
}
