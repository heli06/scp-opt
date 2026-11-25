/**
 * 开发期的时间缩放：?fast=3 把「等待」缩到三分之一。
 * 生产环境恒为 1；只影响“等多久”，不影响任何判定。
 */
const RAW =
  typeof window !== 'undefined' && import.meta.env.DEV
    ? Number(new URLSearchParams(window.location.search).get('fast'))
    : NaN

export const SPEED = Number.isFinite(RAW) && RAW > 1 ? Math.min(8, RAW) : 1

/** 把毫秒按倍速换算 */
export function scale(ms: number): number {
  return SPEED === 1 ? ms : Math.max(0, Math.round(ms / SPEED))
}
