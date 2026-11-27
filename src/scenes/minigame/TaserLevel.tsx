import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'

type Pt = { x: number; y: number }
interface Man {
  id: number
  pos: Pt
  down: boolean
}

const ME: Pt = { x: 250, y: 600 }
const COOLDOWN = 1500
const STOP = 96

export function TaserLevel({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'fight' | 'clear'>('fight')
  const [ready, setReady] = useState(true)
  const [, setTick] = useState(0)
  const men = useRef<Man[]>([])
  const seq = useRef(0)
  const readyAt = useRef(0)
  const spawned = useRef(0)
  const start = useRef(performance.now())
  const [shake, setShake] = useState(0)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now - start.current
      if (phase === 'fight') {
        if (spawned.current < 2 && t > (spawned.current === 0 ? 900 : 3200)) {
          spawned.current += 1
          men.current.push({
            id: ++seq.current,
            pos: spawned.current === 1 ? { x: 690, y: 380 } : { x: 690, y: 860 },
            down: false,
          })
        }
        for (const m of men.current) {
          if (m.down) continue
          const d = Math.hypot(m.pos.x - ME.x, m.pos.y - ME.y)
          if (d <= STOP) {
            if (now % 400 < 20) setShake((s) => s + 1)
            continue
          }
          const k = Math.min(1, (82 * dt) / Math.max(1, d))
          m.pos = { x: m.pos.x + (ME.x - m.pos.x) * k, y: m.pos.y + (ME.y - m.pos.y) * k }
        }
        setReady(readyAt.current <= now)
        if (men.current.length === 2 && men.current.every((m) => m.down)) setPhase('clear')
      } else if (phase === 'clear' && now - start.current > 99999) {
        onDone()
      }
      setTick((x) => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, onDone])

  useEffect(() => {
    if (phase !== 'clear') return
    const t = window.setTimeout(onDone, 1100)
    return () => window.clearTimeout(t)
  }, [phase, onDone])

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__mg = {
      state: () => ({
        phase,
        ready: readyAt.current <= performance.now(),
        emps: men.current.map((m) => ({ id: m.id, ...m.pos, down: m.down })),
      }),
      guide: () => {
        const live = men.current.filter((m) => !m.down)
        if (!live.length) return null
        return { x: live[0].pos.x, y: live[0].pos.y }
      },
    }
    return () => {
      delete w.__mg
    }
  }, [phase])

  const fire = (p: Pt) => {
    const now = performance.now()
    if (now < readyAt.current) {
      playSe('click')
      return
    }
    const hit = men.current.filter((m) => !m.down).find((m) => Math.hypot(m.pos.x - p.x, m.pos.y - p.y) < 52)
    if (!hit) return
    hit.down = true
    readyAt.current = now + COOLDOWN
    setReady(false)
    playSe('open')
  }

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'fight') return
    const r = e.currentTarget.getBoundingClientRect()
    fire({ x: ((e.clientX - r.left) / r.width) * 750, y: ((e.clientY - r.top) / r.height) * 1150 })
  }

  return (
    <div className="mg mg--taser">
      <div className="mg__hud">
        <span className="mg__place">走廊 · 兔兔的工位外</span>
        <span className="mg__hint">点一下靠近的人</span>
      </div>
      <div className={shake % 2 ? 'mg__arena is-shake' : 'mg__arena'} onPointerDown={tap}>
        <div className="mg__floor" />
        <span className="mg__me" style={{ left: ME.x, top: ME.y }} />
        {men.current.map((m) =>
          m.down ? (
            <span key={m.id} className="mg__emp is-down" style={{ left: m.pos.x, top: m.pos.y }} />
          ) : (
            <span key={m.id} className="mg__emp" style={{ left: m.pos.x, top: m.pos.y }} />
          ),
        )}
        <button
          type="button"
          className={ready ? 'mg__taser is-ready' : 'mg__taser'}
          style={{
            ['--cd' as string]: `${ready ? 100 : Math.max(0, 100 - ((readyAt.current - performance.now()) / COOLDOWN) * 100)}%`,
          }}
          data-test="taser"
          onClick={() => {
            const m = men.current.filter((x) => !x.down)[0]
            if (m) fire(m.pos)
          }}
        >
          <span className="mg__taser-ring" />
          电击
        </button>
        {phase === 'clear' ? <div className="mg__advance">走廊清空了</div> : null}
      </div>
    </div>
  )
}
