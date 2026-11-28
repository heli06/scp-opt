import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { arc, breach, humStart, humStop, radio } from '../../core/rescueAudio'

type Pt = { x: number; y: number }
type Phase = 'fight' | 'knock' | 'rescue'

interface Emp {
  id: number
  pos: Pt
  down: boolean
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
const RESCUE_MS = 6600
const RADIO = [
  { at: 0, text: 'A 组到位，左门准备。' },
  { at: 700, text: 'B 组右门，三、二、一——' },
  { at: 2100, text: '医疗组跟进。' },
]

export function DefenseLevel({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('fight')
  const [rt, setRt] = useState(0)
  const [, setTick] = useState(0)
  const phaseRef = useRef<Phase>('fight')
  const emps = useRef<Emp[]>([])
  const seq = useRef(0)
  const started = useRef(performance.now())
  const lastSpawn = useRef(performance.now())
  const readyAt = useRef(0)
  const paused = useRef(false)
  const progress = useRef(0)
  const fired = useRef(false)
  const rescueAt = useRef(0)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const [ready, setReady] = useState(true)
  const sfx = useRef({ breach: false, hum: false, radio2: false, radio3: false, arc: false, stop: false })

  const go = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now - started.current

      if (phaseRef.current === 'fight') {
        const interval = t < 10000 ? 2600 : 700
        if (t < KNOCK && now - lastSpawn.current > interval) {
          lastSpawn.current = now
          const gate = GATES[seq.current % GATES.length]
          emps.current.push({ id: ++seq.current, pos: { ...gate }, down: false })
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
        setReady(readyAt.current <= now)
        if (t >= KNOCK) {
          go('knock')
          rescueAt.current = now + 1300
        }
      } else if (phaseRef.current === 'knock') {
        if (now >= rescueAt.current) {
          go('rescue')
          rescueAt.current = now
        }
      } else {
        const r = now - rescueAt.current
        setRt(r)
        if (r > 300 && !sfx.current.breach) {
          sfx.current.breach = true
          breach()
          radio()
        }
        if (r > 700 && !sfx.current.radio2) {
          sfx.current.radio2 = true
          radio()
        }
        if (r > 2100 && !sfx.current.radio3) {
          sfx.current.radio3 = true
          radio()
        }
        if (r > 1200 && !sfx.current.hum) {
          sfx.current.hum = true
          humStart()
        }
        if (r > 2900 && !sfx.current.arc) {
          sfx.current.arc = true
          arc()
        }
        if (r > 4300 && !sfx.current.stop) {
          sfx.current.stop = true
          humStop()
        }
        if (r > 3600) progress.current = 1
        if (r > RESCUE_MS && !fired.current) {
          fired.current = true
          doneRef.current()
        }
      }

      setTick((x) => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      humStop()
    }
  }, [])

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__mg = {
      state: () => ({
        phase: phaseRef.current,
        rescue: rt,
        ready: readyAt.current <= performance.now(),
        progress: progress.current,
        paused: paused.current,
        emps: emps.current.map((e) => ({ id: e.id, ...e.pos, down: e.down })),
      }),
      guide: () => {
        const live = emps.current.filter((e) => !e.down)
        if (!live.length) return null
        const e = live.reduce((a, b) =>
          Math.hypot(a.pos.x - CONSOLE.x, a.pos.y - CONSOLE.y) <= Math.hypot(b.pos.x - CONSOLE.x, b.pos.y - CONSOLE.y) ? a : b,
        )
        return { x: e.pos.x, y: e.pos.y }
      },
    }
    return () => {
      delete w.__mg
    }
  }, [rt])

  const fire = (p: Pt) => {
    const now = performance.now()
    if (now < readyAt.current) {
      playSe('click')
      return
    }
    const hit = emps.current.filter((e) => !e.down).find((e) => Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < 46)
    if (!hit) {
      playSe('click')
      return
    }
    hit.down = true
    readyAt.current = now + COOLDOWN
    setReady(false)
    playSe('open')
  }

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'fight') return
    const r = e.currentTarget.getBoundingClientRect()
    fire({ x: ((e.clientX - r.left) / r.width) * 750, y: ((e.clientY - r.top) / r.height) * 1150 })
  }

  const rescue = phase === 'rescue'
  const breached = rescue && rt > 300
  const shieldsIn = rescue && rt > 700
  const wave = rescue && rt > 1200
  const beam = rescue && rt > 2100
  const zap = rescue && rt > 2900
  const plug = rescue && rt > 3600
  const kneel = rescue && rt > 4300
  const line = rescue && rt > 4800
  const medic = rescue && rt > 5600
  const rate = Math.round(Math.min(1, progress.current) * 100)
  const ring = plug ? '#5fc08a' : paused.current ? '#e0653f' : '#c9a227'

  return (
    <div className="mg mg--def">
      <div className="mg__hud">
        <span className="mg__place">4 号稳定锚 · 重启中</span>
        <span className="mg__hint">{rescue ? '机动特遣队已抵达' : '守住控制台'}</span>
      </div>

      <div className="mg__timer">
        <span style={{ width: `${Math.max(0, Math.min(100, (1 - (performance.now() - started.current) / TOTAL) * 100))}%` }} />
      </div>

      <div className="mg__arena" onPointerDown={tap}>
        <div className="mg__floor" />

        <span className="mg__console" style={{ left: CONSOLE.x, top: CONSOLE.y }}>
          <span className="mg__restart" style={{ background: `conic-gradient(${ring} ${rate}%, rgba(120,160,190,0.18) 0)` }} />
        </span>

        <span className={phase === 'fight' ? 'mg__me' : 'mg__me is-down'} style={{ left: CONSOLE.x - 96, top: CONSOLE.y + 40 }}>
          <i className="mg__head" />
          <i className="mg__body" />
        </span>

        {emps.current.map((e, i) => (
          <span
            key={e.id}
            className={['mg__emp', e.down ? 'is-down' : '', wave && !e.down ? 'is-wave' : ''].filter(Boolean).join(' ')}
            style={{ left: e.pos.x, top: e.pos.y, animationDelay: wave && !e.down ? `${(i % 6) * 110}ms` : undefined }}
          >
            <i className="mg__head" />
            <i className="mg__body" />
            <i className="mg__eye" />
          </span>
        ))}

        {breached ? (
          <>
            <span className="mg__breach is-l" />
            <span className="mg__breach is-r" />
            <span className="mg__breach is-b" />
          </>
        ) : null}

        {shieldsIn ? (
          <>
            {[
              { x: 235, mate: 205 },
              { x: 375, mate: 345 },
              { x: 515, mate: 485 },
            ].map((s, i) => (
              <span key={i} className="mg__pair" style={{ left: s.x, top: 790 }}>
                <i className="mg__shield" style={{ animationDelay: `${i * 90}ms` }} />
                <i className={kneel && i === 2 ? 'mg__mate is-bunny' : 'mg__mate'} style={{ left: s.mate - s.x }} />
              </span>
            ))}
            <span className="mg__door-man" style={{ left: 120, top: 1040 }} />
            <span className="mg__door-man" style={{ left: 620, top: 1040 }} />
          </>
        ) : null}

        {wave ? (
          <>
            <span className="mg__wave" />
            <span className="mg__wave is-late" />
            <span className="mg__wave is-later" />
          </>
        ) : null}

        {beam ? <span className="mg__beam" /> : null}
        {zap ? <span className="mg__arc" style={{ left: 430, top: 700 }} /> : null}
        {plug ? <span className="mg__cable" style={{ left: CONSOLE.x - 30, top: CONSOLE.y + 46 }} /> : null}

        {kneel ? (
          <span className="mg__bunny" style={{ left: CONSOLE.x - 132, top: CONSOLE.y + 56 }}>
            <i className="mg__head" />
            <i className="mg__body" />
          </span>
        ) : null}

        <button
          type="button"
          className={ready && !rescue ? 'mg__taser is-ready' : 'mg__taser'}
          data-test="taser"
          style={{
            ['--cd' as string]: `${ready ? 100 : Math.max(0, 100 - ((readyAt.current - performance.now()) / COOLDOWN) * 100)}%`,
          }}
          onClick={() => {
            const g = emps.current.filter((e) => !e.down)[0]
            if (g) fire(g.pos)
          }}
        >
          <span className="mg__taser-ring" />
          电击
        </button>

        {phase === 'knock' ? <div className="mg__knock">被按倒了</div> : null}

        {rescue ? (
          <div className="mg__radio">
            {RADIO.filter((r) => rt >= r.at).map((r) => (
              <p key={r.text}>{r.text}</p>
            ))}
          </div>
        ) : null}

        {line ? (
          <div className="mg__line">
            <p>笨蛋原。每次都得我来收尾。</p>
          </div>
        ) : null}

        {medic ? <div className="mg__medic">血压稳定，抬走。</div> : null}
      </div>
    </div>
  )
}
