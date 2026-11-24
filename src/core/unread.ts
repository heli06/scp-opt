import type { Flags } from './types'

/**
 * 已读记录存在存档里（flags.seen.<会话>），和进度一起走。
 * 这样重开、跳转、刷新都不会出现「红点状态和进度对不上」。
 */
export function seenOf(flags: Flags, id: string): number {
  return Number(flags[`seen.${id}`] ?? 0)
}

export function unreadOf(flags: Flags, id: string, total: number): number {
  return Math.max(0, total - seenOf(flags, id))
}

/** 已读标记的 key，写进 flags 用 */
export function seenKey(id: string): string {
  return `seen.${id}`
}
