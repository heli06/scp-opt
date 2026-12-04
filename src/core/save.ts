import { transport } from '@save-transport'
import type { SaveData } from './types'

/**
 * 存档读写：具体存到哪里由构建期别名 `@save-transport` 决定。
 * - 幻光：播放页 SDK（本地 dev 走本地存档，发布后走云存档）
 * - 爱奇艺：端内 Storage，低版本降级 localStorage
 * 本文件只负责“存档格式 + 合并写入 + 切后台补写”。
 */

export type LoadStatus = 'ok' | 'new' | 'unavailable' | 'error'

export interface LoadResult {
  status: LoadStatus
  data?: SaveData
}

export async function ensureReady(): Promise<boolean> {
  try {
    return await transport.ready()
  } catch {
    return false
  }
}

/**
 * 开局只读。返回 null 表示没有存档，可以新开；
 * 返回 unavailable/error 表示这次没读成，此时不能拿空档去覆盖云端。
 */
export async function loadSave(): Promise<LoadResult> {
  const ready = await ensureReady()
  if (!ready) return { status: 'unavailable' }

  try {
    const text = await transport.read()
    if (!text) return { status: 'new' }
    const parsed = JSON.parse(text) as SaveData
    if (typeof parsed?.cursor !== 'number') return { status: 'new' }
    return { status: 'ok', data: parsed }
  } catch {
    return { status: 'error' }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let pending: string | null = null
let writing = false

async function flush(): Promise<void> {
  if (writing || pending === null) return
  writing = true
  const payload = pending
  pending = null
  try {
    await transport.write(payload)
  } catch (err) {
    console.warn('[save] 写入失败', err)
  } finally {
    writing = false
    if (pending !== null) void flush()
  }
}

/** 进度变化后短暂合并，再写入平台存档。 */
export function schedulePersist(data: SaveData): void {
  pending = JSON.stringify(data)
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void flush(), 150)
}

/** 立即写入（重置进度、切后台时用）。 */
export async function persistNow(data: SaveData): Promise<void> {
  pending = JSON.stringify(data)
  if (timer) clearTimeout(timer)
  await flush()
}

// 页面隐藏 / 被回收之前，把还没发出去的写入推掉
if (typeof document !== 'undefined') {
  const flushOnHide = () => {
    if (document.visibilityState === 'hidden') void flush()
  }
  document.addEventListener('visibilitychange', flushOnHide)
  window.addEventListener('pagehide', () => void flush())
}
