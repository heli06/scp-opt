import { useEffect, useRef, useState } from 'react'
import { useGame } from '../../core/store'
import { fontOf } from '../../core/fonts'
import { playMe, playSe, startSteps, stopSteps } from '../../core/audio'
import { useSceneAudio } from '../../core/useSceneAudio'
import { lmaScene } from '../../lumimaker-audio'
import { SCRIPT } from '../../core/script'
import { ALLEY, ALLEY_SHIFTED } from '../../map/alley'
import { FLOOR9, FLOOR9_NIGHT, LOBBY } from '../../map/company'
import { findPath, inRect, isSolid } from '../../map/astar'
import { CELL, type DecorItem, type MapDef, type Rect } from '../../map/types'

const BASE: Record<string, MapDef> = {
  alley: ALLEY,
  lobby: LOBBY,
  floor9: FLOOR9,
  floor9night: FLOOR9_NIGHT,
}
const SHIFTED: Record<string, MapDef> = { alley: ALLEY_SHIFTED }

const VIEW_W = 750
const VIEW_H = 1334
const ZOOM = 1.7
const SPEED = 250 // px/s
// 气泡出现后的极短时间内不翻页，避免同一次点击既走路又跳过台词。
// 这个值不能大：玩家连点时如果一直不翻页，会觉得"点什么都没反应"。
const BUBBLE_GUARD = 250
/** 桌面玩家常按的移动键：按了只提示，不改变操作方式 */
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

interface Runtime {
  mapId: string
  px: number
  py: number
  dir: number
  path: { x: number; y: number }[]
  camX: number
  camY: number
  shake: number
  enter: { t: number; fx: number; fy: number; tx: number; ty: number } | null
  /** 玩家点了墙：走到位就直接撞，不再看距离 */
  bumpPending: boolean
  lastZone: string | null
  ripples: { x: number; y: number; t: number }[]
}

/** 撞墙时找一个“玩家这一侧”的可达落点，避免穿到墙的另一边去 */
function findApproach(
  map: MapDef,
  from: { x: number; y: number },
  rect: Rect,
  open: Set<string>,
): { x: number; y: number }[] | null {
  // 先按「离墙多近」排，再按「离玩家多远」排。
  // 只按离玩家排会停在墙前一格半，永远够不到触发距离。
  const list: { x: number; y: number; d: number }[] = []
  for (let y = rect.y - 2; y < rect.y + rect.h + 2; y++) {
    for (let x = rect.x - 2; x < rect.x + rect.w + 2; x++) {
      if (isSolid(map, x, y, open)) continue
      if (inRect(x, y, rect)) continue
      const cx = x + 0.5
      const cy = y + 0.5
      const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w))
      const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h))
      const toWall = Math.hypot(nx - cx, ny - cy)
      const toMe = Math.hypot(cx - from.x, cy - from.y)
      list.push({ x, y, d: toWall * 1000 + toMe })
    }
  }
  list.sort((a, b) => a.d - b.d)
  for (const c of list) {
    const path = findPath(map, from, c, open)
    if (path) return path
  }
  return null
}

