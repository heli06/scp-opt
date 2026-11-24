import { useEffect, useRef } from 'react'
import { bgmNow, playBgm, playBgs, stopSteps, type BgmId } from './audio'

/**
 * 场景音频的归属：谁挂载谁负责，卸载时把自己开的东西关掉。
 * 之前地图开了风声却没人关，进了基金会还在响。
 *
 * 卸载不立即停：开发模式下组件会「挂载→卸载→再挂载」跑一遍，
 * 立刻停会让音乐刚起就断一下。延后 120ms，期间又挂回来就取消。
 */
export function useSceneAudio({ bgm, bgs }: { bgm: BgmId | null; bgs?: 'town' | null }) {
  const stopTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (stopTimer.current !== undefined) {
      window.clearTimeout(stopTimer.current)
      stopTimer.current = undefined
    }
    playBgm(bgm)
    playBgs(bgs ?? null)
    return () => {
      stopTimer.current = window.setTimeout(() => {
        stopTimer.current = undefined
        // 别的场景已经接手了，就别再关
        if (bgm !== null && bgmNow() !== bgm) return
        playBgm(null)
        playBgs(null)
        stopSteps()
      }, 120)
    }
  }, [bgm, bgs])
}
