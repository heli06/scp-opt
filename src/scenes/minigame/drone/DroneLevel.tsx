import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { IS_IQIYI } from '../../../core/platform'
import { rewardAd } from '@reward-ad'
import {
  DRONE_REVIVE_KEY,
  REVIVE_FREE,
  REVIVE_GRANT,
  consumeQuota,
  grantQuota,
  quotaOf,
} from '../../../core/adQuota'
import { useGame } from '../../../core/store'
import { lmaMe, lmaScene } from '../../../lumimaker-audio'
import { GuardArt, OperatorArt } from '../art'
import {
  BEATS,
  FINAL,
  LOW,
  MAP_H,
  MAP_W,
  MEETING,
  PROPS,
  ROOMS,
  TALL,
  TEAM_PATH,
  VIEW_H,
  VIEW_W,
  WALLS,
  type Block,
  type Pt,
} from './map'
import {
  CONE_HALF,
  PATIENCE_R,
  SIGHT,
  activeGuard,
  createDroneSim,
  FAIL_T,
  guidePoint,
  setDroneTarget,
  startFinalFlash,
  startLure,
  updateDroneSim,
  type DroneSim,
  type GuardSim,
} from './sim'

/** 光锥被墙/高柜截断：沿光线找最近的阻挡 */
function rayRect(o: Pt, dx: number, dy: number, r: { x: number; y: number; w: number; h: number }): number | null {
  let tmin = 0
  let tmax = Infinity
  if (Math.abs(dx) < 1e-9) {
    if (o.x < r.x || o.x > r.x + r.w) return null
  } else {
    let t1 = (r.x - o.x) / dx
    let t2 = (r.x + r.w - o.x) / dx
    if (t1 > t2) [t1, t2] = [t2, t1]
    tmin = Math.max(tmin, t1)
    tmax = Math.min(tmax, t2)
  }
  if (Math.abs(dy) < 1e-9) {
    if (o.y < r.y || o.y > r.y + r.h) return null
  } else {
    let t1 = (r.y - o.y) / dy
    let t2 = (r.y + r.h - o.y) / dy
    if (t1 > t2) [t1, t2] = [t2, t1]
    tmin = Math.max(tmin, t1)
    tmax = Math.min(tmax, t2)
  }
  if (tmax < tmin || tmax < 0) return null
  return tmin > 0 ? tmin : 0
}

const CONE_BLOCKS: { x: number; y: number; w: number; h: number }[] = [...WALLS, ...TALL]

function conePoints(g: GuardSim): string {
  const pts: string[] = [`${g.pos.x.toFixed(1)},${g.pos.y.toFixed(1)}`]
  const rays = 15
  for (let i = 0; i <= rays; i++) {
    const a = g.face - CONE_HALF + (CONE_HALF * 2 * i) / rays
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    let best = SIGHT
    for (const r of CONE_BLOCKS) {
      const t = rayRect(g.pos, dx, dy, r)
      if (t !== null && t < best) best = t
    }
    pts.push(`${(g.pos.x + dx * best).toFixed(1)},${(g.pos.y + dy * best).toFixed(1)}`)
  }
  return pts.join(' ')
}

function blockClass(b: Block): string {
  const kind = b.kind === 'wall' ? 'is-wall' : b.kind === 'rack' ? 'is-rack' : b.kind === 'shelf' ? 'is-shelf' : 'is-low'
  return `drone__block ${kind}${b.id ? ' is-' + b.id : ''}`
}

function DroneArt() {
  return (
    <svg className="drone__drone-art" viewBox="-20 -20 40 40" aria-hidden="true">
      <ellipse className="drone__rotor is-l" cx="-9" cy="0" rx="7.5" ry="2.8" fill="rgba(190,230,255,0.32)" />
      <ellipse className="drone__rotor is-r" cx="9" cy="0" rx="7.5" ry="2.8" fill="rgba(190,230,255,0.32)" />
      <rect x="-7" y="-4.2" width="14" height="8.4" rx="4" fill="#e9f4ff" />
      <rect x="-9.5" y="-1.3" width="19" height="2.6" rx="1.3" fill="#b9d9ee" />
      <circle cx="0" cy="0" r="3.1" fill="#6fc9ff" />
      <circle cx="6.2" cy="0" r="1.5" fill="#0b1117" />
    </svg>
  )
}

