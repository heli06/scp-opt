import { useEffect } from 'react'
import { playBgm, playBgs, stopSteps, type BgmId } from './audio'

/**
 * 场景音频的归属：谁挂载谁负责，卸载时把自己开的东西关掉。
 * 之前地图开了风声却没人关，进了基金会还在响。
 */
export function useSceneAudio({ bgm, bgs }: { bgm: BgmId | null; bgs?: 'town' | null }) {
  useEffect(() => {
    playBgm(bgm)
    playBgs(bgs ?? null)
    return () => {
      playBgm(null)
      playBgs(null)
      stopSteps()
    }
  }, [bgm, bgs])
}
