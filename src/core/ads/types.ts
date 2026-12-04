/** 激励广告结果：只有 granted 才允许发奖 */
export type AdResult = 'granted' | 'failed' | 'unavailable'

export interface RewardAd {
  show(): Promise<AdResult>
}
