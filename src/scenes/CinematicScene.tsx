import { useEffect, useState, type CSSProperties } from 'react'
import { useGame } from '../core/store'
import { playBgm, playSe } from '../core/audio'
import { lmaScene } from '../lumimaker-audio'
import { scale } from '../core/speed'
import talkImg from '../assets/assistant/talk.webp'

/** 每行字幕之间的间隔 */
const LINE_INTERVAL = 1500

export function CinematicScene() {
  const cinematic = useGame((s) => s.cinematic)
  const advance = useGame((s) => s.advance)

  useEffect(() => {
    playBgm('prologue')
    lmaScene('cinematic')
  }, [])

  if (!cinematic) return null

  if (cinematic.style === 'mss19') return <Mss19 onNext={advance} />
  if (cinematic.style === 'elevator') return <ElevatorCinematic floor={cinematic.lines[0] ?? '9F'} onNext={advance} />
  if (cinematic.style === 'pet') return <PetCinematic lines={cinematic.lines} onNext={advance} />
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

/** 大肥鱼说话：不黑屏，用宠物形象 + 气泡，和手机里的提示保持一套语言 */
function PetCinematic({ lines, onNext }: { lines: string[]; onNext: () => void }) {
  const key = lines.join('\u0001')
  const total = lines.length
  const [shown, setShown] = useState(1)

  useEffect(() => {
    setShown(1)
    if (total <= 1) return
    const id = window.setInterval(() => setShown((n) => Math.min(total, n + 1)), LINE_INTERVAL)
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
    <div className="cine cine--pet" onClick={tap}>
      <div className="cine-pet">
        <img className="cine-pet__art" src={talkImg} alt="" draggable={false} />
        <div className="cine-pet__bubbles">
          {lines.slice(0, shown).map((line, i) => (
            <p key={i} className="cine-pet__bubble">
              {line.replace(/^大肥鱼：/, '')}
            </p>
          ))}
        </div>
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

/** 电梯过渡：侧视井道，轿厢从 1F 升到 9F（或反过来），到层开门 */
function ElevatorCinematic({ floor, onNext }: { floor: string; onNext: () => void }) {
  const target = Math.max(1, Math.min(9, Number.parseInt(floor, 10) || 9))
  const up = target >= 5
  const from = up ? 1 : 9
  const row = 88
  const travel = Math.abs(target - from) * row
  const floors = [9, 8, 7, 6, 5, 4, 3, 2, 1]

  useEffect(() => {
    const t = window.setTimeout(onNext, scale(3000))
    return () => window.clearTimeout(t)
  }, [onNext, floor])

  return (
    <div className={`cine cine--lift ${up ? 'is-up' : 'is-down'}`} onClick={onNext}>
      <div className="shaft">
        <div className="shaft__floors">
          {floors.map((f) => (
            <div key={f} className={f === target ? 'shaft__row is-target' : 'shaft__row'}>
              <span className="shaft__num">{f}F</span>
              <span
                className="shaft__lamp"
                style={{ animationDelay: `${(Math.abs(f - from) / 8) * 2.4}s` }}
              />
            </div>
          ))}
        </div>
        <div
          className="shaft__car"
          style={
            {
              '--travel': `${travel}px`,
              bottom: `${(from - 1) * row}px`,
            } as CSSProperties
          }
        >
          <span className="shaft__car-num">{floor}</span>
          <span className="shaft__car-line" />
        </div>
        <div className="shaft__gate" style={{ bottom: `${(target - 1) * row}px` }}>
          <span />
          <span />
        </div>
      </div>
      <p className="shaft__caption">音浪科技 · 电梯</p>
    </div>
  )
}