export function MapScene() {
  const map = useGame((s) => s.map)
  const bubble = useGame((s) => s.bubble)
  const flags = useGame((s) => s.flags)
  const waiting = useGame((s) => s.waiting)
  const cursor = useGame((s) => s.cursor)

  const shifted = flags['map.shifted'] === true
  const def = map ? (shifted ? SHIFTED[map.sceneId] ?? BASE[map.sceneId] : BASE[map.sceneId]) : undefined

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const actRef = useRef<HTMLButtonElement>(null)
  const bubbleAt = useRef(0)
  const rt = useRef<Runtime | null>(null)
  const wallsRef = useRef<Set<string>>(new Set())
  /** 外层刷卡门这一帧是否开着（员工刷卡窗口，或剧本永久打开） */
  const doorOpenRef = useRef(false)
  const doorWasOpenRef = useRef(false)
  const [flash, setFlash] = useState(false)
  // 站在墙前、剧情也在等撞墙时，底部改成「按一下墙」
  const [nearWall, setNearWall] = useState(false)
  // 站在外层刷卡门前：告诉玩家等员工还是趁现在进去
  const [doorHint, setDoorHint] = useState('')
  const doorHintRef = useRef('')
  // 被保安发现：停下来，给一个重来的按钮
  const [caught, setCaught] = useState(false)
  const [keyTip, setKeyTip] = useState(false)
  const keyTipAt = useRef(0)
  const keyTipTimer = useRef<number | undefined>(undefined)
  const caughtRef = useRef(false)
  const nearRef = useRef(false)
  // ?debug=1 时在屏幕上显示坐标，方便玩家把"卡在哪"直接告诉我
  const debugHud = import.meta.env.DEV && new URLSearchParams(window.location.search).get('debug') === '1'
  const [hud, setHud] = useState('')
  const hudRef = useRef('')

  const actStep = SCRIPT[cursor]
  const actLabel = waiting?.event === 'act' && actStep?.t === 'wait' ? actStep.label ?? '继续' : null
  const waitHint =
    waiting?.event === 'arrive'
      ? waiting.zone === 'z_test'
        ? '退回电梯厅测试'
        : waiting.zone === 'z_lift'
          ? '走到电梯'
          : waiting.zone === 'z_corridor'
            ? '趁员工开门进去'
            : waiting.zone === 'z_outer'
              ? '走到刷卡门前'
              : waiting.zone === 'z_door'
                ? '走到办公室门前'
                : '走到标记处'
      : ''

  // 离场时把自己的背景音乐、风声、脚步一起收掉
  // 巷子有风声和巷子曲；公司里是室内，不要外面的风声
  const indoor =
    map?.sceneId === 'lobby' || map?.sceneId === 'floor9' || map?.sceneId === 'floor9night'
  useSceneAudio({ bgm: indoor ? null : shifted ? 'alley_shifted' : 'alley', bgs: indoor ? null : 'town' })
  // 室内交给新模块放潜入曲，室外让新模块静音、继续用原有的巷子曲
  useEffect(() => {
    lmaScene(indoor ? 'company' : 'alley')
  }, [indoor])

  // 桌面玩家习惯按 WASD：只提醒“鼠标点击移动”，不接管按键
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !MOVE_KEYS.has(e.code)) return
      const now = performance.now()
      if (keyTipAt.current > 0 && now - keyTipAt.current < 3600) return
      keyTipAt.current = now
      setKeyTip(true)
      if (keyTipTimer.current) window.clearTimeout(keyTipTimer.current)
      keyTipTimer.current = window.setTimeout(() => setKeyTip(false), 1800)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (keyTipTimer.current) window.clearTimeout(keyTipTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!shifted) return
    setFlash(true)
    const t = window.setTimeout(() => setFlash(false), 280)
    return () => window.clearTimeout(t)
  }, [shifted])

  useEffect(() => {
    if (!bubble) return
    bubbleAt.current = performance.now()
    // 到时间自动推进，玩家点一下可以提前跳过
    const ms = Math.min(6500, 2000 + bubble.text.length * 70)
    const t = window.setTimeout(() => {
      const st = useGame.getState()
      if (st.bubble) st.advance()
    }, ms)
    return () => window.clearTimeout(t)
  }, [bubble])

  useEffect(() => {
    const set = new Set<string>()
    for (const [k, v] of Object.entries(flags)) {
      if (k.startsWith('wall.') && v === true) set.add(k.slice(5))
    }
    wallsRef.current = set
  }, [flags])

  useEffect(() => {
    if (!def || !map) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = VIEW_W * dpr
    canvas.height = VIEW_H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const mapW = def.cols * CELL
    const mapH = def.rows * CELL
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

    // 只有剧情停在「等待撞墙」这一步，点墙才算数
    const bumpReady = () => {
      const step = SCRIPT[useGame.getState().cursor]
      return step?.t === 'wait' && step.event === 'bump'
    }

    // 同一个地图 id 的换肤（穿墙后的变体）不重置位置
    if (!rt.current || rt.current.mapId !== def.id) {
      const spawn = def.spawn[map.spawn] ?? { x: 1, y: 1 }
      rt.current = {
        mapId: def.id,
        px: (spawn.x + 0.5) * CELL,
        py: (spawn.y + 0.5) * CELL,
        dir: 90,
        path: [],
        camX: 0,
        camY: 0,
        shake: 0,
        enter: null,
        bumpPending: false,
        lastZone: null,
        ripples: [],
      }
    }

    const openSet = () => {
      const set = new Set(wallsRef.current)
      const id = def.phantom?.id
      if (id && doorOpenRef.current) set.add(id)
      return set
    }

    /**
     * 点到的这一格算不算「墙」。
     * 墙本身只有一格高，但画面上是巷子尽头那片黑，所以再往北扩一格也算，
     * 免得手指偏半格就变成了“走到墙背后去”。
     * 竖着的外层刷卡门不能这样扩，否则会把走廊里的格子算成墙。
     */
    const isWallCell = (cx: number, cy: number): boolean => {
      const ph = def.phantom
      if (!ph) return false
      if (inRect(cx, cy, ph.rect)) return true
      if (ph.rect.w <= ph.rect.h) return false
      const justBehind =
        cy === ph.rect.y - 1 && cx >= ph.rect.x - 1 && cx <= ph.rect.x + ph.rect.w
      return justBehind
    }

    const tryMoveTo = (wx: number, wy: number) => {
      const s = rt.current!
      const open = openSet()
      const from = { x: s.px / CELL, y: s.py / CELL }
      const cell = { x: Math.floor(wx / CELL), y: Math.floor(wy / CELL) }
      const ph = def.phantom

      let path: { x: number; y: number }[] | null = null
      const wallHit = ph !== undefined && !open.has(ph.id) && isWallCell(cell.x, cell.y)

      if (wallHit && ph) {
        // 点墙（含墙后那一格）：走到贴墙的格子，到位后直接撞，不再用距离判
        path = findApproach(def, from, ph.rect, open)
        s.bumpPending = Boolean(path && path.length)
      } else if (isSolid(def, cell.x, cell.y, open)) {
        s.bumpPending = false
        path = findApproach(def, from, { x: cell.x, y: cell.y, w: 1, h: 1 }, open)
      } else {
        s.bumpPending = false
        path = findPath(def, from, cell, open)
      }

      if (path && path.length) {
        s.path = path.slice(1).map((p) => ({ x: p.x, y: p.y }))
        s.ripples.push({ x: (cell.x + 0.5) * CELL, y: (cell.y + 0.5) * CELL, t: performance.now() })
      }
    }

    const onPointer = (e: PointerEvent) => {
      const s = rt.current
      if (!s || s.enter) return

      const st = useGame.getState()
      if (st.bubble) {
        // 刚弹出的这一小会儿不翻页，避免走路时误触跳过台词；
        // 但点击照样要当成「走到那儿」——否则玩家读着台词点地面，看着像什么都没发生。
        const fresh = performance.now() - bubbleAt.current < BUBBLE_GUARD
        if (!fresh) {
          playSe('click')
          st.advance()
          if (useGame.getState().scene !== 'map') return
        }
      }

      const rect = canvas.getBoundingClientRect()
      const sx = ((e.clientX - rect.left) / rect.width) * VIEW_W
      const sy = ((e.clientY - rect.top) / rect.height) * VIEW_H
      tryMoveTo(sx / ZOOM + s.camX, sy / ZOOM + s.camY)
    }

    canvas.addEventListener('pointerdown', onPointer)

    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = rt.current!
      const st = useGame.getState()

      // 外层刷卡门：员工循环到门口刷卡，门只开一小段
      const ph = def.phantom
      const doorId = ph?.id
      const permanentDoor = doorId ? wallsRef.current.has(doorId) : false
      const swipe = def.swipe
      const swipeNow = swipe && !permanentDoor && ph ? swipeAt(swipe, now / 1000, ph.rect) : null
      const doorOpen = permanentDoor || Boolean(swipeNow?.open)
      doorOpenRef.current = doorOpen
      if (doorOpen !== doorWasOpenRef.current) {
        doorWasOpenRef.current = doorOpen
        if (swipe) playSe(doorOpen ? 'notice' : 'close')
      }

      // 夜里躲保安：落进扇形视野才算被发现（背后是安全的）
      if (def.guards && !caughtRef.current) {
        const t = now / 1000
        for (const g of def.guards) {
          const p = guardAt(g, t)
          const gx = p.x * CELL
          const gy = p.y * CELL
          if (Math.hypot(gx - s.px, gy - s.py) >= p.r * CELL) continue
          const a = Math.atan2(s.py - gy, s.px - gx)
          let diff = Math.abs(a - p.dir) % (Math.PI * 2)
          if (diff > Math.PI) diff = Math.PI * 2 - diff
          if (diff > p.half) continue
          caughtRef.current = true
          s.path = []
          playSe('deny')
          setCaught(true)
          break
        }
      }

      // 走进墙里：保持原样平移，进入墙体后被墙盖住
      if (s.enter) {
        const e = s.enter
        e.t = Math.min(1, e.t + dt / 0.45)
        const k = e.t < 0.5 ? 2 * e.t * e.t : 1 - Math.pow(-2 * e.t + 2, 2) / 2
        s.px = e.fx + (e.tx - e.fx) * k
        s.py = e.fy + (e.ty - e.fy) * k
        if (e.t >= 1) {
          s.enter = null
          const ph = def.phantom
          if (bumpReady()) {
            // 推进剧情：脚本会开墙、切到穿墙后的地图
            st.advance()
            if (ph) {
              const cx = (ph.rect.x + ph.rect.w / 2) * CELL
              const cy = (ph.rect.y + ph.rect.h / 2) * CELL
              const dx = cx - e.fx
              const dy = cy - e.fy
              if (Math.abs(dx) > Math.abs(dy)) {
                const dir = Math.sign(dx) || 1
                s.px = (dir > 0 ? ph.rect.x + ph.rect.w + 0.5 : ph.rect.x - 0.5) * CELL
                s.py = cy
              } else {
                const dir = Math.sign(dy) || 1
                s.py = (dir > 0 ? ph.rect.y + ph.rect.h + 0.5 : ph.rect.y - 0.5) * CELL
                s.px = cx
              }
            }
            s.shake = 1
            playMe('shift')
            playSe('glitch')
          }
        }
      } else if (s.path.length) {
        let remain = SPEED * dt
        while (remain > 0 && s.path.length) {
          const wp = s.path[0]
          const tx = (wp.x + 0.5) * CELL
          const ty = (wp.y + 0.5) * CELL
          const dx = tx - s.px
          const dy = ty - s.py
          const dist = Math.hypot(dx, dy)
          if (dist < 0.5) {
            s.path.shift()
            continue
          }
          s.dir = (Math.atan2(dy, dx) * 180) / Math.PI
          const step = Math.min(dist, remain)
          s.px += (dx / dist) * step
          s.py += (dy / dist) * step
          remain -= step
          if (step >= dist - 0.01) s.path.shift()
        }
      }

      // 脚步：走路时循环，停下就淡出
      if (s.path.length > 0) startSteps()
      else stopSteps()

      // 区域事件
      const cx = Math.floor(s.px / CELL)
      const cy = Math.floor(s.py / CELL)
      let zone: string | null = null
      for (const [id, r] of Object.entries(def.zones)) {
        if (inRect(cx, cy, r)) zone = id
      }
      // 到达判定：只要「此刻人在目标区域里」就算到，不再要求「刚跨进边界」。
      // 以前要求区域发生变化，玩家要是先站进角落、剧本才挂上等待，
      // 就永远等不到（得先走开再走回来）——撞墙前那段对话就是这么丢的。
      s.lastZone = zone
      const wantZone = st.waiting?.event === 'arrive' ? st.waiting : null
      if (zone && wantZone && (!wantZone.zone || wantZone.zone === zone)) {
        st.notify('arrive', zone)
      }

      // 开发期探针：给出角色位置，并能把他挪到指定格，用来验证自动撞墙
      if (import.meta.env.DEV) {
        ;(window as unknown as Record<string, unknown>).__map = {
          pos: () => ({ x: s.px / CELL, y: s.py / CELL }),
          put: (x: number, y: number) => {
            s.px = x * CELL
            s.py = y * CELL
            s.path = []
          },
          ready: () => bumpReady(),
          state: () => ({
            path: s.path.length,
            enter: Boolean(s.enter),
            bumpPending: s.bumpPending,
            lastZone: s.lastZone,
          }),
          /** 某个格子是否可站，以及从当前位置能不能走过去 */
          probeCell: (x: number, y: number) => {
            const open = openSet()
            return {
              solid: isSolid(def, x, y, open),
              path: findPath(def, { x: s.px / CELL, y: s.py / CELL }, { x, y }, open)?.length ?? 0,
            }
          },
          moveTo: (x: number, y: number) => tryMoveTo(x * CELL + CELL / 2, y * CELL + CELL / 2),
          /** 所有区域，供自动通关找落脚点 */
          zones: () => def.zones,
          /** 墙的位置，供自动通关点墙 */
          phantom: () => def.phantom ?? null,
          /** 外层刷卡门此刻的状态 */
          door: () => ({ open: doorOpen, permanent: permanentDoor }),
          /** 玩家此刻的格坐标，供自动通关算安全窗口 */
          player: () => {
            const s = rt.current
            return s ? { x: s.px / CELL, y: s.py / CELL } : null
          },
          /** 保安此刻的位置与扇形，供自动通关挑时机 */
          guards: () =>
            (def.guards ?? []).map((g) => {
              const p = guardAt(g, performance.now() / 1000)
              return { x: p.x, y: p.y, r: p.r, dir: p.dir, half: p.half }
            }),
          /** 格子中心在屏幕上的位置，测试用它发真实鼠标事件 */
          screen: (x: number, y: number) => {
            const r = canvas.getBoundingClientRect()
            return {
              x: r.left + (((x + 0.5) * CELL - s.camX) * ZOOM / VIEW_W) * r.width,
              y: r.top + (((y + 0.5) * CELL - s.camY) * ZOOM / VIEW_H) * r.height,
            }
          },
        }
      }

      // 撞墙：剧情到位 + （点了墙且已走到位）或（自己走到了跟前）
      const doorX = ph ? Math.max(ph.rect.x, Math.min(s.px / CELL, ph.rect.x + ph.rect.w)) : 0
      const doorY = ph ? Math.max(ph.rect.y, Math.min(s.py / CELL, ph.rect.y + ph.rect.h)) : 0
      const doorDist = ph ? Math.hypot(doorX - s.px / CELL, doorY - s.py / CELL) : Infinity
      const nearDoor = Boolean(def.swipe) && !permanentDoor && doorDist < 3.2
      const dh = nearDoor ? (doorOpen ? '门开了，快进去' : '等员工刷卡') : ''
      if (dh !== doorHintRef.current) {
        doorHintRef.current = dh
        setDoorHint(dh)
      }

      if (ph && !s.enter && !wallsRef.current.has(ph.id) && !doorOpen) {
        const dist = doorDist
        const ready = bumpReady()

        // 底部提示：站在墙前面且还没撞，就告诉玩家该做什么
        const near = ready && dist < 3
        if (near !== nearRef.current) {
          nearRef.current = near
          setNearWall(near)
        }

        // 调试 HUD：格子坐标 + 到墙的距离 + 剧情是否在等撞墙
        if (import.meta.env.DEV && debugHud) {
          const line = `格 ${Math.floor(s.px / CELL)},${Math.floor(s.py / CELL)} · 距墙 ${dist.toFixed(2)} · 等撞 ${ready ? 'Y' : 'N'} · 队列 ${s.bumpPending ? 'Y' : 'N'}`
          if (line !== hudRef.current) {
            hudRef.current = line
            setHud(line)
          }
        }

        // 点了墙：走到位就撞，不再用 1.15 卡（差半格的情况就是这么来的）
        const byClick = s.bumpPending && s.path.length === 0 && dist < 2.4
        const byWalk = dist < 1.6

        if (ready && (byClick || byWalk)) {
          s.bumpPending = false
          s.path = []
          playSe('bump')
          s.enter = {
            t: 0,
            fx: s.px,
            fy: s.py,
            tx: (ph.rect.x + ph.rect.w / 2) * CELL,
            ty: (ph.rect.y + ph.rect.h / 2) * CELL,
          }
        }
      } else if (!nearDoor && nearRef.current) {
        nearRef.current = false
        setNearWall(false)
      }

      // 相机
      const halfW = VIEW_W / ZOOM / 2
      const halfH = VIEW_H / ZOOM / 2
      const targetX = mapW <= halfW * 2 ? (mapW - halfW * 2) / 2 : clamp(s.px - halfW, 0, mapW - halfW * 2)
      const targetY = mapH <= halfH * 2 ? (mapH - halfH * 2) / 2 : clamp(s.py - halfH, 0, mapH - halfH * 2)
      const ease = s.enter ? Math.min(1, dt * 18) : Math.min(1, dt * 7)
      s.camX += (targetX - s.camX) * ease
      s.camY += (targetY - s.camY) * ease
      s.shake *= 0.9

      const el = bubbleRef.current
      if (el) {
        // 有人物锚点（屠夫门内）就锚在锚点上，否则跟着玩家
        const bub = useGame.getState().bubble
        const ax = bub?.at ? bub.at.x * CELL : s.px
        const ay = bub?.at ? bub.at.y * CELL : s.py
        // 钳在画面内：贴左/右墙时不出画，贴顶部时翻到角色下方
        const half = el.offsetWidth / 2
        const h = el.offsetHeight
        const bx = clamp((ax - s.camX) * ZOOM, half + 16, VIEW_W - half - 16)
        const anchorY = (ay - s.camY) * ZOOM
        const above = anchorY - 30 - h > 16
        const by = above ? anchorY - 30 : Math.min(anchorY + 34, VIEW_H - h - 16)
        el.style.transform = `translate(${bx}px, ${by}px) translate(-50%, ${above ? '-100%' : '0'})`
      }

      // 主动作按钮锚在办公室门边，不再固定在屏幕最下方
      const actEl = actRef.current
      const actStepNow = SCRIPT[st.cursor]
      const actAtNow =
        st.waiting?.event === 'act' && actStepNow?.t === 'wait' ? actStepNow.at : undefined
      if (actEl && actAtNow) {
        const half = actEl.offsetWidth / 2
        const bx = clamp((actAtNow.x * CELL - s.camX) * ZOOM, half + 10, VIEW_W - half - 10)
        const by = clamp((actAtNow.y * CELL - s.camY) * ZOOM, 90, VIEW_H - 120)
        actEl.style.transform = `translate(${bx}px, ${by}px) translate(-50%, -100%)`
      }

      render(ctx, def, s, doorOpen, swipeNow)
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)

    // 地图指令本身不产生停留，进场后立刻接上第一条气泡/等待
    const kick = window.setTimeout(() => {
      const st2 = useGame.getState()
      if (!st2.bubble && !st2.waiting) st2.advance()
    }, 60)

    return () => {
      window.clearTimeout(kick)
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onPointer)
    }
  }, [def, map])

  return (
    <div className="map">
      <canvas ref={canvasRef} className="map__canvas" />
      {bubble && bubble.narr ? <div className="map__narr">{bubble.text}</div> : null}
      {bubble && !bubble.narr ? (
        <div ref={bubbleRef} className={bubble.comm ? 'bub bub--comm' : 'bub bub--self'}>
          {bubble.comm ? (
            <span className="bub__who">
              {bubble.who ? `${bubble.who}（外部通讯）` : '外部通讯'}
            </span>
          ) : null}
          <span className="bub__text">{bubble.text}</span>
        </div>
      ) : null}
      {actLabel ? (
        <button
          ref={actRef}
          className="link-continue map__act"
          data-test="map-act"
          type="button"
          onClick={() => {
            playSe('click')
            useGame.getState().notify('act')
          }}
        >
          {actLabel}
        </button>
      ) : null}
      <div className="map__compass" aria-hidden>
        <svg viewBox="0 0 56 56" className="map__compass-svg">
          <circle cx="28" cy="28" r="24" />
          <path d="M28 9 L35 32 L28 27.5 L21 32 Z" />
        </svg>
        <span className="map__compass-n">北</span>
      </div>
      <div className="map__hint">
        {bubble
          ? '点击继续'
          : actLabel
            ? ''
            : doorHint
              ? doorHint
              : waitHint
                ? waitHint
                : nearWall
                  ? '按一下墙'
                  : '点击地面移动'}
      </div>
      {keyTip ? <div className="map__toast">鼠标点击移动</div> : null}
      {debugHud && hud ? <div className="map__hud">{hud}</div> : null}

      {caught ? (
        <div className="map__caught">
          <p className="map__caught-title">被发现了</p>
          <p className="map__caught-text">保安听见了动静。先退回去，再来一次。</p>
          <button
            className="map__caught-btn"
            type="button"
            onClick={() => {
              const s = rt.current
              const spawn = def?.spawn.entry
              if (s && spawn) {
                s.px = (spawn.x + 0.5) * CELL
                s.py = (spawn.y + 0.5) * CELL
                s.path = []
                s.enter = null
                s.bumpPending = false
              }
              caughtRef.current = false
              setCaught(false)
            }}
          >
            重来
          </button>
        </div>
      ) : null}

      <div className={flash ? 'map__flash is-on' : 'map__flash'} />
    </div>
  )
}

