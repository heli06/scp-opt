import type { SaveTransport } from '../saveTransport'

/**
 * 爱奇艺轻互动后端：优先走端内 Storage（JSSDK 17.9.2+），不支持时降级 localStorage。
 * 规则见爱奇艺 interactive-app-guide / references/storage.md：
 * - 没有 nativeCallback 只能走 localStorage；
 * - 调 Storage 抛错或回调 error 视为不支持，降级 localStorage；
 * - get 成功但 value 为空时再读 localStorage（兼容低版本升级前写下的旧档）。
 */

const KEY = 'scp-opt:save'
const PROBE_KEY = 'scp-opt:probe'
const BRIDGE_TIMEOUT = 1200

interface IqiyiBridge {
  nativeCallback(
    namespace: string,
    method: string,
    params: Record<string, string>,
    callback: (data: unknown, error?: unknown) => void,
  ): void
}

function bridge(): IqiyiBridge | null {
  if (typeof window === 'undefined') return null
  const sdk = (window as Window & { iqiyi?: { nativeCallback?: unknown } }).iqiyi
  if (sdk && typeof sdk.nativeCallback === 'function') return sdk as IqiyiBridge
  return null
}

function readLocal(): string | null {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function writeLocal(text: string): void {
  try {
    window.localStorage.setItem(KEY, text)
  } catch {
    /* 存储不可用时只影响续玩，不打断游戏 */
  }
}

function canUseLocal(): boolean {
  try {
    window.localStorage.setItem(PROBE_KEY, '1')
    window.localStorage.removeItem(PROBE_KEY)
    return true
  } catch {
    return false
  }
}

/**
 * 调一次端内 Storage。返回 null 表示桥接不可用 / 报错 / 超时，调用方应降级 localStorage。
 * 返回 '' 表示调用成功但该 key 没有值。
 */
function nativeStorage(method: 'get' | 'set', params: Record<string, string>): Promise<string | null> {
  const sdk = bridge()
  if (!sdk) return Promise.resolve(null)

  return new Promise((resolve) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }

    // 容器没回包时不能让开局一直卡住
    timer = setTimeout(() => finish(null), BRIDGE_TIMEOUT)

    try {
      sdk.nativeCallback('Storage', method, params, (data, error) => {
        if (error) {
          finish(null)
          return
        }
        const value = (data as { value?: unknown } | null)?.value
        finish(typeof value === 'string' ? value : '')
      })
    } catch {
      finish(null)
    }
  })
}

export const transport: SaveTransport = {
  async ready() {
    if (canUseLocal()) return true
    if (!bridge()) return false
    // localStorage 不可用时，用一次 get 探一下端内 Storage 是否真的可用
    const value = await nativeStorage('get', { key: PROBE_KEY })
    return value !== null
  },

  async read() {
    if (!bridge()) return readLocal()
    const value = await nativeStorage('get', { key: KEY })
    if (value) return value
    return readLocal()
  },

  async write(text) {
    if (!bridge()) {
      writeLocal(text)
      return
    }
    const value = await nativeStorage('set', { key: KEY, value: text })
    if (value === null) writeLocal(text)
  },
}
