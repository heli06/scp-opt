import { useEffect, useRef, useState } from 'react'
import { useGame } from '../../core/store'
import { playSe } from '../../core/audio'
import { DefenseLevel } from './DefenseLevel'
import { TaserLevel } from './TaserLevel'

export function MinigameScene() {
  const mg = useGame((s) => s.minigame)
  if (!mg) return null
  const done = () => useGame.getState().advance()
  if (mg.kind === 'drone') return <DroneLevel onDone={done} />
  if (mg.kind === 'taser') return <TaserLevel onDone={done} />
  return <DefenseLevel onDone={done} />
}

type Pt = { x: number; y: number }
type GuardState = 'patrol' | 'chase' | 'down'

interface Guard {
  route: Pt[]
  idx: number
  dir: 1 | -1
  pos: Pt
  face: number
  state: GuardState
  lost: number
  downAt: number
}

interface SegDef {
  name: string
  start: Pt
  ambush: Pt
  radius: number
  routes: Pt[][]
  brief: string[]
  hint: string
}

const SEGS: SegDef[] = [
  {
    name: 'B1 · 走廊',
    start: { x: 170, y: 980 },
    ambush: { x: 380, y: 600 },
    radius: 96,
    routes: [[{ x: 560, y: 980 }, { x: 560, y: 360 }]],
    brief: ['队长：前面拐角有一个。', '队长：那个凹位，我们在那儿等他。'],
    hint: '把保安引到虚线圈里',
  },
  {
    name: 'B1 · 岔口',
    start: { x: 150, y: 1050 },
    ambush: { x: 375, y: 760 },
    radius: 100,
    routes: [[{ x: 170, y: 300 }, { x: 600, y: 300 }]],
    brief: ['队长：这个在另一条道上。', '队长：飞手，把他带过来。'],
    hint: '先靠近，再往回带',
  },
  {
    name: 'B1 · 机房外',
    start: { x: 375, y: 1080 },
    ambush: { x: 375, y: 620 },
    radius: 104,
    routes: [
      [{ x: 200, y: 900 }, { x: 200, y: 330 }],
      [{ x: 550, y: 330 }, { x: 550, y: 900 }],
    ],
    brief: ['队长：两个，一左一右。', '队长：一个一个来，别急。'],
    hint: '两个都引进圈里',
  },
]

const DRONE_SPEED = 250
const GUARD_SPEED = 108
const SIGHT = 250

