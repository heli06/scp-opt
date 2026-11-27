import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'

type Pt = { x: number; y: number }

interface Emp {
  id: number
  pos: Pt
  down: boolean
  downAt: number
}

const CONSOLE: Pt = { x: 375, y: 640 }
const GATES: Pt[] = [
  { x: 95, y: 150 },
  { x: 655, y: 150 },
  { x: 95, y: 1080 },
  { x: 655, y: 1080 },
]
const SPEED = 78
const COOLDOWN = 1500
const TOTAL = 20000
const KNOCK = 15000
const NEAR = 84

export function DefenseLevel({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'fight' | 'knock' | 'rescue'>('fight')
  const [, setTick] = useState(0)
  const emps = useRef<Emp[]>([])
  const seq = useRef(0)
  const started = useRef(performance.now())
  const lastSpawn = useRef(performance.now())
  const readyAt = useRef(0)
  const paused = useRef(false)
  const progress = useRef(0)
  const fired = useRef(false)
  const [ready, setReady] = useState(true)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now - started.current

      if (phase === 'fight') {
        const interval = t < 10000 ? 2600 : 700
        if (t < KNOCK && now - lastSpawn.current > interval) {
          lastSpawn.current = now
          const gate = GATES[seq.current % GATES.length]
          emps.current.push({ id: ++seq.current, pos: { ...gate }, down: false, downAt: 0 })
        }

        let near = false
        for (const e of emps.current) {
          if (e.down) continue
          const d = Math.hypot(e.pos.x - CONSOLE.x, e.pos.y - CONSOLE.y)
          if (d < NEAR) {
            near = true
            continue
          }
          const k = Math.min(1, (SPEED * dt) / Math.max(1, d))
          e.pos = { x: e.pos.x + (CONSOLE.x - e.pos.x) * k, y: e.pos.y + (CONSOLE.y - e.pos.y) * k }
        }
        paused.current = near
        if (!near) progress.current = Math.min(1, progress.current + dt / 20)

        const cd = Math.max(0, readyAt.current - now)
        setReady(cd <= 0)

        if (t >= KNOCK) setPhase('knock')
      } else if (phase === 'knock') {
        if (t >= KNOCK + 1800) setPhase('rescue')
      } else if (phase === 'rescue') {
        if (t >= KNOCK + 4200 && !fired.current) {
          fired.current = true
          onDone()
        }
      }

      setTick((x) => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, onDone])

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__mg = {
      state: () => ({
        phase,
        ready: readyAt.current <= performance.now(),
        progress: progress.current,
        paused: paused.current,
        emps: emps.current.map((e) => ({ id: e.id, ...e.pos, down: e.down })),
      }),
      guide: () => {
        const live = emps.current.filter((e) => !e.down)
        if (!live.length) return null
        const e = live.reduce((a, b) =>
          Math.hypot(a.pos.x - CONSOLE.x, a.pos.y - CONSOLE.y) < Math.hypot(b.pos.x - CONSOLE.x, b.pos.y - CONSOLE.y) ? a : b,
        )
        return { x: e.pos.x, y: e.pos.y }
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
    const hit = emps.current
      .filter((e) => !e.down)
      .find((e) => Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < 46)
    if (!hit) {
      playSe('click')
      return
    }
    hit.down = true
    hit.downAt = now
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
    <div className="mg mg--def">
      <div className="mg__hud">
        <span className="mg__place">4 号稳定锚 · 重启中</span>
        <span className="mg__hint">守住控制台</span>
      </div>

      <div className="mg__timer">
        <span style={{ width: `${Math.max(0, Math.min(100, (1 - (performance.now() - started.current) / TOTAL) * 100))}%` }} />
      </div>

      <div className="mg__arena" onPointerDown={tap}>
        <div className="mg__floor" />
        <span className="mg__console" style={{ left: CONSOLE.x, top: CONSOLE.y }}>
          <span className="mg__console-ring" style={{ opacity: paused.current ? 1 : 0.25 }} />
        </span>
        <span className="mg__progress">
          <span style={{ height: `${progress.current * 100}%` }} />
        </span>

        {emps.current.map((e) =>
          e.down ? (
            <span key={e.id} className="mg__emp is-down" style={{ left: e.pos.x, top: e.pos.y }} />
          ) : (
            <span key={e.id} className="mg__emp" style={{ left: e.pos.x, top: e.pos.y }} />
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
            const g = emps.current.filter((e) => !e.down)[0]
            if (g) fire(g.pos)
          }}
        >
          <span className="mg__taser-ring" />
          电击
        </button>

        {phase === 'knock' ? <div className="mg__knock">被按倒了</div> : null}
        {phase === 'rescue' ? <div className="mg__rescue">兔兔突入</div> : null}
      </div>
    </div>
  )
}
