import { useGame } from '../../core/store'
import { DefenseLevel } from './DefenseLevel'
import { TaserLevel } from './TaserLevel'
import { DroneLevel } from './drone/DroneLevel'

export function MinigameScene() {
  const mg = useGame((s) => s.minigame)
  if (!mg) return null
  const done = () => useGame.getState().advance()
  if (mg.kind === 'drone') return <DroneLevel onDone={done} />
  if (mg.kind === 'taser') return <TaserLevel onDone={done} />
  return <DefenseLevel onDone={done} />
}
