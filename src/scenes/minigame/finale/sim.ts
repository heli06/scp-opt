import {
  BOSS_AT,
  BOSS_LINES,
  CELL,
  CONSOLE_AT,
  MAP_H,
  MAP_W,
  PLAYER_START,
  SEGMENT_POINTS,
  TASER_AT,
  blockedAt,
  type Pt,
} from './map'

export type Phase = 'taser' | 'card' | 'boss' | 'hall' | 'defense' | 'rescue' | 'done'

export const SPEED = 190
export const TASER_RANGE = 80
export const BOSS_RANGE = 90
export const CONSOLE_RANGE = 118
export const DEFENSE_TOTAL = 20
export const TACKLE_AT = 15
export const RESCUE_TOTAL = 9.6

export interface FinaleSim {
  phase: Phase
  /** 当前阶段已经过的时间 */
  t: number
  time: number
  player: Pt
  dir: number
  path: Pt[]
  target: Pt | null
  taser: boolean
  card: boolean
  seg: number
  /** 主管对话第几句；-1 表示还没开始 */
  bossLine: number
  progress: number
  paused: boolean
  rescueT: number
  toast: string
  toastT: number
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

export function createSim(): FinaleSim {
  return {
    phase: 'taser',
    t: 0,
    time: 0,
    player: { ...PLAYER_START },
    dir: Math.PI / 2,
    path: [],
    target: null,
    taser: false,
    card: false,
    seg: 0,
    bossLine: -1,
    progress: 0,
    paused: false,
    rescueT: 0,
    toast: '',
    toastT: 0,
  }
}

/* ---------------- 寻路：20px 格，八方向 ---------------- */

const COLS = Math.ceil(MAP_W / CELL)
const ROWS = Math.ceil(MAP_H / CELL)
let grid: Uint8Array | null = null

function walkable(cx: number, cy: number): boolean {
  if (!grid) {
    grid = new Uint8Array(COLS * ROWS)
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        grid[y * COLS + x] = blockedAt(x * CELL + CELL / 2, y * CELL + CELL / 2) ? 1 : 0
      }
    }
  }
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return false
  return grid[cy * COLS + cx] === 0
}

const cellOf = (p: Pt) => ({ cx: Math.floor(p.x / CELL), cy: Math.floor(p.y / CELL) })
const centerOf = (cx: number, cy: number) => ({ x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2 })

/** 落点落在家具里时，就近找一个能站的地方 */
export function clampTarget(p: Pt): Pt {
  let { cx, cy } = cellOf(p)
  if (walkable(cx, cy)) return centerOf(cx, cy)
  for (let r = 1; r <= 8; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
        if (walkable(cx + dx, cy + dy)) return centerOf(cx + dx, cy + dy)
      }
    }
  }
  return centerOf(0, 0)
}

const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.42],
  [1, -1, 1.42],
  [-1, 1, 1.42],
  [-1, -1, 1.42],
]

export function pathTo(from: Pt, to: Pt): Pt[] {
  const s = cellOf(from)
  const g = cellOf(clampTarget(to))
  if (!walkable(s.cx, s.cy)) return []
  const key = (x: number, y: number) => y * COLS + x
  const open: { x: number; y: number; f: number }[] = []
  const gScore = new Map<number, number>()
  const came = new Map<number, number>()
  const h = (x: number, y: number) => Math.hypot(x - g.cx, y - g.cy)
  gScore.set(key(s.cx, s.cy), 0)
  open.push({ x: s.cx, y: s.cy, f: h(s.cx, s.cy) })

  let found = false
  let guard = 0
  while (open.length && guard++ < 20000) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i
    const cur = open.splice(bi, 1)[0]
    if (cur.x === g.cx && cur.y === g.cy) {
      found = true
      break
    }
    const cg = gScore.get(key(cur.x, cur.y)) ?? Infinity
    for (const [dx, dy, cost] of DIRS) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      if (!walkable(nx, ny)) continue
      // 斜走不许切角
      if (dx !== 0 && dy !== 0 && (!walkable(cur.x + dx, cur.y) || !walkable(cur.x, cur.y + dy))) continue
      const ng = cg + cost
      const k = key(nx, ny)
      if (ng >= (gScore.get(k) ?? Infinity)) continue
      gScore.set(k, ng)
      came.set(k, key(cur.x, cur.y))
      open.push({ x: nx, y: ny, f: ng + h(nx, ny) })
    }
  }
  if (!found) return []

  const cells: number[] = []
  let cur = key(g.cx, g.cy)
  while (cur !== key(s.cx, s.cy)) {
    cells.push(cur)
    const prev = came.get(cur)
    if (prev === undefined) return []
    cur = prev
  }
  cells.reverse()

  const pts = cells.map((k) => centerOf(k % COLS, Math.floor(k / COLS)))
  // 去掉共线的中间点，走起来不至于一格一停
  const out: Pt[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = out[out.length - 1]
    const b = pts[i]
    const c = pts[i + 1]
    if (a && c) {
      const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      if (Math.abs(cross) < 0.01) continue
    }
    out.push(b)
  }
  return out
}