function dist(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function stepToward(pos: Pt, target: Pt, speed: number, dt: number): { pos: Pt; done: boolean } {
  const d = dist(pos, target)
  if (d < 1) return { pos: { ...target }, done: true }
  const k = Math.min(1, (speed * dt) / d)
  return { pos: { x: pos.x + (target.x - pos.x) * k, y: pos.y + (target.y - pos.y) * k }, done: false }
}

function guardOf(route: Pt[]): Guard {
  return { route, idx: 1, dir: 1, pos: { ...route[0] }, face: 0, state: 'patrol', lost: 0, downAt: 0 }
}

export function DroneLevel({ onDone }: { onDone: () => void }) {
  const [segIdx, setSegIdx] = useState(0)
  const [phase, setPhase] = useState<'brief' | 'lure' | 'advance' | 'flash' | 'white'>('brief')
  const [, setTick] = useState(0)
  const drone = useRef<Pt>({ ...SEGS[0].start })
  const target = useRef<Pt>({ ...SEGS[0].start })
  const guards = useRef<Guard[]>(SEGS[0].routes.map(guardOf))
  const movedAt = useRef(performance.now())
  const capture = useRef<{ i: number; at: number } | null>(null)
  const phaseAt = useRef(performance.now())
  const [fail, setFail] = useState(0)
  const seg = SEGS[segIdx]

  const resetSeg = (i: number) => {
    drone.current = { ...SEGS[i].start }
    target.current = { ...SEGS[i].start }
    guards.current = SEGS[i].routes.map(guardOf)
  }

  useEffect(() => {
    resetSeg(segIdx)
    setPhase('brief')
    phaseAt.current = performance.now()
  }, [segIdx])

  useEffect(() => {
    if (phase !== 'lure') return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const cap = capture.current
      if (cap) {
        if (now - cap.at > 800) {
          guards.current[cap.i].state = 'down'
          guards.current[cap.i].downAt = now
          capture.current = null
        }
        setTick((t) => t + 1)
        raf = requestAnimationFrame(loop)
        return
      }

      const d = drone.current
      const dz = dist(d, target.current)
      if (dz > 1) {
        const step = stepToward(d, target.current, DRONE_SPEED, dt)
        drone.current = step.pos
        movedAt.current = now
      }

      for (const g of guards.current) {
        if (g.state === 'down') continue
        const seen = dist(g.pos, d) < SIGHT
        if (g.state === 'patrol' && seen) {
          g.state = 'chase'
          playSe('click')
        }
        if (g.state === 'chase') {
          if (!seen) g.lost += dt
          else g.lost = 0
          if (g.lost > 3.5) {
            g.state = 'patrol'
            g.lost = 0
          }
          if (dist(g.pos, d) < 30) {
            resetSeg(segIdx)
            setFail((n) => n + 1)
            setPhase('brief')
            phaseAt.current = now
            setTick((t) => t + 1)
            raf = requestAnimationFrame(loop)
            return
          }
          if (!capture.current && dist(g.pos, seg.ambush) < seg.radius) {
            capture.current = { i: guards.current.indexOf(g), at: now }
            playSe('open')
          }
        }
        if (g.state === 'patrol') {
          const wp = g.route[g.idx]
          const r = stepToward(g.pos, wp, GUARD_SPEED * 0.55, dt)
          g.pos = r.pos
          if (r.done) {
            if (g.idx + g.dir < 0 || g.idx + g.dir >= g.route.length) g.dir = (g.dir * -1) as 1 | -1
            g.idx += g.dir
          }
          g.face = Math.atan2(wp.y - g.pos.y, wp.x - g.pos.x)
        } else if (g.state === 'chase') {
          const r = stepToward(g.pos, d, GUARD_SPEED, dt)
          g.pos = r.pos
          g.face = Math.atan2(d.y - g.pos.y, d.x - g.pos.x)
        }
      }

      if (guards.current.every((g) => g.state === 'down')) {
        if (segIdx < SEGS.length - 1) {
          setPhase('advance')
          phaseAt.current = now
        } else {
          setPhase('flash')
          phaseAt.current = now
        }
      }
      setTick((t) => t + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, segIdx, seg.ambush, seg.radius])

  // 自动推进：队伍前进 / 白闪
  useEffect(() => {
    if (phase === 'advance') {
      const t = window.setTimeout(() => setSegIdx((i) => i + 1), 1400)
      return () => window.clearTimeout(t)
    }
    if (phase === 'white') {
      const t = window.setTimeout(onDone, 900)
      return () => window.clearTimeout(t)
    }
  }, [phase, onDone])

  // 给测试用的探针：只读位置，不做任何跳关
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__mg = {
      state: () => ({
        phase,
        seg: segIdx,
        drone: drone.current,
        ambush: seg.ambush,
        guards: guards.current.map((g) => ({ ...g.pos, state: g.state })),
      }),
      guide: () => {
        if (phase !== 'lure') return null
        const chasing = guards.current.find((g) => g.state === 'chase')
        if (chasing) {
          const a = Date.now() / 520
          return { x: seg.ambush.x + Math.cos(a) * 52, y: seg.ambush.y + Math.sin(a) * 42 }
        }
        const g = guards.current.find((x) => x.state === 'patrol')
        if (!g) return null
        return { x: g.pos.x, y: g.pos.y - 100 }
      },
    }
    return () => {
      delete w.__mg
    }
  }, [phase, segIdx, seg.ambush])

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'lure') return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 750
    const y = ((e.clientY - r.top) / r.height) * 1150
    target.current = { x: Math.max(40, Math.min(710, x)), y: Math.max(40, Math.min(1110, y)) }
    playSe('click')
  }

  const down = guards.current.filter((g) => g.state === 'down')

  return (
    <div className="mg">
      <div className="mg__hud">
        <span className="mg__place">{seg.name}</span>
        <span className="mg__hint">{phase === 'lure' ? seg.hint : '特遣队行动中'}</span>
      </div>

      <div className="mg__arena" onPointerDown={tap}>
        <div className="mg__floor" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="mg__rack" style={{ left: 60 + (i % 3) * 220, top: 160 + Math.floor(i / 3) * 760 }} />
        ))}

        <span className="mg__ambush" style={{ left: seg.ambush.x, top: seg.ambush.y, width: seg.radius * 2, height: seg.radius * 2 }} />
        <span className="mg__ambush-label" style={{ left: seg.ambush.x, top: seg.ambush.y + seg.radius + 10 }}>
          伏击点
        </span>

        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="mg__team"
            style={{ left: seg.ambush.x - 44 + (i % 2) * 76, top: seg.ambush.y + 64 + Math.floor(i / 2) * 30 }}
          >
            <i className="mg__head" />
            <i className="mg__body" />
          </span>
        ))}

        {guards.current.map((g, i) =>
          g.state === 'down' ? (
            <span key={i} className="mg__guard is-down" style={{ left: g.pos.x, top: g.pos.y }}>
              <i className="mg__head" />
              <i className="mg__body" />
              <span className="mg__down">制服</span>
            </span>
          ) : (
            <span
              key={i}
              className={[
                'mg__guard',
                g.state === 'chase' ? 'is-chase' : '',
                g.lost > 0.4 ? 'is-lost' : '',
                capture.current?.i === i ? 'is-captured' : '',
              ].filter(Boolean).join(' ')}
              style={{ left: g.pos.x, top: g.pos.y }}
            >
              <span className={`mg__patience${g.state === 'chase' ? ' is-on' : ''}`} />
              <span className="mg__ask">{g.lost > 0.4 ? '?' : ''}</span>
              <i className="mg__head" />
              <i className="mg__body" />
              <span className="mg__cone" style={{ transform: `rotate(${g.face}rad)` }} />
            </span>
          ),
        )}

        {capture.current ? (
          <>
            <span className="mg__takedown is-a" style={{ left: seg.ambush.x - 80, top: seg.ambush.y + 10 }} />
            <span className="mg__takedown is-b" style={{ left: seg.ambush.x + 80, top: seg.ambush.y + 10 }} />
          </>
        ) : null}

        <span className="mg__drone" style={{ left: drone.current.x, top: drone.current.y }}>
          <i className="mg__rotor is-l" />
          <i className="mg__rotor is-r" />
          <i className="mg__cam" />
        </span>

        {phase === 'brief' ? (
          <div className="mg__card">
            {seg.brief.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            {fail > 0 ? <p className="mg__fail">无人机被扑倒了，重来一次。</p> : null}
            <button
              type="button"
              className="mg__btn"
              data-test="drone-start"
              onClick={() => {
                playSe('open')
                setPhase('lure')
                phaseAt.current = performance.now()
                movedAt.current = performance.now()
              }}
            >
              起飞
            </button>
          </div>
        ) : null}

        {phase === 'advance' ? <div className="mg__advance">特遣队继续前进……</div> : null}

        {phase === 'flash' ? (
          <div className="mg__card">
            <p>机房中心。一圈人围着长桌，莉娜在其中。</p>
            <p>无人机已到吊灯位置。</p>
            <button
              type="button"
              className="mg__btn is-danger"
              data-test="drone-flash"
              onClick={() => {
                playSe('open')
                setPhase('white')
              }}
            >
              投放闪光弹
            </button>
          </div>
        ) : null}

        {down.length > 0 && phase === 'lure' ? <div className="mg__count">已制服 {down.length} / {guards.current.length}</div> : null}
      </div>
    </div>
  )
}

