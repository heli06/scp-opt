import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { rewardAd } from '../src/core/ads/iqiyi'
import { HINT_FREE, HINT_QUOTA_KEY, quotaOf } from '../src/core/adQuota'

/** 激励广告桥接：只认 data.code === 1001，且不允许并发 */

type Callback = (data: { code?: number | string; message?: string } | null) => void
let calls: { namespace: string; method: string; params: unknown; callback: Callback }[] = []
let win: Record<string, unknown>

beforeEach(() => {
  calls = []
  win = {
    iqiyi: {
      nativeCallback(namespace: string, method: string, params: unknown, callback: Callback) {
        calls.push({ namespace, method, params, callback })
      },
    },
  }
  ;(globalThis as { window?: unknown }).window = win
})

afterEach(() => {
  delete (globalThis as { window?: unknown }).window
})

describe('iqiyi reward ad', () => {
  it('1001 才发奖，并按规范传空对象', async () => {
    const pending = rewardAd.show()
    calls[0].callback({ code: 1001, message: '激励成功' })

    await expect(pending).resolves.toBe('granted')
    expect(calls[0]).toMatchObject({
      namespace: 'Ad',
      method: 'showRewardAdByH5Game',
      params: {},
    })
  })

  it('1002 / 1003 / exception 都不发奖', async () => {
    for (const code of [1002, 1003, 'exception']) {
      const pending = rewardAd.show()
      const call = calls[calls.length - 1]
      call.callback({ code, message: '失败' })
      await expect(pending).resolves.toBe('failed')
    }
  })

  it('没有端内桥接时不可用', async () => {
    win.iqiyi = undefined
    await expect(rewardAd.show()).resolves.toBe('unavailable')
  })

  it('上一个广告未结束时拒绝新的调用', async () => {
    const first = rewardAd.show()
    await expect(rewardAd.show()).resolves.toBe('unavailable')
    calls[0].callback({ code: 1001 })
    await expect(first).resolves.toBe('granted')
  })

  it('拉起广告抛错时按失败处理', async () => {
    win.iqiyi = {
      nativeCallback() {
        throw new Error('bridge error')
      },
    }
    await expect(rewardAd.show()).resolves.toBe('failed')
  })
})

describe('ad quota', () => {
  it('旧档缺省三次提示，负数按零处理', () => {
    expect(quotaOf({}, HINT_QUOTA_KEY, HINT_FREE)).toBe(3)
    expect(quotaOf({ [HINT_QUOTA_KEY]: 0 }, HINT_QUOTA_KEY, HINT_FREE)).toBe(0)
    expect(quotaOf({ [HINT_QUOTA_KEY]: -2 }, HINT_QUOTA_KEY, HINT_FREE)).toBe(0)
  })
})
