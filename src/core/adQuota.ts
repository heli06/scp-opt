import { useGame } from './store'
import type { Flags } from './types'

/**
 * 广告换来的次数统一放进 flags，跟随现有自动存档写盘。
 * 旧档缺这些 key 时按初始值处理，不需要升 SAVE_VERSION。
 */

export const HINT_QUOTA_KEY = 'ad.hint.left'
export const FINALE_REVIVE_KEY = 'ad.revive.finale.left'
export const DRONE_REVIVE_KEY = 'ad.revive.drone.left'

export const HINT_FREE = 3
export const HINT_GRANT = 3
export const REVIVE_FREE = 2
export const REVIVE_GRANT = 2

export function quotaOf(flags: Flags, key: string, fallback: number): number {
  const value = flags[key]
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback
}

/** 扣 1 次；次数不足时返回 false，不发奖的路径不会走到这里 */
export function consumeQuota(key: string, fallback: number): boolean {
  const state = useGame.getState()
  const left = quotaOf(state.flags, key, fallback)
  if (left <= 0) return false
  state.setFlag(key, left - 1)
  return true
}

export function grantQuota(key: string, amount: number, fallback: number): number {
  const state = useGame.getState()
  const next = quotaOf(state.flags, key, fallback) + amount
  state.setFlag(key, next)
  return next
}
