import type { RewardAd } from './types'

/** 非爱奇艺构建：不显示广告入口，也不消耗任何次数 */
export const rewardAd: RewardAd = {
  show: () => Promise.resolve('unavailable'),
}
