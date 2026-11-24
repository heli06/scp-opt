import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { useGame } from '../../core/store'

const NAMES: Record<string, string> = {
  sylvia: 'Sylvia',
  d8832: 'D-8832',
  d9104: 'D-9104',
  sys: '系统通知',
}

/**
 * 手机级通知条：只要新消息不是当前正在看的那个会话，就弹出来。
 * 和微信一样——在桌面、在别的应用里都能看到，点一下才进去。
 */
export function PhoneToast() {
  const logs = useGame((s) => s.logs)
  const viewThread = useGame((s) => s.viewThread)
  const viewNotice = useGame((s) => s.viewNotice)
  const [msg, setMsg] = useState<{ thread: string; text: string } | null>(null)
  const lenRef = useRef<Record<string, number>>({})
  const inited = useRef(false)
  // 定时器放在 ref 里：依赖变化会重跑 effect，把定时器清掉就再也不会隐藏了
  const hideRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!inited.current) {
      inited.current = true
      for (const k of Object.keys(logs)) lenRef.current[k] = logs[k].length
      return
    }
    let fresh: { thread: string; text: string } | null = null
    for (const k of Object.keys(logs)) {
      const n = logs[k].length
      const prev = lenRef.current[k] ?? 0
      if (n > prev && k !== viewThread) {
        const line = logs[k][n - 1]
        fresh = { thread: k, text: line.file ? `[文件] ${line.file.name}` : line.text }
      }
      lenRef.current[k] = n
    }
    if (!fresh) return
    setMsg(fresh)
    if (hideRef.current) window.clearTimeout(hideRef.current)
    hideRef.current = window.setTimeout(() => {
      hideRef.current = undefined
      setMsg(null)
    }, 4200)
  }, [logs, viewThread])

  // 看到了就不再打扰：进了那个会话，或者在看能显示这条内容的通知页
  const seen = msg !== null && (viewThread === msg.thread || (msg.thread === 'sys' && viewNotice))
  if (!msg || seen) return null

  return (
    <button
      className="toast"
      type="button"
      onClick={() => {
        playSe('open')
        useGame.getState().setOpenReq(msg.thread)
        setMsg(null)
      }}
    >
      <span className="toast__avatar">{(NAMES[msg.thread] ?? '?')[0]}</span>
      <span className="toast__main">
        <span className="toast__from">{NAMES[msg.thread] ?? msg.thread}</span>
        <span className="toast__text">{msg.text}</span>
      </span>
      <span className="toast__time">现在</span>
    </button>
  )
}