type Guard = NonNullable<MapDef['guards']>[number]

/** 保安在某一刻的位置与朝向：会走路的按行进方向，站着不动的用 facing */
function guardAt(g: Guard, t: number) {
  const k = (Math.sin(t * 0.45 + g.x) + 1) / 2
  const x = g.x + (g.tx - g.x) * k
  const y = g.y + (g.ty - g.y) * k
  const moving = g.x !== g.tx || g.y !== g.ty
  let dir = g.facing ?? 0
  if (moving) {
    const k2 = (Math.sin((t + 0.12) * 0.45 + g.x) + 1) / 2
    const nx = g.x + (g.tx - g.x) * k2
    const ny = g.y + (g.ty - g.y) * k2
    dir = Math.atan2(ny - y, nx - x)
  }
  // 手电左右扫：没有 sweep 的保安保持固定朝向
  dir += Math.sin(t * 0.75 + g.y) * (g.sweep ?? 0)
  return { x, y, dir, half: g.half ?? Math.PI / 4, r: g.r }
}

type SwipeState = { x: number; y: number; open: boolean; alpha?: number }

/** 外层刷卡门的员工循环：走到门口刷卡，门开 open 秒，然后出门 */
function swipeAt(sw: NonNullable<MapDef['swipe']>, t: number, door: Rect): SwipeState | null {
  const doorX = door.x + door.w + 0.6
  const doorY = door.y + door.h / 2
  const k = t % sw.period
  if (k < sw.walk) {
    const p = k / sw.walk
    return {
      x: sw.start.x + (doorX - sw.start.x) * p,
      y: sw.start.y + (doorY - sw.start.y) * p,
      open: false,
    }
  }
  if (k < sw.walk + sw.open) {
    const p = (k - sw.walk) / sw.open
    return {
      x: doorX + (sw.exit.x - doorX) * p,
      y: doorY + (sw.exit.y - doorY) * p,
      open: true,
    }
  }
  // 出门后继续往下走一段再淡出，别在门口凭空消失
  if (sw.leaveTo && sw.leave) {
    const leaveEnd = sw.walk + sw.open + sw.leave
    if (k < leaveEnd) {
      const p = (k - sw.walk - sw.open) / sw.leave
      return {
        x: sw.exit.x + (sw.leaveTo.x - sw.exit.x) * p,
        y: sw.exit.y + (sw.leaveTo.y - sw.exit.y) * p,
        open: false,
        alpha: 1 - Math.max(0, (p - 0.72) / 0.28),
      }
    }
  }
  return null
}

