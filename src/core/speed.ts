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

export type TextSpeed = 'slow' | 'normal' | 'fast'

const TEXT_SPEED_KEY = 'scp-opt.text-speed'
const TEXT_SPEED_FACTOR: Record<TextSpeed, number> = {
  slow: 1.35,
  normal: 1,
  fast: 0.8,
}

function readTextSpeed(): TextSpeed {
  if (typeof window === 'undefined') return 'normal'
  try {
    const value = window.localStorage.getItem(TEXT_SPEED_KEY)
    return value === 'slow' || value === 'fast' ? value : 'normal'
  } catch {
    return 'normal'
  }
}

let currentTextSpeed: TextSpeed = readTextSpeed()

export function getTextSpeed(): TextSpeed {
  return currentTextSpeed
}

export function setTextSpeed(value: TextSpeed): void {
  currentTextSpeed = value
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TEXT_SPEED_KEY, value)
  } catch {
    /* 隐私模式下无法写入，只影响本次会话 */
  }
}

/** 过场文字、聊天停顿都按玩家选择的文字速度缩放 */
export function textDelay(ms: number): number {
  return scale(Math.round(ms * TEXT_SPEED_FACTOR[currentTextSpeed]))
}

/** 一行字幕给足阅读时间：短句有下限，长句有上限 */
export function readingDelay(text: string, min = 1500, max = 5000): number {
  const raw = 900 + text.length * 70
  return textDelay(Math.min(max, Math.max(min, raw)))
}
