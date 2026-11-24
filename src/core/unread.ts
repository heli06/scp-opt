/**
 * 已读记录。放在组件外，切页签、关掉应用再打开都不会丢；
 * 刷新页面会重置，但重放的历史本来就会重新算一遍未读。
 */
const seen: Record<string, number> = {}

export function markSeen(thread: string, count: number): void {
  seen[thread] = count
}

export function getSeen(thread: string): number {
  return seen[thread] ?? 0
}

export function resetSeen(): void {
  for (const k of Object.keys(seen)) delete seen[k]
}

/** 某个会话还差多少条没看 */
export function unreadOf(thread: string, total: number): number {
  return Math.max(0, total - getSeen(thread))
}