function drawDecor(ctx: CanvasRenderingContext2D, d: DecorItem, warm: boolean) {
  const x = d.x * CELL
  const y = d.y * CELL
  const w = d.w * CELL
  const h = d.h * CELL
  const edge = warm ? 'rgba(255,236,180,0.30)' : 'rgba(255,255,255,0.24)'
  const dim = warm ? 'rgba(255,236,180,0.15)' : 'rgba(255,255,255,0.11)'
  const fill = warm ? '#201b10' : '#0c0f14'

  ctx.save()
  ctx.lineWidth = 1.3
  ctx.strokeStyle = edge

  switch (d.kind) {
    case 'desk': {
      // 桌面
      ctx.fillStyle = warm ? '#2b2416' : '#151b22'
      ctx.fillRect(x, y, w, h * 0.52)
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h * 0.52 - 1)
      // 显示器
      ctx.fillStyle = warm ? 'rgba(255,226,150,0.40)' : 'rgba(120,190,220,0.42)'
      ctx.fillRect(x + w * 0.3, y + h * 0.56, w * 0.4, h * 0.2)
      // 椅子
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.arc(x + w * 0.5, y + h * 0.88, Math.min(w, h) * 0.17, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'counter': {
      ctx.fillStyle = warm ? '#302718' : '#171e26'
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      ctx.strokeStyle = warm ? 'rgba(255,236,180,0.35)' : 'rgba(180,220,240,0.35)'
      ctx.beginPath()
      ctx.moveTo(x + 3, y + h * 0.3)
      ctx.lineTo(x + w - 3, y + h * 0.3)
      ctx.stroke()
      break
    }
    case 'plant': {
      ctx.fillStyle = warm ? '#1f2617' : '#131a14'
      ctx.fillRect(x + w * 0.22, y + h * 0.55, w * 0.56, h * 0.4)
      ctx.strokeStyle = 'rgba(120,200,140,0.42)'
      ctx.fillStyle = 'rgba(90,170,120,0.22)'
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 4) * i + 0.4
        ctx.beginPath()
        ctx.ellipse(
          x + w * 0.5 + Math.cos(a) * w * 0.22,
          y + h * 0.42 + Math.sin(a) * h * 0.2,
          w * 0.2,
          h * 0.16,
          a,
          0,
          Math.PI * 2,
        )
        ctx.fill()
        ctx.stroke()
      }
      break
    }
    case 'gate': {
      // 闸机：两侧机身 + 中间的挡板
      ctx.fillStyle = warm ? '#2a2317' : '#151b22'
      ctx.fillRect(x, y + h * 0.2, w * 0.22, h * 0.7)
      ctx.fillRect(x + w * 0.78, y + h * 0.2, w * 0.22, h * 0.7)
      ctx.strokeStyle = 'rgba(120,190,220,0.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + w * 0.24, y + h * 0.55)
      ctx.lineTo(x + w * 0.76, y + h * 0.55)
      ctx.stroke()
      break
    }
    case 'sofa': {
      ctx.fillStyle = warm ? '#2c2418' : '#161d24'
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.18)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + w / 2, y + 3)
      ctx.lineTo(x + w / 2, y + h - 3)
      ctx.stroke()
      break
    }
    case 'staff': {
      // 站着的员工：会小幅左右走动，看着像在忙（弹气泡时停住）
      const sway = Math.sin(sceneClock / 900 + d.x * 3) * CELL * 0.28
      const cx = x + w / 2 + sway
      const body = warm ? 'rgba(255,232,170,0.20)' : 'rgba(150,195,225,0.20)'
      const line = warm ? 'rgba(255,236,180,0.5)' : 'rgba(170,205,235,0.5)'
      // 影子
      ctx.beginPath()
      ctx.ellipse(cx, y + h * 0.97, w * 0.38, h * 0.075, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0,0,0,0.3)'
      ctx.fill()
      // 身子
      ctx.beginPath()
      ctx.roundRect(cx - w * 0.24, y + h * 0.4, w * 0.48, h * 0.47, w * 0.17)
      ctx.fillStyle = body
      ctx.fill()
      ctx.strokeStyle = line
      ctx.stroke()
      // 头
      ctx.beginPath()
      ctx.arc(cx, y + h * 0.25, w * 0.185, 0, Math.PI * 2)
      ctx.fillStyle = body
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'door': {
      ctx.fillStyle = warm ? '#2a2418' : '#111820'
      ctx.fillRect(x, y, w, h)
      ctx.strokeStyle = warm ? 'rgba(255,240,200,0.4)' : 'rgba(255,255,255,0.32)'
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      // 把手
      ctx.fillStyle = 'rgba(210,235,250,0.72)'
      ctx.beginPath()
      ctx.arc(x + w * 0.5, y + h * 0.62, 1.7, 0, Math.PI * 2)
      ctx.fill()
      // 门缝的光
      ctx.fillStyle = warm ? 'rgba(255,226,150,0.18)' : 'rgba(150,210,255,0.16)'
      ctx.fillRect(x, y + h - 2, w, 2)
      break
    }
    case 'silhouette': {
      // 门内的屠夫剪影：只有轮廓，看不清脸
      const cx = x + w / 2
      const body = warm ? 'rgba(255,236,180,0.14)' : 'rgba(3,5,8,0.94)'
      const line = warm ? 'rgba(255,236,180,0.32)' : 'rgba(180,220,245,0.22)'
      ctx.beginPath()
      ctx.ellipse(cx, y + h * 0.97, w * 0.42, h * 0.07, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0,0,0,0.28)'
      ctx.fill()
      // 头
      ctx.beginPath()
      ctx.arc(cx, y + h * 0.22, w * 0.21, 0, Math.PI * 2)
      ctx.fillStyle = body
      ctx.fill()
      ctx.strokeStyle = line
      ctx.lineWidth = 1.2
      ctx.stroke()
      // 肩和躯干
      ctx.beginPath()
      ctx.moveTo(cx - w * 0.32, y + h * 0.42)
      ctx.quadraticCurveTo(cx, y + h * 0.32, cx + w * 0.32, y + h * 0.42)
      ctx.lineTo(cx + w * 0.22, y + h * 0.86)
      ctx.lineTo(cx - w * 0.22, y + h * 0.86)
      ctx.closePath()
      ctx.fillStyle = body
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'puddle': {
      ctx.beginPath()
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(120,155,190,0.07)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(170,205,235,0.12)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(x + w * 0.38, y + h * 0.42, w * 0.16, h * 0.1, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(200,230,255,0.10)'
      ctx.fill()
      break
    }
    case 'manhole': {
      const r = Math.min(w, h) / 2
      ctx.beginPath()
      ctx.arc(x + w / 2, y + h / 2, r * 0.92, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + w / 2, y + h / 2, r * 0.6, 0, Math.PI * 2)
      ctx.strokeStyle = dim
      ctx.stroke()
      break
    }
    case 'crack': {
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x, y + h * 0.5)
      ctx.lineTo(x + w * 0.28, y + h * 0.28)
      ctx.lineTo(x + w * 0.52, y + h * 0.62)
      ctx.lineTo(x + w * 0.76, y + h * 0.34)
      ctx.lineTo(x + w, y + h * 0.55)
      ctx.stroke()
      break
    }
    case 'ac': {
      ctx.fillStyle = fill
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      ctx.strokeStyle = dim
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath()
        ctx.moveTo(x + 4, y + (h * i) / 4)
        ctx.lineTo(x + w - 4, y + (h * i) / 4)
        ctx.stroke()
      }
      break
    }
    case 'pipe': {
      ctx.beginPath()
      ctx.moveTo(x + w * 0.3, y)
      ctx.lineTo(x + w * 0.3, y + h)
      ctx.moveTo(x + w * 0.7, y)
      ctx.lineTo(x + w * 0.7, y + h)
      ctx.stroke()
      ctx.strokeStyle = dim
      for (const t of [0.2, 0.55, 0.85]) {
        ctx.beginPath()
        ctx.moveTo(x, y + h * t)
        ctx.lineTo(x + w, y + h * t)
        ctx.stroke()
      }
      break
    }
    case 'box': {
      ctx.fillStyle = fill
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + w * 0.64, y + 3)
      ctx.lineTo(x + w * 0.64, y + h - 3)
      ctx.stroke()
      break
    }
    case 'hydrant': {
      ctx.beginPath()
      ctx.moveTo(x + w * 0.5, y + h * 0.16)
      ctx.lineTo(x + w * 0.5, y + h * 0.3)
      ctx.stroke()
      ctx.fillStyle = fill
      ctx.fillRect(x + w * 0.2, y + h * 0.3, w * 0.6, h * 0.55)
      ctx.strokeRect(x + w * 0.2, y + h * 0.3, w * 0.6, h * 0.55)
      break
    }
    case 'poster': {
      ctx.translate(x + w / 2, y + h / 2)
      ctx.rotate(-0.06)
      ctx.fillStyle = warm ? 'rgba(255,239,196,0.10)' : 'rgba(235,240,248,0.08)'
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.strokeStyle = dim
      ctx.lineWidth = 1
      ctx.strokeRect(-w / 2, -h / 2, w, h)
      break
    }
    case 'trash': {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x + w * 0.12, y + h * 0.14, w * 0.76, h * 0.8, 3)
      else ctx.rect(x + w * 0.12, y + h * 0.14, w * 0.76, h * 0.8)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + w * 0.06, y + h * 0.17)
      ctx.lineTo(x + w * 0.94, y + h * 0.17)
      ctx.stroke()
      break
    }
    case 'carton': {
      ctx.fillStyle = fill
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + w / 2, y + 1)
      ctx.lineTo(x + w / 2, y + h - 1)
      ctx.stroke()
      break
    }
    case 'stool': {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x, y, w, h * 0.45, 2)
      else ctx.rect(x, y, w, h * 0.45)
      ctx.stroke()
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + 2, y + h * 0.45)
      ctx.lineTo(x + 2, y + h)
      ctx.moveTo(x + w - 2, y + h * 0.45)
      ctx.lineTo(x + w - 2, y + h)
      ctx.stroke()
      break
    }
    case 'bike': {
      const r = h * 0.3
      ctx.beginPath()
      ctx.arc(x + r + 2, y + h * 0.62, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + w - r - 2, y + h * 0.62, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x + r + 2, y + h * 0.62)
      ctx.lineTo(x + w * 0.5, y + h * 0.26)
      ctx.lineTo(x + w - r - 2, y + h * 0.62)
      ctx.moveTo(x + w * 0.5, y + h * 0.26)
      ctx.lineTo(x + w * 0.46, y + h * 0.62)
      ctx.stroke()
      break
    }
    case 'wire': {
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + w / 2, y + h * 1.6, x + w, y)
      ctx.stroke()
      break
    }
    case 'laundry': {
      ctx.strokeStyle = dim
      ctx.beginPath()
      ctx.moveTo(x, y + 2)
      ctx.lineTo(x + w, y + 2)
      ctx.stroke()
      ctx.strokeStyle = warm ? 'rgba(255,236,180,0.18)' : 'rgba(235,240,248,0.14)'
      for (let i = 0; i < 3; i++) {
        const lx = x + w * (0.18 + i * 0.28)
        ctx.strokeRect(lx, y + 3, w * 0.14, h * 0.8)
      }
      break
    }
    case 'entrance': {
      // 楼门：门洞 + 门缝 + 洒在地上的光 + 门牌；w>h 是横向门（北墙），否则竖向门
      const horizontal = w > h
      const seam = warm ? 'rgba(255,242,208,0.85)' : 'rgba(216,244,255,0.85)'
      const frame = warm ? 'rgba(255,240,200,0.5)' : 'rgba(198,230,252,0.48)'

      if (horizontal) {
        const spill = ctx.createLinearGradient(0, y, 0, y - h * 5)
        spill.addColorStop(0, warm ? 'rgba(255,228,160,0.22)' : 'rgba(198,230,252,0.2)')
        spill.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = spill
        ctx.fillRect(x - 10, y - h * 5, w + 20, h * 6)
      } else {
        const spill = ctx.createLinearGradient(x, 0, x - w * 2.8, 0)
        spill.addColorStop(0, warm ? 'rgba(255,228,160,0.2)' : 'rgba(198,230,252,0.18)')
        spill.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = spill
        ctx.fillRect(x - w * 2.8, y - h * 0.1, w * 2.8, h * 1.2)
      }

      // 门洞：靠门缝一侧透出一点光，剩下是黑的
      const inner = horizontal
        ? ctx.createLinearGradient(0, y, 0, y + h)
        : ctx.createLinearGradient(x, 0, x + w, 0)
      inner.addColorStop(0, warm ? 'rgba(120,96,48,0.5)' : 'rgba(86,116,138,0.46)')
      inner.addColorStop(0.4, 'rgba(20,28,36,0.92)')
      inner.addColorStop(1, 'rgba(4,6,9,0.96)')
      ctx.fillStyle = inner
      ctx.fillRect(x, y, w, h)
      ctx.strokeStyle = frame
      ctx.lineWidth = 1.4
      ctx.strokeRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4)
      ctx.fillStyle = seam
      if (horizontal) ctx.fillRect(x + 8, y + 1.4, w - 16, 1.8)
      else ctx.fillRect(x + 1.4, y + 8, 1.8, h - 16)

      // 门牌：横门挂在右侧墙面上，竖门挂在门边，都不挡玩家站位
      const sw = horizontal ? Math.min(w * 0.34, 54) : Math.max(w * 2.1, 40)
      const sh = horizontal ? Math.max(h * 0.9, 16) : Math.max(h * 0.13, 16)
      const sx = horizontal ? x + w - sw - 6 : x + w / 2 - sw / 2
      const sy = horizontal ? y + h + 5 : y + h * 0.3
      ctx.fillStyle = warm ? 'rgba(36,30,14,0.92)' : 'rgba(10,15,20,0.92)'
      ctx.fillRect(sx, sy, sw, sh)
      ctx.strokeStyle = frame
      ctx.lineWidth = 1
      ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1)
      ctx.fillStyle = warm ? 'rgba(255,244,214,0.85)' : 'rgba(226,244,255,0.82)'
      ctx.font = `${fontOf('time')} -apple-system, "PingFang SC", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('117', sx + sw / 2, sy + sh / 2)
      break
    }
    case 'lightpool': {
      const r = Math.max(w, h) / 2
      const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, r)
      g.addColorStop(0, warm ? 'rgba(255,228,150,0.2)' : 'rgba(246,226,186,0.17)')
      g.addColorStop(0.55, warm ? 'rgba(255,222,140,0.07)' : 'rgba(240,222,184,0.055)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(x, y, w, h)
      break
    }
  }
  ctx.restore()
}

/** 刷卡门开着时画的门框：地面留一条光，门板缩到上下两端 */
function drawDoorOpen(ctx: CanvasRenderingContext2D, r: Rect, warm: boolean) {
  const x = r.x * CELL
  const y = r.y * CELL
  const w = r.w * CELL
  const h = r.h * CELL
  ctx.strokeStyle = warm ? 'rgba(255,240,200,0.55)' : 'rgba(127,208,232,0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x + w / 2, y + 4)
  ctx.lineTo(x + w / 2, y + h - 4)
  ctx.stroke()
  ctx.fillStyle = warm ? 'rgba(255,240,200,0.16)' : 'rgba(150,210,245,0.16)'
  ctx.fillRect(x + 4, y - 2, w - 8, 4)
  ctx.fillRect(x + 4, y + h - 2, w - 8, 4)
}

/* ---------------- 手电遮挡 / 角色棋子 ---------------- */

/** 每张图（含开门状态）预烘一张实心格表，光锥裁剪读它 */
const solidCache = new Map<string, Uint8Array>()

function solidGrid(def: MapDef, open: Set<string>): Uint8Array {
  const key = `${def.id}|${[...open].sort().join(',')}`
  const hit = solidCache.get(key)
  if (hit) return hit
  const g = new Uint8Array(def.cols * def.rows)
  for (let y = 0; y < def.rows; y++) {
    for (let x = 0; x < def.cols; x++) {
      if (isSolid(def, x, y, open)) g[y * def.cols + x] = 1
    }
  }
  if (solidCache.size > 6) solidCache.clear()
  solidCache.set(key, g)
  return g
}

/** 手电扇形：按格子裁剪，碰到墙或关着的门就断 */
function beamPolygon(
  grid: Uint8Array,
  cols: number,
  rows: number,
  x: number,
  y: number,
  ang: number,
  half: number,
  max: number,
): number[] {
  const pts = [x, y]
  const rays = 20
  for (let i = 0; i <= rays; i++) {
    const a = ang - half + (half * 2 * i) / rays
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    let d = max
    for (let t = 8; t <= max; t += 4) {
      const cx = Math.floor((x + dx * t) / CELL)
      const cy = Math.floor((y + dy * t) / CELL)
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || grid[cy * cols + cx]) {
        d = t
        break
      }
    }
    pts.push(x + dx * d, y + dy * d)
  }
  return pts
}

/** 场景时钟：弹气泡时停走，员工的左右晃不会在对话里抖 */
let sceneClock = 0
let sceneClockAt = performance.now()
function tickSceneClock() {
  const now = performance.now()
  if (!useGame.getState().bubble) sceneClock += now - sceneClockAt
  sceneClockAt = now
  return sceneClock
}

/**
 * 玩家棋子：实心剪影 + 冷白描边，和员工（空心）保安（琥珀）拉开。
 * 李原＝连帽衫 + 斜挎帆布袋 + 垮肩；莉娜＝长发，换身那一晚用。
 */
function drawPlayer(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  dir: number,
  lina: boolean,
) {
  const rim = 'rgba(216,236,250,0.88)'
  const body = 'rgba(9,11,15,0.97)'

  ctx.save()
  ctx.translate(px, py)
  ctx.scale(1.5, 1.5)

  ctx.beginPath()
  ctx.ellipse(0.4, 16.4, 11.6, 4.3, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.fill()

  // 脚下朝向：压在人下面，像地面上的小箭头
  ctx.save()
  ctx.translate(0, 16.2)
  ctx.rotate((dir * Math.PI) / 180)
  ctx.beginPath()
  ctx.moveTo(4.8, 0)
  ctx.lineTo(-1.2, -2.6)
  ctx.lineTo(-1.2, 2.6)
  ctx.closePath()
  ctx.fillStyle = 'rgba(226,240,250,0.36)'
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = body
  ctx.strokeStyle = rim
  ctx.lineWidth = 0.9
  ctx.lineJoin = 'round'

  if (lina) {
    // 腿
    ctx.beginPath()
    ctx.moveTo(-3.2, 5.6)
    ctx.lineTo(-1.1, 5.6)
    ctx.lineTo(-1.5, 15.2)
    ctx.lineTo(-3, 15.2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(1.1, 5.6)
    ctx.lineTo(3.2, 5.6)
    ctx.lineTo(3, 15.2)
    ctx.lineTo(1.5, 15.2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // 身子：收腰，站得直
    ctx.beginPath()
    ctx.moveTo(-6.2, -4.6)
    ctx.quadraticCurveTo(-7, 1, -7.6, 7)
    ctx.lineTo(7.6, 7)
    ctx.quadraticCurveTo(6.9, 0.6, 6.2, -4.8)
    ctx.quadraticCurveTo(0, -8, -6.2, -4.6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // 头
    ctx.beginPath()
    ctx.arc(0, -10.6, 4.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // 长发：从头两侧垂到肩
    ctx.beginPath()
    ctx.moveTo(-4.4, -12.6)
    ctx.quadraticCurveTo(-7.8, -8.4, -6.4, -1.8)
    ctx.quadraticCurveTo(-4.4, -4.4, -4.2, -9.6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(4.4, -12.4)
    ctx.quadraticCurveTo(7.6, -8, 6.4, -1.6)
    ctx.quadraticCurveTo(4.6, -4.6, 4.2, -9.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else {
    // 腿
    ctx.beginPath()
    ctx.moveTo(-3.2, 6.6)
    ctx.lineTo(-1, 6.6)
    ctx.lineTo(-1.4, 15.4)
    ctx.lineTo(-3, 15.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(1, 6.6)
    ctx.lineTo(3.2, 6.6)
    ctx.lineTo(3, 15.4)
    ctx.lineTo(1.4, 15.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // 卫衣：直筒略宽松，肩线一高一低（垮肩）
    ctx.beginPath()
    ctx.moveTo(-6.6, -4.4)
    ctx.quadraticCurveTo(-7.4, 0.4, -7, 7)
    ctx.lineTo(7, 7.2)
    ctx.quadraticCurveTo(7.4, 0.2, 6.6, -4.6)
    ctx.quadraticCurveTo(0, -8.4, -6.6, -4.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // 放下的帽领
    ctx.beginPath()
    ctx.moveTo(-4.4, -4.6)
    ctx.quadraticCurveTo(0, -1.6, 4.4, -5)
    ctx.lineWidth = 0.8
    ctx.stroke()
    // 头（略低略偏右，低头看东西）
    ctx.beginPath()
    ctx.arc(0.6, -10.8, 4.9, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // 头发：头顶一小撮，别做成标准圆头
    ctx.beginPath()
    ctx.moveTo(-3.6, -12.8)
    ctx.quadraticCurveTo(-1.2, -16.4, 2.6, -14.8)
    ctx.quadraticCurveTo(-0.4, -15.4, -1.8, -13.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // 斜挎带
    ctx.beginPath()
    ctx.moveTo(-5.8, -3.8)
    ctx.lineTo(5.8, 5.6)
    ctx.lineWidth = 1.1
    ctx.strokeStyle = 'rgba(226,238,248,0.5)'
    ctx.stroke()
    // 帆布袋
    ctx.save()
    ctx.translate(6.2, 8)
    ctx.rotate(0.08)
    ctx.beginPath()
    ctx.roundRect(-1.6, -3.4, 6, 7, 1.4)
    ctx.fillStyle = 'rgba(198,214,226,0.18)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(226,240,250,0.6)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

/** 保安棋子：实心 + 琥珀描边 + 帽檐，和员工区分开 */
function drawGuard(ctx: CanvasRenderingContext2D, gx: number, gy: number) {
  const w = CELL * 0.94
  const h = CELL * 1.5
  const top = gy - h * 0.74
  const cx = gx
  const body = 'rgba(13,17,23,0.97)'
  const line = 'rgba(240,194,122,0.8)'

  ctx.beginPath()
  ctx.ellipse(cx, gy + h * 0.24, w * 0.34, h * 0.05, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fill()

  ctx.fillStyle = body
  ctx.strokeStyle = line
  ctx.lineWidth = 1.1
  ctx.lineJoin = 'round'

  // 躯干：比员工方，比员工宽
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.26, top + h * 0.34, w * 0.52, h * 0.46, w * 0.1)
  ctx.fill()
  ctx.stroke()
  // 硬肩线
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.26, top + h * 0.385)
  ctx.lineTo(cx + w * 0.26, top + h * 0.385)
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 头
  ctx.beginPath()
  ctx.arc(cx, top + h * 0.22, w * 0.185, 0, Math.PI * 2)
  ctx.lineWidth = 1.1
  ctx.fill()
  ctx.stroke()
  // 帽檐
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.23, top + h * 0.17)
  ctx.lineTo(cx + w * 0.23, top + h * 0.17)
  ctx.lineWidth = 1.6
  ctx.stroke()
}

function render(
  ctx: CanvasRenderingContext2D,
  def: MapDef,
  s: Runtime,
  doorOpen: boolean,
  swipeNow: SwipeState | null,
) {
  const warm = def.theme === 'yellow'
  tickSceneClock()
  const mapW = def.cols * CELL
  const mapH = def.rows * CELL
  const shake = s.shake > 0.02 ? s.shake : 0
  const ox = shake ? (Math.random() - 0.5) * 7 * shake : 0
  const oy = shake ? (Math.random() - 0.5) * 7 * shake : 0

  ctx.fillStyle = '#06070a'
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)

  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(ZOOM, ZOOM)
  ctx.translate(-s.camX, -s.camY)

  // 地面：不是一块纯色，沿地图长边压一层很淡的渐变
  const ground = ctx.createLinearGradient(0, 0, 0, mapH)
  if (warm) {
    ground.addColorStop(0, '#332c1b')
    ground.addColorStop(0.45, '#2b2617')
    ground.addColorStop(1, '#19160f')
  } else {
    ground.addColorStop(0, '#101720')
    ground.addColorStop(0.4, '#0d1319')
    ground.addColorStop(1, '#07090d')
  }
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, mapW, mapH)

  ctx.strokeStyle = warm ? 'rgba(255,238,190,0.035)' : 'rgba(255,255,255,0.022)'
  ctx.lineWidth = 1 / ZOOM
  for (let x = 0; x <= def.cols; x++) {
    ctx.beginPath()
    ctx.moveTo(x * CELL, 0)
    ctx.lineTo(x * CELL, mapH)
    ctx.stroke()
  }
  for (let y = 0; y <= def.rows; y++) {
    ctx.beginPath()
    ctx.moveTo(0, y * CELL)
    ctx.lineTo(mapW, y * CELL)
    ctx.stroke()
  }

  // 隐形碰撞区做成“巷子伸进黑暗”
  if (def.invisible) {
    for (const r of def.invisible) {
      const top = (r.y - 7) * CELL
      const bottom = (r.y + r.h) * CELL
      const g = ctx.createLinearGradient(0, top, 0, bottom)
      g.addColorStop(0, 'rgba(3,4,6,1)')
      g.addColorStop(0.55, 'rgba(3,4,6,0.86)')
      g.addColorStop(1, 'rgba(3,4,6,0)')
      ctx.fillStyle = g
      ctx.fillRect(r.x * CELL - 26, top, r.w * CELL + 52, bottom - top)
    }
  }

  const drawBlock = (r: Rect, phantom = false) => {
    const bx = r.x * CELL
    const by = r.y * CELL
    const bw = r.w * CELL
    const bh = r.h * CELL
    ctx.fillStyle = phantom ? (warm ? '#3d3620' : '#161a21') : warm ? '#16130a' : '#080a0d'
    ctx.fillRect(bx, by, bw, bh)

    // 上沿/左沿压一层内阴影，墙体不再是纯色板
    const shY = ctx.createLinearGradient(bx, by, bx, by + 12)
    shY.addColorStop(0, 'rgba(0,0,0,0.62)')
    shY.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shY
    ctx.fillRect(bx, by, bw, 12)
    const shX = ctx.createLinearGradient(bx, by, bx + 12, by)
    shX.addColorStop(0, 'rgba(0,0,0,0.45)')
    shX.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shX
    ctx.fillRect(bx, by, 12, bh)
    // 顶沿一条极淡的高光
    ctx.strokeStyle = warm ? 'rgba(255,240,205,0.2)' : 'rgba(198,226,246,0.15)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(bx + 1, by + 1)
    ctx.lineTo(bx + bw - 1, by + 1)
    ctx.stroke()

    ctx.strokeStyle = warm ? 'rgba(255,240,200,0.42)' : 'rgba(255,255,255,0.34)'
    ctx.lineWidth = 1.4
    ctx.strokeRect(bx + 0.7, by + 0.7, bw - 1.4, bh - 1.4)
    if (phantom) {
      // 靠近时慢慢呼吸，提示这堵墙有问题（环境效果，不跟对话暂停）
      const near = Math.hypot(bx + bw / 2 - s.px, by + bh / 2 - s.py) < CELL * 4.5
      ctx.globalAlpha = near ? 0.7 + 0.3 * Math.sin(performance.now() / 620) : 0.85
      ctx.setLineDash([9, 7])
      ctx.strokeStyle = warm ? 'rgba(255,240,200,0.34)' : 'rgba(255,255,255,0.32)'
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8)
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }
  }

  for (const r of def.solid) drawBlock(r)

  const flags = useGame.getState().flags
  const open = new Set<string>()
  for (const [k, v] of Object.entries(flags)) {
    if (k.startsWith('wall.') && v === true) open.add(k.slice(5))
  }
  ctx.lineWidth = 1.5
  for (const p of def.props) {
    const px = p.x * CELL
    const py = p.y * CELL
    const pw = p.w * CELL
    const ph = p.h * CELL
    // 投影 + 一层很淡的填充，让家具不只是线框
    ctx.beginPath()
    ctx.roundRect(px + 2, py + 3.5, pw, ph, 5)
    ctx.fillStyle = 'rgba(0,0,0,0.32)'
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(px, py, pw, ph, 5)
    ctx.fillStyle = warm ? 'rgba(30,25,12,0.55)' : 'rgba(9,13,18,0.6)'
    ctx.fill()
    ctx.strokeStyle = warm ? 'rgba(255,236,180,0.32)' : 'rgba(255,255,255,0.26)'
    ctx.stroke()
  }

  if (def.decor) {
    for (const d of def.decor) drawDecor(ctx, d, warm)
  }

  // 外层刷卡门：员工走到门口刷卡，门开的这一小段时间才是入口
  if (swipeNow && def.phantom) {
    ctx.save()
    if (swipeNow.alpha !== undefined) ctx.globalAlpha = swipeNow.alpha
    drawDecor(
      ctx,
      { kind: 'staff', x: swipeNow.x - 0.45, y: swipeNow.y - 1.1, w: 0.9, h: 1.5 },
      false,
    )
    ctx.restore()
    const r = def.phantom.rect
    const rx = r.x * CELL + r.w * CELL + 3
    const ry = r.y * CELL + 30
    ctx.fillStyle = 'rgba(18,24,28,0.92)'
    ctx.fillRect(rx, ry, 5, 10)
    ctx.fillStyle = swipeNow.open ? 'rgba(140,240,180,0.95)' : 'rgba(120,180,150,0.5)'
    ctx.fillRect(rx + 1.5, ry + 2, 2, 2)
  }

  // 夜里的巡逻保安：手电扇形（被墙切断） + 人
  if (def.guards) {
    const t = performance.now() / 1000
    const grid = solidGrid(def, open)
    for (const g of def.guards) {
      const p = guardAt(g, t)
      const gx = p.x * CELL
      const gy = p.y * CELL
      const r = p.r * CELL
      const beam = ctx.createRadialGradient(gx, gy, 6, gx, gy, r)
      beam.addColorStop(0, 'rgba(255,244,206,0.30)')
      beam.addColorStop(0.45, 'rgba(255,238,190,0.12)')
      beam.addColorStop(1, 'rgba(255,225,170,0)')
      const bp = beamPolygon(grid, def.cols, def.rows, gx, gy, p.dir, p.half, r)
      ctx.beginPath()
      ctx.moveTo(bp[0], bp[1])
      for (let i = 2; i < bp.length; i += 2) ctx.lineTo(bp[i], bp[i + 1])
      ctx.closePath()
      ctx.fillStyle = beam
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,190,120,0.32)'
      ctx.lineWidth = 1
      ctx.stroke()
      // 手电的亮点
      ctx.beginPath()
      ctx.arc(gx, gy, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,250,220,0.9)'
      ctx.fill()
      drawGuard(ctx, gx, gy)
    }
  }

  // 房间标签：垫一层薄底板，别和杂物线稿叠在一起
  const labelSize = parseFloat(fontOf('time')) || 12
  ctx.font = `${fontOf('time')} -apple-system, "PingFang SC", sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  for (const l of def.labels) {
    if (!l.text) continue
    const lx = l.x * CELL
    const ly = l.y * CELL
    const tw = ctx.measureText(l.text).width
    ctx.fillStyle = warm ? 'rgba(24,20,10,0.55)' : 'rgba(7,10,14,0.55)'
    ctx.fillRect(lx - 6, ly - 4, tw + 12, labelSize + 8)
    ctx.fillStyle = warm ? 'rgba(255,238,190,0.44)' : 'rgba(255,255,255,0.42)'
    ctx.fillText(l.text, lx, ly)
  }

  const lm = def.landmark
  if (lm && flags[lm.flag] === true) {
    const r = lm.rect
    ctx.fillStyle = 'rgba(63,169,201,0.10)'
    ctx.fillRect(r.x * CELL, r.y * CELL, r.w * CELL, r.h * CELL)
    ctx.strokeStyle = 'rgba(63,169,201,0.65)'
    ctx.lineWidth = 2
    ctx.strokeRect(r.x * CELL + 1, r.y * CELL + 1, r.w * CELL - 2, r.h * CELL - 2)
    ctx.fillStyle = 'rgba(127,208,232,0.9)'
    ctx.font = `${fontOf('time')} -apple-system, "PingFang SC", sans-serif`
    ctx.fillText(lm.label, r.x * CELL + 8, r.y * CELL + 8)
  }

  if (s.mapId === 'floor9night') {
    // 夜里没有手电，只留身边一小圈环境光
    const night = ctx.createRadialGradient(s.px, s.py, 8, s.px, s.py, 120)
    night.addColorStop(0, 'rgba(205,225,245,0.10)')
    night.addColorStop(1, 'rgba(205,225,245,0)')
    ctx.beginPath()
    ctx.arc(s.px, s.py, 120, 0, Math.PI * 2)
    ctx.fillStyle = night
    ctx.fill()
  } else {
    const tint = warm ? '250,235,180' : '238,228,204'
    const g = ctx.createRadialGradient(s.px, s.py, 10, s.px, s.py, 300)
    g.addColorStop(0, `rgba(${tint},${warm ? 0.11 : 0.14})`)
    g.addColorStop(0.28, `rgba(${tint},${warm ? 0.062 : 0.075})`)
    g.addColorStop(0.62, `rgba(${tint},${warm ? 0.024 : 0.03})`)
    g.addColorStop(1, `rgba(${tint},0)`)
    const pg = solidGrid(def, open)
    // 玩家的手电同样被墙切断
    const cone = beamPolygon(pg, def.cols, def.rows, s.px, s.py, (s.dir * Math.PI) / 180, (27 * Math.PI) / 180, 300)
    ctx.beginPath()
    ctx.moveTo(cone[0], cone[1])
    for (let i = 2; i < cone.length; i += 2) ctx.lineTo(cone[i], cone[i + 1])
    ctx.closePath()
    ctx.fillStyle = g
    ctx.fill()
  }

  const now = performance.now()

  // 当前等待的区域：画一个脉冲标记，所有等待都有明确落点
  const waitNow = useGame.getState().waiting
  if (waitNow?.event === 'arrive' && waitNow.zone) {
    const zr = def.zones[waitNow.zone]
    if (zr) {
      const zx = (zr.x + zr.w / 2) * CELL
      const zy = (zr.y + zr.h / 2) * CELL
      const pulse = (Math.sin(now / 280) + 1) / 2
      ctx.beginPath()
      ctx.arc(zx, zy, 12 + pulse * 7, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(127,208,232,${0.28 + pulse * 0.28})`
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(zx, zy, 4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(127,208,232,0.5)'
      ctx.fill()
    }
  }

  s.ripples = s.ripples.filter((r) => now - r.t < 600)
  for (const r of s.ripples) {
    const p = (now - r.t) / 600
    ctx.beginPath()
    ctx.arc(r.x, r.y, 6 + p * 18, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(63,169,201,${0.55 * (1 - p)})`
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // 玩家：实心棋子 + 冷白描边，和员工/保安区分；走进墙里时被后画的墙盖住
  drawPlayer(ctx, s.px, s.py, s.dir, def.avatar === 'lina')

  // 幻墙最后画：角色走进去会被它遮住，看起来像被墙吞掉
  const permanent = def.phantom ? open.has(def.phantom.id) : false
  if (def.phantom) {
    if (def.swipe && (permanent || doorOpen)) {
      drawDoorOpen(ctx, def.phantom.rect, warm)
    } else if (!permanent) {
      drawBlock(def.phantom.rect, true)
    }
  }

  ctx.restore()

  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 320, VIEW_W / 2, VIEW_H / 2, 840)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, warm ? 'rgba(28,20,4,0.62)' : 'rgba(0,0,0,0.55)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)

  ctx.fillStyle = 'rgba(255,255,255,0.012)'
  for (let y = 0; y < VIEW_H; y += 3) ctx.fillRect(0, y, VIEW_W, 1)
}
