import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { transport } from '../src/core/backends/iqiyi'

/**
 * 爱奇艺存档后端只能靠 mock 桥接来验证分支：
 * 端内 Storage 优先、报错/空值/超时降级 localStorage。
 */

const store = new Map<string, string>()
let calls: { namespace: string; method: string; params: Record<string, string> }[] = []
let win: Record<string, unknown>

const localStorageMock = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
}

/** mode: 'value' 正常返回；'error' 回调错误；'hang' 永不回包 */
function useBridge(mode: 'value' | 'error' | 'hang', value = '') {
  win.iqiyi = {
    nativeCallback(
      namespace: string,
      method: string,
      params: Record<string, string>,
      callback: (data: unknown, error?: unknown) => void,
    ) {
      calls.push({ namespace, method, params })
      if (mode === 'hang') return
      if (mode === 'error') callback(null, { code: -1 })
      else callback({ value })
    },
  }
}

beforeEach(() => {
  store.clear()
  calls = []
  win = { localStorage: localStorageMock }
  ;(globalThis as { window?: unknown }).window = win
})

afterEach(() => {
  vi.useRealTimers()
  delete (globalThis as { window?: unknown }).window
})

describe('iqiyi save transport', () => {
  it('端内有值时不读 localStorage', async () => {
    store.set('scp-opt:save', 'local-old')
    useBridge('value', 'native-new')

    await expect(transport.read()).resolves.toBe('native-new')
    expect(calls).toHaveLength(1)
    expect(calls[0]).toEqual({
      namespace: 'Storage',
      method: 'get',
      params: { key: 'scp-opt:save' },
    })
  })

  it('端内空值时回落到 localStorage', async () => {
    store.set('scp-opt:save', 'local-old')
    useBridge('value', '')

    await expect(transport.read()).resolves.toBe('local-old')
  })

  it('端内报错时回落到 localStorage', async () => {
    store.set('scp-opt:save', 'local-old')
    useBridge('error')

    await expect(transport.read()).resolves.toBe('local-old')
  })

  it('端内不回包时超时回落，不卡开局', async () => {
    store.set('scp-opt:save', 'local-old')
    useBridge('hang')
    vi.useFakeTimers()

    const pending = transport.read()
    await vi.advanceTimersByTimeAsync(1500)
    await expect(pending).resolves.toBe('local-old')
  })

  it('写入成功时不再重复写 localStorage', async () => {
    useBridge('value', 'scp-opt:save')

    await transport.write('payload')
    expect(calls[0]).toMatchObject({ method: 'set', params: { key: 'scp-opt:save', value: 'payload' } })
    expect(store.has('scp-opt:save')).toBe(false)
  })

  it('写入报错时补写 localStorage', async () => {
    useBridge('error')

    await transport.write('payload')
    expect(store.get('scp-opt:save')).toBe('payload')
  })

  it('没有桥接时只走 localStorage', async () => {
    await transport.write('payload')
    await expect(transport.read()).resolves.toBe('payload')
    expect(calls).toHaveLength(0)
    expect(await transport.ready()).toBe(true)
  })
})
