import sdk, { configure } from '@66rpg/lumimaker-sdk'
import type { SaveTransport } from '../saveTransport'

/**
 * 幻光播放页后端：本地 dev 时 SDK 自带本地存档，发布后同一段代码走云存档。
 * namespace 只在本地模式生效，用来把本工程和同端口的其它工程分开。
 */
try {
  configure({ namespace: 'scp-opt' })
} catch {
  /* 线上模式 configure 不生效，忽略即可 */
}

function bytesToText(bytes: unknown): string {
  if (typeof bytes === 'string') return bytes
  if (bytes instanceof Blob) return ''
  if (bytes instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(bytes))
  if (bytes instanceof Uint8Array) return new TextDecoder().decode(bytes)
  return ''
}

async function readRaw(): Promise<string | null> {
  const raw = (await sdk.readSave()) as unknown
  if (!raw) return null
  const text = raw instanceof Blob ? await raw.text() : bytesToText(raw)
  return text || null
}

export const transport: SaveTransport = {
  async ready() {
    try {
      const res = await sdk.ready()
      return Boolean(res && res.ready)
    } catch {
      return false
    }
  },

  async read() {
    try {
      return await readRaw()
    } catch (err) {
      const code = (err as { code?: string } | null)?.code
      if (code !== 'NOT_LOGGED_IN') throw err
      await sdk.requireLogin()
      return readRaw()
    }
  },

  async write(text) {
    await sdk.writeSave(text)
  },
}
