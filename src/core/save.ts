import sdk, { configure } from '@66rpg/lumimaker-sdk'
import type { SaveData } from './types'

/**
 * 存档全部走播放页 SDK：本地 dev 时它自带本地存档，发布后同一段代码走云存档。
 * namespace 只在本地模式生效，用来把本工程和同端口的其它工程分开。
 */
try {
  configure({ namespace: 'scp-opt' })
} catch {
  /* 线上模式 configure 不生效，忽略即可 */
}

export type LoadStatus = 'ok' | 'new' | 'unavailable' | 'error'

export interface LoadResult {
  status: LoadStatus
  data?: SaveData
}

function bytesToText(bytes: unknown): string {
  if (bytes instanceof Blob) return ''
  if (bytes instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(bytes))
  if (bytes instanceof Uint8Array) return new TextDecoder().decode(bytes)
  return ''
}

export async function ensureReady(): Promise<boolean> {
  try {
    const res = await sdk.ready()
    return Boolean(res && res.ready)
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
    const raw = (await sdk.readSave()) as unknown
    if (!raw) return { status: 'new' }
    const text = raw instanceof Blob ? await raw.text() : bytesToText(raw)
    if (!text) return { status: 'new' }
    const parsed = JSON.parse(text) as SaveData
    if (typeof parsed?.cursor !== 'number') return { status: 'new' }
    return { status: 'ok', data: parsed }
  } catch (err) {
    const code = (err as { code?: string } | null)?.code
    if (code === 'NOT_LOGGED_IN') {
      try {
        await sdk.requireLogin()
        const retry = (await sdk.readSave()) as unknown
        if (!retry) return { status: 'new' }
        const text = retry instanceof Blob ? await retry.text() : bytesToText(retry)
        const parsed = JSON.parse(text) as SaveData
        return typeof parsed?.cursor === 'number' ? { status: 'ok', data: parsed } : { status: 'new' }
      } catch {
        return { status: 'error' }
      }
    }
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
    await sdk.writeSave(payload)
  } catch (err) {
    console.warn('[save] 写入失败', err)
  } finally {
    writing = false
    if (pending !== null) void flush()
  }
}

/** 进度变化后短暂合并，再写云存档。 */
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

// 页面隐藏 / 被回收之前，把还没发出去的云端写入推掉
if (typeof document !== 'undefined') {
  const flushOnHide = () => {
    if (document.visibilityState === 'hidden') void flush()
  }
  document.addEventListener('visibilitychange', flushOnHide)
  window.addEventListener('pagehide', () => void flush())
}
