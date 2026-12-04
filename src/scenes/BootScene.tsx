import { useGame } from '../core/store'
import { BootEmblem } from '@emblem'

export function BootScene() {
  const note = useGame((s) => s.bootNote)

  return (
    <div className="boot">
      <div className="boot__mark">
        <BootEmblem />
      </div>
      <p className="boot__text">{note}</p>
      <div className="boot__dots">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}
