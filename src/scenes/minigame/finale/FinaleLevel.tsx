import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { playSe } from '../../../core/audio'
import { lmaMe, lmaScene } from '../../../lumimaker-audio'
import { AnchorArt, CardReaderArt, GuardArt, OperatorArt, ShieldArt, TaserArt } from '../art'
import { useGame } from '../../../core/store'
import { IS_IQIYI } from '../../../core/platform'
import { rewardAd } from '@reward-ad'
import {
  FINALE_REVIVE_KEY,
  REVIVE_FREE,
  REVIVE_GRANT,
  consumeQuota,
  grantQuota,
  quotaOf,
} from '../../../core/adQuota'
import {
  BLOCKS,
  BOSS_AT,
  BOSS_LINES,
  CONSOLE_AT,
  PROPS,
  LABELS,
  MAP_H,
  MAP_W,
  RESCUE_LINES,
  ROOMS,
  TASER_AT,
  blockedAt,
  VIEW_H,
  VIEW_W,
} from './map'
import {
  ZAP_CD,
  ZAP_RANGE,
  PICK_R,
  RESCUE_ORIGIN,
  WAVE_DIR,
  pickEnemy,
  conePolygon,
  waveRadius,
  conePoints,
  createSim,
  nearConsole,
  setTarget,
  swipe,
  updateSim,
  zapAt,
  type FinaleSim,
} from './sim'

/**
 * 终局：取电击枪 → 找主管拿卡 → 稳定锚刷卡 → 守控制台 → 被按倒 → 救援。
 * 一张连续地图，点击移动，镜头跟随（防守段锁大厅）。
 */
/** 兔兔的落点：优先玩家右侧，贴墙就换左侧，再不行取上方/下方，始终留在大厅内并避开控制台 */
function sylviaSpot(player: { x: number; y: number }) {
  const hall = ROOMS.find((r) => r.id === 'hall')?.rect
  if (!hall) return { x: player.x + 36, y: player.y + 6 }
  const pad = 30
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  const y0 = clamp(player.y + 6, hall.y + pad, hall.y + hall.h - pad)
  const inside = (x: number, y: number) =>
    x >= hall.x + pad && x <= hall.x + hall.w - pad &&
    y >= hall.y + pad && y <= hall.y + hall.h - pad &&
    !blockedAt(x, y)
  const candidates = [
    { x: player.x + 36, y: y0 },
    { x: player.x - 36, y: y0 },
    { x: player.x, y: player.y - 44 < hall.y + pad ? player.y + 44 : player.y - 44 },
  ]
  for (const c of candidates) {
    const y = clamp(c.y, hall.y + pad, hall.y + hall.h - pad)
    if (inside(c.x, y)) return { x: c.x, y }
  }
  return { x: clamp(player.x + 36, hall.x + pad, hall.x + hall.w - pad), y: y0 }
}

