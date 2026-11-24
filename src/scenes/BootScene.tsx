import { useGame } from '../core/store'

export function BootScene() {
  const note = useGame((s) => s.bootNote)

  return (
    <div className="boot">
      <div className="boot__mark">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" strokeWidth="4" />
          {[0, 120, 240].map((deg) => (
            <path
              key={deg}
              d="M50 6 L58 30 L42 30 Z"
              fill="currentColor"
              transform={`rotate(${deg} 50 50)`}
            />
          ))}
        </svg>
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