/* ---------------- 推进 ---------------- */

export function setTarget(sim: FinaleSim, p: Pt) {
  if (sim.phase === 'boss' || sim.phase === 'defense' || sim.phase === 'rescue' || sim.phase === 'done') return
  const goal = clampTarget(p)
  sim.target = goal
  sim.path = pathTo(sim.player, goal)
}

function moveAlong(sim: FinaleSim, dt: number) {
  let budget = SPEED * dt
  while (budget > 0 && sim.path.length) {
    const next = sim.path[0]
    const d = dist(sim.player, next)
    if (d <= budget) {
      sim.player = { ...next }
      sim.path.shift()
      budget -= d
    } else {
      sim.dir = Math.atan2(next.y - sim.player.y, next.x - sim.player.x)
      sim.player = {
        x: sim.player.x + ((next.x - sim.player.x) / d) * budget,
        y: sim.player.y + ((next.y - sim.player.y) / d) * budget,
      }
      budget = 0
    }
  }
  if (!sim.path.length) sim.target = null
}

function say(sim: FinaleSim, text: string, sec = 2.4) {
  sim.toast = text
  sim.toastT = sec
}

export function updateSim(sim: FinaleSim, dt: number) {
  sim.time += dt
  sim.t += dt
  if (sim.toastT > 0) {
    sim.toastT -= dt
    if (sim.toastT <= 0) sim.toast = ''
  }
  moveAlong(sim, dt)

  switch (sim.phase) {
    case 'taser': {
      if (dist(sim.player, TASER_AT) < TASER_RANGE) {
        sim.taser = true
        sim.seg = 1
        sim.phase = 'card'
        sim.t = 0
        say(sim, '拿到电击枪 · 一次只能击倒一个人', 3)
      }
      break
    }
    case 'card': {
      if (dist(sim.player, BOSS_AT) < BOSS_RANGE) {
        sim.phase = 'boss'
        sim.bossLine = 0
        sim.t = 0
        sim.path = []
        sim.target = null
      }
      break
    }
    case 'boss': {
      if (sim.bossLine < BOSS_LINES.length && sim.t > 1.7 * (sim.bossLine + 1)) {
        sim.bossLine += 1
      }
      if (sim.bossLine >= BOSS_LINES.length && sim.t > 1.7 * BOSS_LINES.length + 1.2) {
        sim.card = true
        sim.seg = 2
        sim.phase = 'hall'
        sim.t = 0
        say(sim, '拿到临时密钥卡 · 去大厅刷卡', 3)
      }
      break
    }
    case 'hall': {
      break
    }
    case 'defense': {
      sim.progress = Math.min(1, sim.t / DEFENSE_TOTAL)
      if (sim.t >= TACKLE_AT) {
        sim.phase = 'rescue'
        sim.t = 0
        sim.rescueT = 0
      }
      break
    }
    case 'rescue': {
      sim.rescueT += dt
      if (sim.rescueT >= RESCUE_TOTAL) {
        sim.phase = 'done'
        sim.t = 0
      }
      break
    }
    default:
      break
  }
}

export function nearConsole(sim: FinaleSim): boolean {
  return sim.phase === 'hall' && dist(sim.player, CONSOLE_AT) < CONSOLE_RANGE
}

export function swipe(sim: FinaleSim) {
  if (sim.phase !== 'hall' || !sim.card || !nearConsole(sim)) return
  sim.phase = 'defense'
  sim.t = 0
  sim.progress = 0
  sim.path = []
  sim.target = null
}

/** 失败（第二批起用）：回到本段起点，敌人复位 */
export function respawn(sim: FinaleSim) {
  const p = SEGMENT_POINTS[sim.seg] ?? SEGMENT_POINTS[0]
  sim.player = { ...p }
  sim.path = []
  sim.target = null
}