export function FinaleLevel({ onDone }: { onDone: () => void }) {
  const simRef = useRef<FinaleSim>(createSim())
  const [, setFrame] = useState(0)
  const camRef = useRef({ x: 750, y: 1352 / 2, z: 1 })
  const viewRef = useRef<HTMLDivElement | null>(null)
  const doneRef = useRef(false)

  const sim = simRef.current
  const prevPhase = useRef(sim.phase)
  const needAdRef = useRef(false)
  const [needReviveAd, setNeedReviveAd] = useState(false)
  const [reviveBusy, setReviveBusy] = useState(false)
  const [reviveNotice, setReviveNotice] = useState('')
  const [reviveLeft, setReviveLeft] = useState(() =>
    quotaOf(useGame.getState().flags, FINALE_REVIVE_KEY, REVIVE_FREE),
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
    setReviveLeft(grantQuota(FINALE_REVIVE_KEY, REVIVE_GRANT, REVIVE_FREE))
    needAdRef.current = false
    setNeedReviveAd(false)
    // 交给原有 fail 分支立刻回大厅重来
    simRef.current.failT = 0
  }

  useEffect(() => {
    lmaScene('finale')
  }, [])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = simRef.current
      // 爱奇艺版次数耗尽时冻结失败态，等玩家看完广告再继续
      if (!(IS_IQIYI && s.phase === 'fail' && needAdRef.current)) updateSim(s, dt)

      if (s.phase !== prevPhase.current) {
        if (s.phase === 'defense') lmaMe('me-finale-alarm')
        else if (s.phase === 'rescue') lmaMe('me-finale-rescue')
        if (s.phase === 'fail' && IS_IQIYI) {
          const left = quotaOf(useGame.getState().flags, FINALE_REVIVE_KEY, REVIVE_FREE)
          if (left > 0) {
            consumeQuota(FINALE_REVIVE_KEY, REVIVE_FREE)
            setReviveLeft(left - 1)
          } else {
            needAdRef.current = true
            setNeedReviveAd(true)
          }
        }
        prevPhase.current = s.phase
      }

      // 救援/结束：直接锁死大厅全景，刚好装下控制台大厅（A/B 盾入场点留在边缘）
      if (s.phase === 'rescue' || s.phase === 'done') {
        camRef.current = { x: 750, y: 2160, z: 0.9 }
      } else {
        const zTarget = s.phase === 'tackle' ? 1.15 : 1
        const follow =
          s.phase === 'taser' || s.phase === 'card' || s.phase === 'boss' || s.phase === 'hall' || s.phase === 'tackle'
        const center = follow ? s.player : { x: 750, y: 2160 }
        const z = camRef.current.z + (zTarget - camRef.current.z) * Math.min(1, dt * 5)
        const halfW = VIEW_W / (2 * z)
        const halfH = VIEW_H / (2 * z)
        const cx = follow ? Math.max(halfW, Math.min(MAP_W - halfW, center.x)) : center.x
        const cy = follow ? Math.max(halfH, Math.min(MAP_H - halfH, center.y)) : center.y
        const ease = Math.min(1, dt * 6)
        camRef.current = {
          x: camRef.current.x + (cx - camRef.current.x) * ease,
          y: camRef.current.y + (cy - camRef.current.y) * ease,
          z,
        }
      }

      if (s.phase === 'done' && !doneRef.current) {
        doneRef.current = true
        playSe('open')
      }
      setFrame((n) => n + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (sim.card) useGame.getState().setFlag('key.got', true)
  }, [sim.card])

  // 自动化探针用
  useEffect(() => {
    const api = {
      state: () => {
        const s = simRef.current
        return {
          phase: s.phase,
          taser: s.taser,
          card: s.card,
          x: Math.round(s.player.x),
          y: Math.round(s.player.y),
          progress: Number(s.progress.toFixed(3)),
          near: nearConsole(s),
        }
      },
      go: (where: 'taser' | 'boss' | 'console') =>
        setTarget(simRef.current, where === 'taser' ? TASER_AT : where === 'boss' ? BOSS_AT : CONSOLE_AT),
      swipe: () => swipe(simRef.current),
      ghost: (on: boolean) => {
        simRef.current.ghost = on
      },
    }
    ;(window as unknown as { __fn?: typeof api }).__fn = api
    return () => {
      delete (window as unknown as { __fn?: typeof api }).__fn
    }
  }, [])

  useEffect(() => {
    if (sim.phase === 'done') {
      const t = window.setTimeout(onDone, 900)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [sim.phase, onDone])

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = simRef.current
    if (s.phase === 'fail' || s.phase === 'tackle' || s.phase === 'rescue' || s.phase === 'done') return
    const el = viewRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const k = r.width / VIEW_W
    const c = camRef.current
    const x = ((e.clientX - r.left) / k - (VIEW_W / 2 - c.x * c.z)) / c.z
    const y = ((e.clientY - r.top) / k - (VIEW_H / 2 - c.y * c.z)) / c.z
    if (s.taser) {
      const hitId = pickEnemy(s, { x, y })
      if (hitId !== null) {
        const r2 = zapAt(s, hitId)
        if (r2 === 'hit') {
          playSe('open')
        } else {
          playSe('deny')
          s.toast =
            r2 === 'cool' ? '电击枪冷却中' : r2 === 'blocked' ? '被挡住了，换个位置' : '太远了，靠近再打'
          s.toastT = 1.4
        }
        return
      }
    }
    setTarget(s, { x, y })
    playSe('click')
  }

  const rt = sim.rescueT
  const showRescue = sim.phase === 'rescue' || sim.phase === 'done'
  const RESCUE_SHIELDS = [
    { id: 'a1', from: { x: 330, y: 2340 }, to: { x: 384, y: 2340 } },
    { id: 'a2', from: { x: 368, y: 2384 }, to: { x: 632, y: 2302 } },
    { id: 'b', from: { x: 1132, y: 2320 }, to: { x: 902, y: 2200 } },
  ]
  const enterK = Math.max(0, Math.min(1, (rt - 1.6) / 0.8))
  const walkK = Math.max(0, Math.min(1, (rt - 7.2) / 1.2))
  const shieldPos = (sh: (typeof RESCUE_SHIELDS)[number]) => ({
    x: sh.from.x + (sh.to.x - sh.from.x) * enterK,
    y: sh.from.y + (sh.to.y - sh.from.y) * enterK,
  })
  const crouch = { x: 686, y: 2226 }
  const a1At =
    walkK <= 0
      ? shieldPos(RESCUE_SHIELDS[0])
      : {
          x: shieldPos(RESCUE_SHIELDS[0]).x + (crouch.x - shieldPos(RESCUE_SHIELDS[0]).x) * walkK,
          y: shieldPos(RESCUE_SHIELDS[0]).y + (crouch.y - shieldPos(RESCUE_SHIELDS[0]).y) * walkK,
        }
  const sylviaFrom = { x: 862, y: 2214 }
  const sylviaK = Math.max(0, Math.min(1, (rt - 10.2) / 1.4))
  const sylviaEnd = sylviaSpot(sim.player)
  const sylviaAt = {
    x: sylviaFrom.x + (sylviaEnd.x - sylviaFrom.x) * sylviaK,
    y: sylviaFrom.y + (sylviaEnd.y - sylviaFrom.y) * sylviaK,
  }
  const cam = camRef.current
  const toScreen = (p: { x: number; y: number }) => ({
    x: p.x * cam.z + (VIEW_W / 2 - cam.x * cam.z),
    y: p.y * cam.z + (VIEW_H / 2 - cam.y * cam.z),
  })
  const syl = toScreen(sylviaAt)
  // 兔兔气泡：水平居中在她头顶，贴边时夹在屏幕内，尾巴跟着她的位置偏移
  const bubbleW = 320
  const bubbleLeft = Math.max(24, Math.min(VIEW_W - bubbleW - 24, syl.x - bubbleW / 2))
  const bubbleTail = Math.max(22, Math.min(bubbleW - 22, syl.x - bubbleLeft))

  const radio =
    rt < 1.8
      ? 'A 组破门，进入现场。'
      : rt > 5.0 && rt < 8.2
        ? 'B 组就位，现场确认安全。'
        : rt > 14.4
          ? '医疗组：血压稳定，抬走。'
          : ''

  const objective =
    sim.phase === 'taser'
      ? '去兔兔的工位拿电击枪'
      : sim.phase === 'card'
        ? '去会议室找站点主管'
        : sim.phase === 'hall'
          ? '到稳定锚控制台刷卡'
          : sim.phase === 'defense'
            ? '守住控制台'
            : ''

  return (
    <div className="fn" onPointerDown={tap}>
      <div className="fn__top">
        <span className="fn__tag">4 号稳定锚 · 检修窗口</span>
        {objective ? <span className="fn__obj">{objective}</span> : null}
      </div>

      <div className="fn__view" ref={viewRef}>
        <div
          className="fn__world"
          style={{
            transform: `translate(${VIEW_W / 2 - camRef.current.x * camRef.current.z}px, ${VIEW_H / 2 - camRef.current.y * camRef.current.z}px) scale(${camRef.current.z})`,
          }}
        >
          {ROOMS.map((r) => (
            <div
              key={r.id}
              className="fn__room"
              style={{ left: r.rect.x, top: r.rect.y, width: r.rect.w, height: r.rect.h, background: r.tint }}
            />
          ))}

          {BLOCKS.map((b, i) => (
            <div
              key={'b' + i}
              className={
                'fn__block' + (Math.min(b.w, b.h) <= 24 ? ' is-wall' : Math.min(b.w, b.h) <= 90 ? ' is-desk' : '')
              }
              style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            />
          ))}

          {sim.phase === 'defense' || sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done' ? (
            <>
              <span className="fn__mask" style={{ left: 0, top: 0, width: MAP_W, height: 1800 }} />
              <span className="fn__mask" style={{ left: 0, top: 2520, width: MAP_W, height: 80 }} />
              <span className="fn__mask" style={{ left: 0, top: 1800, width: 380, height: 720 }} />
              <span className="fn__mask" style={{ left: 1120, top: 1800, width: 380, height: 720 }} />
            </>
          ) : null}

          {[
            { x: 420, y: 390 }, { x: 980, y: 330 }, { x: 300, y: 760 }, { x: 1080, y: 760 },
            { x: 1200, y: 1010 }, { x: 360, y: 1600 }, { x: 520, y: 2160 }, { x: 980, y: 2160 },
          ].map((l, i) => (
            <span key={'lamp' + i} className="fn__lamp" style={{ left: l.x, top: l.y }} />
          ))}
          <span className="fn__decal" style={{ left: 750, top: 2160 }} />

          {PROPS.map((p, i) => (
            <span
              key={'p' + i}
              className={'fn__prop is-' + p.kind}
              style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
            />
          ))}

          {LABELS.map((l, i) => (
            <span key={'l' + i} className="fn__label" style={{ left: l.x, top: l.y }}>
              {l.text}
            </span>
          ))}

          {/* 电击枪：桌上的枪 + 拾取指引光，拿到后一起消失 */}
          {!sim.taser ? (
            <>
              <span className="fn__glow" style={{ left: TASER_AT.x, top: TASER_AT.y - 22 }} />
              <span className="fn__taser" style={{ left: TASER_AT.x, top: TASER_AT.y - 22 }}>
                <TaserArt />
              </span>
            </>
          ) : null}

          {/* 主管 */}
          {sim.phase === 'taser' || sim.phase === 'card' || sim.phase === 'boss' ? (
            <span className="fn__boss" style={{ left: BOSS_AT.x, top: BOSS_AT.y }}>
              <GuardArt />
            </span>
          ) : null}

          {/* 稳定锚本体 + 读卡器；进 hall 段才亮刷卡指引 */}
          <span className="fn__console" style={{ left: CONSOLE_AT.x, top: CONSOLE_AT.y }}>
            <AnchorArt />
            <span className="fn__reader">
              {sim.phase === 'hall' ? <span className="fn__glow is-cyan" /> : null}
              <CardReaderArt />
            </span>
            <svg viewBox="0 0 200 200" className="fn__ring" aria-hidden="true">
              <circle cx="100" cy="100" r="86" className="fn__ring-bg" />
              {sim.progress > 0 ? (
                <circle
                  cx="100"
                  cy="100"
                  r="86"
                  className={
                    'fn__ring-fg' +
                    (sim.paused ? ' is-paused' : '') +
                    ((sim.phase === 'rescue' && sim.rescueT > 8.8) || sim.phase === 'done' ? ' is-done' : '')
                  }
                  strokeDasharray={`${Math.max(0, Math.min(1, sim.progress)) * 540} 540`}
                />
              ) : null}
            </svg>
          </span>

          {/* 被控员工：视锥 + 人 */}
          <svg className="fn__cones" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
            {sim.enemies.map((e) =>
              e.down || e.raid ? null : (
              <polygon
                key={'c' + e.id}
                className={'fn__cone' + (e.state === 'chase' ? ' is-alert' : '')}
                points={conePoints(e)}
              />
              ),
            )}
            {sim.taser && sim.phase !== 'rescue' && sim.phase !== 'done'
              ? sim.enemies.map((e) =>
                  e.down ? null : (
                    <circle
                      key={'pick' + e.id}
                      className="fn__pick"
                      cx={e.pos.x}
                      cy={e.pos.y}
                      r={PICK_R}
                    />
                  ),
                )
              : null}
            {sim.taser ? (
              <circle
                className="fn__range"
                cx={sim.player.x}
                cy={sim.player.y}
                r={ZAP_RANGE}
                style={{ opacity: sim.cool > 0 ? 0.12 : sim.zap ? 0.4 : 0.22 }}
              />
            ) : null}
            {sim.zap ? (
              <line
                className="fn__zap"
                x1={sim.zap.from.x}
                y1={sim.zap.from.y}
                x2={sim.zap.to.x}
                y2={sim.zap.to.y}
              />
            ) : null}
          </svg>
          {sim.enemies.map((e) => (
            <span
              key={'e' + e.id}
              className={
                'fn__guard is-' +
                e.state +
                (e.down ? ' is-down' : '') +
                (e.raid && !e.down && e.target === 'player' ? ' is-aggro' : '') +
                (e.raid && !e.down && e.target !== 'player' && Math.hypot(e.pos.x - CONSOLE_AT.x, e.pos.y - CONSOLE_AT.y) < 112
                  ? ' is-press'
                  : '')
              }
              style={{ left: e.pos.x, top: e.pos.y, transform: `rotate(${(e.dir * 180) / Math.PI}deg)` }}
            >
              <GuardArt state={e.state} tone="cold" />
              {e.state === 'chase' ? <em>!</em> : null}
            </span>
          ))}

          {/* 玩家 */}
          <span
            className={'fn__me' + (sim.phase === 'rescue' || sim.phase === 'done' ? ' is-down' : '')}
            style={{
              left: sim.player.x,
              top: sim.player.y,
              transform: `rotate(${(sim.dir * 180) / Math.PI + 90 + (sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done' ? 74 : 0)}deg) scale(${sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done' ? 0.92 : 1})`,
            }}
          >
            <OperatorArt tone="black" />
          </span>

          {/* 救援：三个门破门，人从门外走进来 */}
          {showRescue ? (
            <>
              {rt < 0.9
                ? [
                    { left: 620, top: 1800, width: 160, height: 210 },
                    { left: 340, top: 2270, width: 210, height: 150 },
                    { left: 1060, top: 2270, width: 210, height: 150 },
                  ].map((box, i) => <span key={'br' + i} className="fn__breach" style={box} />)
                : null}

              <svg className="fn__cones" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
                <defs>
                  <clipPath id="fnHallClip">
                    <rect x="380" y="1800" width="740" height="720" />
                  </clipPath>
                </defs>
                <g clipPath="url(#fnHallClip)">
                {RESCUE_SHIELDS.map((sh) => {
                  const p = sh.id === 'a1' ? a1At : shieldPos(sh)
                  const face = Math.atan2(CONSOLE_AT.y - p.y, CONSOLE_AT.x - p.x)
                  return (
                    <polygon
                      key={'sc-' + sh.id}
                      className="fn__cone is-shield"
                      points={conePolygon(p, face, 320, 0.46)}
                    />
                  )
                })}
                {[0, 0.1, 0.2].map((delay, i) => {
                  const r = waveRadius(rt - delay)
                  if (r <= 6) return null
                  const face = WAVE_DIR
                  const a0 = face - (Math.PI * 31) / 60
                  const a1 = face + (Math.PI * 31) / 60
                  const p0 = { x: RESCUE_ORIGIN.x + Math.cos(a0) * r, y: RESCUE_ORIGIN.y + Math.sin(a0) * r }
                  const p1 = { x: RESCUE_ORIGIN.x + Math.cos(a1) * r, y: RESCUE_ORIGIN.y + Math.sin(a1) * r }
                  return (
                    <path
                      key={'wv' + i}
                      className="fn__wave3"
                      d={`M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`}
                      opacity={Math.max(0.12, 1 - r / 900)}
                    />
                  )
                })}
                {rt > 8.4 ? (
                  <line className="fn__cable" x1={a1At.x} y1={a1At.y} x2={CONSOLE_AT.x} y2={CONSOLE_AT.y} />
                ) : null}
                </g>
              </svg>

              {RESCUE_SHIELDS.map((sh) => {
                const p = sh.id === 'a1' ? a1At : shieldPos(sh)
                const face = sh.id === 'a1' && walkK <= 0 ? WAVE_DIR : Math.atan2(CONSOLE_AT.y - p.y, CONSOLE_AT.x - p.x)
                return (
                  <span
                    key={sh.id}
                    className="fn__crew"
                    style={{
                      left: p.x,
                      top: p.y,
                      transform: `rotate(${(face * 180) / Math.PI + 90}deg) scale(${
                        sh.id === 'a1' && walkK >= 1 ? 0.85 : 1
                      })`,
                    }}
                  >
                    <ShieldArt lit={sh.id === 'a1' && rt > 2.6 && rt < 4.2} />
                  </span>
                )
              })}

              {/* 门口两个警戒位，面向门外 */}
              <span className="fn__crew" style={{ left: 700, top: 1832 }}>
                <span className="fn__crew-body" style={{ transform: 'rotate(-90deg)' }}>
                  <OperatorArt />
                </span>
              </span>
              <span className="fn__crew" style={{ left: 750, top: 2488 }}>
                <span className="fn__crew-body" style={{ transform: 'rotate(90deg)' }}>
                  <OperatorArt />
                </span>
              </span>

              {/* 兔兔：从右盾后面走到李原身边 */}
              <span
                className="fn__sylvia"
                style={{
                  left: sylviaAt.x,
                  top: sylviaAt.y,
                  transform: `rotate(${(Math.atan2(sim.player.y - sylviaAt.y, sim.player.x - sylviaAt.x) * 180) / Math.PI + 90}deg)`,
                }}
              >
                <OperatorArt tone="pink" />
              </span>

            </>
          ) : null}

          {/* 主管对话 */}
          {sim.phase === 'boss' && sim.bossLine >= 0 ? (
            <div className="fn__say" style={{ left: BOSS_AT.x - 120, top: BOSS_AT.y - 130 }}>
              {BOSS_LINES.slice(0, sim.bossLine + 1).map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {sim.toast ? <div className="fn__toast">{sim.toast}</div> : null}

      {sim.taser ? (
        <div className={'fn__zap-chip' + (sim.cool > 0 ? ' is-cool' : '')} data-test="finale-taser">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <circle className="fn__zap-bg" cx="24" cy="24" r="21" />
            <circle
              className="fn__zap-fg"
              cx="24"
              cy="24"
              r="21"
              strokeDasharray={`${(1 - Math.min(1, sim.cool / ZAP_CD)) * 132} 132`}
            />
          </svg>
          <span>电</span>
        </div>
      ) : null}

      {nearConsole(sim) ? (
        <button
          type="button"
          className="fn__swipe"
          data-test="finale-swipe"
          onPointerDown={(e) => {
            e.stopPropagation()
            playSe('open')
            swipe(simRef.current)
          }}
        >
          刷卡启动稳定锚
        </button>
      ) : null}

      {sim.phase === 'defense' ? (
        <div className="fn__guard-hud">
          <p className="fn__guard-hud-title">重启中</p>
          <p className="fn__guard-hud-sub">
            {sim.paused
              ? '控制台被逼近，进度暂停'
              : sim.overrun
                ? '有人朝你冲过来了'
                : '被控制的人正在从四个门涌进来'}
          </p>
        </div>
      ) : null}

      {sim.phase === 'rescue' || sim.phase === 'done' ? (
        <div className="fn__rescue">

        </div>
      ) : null}

      {sim.caught > 0 ? <div className="fn__caught">被发现了</div> : null}
      {sim.phase === 'tackle' ? <div className="fn__tackle" /> : null}
      {sim.phase === 'fail' ? (
        <div className="fn__fail">
          {IS_IQIYI ? (
            needReviveAd ? (
              <div className="fn__revive">
                <button type="button" disabled={reviveBusy} onClick={() => void watchReviveAd()}>
                  {reviveBusy ? '广告播放中…' : `看广告获得 ${REVIVE_GRANT} 次复活`}
                </button>
                {reviveNotice ? <p>{reviveNotice}</p> : null}
              </div>
            ) : (
              <span className="fn__revive-left">剩余 {reviveLeft} 次复活</span>
            )
          ) : null}
        </div>
      ) : null}
      {showRescue && radio ? <div className="fn__radio">{radio}</div> : null}
      {rt > 11.6 ? (
        <div
          className="fn__bubble"
          style={
            {
              left: bubbleLeft,
              top: syl.y - 26,
              transform: 'translateY(-100%)',
              '--tail-x': `${bubbleTail}px`,
            } as CSSProperties
          }
        >
          {RESCUE_LINES.sylvia}
        </div>
      ) : null}

      {sim.phase === 'done' ? <div className="fn__fade" /> : null}

      <span className="fn__vignette" aria-hidden="true" />
      <span className="fn__hint">
        {sim.phase === 'boss'
          ? '听他说完'
          : sim.phase === 'defense' || sim.phase === 'rescue'
            ? ''
            : sim.taser
              ? '点人开枪 · 点地面移动'
              : '点地面移动'}
      </span>
    </div>
  )
}
