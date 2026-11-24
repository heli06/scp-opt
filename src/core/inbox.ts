import type { Flags } from './types'
import type { ChatLogs, ChatLine } from './store'
import { replaySub } from '../data/interrogation'
import { SYS_NOTICES } from '../data/sys'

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

export function totalUnread(logs: ChatLogs, flags: Flags, seen: (id: string) => number): number {
  return THREAD_IDS.reduce((n, id) => {
    const unread = inboxCount(id, logs, flags) - seen(id)
    return n + Math.max(0, unread)
  }, 0)
}