export function DroneLevel({ onDone }: { onDone: () => void }) {
  const sim = useRef<DroneSim>(createDroneSim())
  const [, setTick] = useState(0)
  const done = useRef(false)
  const prevPhase = useRef<DroneSim['phase']>('advance')
  const prevGuard = useRef<string>('patrol')
  /** 队长简报在开打后多留一会儿，别点完「起飞」就消失 */
  const briefUntil = useRef(0)
  const briefLines = useRef<string[]>([])
  const needAdRef = useRef(false)
  const [needReviveAd, setNeedReviveAd] = useState(false)
  const [reviveBusy, setReviveBusy] = useState(false)
  const [reviveNotice, setReviveNotice] = useState('')
  const [reviveLeft, setReviveLeft] = useState(() =>
    quotaOf(useGame.getState().flags, DRONE_REVIVE_KEY, REVIVE_FREE),
  )

  const watchReviveAd = async () => {
    if (reviveBusy) return
    setReviveBusy(true)
    const result = await rewardAd.show()
    setReviveBusy(false)
    if (result !== 'granted') {
      setReviveNotice('未获得激励，请重试')
      return
    }
    setReviveNotice('')
    setReviveLeft(grantQuota(DRONE_REVIVE_KEY, REVIVE_GRANT, REVIVE_FREE))
    needAdRef.current = false
    setNeedReviveAd(false)
    // 交给原有 fail 分支立刻重来本段
    sim.current.phaseT = FAIL_T
  }

  useEffect(() => {
    lmaScene('drone')
  }, [])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = sim.current
      // 爱奇艺版次数耗尽时冻结失败态，等玩家看完广告再继续
      if (!(IS_IQIYI && s.phase === 'fail' && needAdRef.current)) updateDroneSim(s, dt)

      const g = activeGuard(s)
      if (g.state !== prevGuard.current) {
        if (g.state === 'alert') playSe('deny')
        else if (g.state === 'down') playSe('open')
        else if (g.state === 'return') playSe('notice')
        prevGuard.current = g.state
      }
      if (s.phase !== prevPhase.current) {
        if (prevPhase.current === 'setup' && s.phase !== 'setup') {
          briefLines.current = BEATS[Math.min(s.beat, BEATS.length - 1)].brief
          briefUntil.current = now + 3600
        }
        if (s.phase === 'fail') {
          playSe('glitch')
          lmaMe('me-drone-fail')
          if (IS_IQIYI) {
            const left = quotaOf(useGame.getState().flags, DRONE_REVIVE_KEY, REVIVE_FREE)
            if (left > 0) {
              consumeQuota(DRONE_REVIVE_KEY, REVIVE_FREE)
              setReviveLeft(left - 1)
            } else {
              needAdRef.current = true
              setNeedReviveAd(true)
            }
          }
        } else if (s.phase === 'flash') {
          playSe('notice')
          lmaMe('me-drone-clear')
        }
        prevPhase.current = s.phase
      }
      setTick((t) => t + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (sim.current.phase === 'done' && !done.current) {
      done.current = true
      onDone()
    }
  })

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as Record<string, unknown>
    w.__mg = {
      state: () => {
        const s = sim.current
        const g = activeGuard(s)
        return {
          phase: s.phase,
          beat: s.beat,
          canStart: s.canStart,
          canFlash: s.canFlash,
          drone: { ...s.drone },
          target: { ...s.target },
          camX: s.camX,
          camY: s.camY,
          down: s.guards.filter((x) => x.state === 'down').length,
          guard: { state: g.state, x: g.pos.x, y: g.pos.y, lost: g.lost },
          guards: s.guards.map((x) => ({ x: x.pos.x, y: x.pos.y, state: x.state })),
          ambush: BEATS[s.beat].ambush,
          drop: { ...FINAL.drop },
          chatter: s.chatter,
          team: s.team.map((p) => ({ ...p })),
        }
      },
      guide: () => {
        const s = sim.current
        const p = guidePoint(s)
        if (!p) return null
        return {
          x: Math.max(0, Math.min(VIEW_W - 1, p.x - s.camX)),
          y: Math.max(0, Math.min(VIEW_H - 1, p.y - s.camY)),
        }
      },
      view: () => ({ w: VIEW_W, h: VIEW_H }),
    }
    return () => {
      delete w.__mg
    }
  }, [])

  const s = sim.current
  const beat = BEATS[s.beat]
  // 队长简报：开打后保留 3.6 秒，最后 0.6 秒淡出
  const nowMs = performance.now()
  const briefHold = s.phase !== 'setup' && nowMs < briefUntil.current
  const briefFading = briefHold && nowMs > briefUntil.current - 600
  const captionLines = s.phase === 'setup' ? beat.brief : briefLines.current
  const g = activeGuard(s)
  const ambush = beat.ambush
  const stage = s.phase === 'finale' || s.phase === 'flash' || s.phase === 'done' ? 3 : s.beat
  const place = stage === 3 ? 'B1 · 数据中心' : beat.name
  const down = s.guards.filter((x) => x.state === 'down').length
  const cone =
    g.state === 'down' || g.state === 'takedown' ? null : conePoints(g)
  const patience = g.state === 'chase' || g.state === 'return'

  const hint =
    s.phase === 'flash' || s.phase === 'done'
      ? ''
      : s.phase === 'advance'
        ? '特遣队推进中'
        : s.phase === 'finale'
          ? s.canFlash
            ? '无人机已到投放点'
            : '点地图移动无人机，飞进桌上的光圈'
          : s.phase === 'fail'
            ? '无人机被扑倒'
            : s.phase === 'takedown' || s.phase === 'clear'
              ? '制服'
              : beat.hint

  const takedownT =
    s.phase === 'takedown'
      ? Math.min(1, s.phaseT / 0.8)
      : s.phase === 'clear'
        ? 1
        : 0
  const attackers: Pt[] = takedownT
    ? [0, 1].map((i) => {
        const from = beat.cover[i]
        const to = g.downPos ?? g.pos
        const t = takedownT * takedownT * (3 - 2 * takedownT)
        return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
      })
    : []

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (s.phase !== 'lure' && s.phase !== 'finale') return
    const r = e.currentTarget.getBoundingClientRect()
    const x = s.camX + ((e.clientX - r.left) / r.width) * VIEW_W
    const y = s.camY + ((e.clientY - r.top) / r.height) * VIEW_H
    setDroneTarget(s, { x, y })
    playSe('click')
  }

  return (
    <div className="drone">
      <div className="drone__hud">
        <div className="drone__place">
          <i className="drone__rec" />
          {place}
        </div>
        <div className="drone__progress">
          <span className="drone__down-count">已制服 {down} / 3</span>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={
                'drone__pdot' +
                (s.guards[i].state === 'down' ? ' is-down' : i === s.beat && stage < 3 ? ' is-now' : '')
              }
            >
              <b />
              <em>{i + 1}</em>
            </span>
          ))}
        </div>
      </div>

      <div className="drone__arena" onPointerDown={tap}>
        <div className="drone__world" style={{ transform: `translate3d(${-s.camX}px, ${-s.camY}px, 0)` }}>
          <div className="drone__bg" />
          {ROOMS.map((r) => (
            <div
              key={r.id}
              className="drone__room"
              style={{ left: r.rect.x, top: r.rect.y, width: r.rect.w, height: r.rect.h, background: r.tint }}
            />
          ))}
          {ROOMS.filter((r) => r.id !== 'alcove').map((r) => (
            <span key={r.id} className="drone__room-label" style={{ left: r.rect.x + 14, top: r.rect.y + 16 }}>
              {r.name}
            </span>
          ))}

          <span className="drone__elevator" style={{ left: 100, top: 2440 }}>
            <i />
            <b>B1</b>
          </span>

          <svg className="drone__fx" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
            <defs>
              <radialGradient
                id="droneConeCool"
                gradientUnits="userSpaceOnUse"
                cx={g.pos.x}
                cy={g.pos.y}
                r={SIGHT}
              >
                <stop offset="0%" stopColor="#d9f0ff" stopOpacity="0.17" />
                <stop offset="55%" stopColor="#bfe6ff" stopOpacity="0.065" />
                <stop offset="100%" stopColor="#bfe6ff" stopOpacity="0.008" />
              </radialGradient>
              <radialGradient
                id="droneConeChase"
                gradientUnits="userSpaceOnUse"
                cx={g.pos.x}
                cy={g.pos.y}
                r={SIGHT}
              >
                <stop offset="0%" stopColor="#ffd0a0" stopOpacity="0.2" />
                <stop offset="55%" stopColor="#ff9a72" stopOpacity="0.07" />
                <stop offset="100%" stopColor="#ff9a72" stopOpacity="0.01" />
              </radialGradient>
            </defs>
            <polyline
              className="drone__team-path"
              points={TEAM_PATH.map((p) => `${p.x},${p.y}`).join(' ')}
            />
            {s.beat === 0 && stage < 3 ? (
              <polyline
                className="drone__route"
                points={BEATS[0].guard.route.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            ) : null}

            <circle className="drone__ambush" cx={ambush.x} cy={ambush.y} r={ambush.r} />
            {s.ambushFlash > 0 ? (
              <circle
                className="drone__ambush-flash"
                cx={ambush.x}
                cy={ambush.y}
                r={ambush.r + 16 * (1 - s.ambushFlash)}
                opacity={s.ambushFlash}
              />
            ) : null}
            {cone ? (
              <>
                <circle className="drone__torch" cx={g.pos.x} cy={g.pos.y} r="24" />
                <polygon
                  className={
                    'drone__cone' +
                    (g.state === 'chase' ? ' is-chase' : '') +
                    (g.state === 'alert' ? ' is-alert' : '')
                  }
                  points={cone}
                  style={{
                    fill:
                      g.state === 'chase' || g.state === 'alert'
                        ? 'url(#droneConeChase)'
                        : 'url(#droneConeCool)',
                  }}
                />
              </>
            ) : null}

            {patience ? (
              <circle
                className={
                  'drone__patience' +
                  (g.lost > 0.4 ? ' is-lost' : '') +
                  (g.state === 'return' ? ' is-off' : '')
                }
                cx={g.pos.x}
                cy={g.pos.y}
                r={PATIENCE_R}
              />
            ) : null}

            {s.phase === 'takedown' ? (
              <circle
                className="drone__impact"
                cx={g.pos.x}
                cy={g.pos.y}
                r={26 + 80 * Math.min(1, s.phaseT / 0.5)}
                opacity={Math.max(0, 1 - s.phaseT / 0.85)}
              />
            ) : null}

            {s.phase === 'lure' ? (
              <g className="drone__target">
                <line x1={s.drone.x} y1={s.drone.y} x2={s.target.x} y2={s.target.y} />
                <circle cx={s.target.x} cy={s.target.y} r="9" />
                <path
                  d={`M${s.target.x - 14},${s.target.y} H${s.target.x + 14} M${s.target.x},${s.target.y - 14} V${s.target.y + 14}`}
                />
              </g>
            ) : null}

            {stage === 3 ? (
              <g className="drone__final-fx">
                <circle className="drone__light-glow" cx={FINAL.light.x} cy={FINAL.light.y} r="86" />
                <circle className="drone__light-core" cx={FINAL.light.x} cy={FINAL.light.y} r="20" />
                <circle className="drone__light-ring" cx={FINAL.light.x} cy={FINAL.light.y} r="42" />
              </g>
            ) : null}
          </svg>

          {stage === 3 ? (
            <>
              <span className="drone__rug" style={{ left: 676, top: 286, width: 358, height: 196 }} />
              {[0, 1, 2, 3].map((i) => (
                <span key={'dl-' + i} className="drone__dc-rack" style={{ left: 500, top: 128 + i * 148 }} />
              ))}
              {[0, 1, 2, 3].map((i) => (
                <span key={'dr-' + i} className="drone__dc-rack" style={{ left: 1100, top: 128 + i * 148 }} />
              ))}
              <div
                className="drone__table"
                style={{ left: FINAL.table.x, top: FINAL.table.y, width: FINAL.table.w, height: FINAL.table.h }}
              />
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={'cn-' + i}
                  className="drone__chair"
                  style={{ left: FINAL.table.x + 24 + i * 58, top: FINAL.table.y - 34 }}
                />
              ))}
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={'cs-' + i}
                  className="drone__chair"
                  style={{ left: FINAL.table.x + 24 + i * 58, top: FINAL.table.y + FINAL.table.h + 18 }}
                />
              ))}
              {MEETING.map((p, i) => (
                <span
                  key={i}
                  className={'drone__meet' + (i === 2 ? ' is-lina' : '')}
                  style={{ left: p.x, top: p.y }}
                >
                  <i />
                  <b />
                </span>
              ))}
              <span className="drone__screen" style={{ left: 740, top: 74 }} />
              <span className="drone__light-fixture" style={{ left: FINAL.light.x, top: FINAL.light.y }} />
              {FINAL.chatter.map((c, i) => {
                const t = s.chatter - (0.45 + i * 0.75)
                if (s.chatter < 0 || t < 0 || t > 2.6) return null
                return (
                  <span key={'say-' + i} className="drone__say" style={{ left: c.x, top: c.y }}>
                    {c.text}
                  </span>
                )
              })}
            </>
          ) : null}

          {/* 投放圈画在桌面与人形之上、角色之下：玩家自己飞进去才能投弹 */}
          {stage === 3 ? (
            <svg className="drone__fx drone__drop-layer" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
              <circle
                className={'drone__drop' + (s.canFlash ? ' is-in' : '')}
                cx={FINAL.drop.x}
                cy={FINAL.drop.y}
                r={FINAL.drop.r}
              />
              <text
                className="drone__drop-text"
                x={FINAL.drop.x}
                y={FINAL.drop.y + FINAL.drop.r - 14}
                textAnchor="middle"
              >
                投放点
              </text>
            </svg>
          ) : null}

          {s.team.map((p, i) =>
            (s.phase === 'takedown' || s.phase === 'clear') && i < 2 ? null : (
              <span
                key={'team-' + i}
                className={'drone__op' + (i === 0 ? ' is-lead' : '')}
                style={{
                  left: p.x,
                  top: p.y,
                  transform: `translate(-50%,-50%) rotate(${
                    s.phase === 'advance'
                      ? 0
                      : Math.atan2(ambush.y - p.y, ambush.x - p.x) * (180 / Math.PI) + 90
                  }deg)`,
                }}
              >
                <OperatorArt />
              </span>
            ),
          )}

          {s.phase === 'takedown' || s.phase === 'clear'
            ? attackers.map((p, i) => (
                <span
                  key={'atk-' + i}
                  className="drone__op is-attacker"
                  style={{
                    left: p.x,
                    top: p.y,
                    transform: `translate(-50%,-50%) rotate(${
                      Math.atan2((g.downPos ?? g.pos).y - p.y, (g.downPos ?? g.pos).x - p.x) * (180 / Math.PI) + 90
                    }deg)`,
                  }}
                >
                  <OperatorArt />
                </span>
              ))
            : null}

          {LOW.map((b, i) => (
            <span key={'low-' + i} className={blockClass(b)} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
          ))}
          {TALL.map((b, i) => (
            <span key={'tall-' + i} className={blockClass(b)} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
          ))}
          {WALLS.map((b, i) => (
            <span key={'wall-' + i} className={blockClass(b)} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
          ))}

          {s.guards.map((x, i) =>
            i === s.beat || x.state === 'down' ? (
              <span
                key={'guard-' + i}
                className={
                  'drone__guard' +
                  (x.state === 'down' ? ' is-down' : '') +
                  (x.state === 'chase' ? ' is-chase' : '') +
                  (x.state === 'alert' ? ' is-alert' : '')
                }
                style={{ left: x.pos.x, top: x.pos.y }}
              >
                <span
                  className="drone__guard-turn"
                  style={{ transform: `rotate(${(x.face * 180) / Math.PI}deg)` }}
                >
                  <GuardArt state={x.state} />
                </span>
                {x.state === 'down' ? <span className="drone__down">制服</span> : null}
                {x.state === 'alert' ? <span className="drone__mark is-alert">!</span> : null}
                {x.lost > 0.4 || x.state === 'return' ? <span className="drone__mark is-lost">?</span> : null}
              </span>
            ) : null,
          )}

          {PROPS.map((p, i) => (
            <span
              key={'prop-' + i}
              className={'drone__prop is-' + p.kind}
              style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
            />
          ))}

          <span className="drone__drone-shadow" style={{ left: s.drone.x, top: s.drone.y + 18 }} />
          <span className="drone__drone" style={{ left: s.drone.x, top: s.drone.y }}>
            <DroneArt />
          </span>
        </div>

        <div className="drone__rail" aria-hidden="true">
          <span className="drone__rail-line" />
          {['走廊', '机房', '档案', '数据'].map((label, i) => (
            <span
              key={label}
              className={
                'drone__rail-node' +
                (stage === i ? ' is-now' : '') +
                (i < 3 && s.guards[i]?.state === 'down' ? ' is-done' : '') +
                (i === 3 && stage === 3 ? ' is-now' : '')
              }
              style={{ top: 12 + i * 56 }}
            >
              <i />
              <em>{label}</em>
            </span>
          ))}
        </div>

        {s.phase === 'advance' ? <div className="drone__advance">特遣队推进中</div> : null}

        {s.phase === 'setup' && s.beat === 0 && !s.started ? (
          <div className="drone__brief" onPointerDown={(e) => e.stopPropagation()}>
            <p className="drone__brief-title">队长</p>
            {beat.brief.map((line, i) => (
              <p key={i} className="drone__brief-line">
                {line}
              </p>
            ))}
            <button
              type="button"
              className={s.canStart ? 'drone__start' : 'drone__start is-off'}
              data-test="drone-start"
              disabled={!s.canStart}
              onClick={() => {
                playSe('open')
                startLure(sim.current)
              }}
            >
              起飞
            </button>
          </div>
        ) : null}

        {(s.phase === 'setup' || briefHold) && (s.beat !== 0 || s.started) ? (
          <div className={briefFading ? 'drone__caption is-out' : 'drone__caption'}>
            {captionLines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        ) : null}

        {s.phase === 'fail' ? (
          <div className="drone__fail" onPointerDown={(e) => e.stopPropagation()}>
            <p className="drone__fail-title">无人机被扑倒</p>
            {IS_IQIYI && needReviveAd ? (
              <>
                <p className="drone__fail-sub">复活次数已用完</p>
                <button
                  type="button"
                  className="drone__revive-btn"
                  disabled={reviveBusy}
                  onClick={() => void watchReviveAd()}
                >
                  {reviveBusy ? '广告播放中…' : `看广告获得 ${REVIVE_GRANT} 次复活`}
                </button>
                {reviveNotice ? <p className="drone__fail-sub">{reviveNotice}</p> : null}
              </>
            ) : (
              <p className="drone__fail-sub">
                {IS_IQIYI ? `本段重来 · 剩余 ${reviveLeft} 次复活` : '本段重来'}
              </p>
            )}
          </div>
        ) : null}

        {s.phase === 'finale' && !s.canFlash ? (
          <div className="drone__caption is-final">
            {FINAL.brief.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        ) : null}

        {s.phase === 'finale' && s.canFlash ? (
          <div className="drone__final" onPointerDown={(e) => e.stopPropagation()}>
            <p className="drone__final-line">已进入投放点</p>
            <button
              type="button"
              className="drone__flash-btn"
              data-test="drone-flash"
              onClick={() => {
                playSe('open')
                startFinalFlash(sim.current)
              }}
            >
              投放闪光弹
            </button>
          </div>
        ) : null}

        {s.phase === 'setup' && s.beat === 0 && !s.started ? null : <div className="drone__hint">{hint}</div>}

        {s.phase === 'flash' ? (
          <div className="drone__flashbang">
            <span />
          </div>
        ) : null}
      </div>
    </div>
  )
}
