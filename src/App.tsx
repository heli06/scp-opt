import { Suspense, lazy, useEffect } from 'react'
import { Stage } from './ui/Stage'
import { useGame } from './core/store'
import { schedulePersist } from './core/save'
import { getTextSpeed } from './core/speed'
import { SAVE_VERSION } from './core/types'
import { unlockAudio } from './core/audio'
import { BootScene } from './scenes/BootScene'
import { TitleScene } from './scenes/TitleScene'
import { CinematicScene } from './scenes/CinematicScene'
import { PhoneScene } from './scenes/phone/PhoneScene'
import { MapScene } from './scenes/map/MapScene'
import { MinigameScene } from './scenes/minigame/MinigameScene'
import { TakeoverScene } from './scenes/TakeoverScene'
import { EndScene } from './scenes/EndScene'
import { SCRIPT } from './core/script'
import { CASES } from './data/reasoning'

const DebugMenu = import.meta.env.DEV
  ? lazy(() => import('./ui/DebugMenu').then((m) => ({ default: m.DebugMenu })))
  : null

if (import.meta.env.DEV) {
  const w = window as unknown as Record<string, unknown>
  w.__game = useGame
  w.__script = SCRIPT
  w.__cases = CASES
}

export default function App() {
  const scene = useGame((s) => s.scene)
  const ready = useGame((s) => s.ready)
  const screen = useGame((s) => s.screen)

  useEffect(() => {
    void useGame.getState().boot()
  }, [])

  // 浏览器要求先有用户手势才能出声
  useEffect(() => {
    const run = () => unlockAudio()
    window.addEventListener('pointerdown', run, { once: true })
    window.addEventListener('keydown', run, { once: true })
    return () => {
      window.removeEventListener('pointerdown', run)
      window.removeEventListener('keydown', run)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    return useGame.subscribe((s, prev) => {
      if (!s.saveable) return
      if (s.cursor === prev.cursor && s.flags === prev.flags) return
      schedulePersist({ v: SAVE_VERSION, cursor: s.cursor, flags: s.flags, textSpeed: getTextSpeed() })
    })
  }, [ready])

  return (
    <Stage>
      {!ready || screen === 'boot' ? (
        <BootScene />
      ) : screen === 'title' ? (
        <TitleScene />
      ) : (
        <>
          {scene === 'cinematic' && <CinematicScene />}
          {scene === 'phone' && <PhoneScene />}
          {scene === 'map' && <MapScene />}
          {scene === 'minigame' && <MinigameScene />}
          {scene === 'takeover' && <TakeoverScene onDone={() => useGame.getState().advance()} />}
          {scene === 'end' && <EndScene />}
        </>
      )}
      {DebugMenu ? (
        <Suspense fallback={null}>
          <DebugMenu />
        </Suspense>
      ) : null}
    </Stage>
  )
}
