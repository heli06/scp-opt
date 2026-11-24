import type { Flags } from './types'
import type { ChatLogs, ChatLine } from './store'
import { SCRIPT } from './script'
import { replaySub } from '../data/interrogation'
import { SYS_NOTICES } from '../data/sys'
import { seenOf } from './unread'

export const THREAD_IDS = ['sylvia', 'd8832', 'd9104', 'sys']

/**
 * 一个会话里到底有多少条内容。
 * 审讯的记录在子流程里，系统通知还有常驻条目 —— 桌面图标和页签必须用同一套算法，
 * 否则外面显示 11、里面显示 3。
 */
export function inboxCount(id: string, logs: ChatLogs, flags: Flags): number {
  if (id === 'sys') return (logs.sys?.length ?? 0) + SYS_NOTICES.length
  const sub = replaySub(id, flags)
  if (sub.length > 0) return sub.length
  return logs[id]?.length ?? 0
}

/** 会话内容：子流程优先，其次主记录 */
export function inboxLines(id: string, logs: ChatLogs, flags: Flags): ChatLine[] {
  if (id === 'sys') return logs.sys ?? []
  const sub = replaySub(id, flags)
  return sub.length > 0 ? sub : logs[id] ?? []
}

export function totalUnread(logs: ChatLogs, flags: Flags): number {
  return THREAD_IDS.reduce((n, id) => {
    const unread = inboxCount(id, logs, flags) - seenOf(flags, id)
    return n + Math.max(0, unread)
  }, 0)
}

/** 某个会话还差几条没看 */
export function unreadIn(id: string, logs: ChatLogs, flags: Flags): number {
  return Math.max(0, inboxCount(id, logs, flags) - seenOf(flags, id))
}

/** 往后看：下一条会出现的对话，用来做列表预览 */
export function pendingLine(cursor: number): string | null {
  for (let i = cursor + 1; i < SCRIPT.length; i++) {
    const s = SCRIPT[i]
    if (!s) break
    if (s.t === 'phone') return null
    if (s.t === 'chat') return s.text
    if (s.t === 'choice' || s.t === 'install' || s.t === 'end' || s.t === 'badend') return null
  }
  return null
}

/** 往后看：下一次要打开的会话，用来做图标角标 */
export function pendingThread(cursor: number): string | null {
  for (let i = cursor + 1; i < SCRIPT.length; i++) {
    const s = SCRIPT[i]
    if (!s) break
    if (s.t === 'phone') {
      if (s.thread) return s.thread
      continue
    }
    if (s.t === 'chat' || s.t === 'choice') break
  }
  return null
}
