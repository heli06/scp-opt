import type { AdResult, RewardAd } from './types'

/**
 * 爱奇艺激励广告：iqiyi.nativeCallback('Ad', 'showRewardAdByH5Game', {}, callback)
 * - 第二个参数固定空对象，只使用回调的第一个参数 data.code
 * - 1001 激励成功；1002/1003/exception 都算未发奖
 * - 同时只允许一个广告请求，重复调用直接拒绝
 */

const AD_TIMEOUT = 60_000

interface IqiyiBridge {
  nativeCallback(
    namespace: string,
    method: string,
    params: Record<string, never>,
    callback: (data: { code?: number | string; message?: string } | null) => void,
  ): void
}

let pending = false

function bridge(): IqiyiBridge | null {
  if (typeof window === 'undefined') return null
  const sdk = (window as Window & { iqiyi?: { nativeCallback?: unknown } }).iqiyi
  if (sdk && typeof sdk.nativeCallback === 'function') return sdk as IqiyiBridge
  return null
}

export const rewardAd: RewardAd = {
  show(): Promise<AdResult> {
    const sdk = bridge()
    if (!sdk || pending) return Promise.resolve('unavailable')
    pending = true

    return new Promise<AdResult>((resolve) => {
      let settled = false
      const timer = setTimeout(() => finish('failed'), AD_TIMEOUT)

      function finish(result: AdResult) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        pending = false
        resolve(result)
      }

      try {
        sdk.nativeCallback('Ad', 'showRewardAdByH5Game', {}, (data) => {
          finish(data?.code === 1001 ? 'granted' : 'failed')
        })
      } catch {
        finish('failed')
      }
    })
  },
}
