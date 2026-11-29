import { useEffect } from 'react'
import { useGame } from '../../core/store'
import { DroneLevel } from './drone/DroneLevel'
import { FinaleLevel } from './finale/FinaleLevel'

export function MinigameScene() {
  const mg = useGame((s) => s.minigame)
  if (!mg) return null
  const done = () => useGame.getState().advance()
  if (mg.kind === 'drone') return <DroneLevel onDone={done} />
  if (mg.kind === 'finale') return <FinaleLevel onDone={done} />
  // 旧存档可能停在下线的关卡上：直接跳过，别卡死
  return <SkipMinigame onDone={done} />
}

function SkipMinigame({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 0)
    return () => window.clearTimeout(t)
  }, [onDone])
  return null
}
