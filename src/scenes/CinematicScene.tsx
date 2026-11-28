import { useEffect, useState } from 'react'
import { useGame } from '../core/store'
import { playBgm, playSe } from '../core/audio'
import { scale } from '../core/speed'

/** 每行字幕之间的间隔 */
const LINE_INTERVAL = 1500

export function CinematicScene() {
  const cinematic = useGame((s) => s.cinematic)
  const advance = useGame((s) => s.advance)

  useEffect(() => {
    playBgm('prologue')
  }, [])

  if (!cinematic) return null

  if (cinematic.style === 'mss19') return <Mss19 onNext={advance} />
  if (cinematic.style === 'elevator') return <ElevatorCinematic floor={cinematic.lines[0] ?? '9F'} onNext={advance} />
  if ((cinematic.style ?? 'subtitle') === 'type') {
    return <TypeCinematic text={cinematic.lines.join('\n')} sub={cinematic.sub} onNext={advance} />
  }
  return <SubtitleCinematic lines={cinematic.lines} onNext={advance} />
}

/** 片头字幕：从上方起逐行自动出现，全部出完后点一下继续 */
function SubtitleCinematic({ lines, onNext }: { lines: string[]; onNext: () => void }) {
  const key = lines.join('\u0001')
  const total = lines.length
  const [shown, setShown] = useState(1)

  useEffect(() => {
    setShown(1)
    if (total <= 1) return
    const id = window.setInterval(() => {
      setShown((n) => {
        if (n >= total) {
          window.clearInterval(id)
          return n
        }
        return n + 1
      })
    }, LINE_INTERVAL)
    return () => window.clearInterval(id)
  }, [key, total])

  const complete = shown >= total

  const tap = () => {
    playSe('click')
    if (!complete) {
      setShown(total)
      return
    }
    onNext()
  }

  return (
    <div className="cine cine--sub" onClick={tap}>
      <div className="cine__lines">
        {lines.slice(0, shown).map((line, i) => (
          <p key={i} className="cine__subline">
            {line}
          </p>
        ))}
      </div>
      <div className="cine__foot">
        <span className={complete ? 'cine__hint is-on' : 'cine__hint'}>点击继续</span>
      </div>
    </div>
  )
}

function TypeCinematic({ text, sub, onNext }: { text: string; sub?: string; onNext: () => void }) {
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
    onNext()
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
        {done && sub ? <p className="cine__sub">{sub}</p> : null}
      </div>

      <div className="cine__foot">
        <span className={done ? 'cine__hint is-on' : 'cine__hint'}>点击继续</span>
      </div>
    </div>
  )
}

/** MSS19 权限模块加载：只闪一下，自动继续 */
function Mss19({ onNext }: { onNext: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onNext, scale(1700))
    return () => window.clearTimeout(t)
  }, [onNext])
  return (
    <div className="cine cine--mss" onClick={onNext}>
      <div className="mss">
        <span className="mss__badge">MSS19</span>
        <p className="mss__text">权限模块 · 已加载</p>
      </div>
      <div className="mss__scan" />
    </div>
  )
}

/** 电梯过渡：楼层面板亮起，2 秒后到层 */
function ElevatorCinematic({ floor, onNext }: { floor: string; onNext: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onNext, 2200)
    return () => window.clearTimeout(t)
  }, [onNext])
  return (
    <div className="cine cine--lift" onClick={onNext}>
      <div className="lift">
        <div className="lift__panel">
          {['1', '8', '9'].map((f) => (
            <span key={f} className={f === floor.replace('F', '') ? 'lift__btn is-on' : 'lift__btn'}>
              {f}
            </span>
          ))}
        </div>
        <p className="lift__floor">{floor}</p>
      </div>
      <div className="lift__doors" />
    </div>
  )
}
