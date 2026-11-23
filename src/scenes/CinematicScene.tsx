import { useEffect, useState } from 'react'
import { useGame } from '../core/store'

export function CinematicScene() {
  const cinematic = useGame((s) => s.cinematic)
  const advance = useGame((s) => s.advance)

  const text = cinematic?.text ?? ''
  const [shown, setShown] = useState(0)

  useEffect(() => {
    setShown(0)
    if (!text) return
    const id = window.setInterval(() => {
      setShown((n) => {
        if (n >= text.length) {
          window.clearInterval(id)
          return n
        }
        return n + 1
      })
    }, 55)
    return () => window.clearInterval(id)
  }, [text])

  const done = shown >= text.length

  const tap = () => {
    if (!done) {
      setShown(text.length)
      return
    }
    advance()
  }

  return (
    <div className="cine" onClick={tap}>
      <div className="cine__top">
        <span className="cine__tag">杭州 · 栖霞岭路</span>
      </div>

      <div className="cine__body">
        <p className="cine__text">
          {text.slice(0, shown)}
          <span className="cine__caret" />
        </p>
        {done && cinematic?.sub ? <p className="cine__sub">{cinematic.sub}</p> : null}
      </div>

      <div className="cine__foot">
        <span className={done ? 'cine__hint is-on' : 'cine__hint'}>点击继续</span>
      </div>
    </div>
  )
}
