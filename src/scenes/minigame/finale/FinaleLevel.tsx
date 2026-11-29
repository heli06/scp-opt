import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { GuardArt, OperatorArt } from '../art'
import { useGame } from '../../../core/store'
import {
  BLOCKS,
  BOSS_AT,
  BOSS_LINES,
  CONSOLE_AT,
  LABELS,
  MAP_H,
  MAP_W,
  RESCUE_LINES,
  ROOMS,
  TASER_AT,
  VIEW_H,
  VIEW_W,
} from './map'
import {
  ZAP_CD,
  ZAP_RANGE,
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
export function FinaleLevel({ onDone }: { onDone: () => void }) {
  const simRef = useRef<FinaleSim>(createSim())
  const [, setFrame] = useState(0)
  const camRef = useRef({ x: 0, y: 0 })
  const viewRef = useRef<HTMLDivElement | null>(null)
  const doneRef = useRef(false)

  const sim = simRef.current

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = simRef.current
      updateSim(s, dt)

      // 镜头：防守/救援锁大厅，其余跟随
      const locked = s.phase === 'defense' || s.phase === 'rescue' || s.phase === 'done'
      const tx = locked ? (MAP_W - VIEW_W) / 2 : s.player.x - VIEW_W / 2
      const ty = locked ? MAP_H - VIEW_H : s.player.y - VIEW_H / 2
      camRef.current.x += (Math.max(0, Math.min(MAP_W - VIEW_W, tx)) - camRef.current.x) * Math.min(1, dt * 6)
      camRef.current.y += (Math.max(0, Math.min(MAP_H - VIEW_H, ty)) - camRef.current.y) * Math.min(1, dt * 6)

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
    const el = viewRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const k = r.width / VIEW_W
    const x = (e.clientX - r.left) / k + camRef.current.x
    const y = (e.clientY - r.top) / k + camRef.current.y
    const s = simRef.current
    if (s.taser) {
      const hit = s.enemies.find((en) => !en.down && Math.hypot(en.pos.x - x, en.pos.y - y) < 26)
      if (hit) {
        const r2 = zapAt(s, hit.id)
        if (r2 === 'hit') {
          playSe('open')
        } else {
          playSe('deny')
          s.toast = r2 === 'cool' ? '电击枪冷却中' : '太远了，靠近再打'
          s.toastT = 1.4
        }
        return
      }
    }
    setTarget(s, { x, y })
    playSe('click')
  }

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
          style={{ transform: `translate(${-camRef.current.x}px, ${-camRef.current.y}px)` }}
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

          {LABELS.map((l, i) => (
            <span key={'l' + i} className="fn__label" style={{ left: l.x, top: l.y }}>
              {l.text}
            </span>
          ))}

          {/* 电击枪 */}
          {!sim.taser ? (
            <span className="fn__taser" style={{ left: TASER_AT.x, top: TASER_AT.y }} />
          ) : null}

          {/* 主管 */}
          {sim.phase === 'taser' || sim.phase === 'card' || sim.phase === 'boss' ? (
            <span className="fn__boss" style={{ left: BOSS_AT.x, top: BOSS_AT.y }}>
              <GuardArt />
            </span>
          ) : null}

          {/* 控制台 + 重启环 */}
          <span className="fn__console" style={{ left: CONSOLE_AT.x, top: CONSOLE_AT.y }}>
            <svg viewBox="0 0 200 200" className="fn__ring" aria-hidden="true">
              <circle cx="100" cy="100" r="86" className="fn__ring-bg" />
              <circle
                cx="100"
                cy="100"
                r="86"
                className={
                  'fn__ring-fg' +
                  (sim.paused ? ' is-paused' : '') +
                  ((sim.phase === 'rescue' && sim.rescueT > 4.6) || sim.phase === 'done' ? ' is-done' : '')
                }
                strokeDasharray={`${Math.max(0, Math.min(1, sim.progress)) * 540} 540`}
              />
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
              className={'fn__guard is-' + e.state + (e.down ? ' is-down' : '')}
              style={{ left: e.pos.x, top: e.pos.y, transform: `rotate(${(e.dir * 180) / Math.PI}deg)` }}
            >
              <GuardArt state={e.state} tone="cold" />
              {e.state === 'chase' ? <em>!</em> : null}
            </span>
          ))}

          {/* 救援：破门、盾、声波、探照灯 */}
          {sim.phase === 'rescue' || sim.phase === 'done' ? (
            <>
              {sim.rescueT < 0.9 ? <span className="fn__breach" style={{ left: 380, top: 1800, width: 740, height: 720 }} /> : null}
              {sim.rescueT > 0.4 ? (
                <>
                  <span className="fn__shield is-a" style={{ left: 610, top: 2140 }} />
                  <span className="fn__shield is-a" style={{ left: 650, top: 2240 }} />
                  <span className="fn__shield is-b" style={{ left: 890, top: 2140 }} />
                  <span className="fn__sil" style={{ left: 700, top: 1836 }} />
                  <span className="fn__sil" style={{ left: 750, top: 2478 }} />
                </>
              ) : null}
              {sim.rescueT > 1.2 && sim.rescueT < 3.4 ? (
                <>
                  <span className="fn__wave" style={{ left: 640, top: 2190, animationDelay: '0s' }} />
                  <span className="fn__wave" style={{ left: 640, top: 2190, animationDelay: '0.25s' }} />
                  <span className="fn__wave" style={{ left: 640, top: 2190, animationDelay: '0.5s' }} />
                </>
              ) : null}
              {sim.rescueT > 2.6 && sim.rescueT < 5 ? (
                <span className="fn__spot" style={{ left: 400, top: 2060 }} />
              ) : null}
              {sim.rescueT > 3.4 && sim.rescueT < 4.4 ? (
                <span className="fn__zap-hold" style={{ left: 900, top: 2150 }} />
              ) : null}
            </>
          ) : null}

          {/* 玩家 */}
          <span
            className={'fn__me' + (sim.phase === 'rescue' || sim.phase === 'done' ? ' is-down' : '')}
            style={{
              left: sim.player.x,
              top: sim.player.y,
              transform: `rotate(${(sim.dir * 180) / Math.PI + 90 + (sim.phase === 'rescue' || sim.phase === 'done' ? 74 : 0)}deg) scale(${sim.phase === 'rescue' || sim.phase === 'done' ? 0.92 : 1})`,
            }}
          >
            <OperatorArt />
          </span>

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
              : `被控制的人正在从四个门涌进来 · ${Math.max(0, Math.ceil(15 - sim.t))} 秒`}
          </p>
        </div>
      ) : null}

      {sim.phase === 'rescue' || sim.phase === 'done' ? (
        <div className="fn__rescue">
          {sim.rescueT > 6 ? <p className="fn__rescue-line is-sylvia">{RESCUE_LINES.sylvia}</p> : null}
          {sim.rescueT > 8.4 ? <p className="fn__rescue-line">{RESCUE_LINES.medic}</p> : null}
        </div>
      ) : null}

      {sim.caught > 0 ? <div className="fn__caught">被发现了</div> : null}

      {sim.phase === 'done' ? <div className="fn__fade" /> : null}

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
