import {
  BOSS_AT,
  BOSS_LINES,
  CELL,
  CONSOLE_AT,
  GATES,
  MAP_H,
  MAP_W,
  PATROLS,
  PLAYER_START,
  SEGMENT_POINTS,
  TASER_AT,
  blockedAt,
  type Pt,
} from './map'

export type Phase = 'taser' | 'card' | 'boss' | 'hall' | 'defense' | 'rescue' | 'done'

export const SPEED = 240
export const TASER_RANGE = 80
export const BOSS_RANGE = 90
export const CONSOLE_RANGE = 118
export const DEFENSE_TOTAL = 20
export const TACKLE_AT = 15
export const RESCUE_TOTAL = 9.6
export const ENEMY_SPEED = 102
export const CHASE_SPEED = 165
export const SIGHT_R = 280
export const SIGHT_HALF = (32 * Math.PI) / 180
export const ZAP_RANGE = 240
export const ZAP_CD = 1.5
export const CATCH_DIST = 22
export const TURN_RATE = (220 * Math.PI) / 180
export const PATROL_PAUSE = 0.5
export const LOST_LIMIT = 3
export const CAUGHT_TIME = 1.1
export const RAID_SPEED = 112
/** 冲到离控制台这么近就停下按台 */
export const RAID_STOP = 74
export const RAID_PAUSE = 82
/** 9 个人：前 10 秒 4 个，后 10 秒 5 个 */
export const RAID_WAVES = [1, 3.5, 6, 8.5, 10.2, 11.6, 12.8, 13.8, 14.6]

export interface Enemy {
  id: number
  pos: Pt
  dir: number
  route: Pt[]
  leg: number
  state: 'patrol' | 'chase' | 'return'
  lost: number
  /** 被电倒：灯灭、原地不动、不再有视锥 */
  down: boolean
  /** 防守段冲控制台的人 */
  raid?: boolean
  path: Pt[]
  pathIdx: number
  pathAt: number
  goal: Pt | null
  pause: number
}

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
  enemies: Enemy[]
  /** 被抓住后的停顿计时；>0 表示正在被扑倒 */
  caught: number
  /** 探针用：无视敌人 */
  ghost: boolean
  /** 电击枪冷却剩余 */
  cool: number
  /** 电击弧的表现 */
  zap: { from: Pt; to: Pt; t: number } | null
  /** 防守段已经刷出几个人 */
  spawned: number
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

function seedEnemies(): Enemy[] {
  return PATROLS.map((p, i) => ({
    id: i + 1,
    pos: { ...p.pts[0] },
    dir: Math.atan2(p.pts[1].y - p.pts[0].y, p.pts[1].x - p.pts[0].x),
    route: p.pts.map((q) => ({ ...q })),
    leg: 1,
    state: 'patrol' as const,
    lost: 0,
    down: false,
    path: [],
    pathIdx: 0,
    pathAt: 0,
    goal: null,
    pause: 0,
  }))
}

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
    enemies: seedEnemies(),
    caught: 0,
    ghost: false,
    cool: 0,
    zap: null,
    spawned: 0,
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
  // 防守段也允许走位：四个门的压力才成立
  if (sim.phase === 'boss' || sim.phase === 'rescue' || sim.phase === 'done') return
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


/* ---------------- 敌人 ---------------- */

/** 两点之间是否被墙/家具挡住 */
export function losBlocked(a: Pt, b: Pt): boolean {
  const d = dist(a, b)
  const steps = Math.max(2, Math.floor(d / 12))
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (blockedAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return true
  }
  return false
}

function sees(sim: FinaleSim, e: Enemy): boolean {
  const d = dist(e.pos, sim.player)
  if (d > SIGHT_R) return false
  const ang = Math.atan2(sim.player.y - e.pos.y, sim.player.x - e.pos.x)
  let diff = Math.abs(ang - e.dir)
  while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2)
  if (diff > SIGHT_HALF) return false
  return !losBlocked(e.pos, sim.player)
}

/** 朝向按角速度转，不瞬间对齐 */
function turnTo(e: Enemy, want: number, dt: number) {
  let diff = want - e.dir
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  const max = TURN_RATE * dt
  e.dir += Math.max(-max, Math.min(max, diff))
}

/** 沿 A* 路径走，绕开桌子和墙；每 replan 秒重算一次 */
function follow(e: Enemy, target: Pt, speed: number, dt: number, now: number, replan: number) {
  if (!e.goal || dist(e.goal, target) > 18 || now - e.pathAt > replan) {
    e.goal = { ...target }
    e.path = pathTo(e.pos, target)
    e.pathIdx = 0
    e.pathAt = now
  }
  const next = e.path[e.pathIdx] ?? target
  turnTo(e, Math.atan2(next.y - e.pos.y, next.x - e.pos.x), dt)
  const d = dist(e.pos, next)
  const len = speed * dt
  if (d <= len) {
    e.pos = { ...next }
    e.pathIdx += 1
    if (e.pathIdx >= e.path.length) {
      e.path = []
      e.goal = null
    }
  } else {
    e.pos = { x: e.pos.x + ((next.x - e.pos.x) / d) * len, y: e.pos.y + ((next.y - e.pos.y) / d) * len }
  }
}

function step(e: Enemy, to: Pt, speed: number, dt: number) {
  const d = dist(e.pos, to)
  if (d < 0.001) return
  const k = Math.min(1, (speed * dt) / d)
  e.dir = Math.atan2(to.y - e.pos.y, to.x - e.pos.x)
  e.pos = { x: e.pos.x + (to.x - e.pos.x) * k, y: e.pos.y + (to.y - e.pos.y) * k }
}

/** 视锥多边形（渲染用，射线被墙切断） */
export function conePoints(e: Enemy): string {
  const out: string[] = [`${e.pos.x.toFixed(1)},${e.pos.y.toFixed(1)}`]
  const rays = 12
  for (let i = 0; i <= rays; i++) {
    const a = e.dir - SIGHT_HALF + (SIGHT_HALF * 2 * i) / rays
    let d = SIGHT_R
    for (let t = 12; t <= SIGHT_R; t += 14) {
      if (blockedAt(e.pos.x + Math.cos(a) * t, e.pos.y + Math.sin(a) * t)) {
        d = t
        break
      }
    }
    out.push(`${(e.pos.x + Math.cos(a) * d).toFixed(1)},${(e.pos.y + Math.sin(a) * d).toFixed(1)}`)
  }
  return out.join(' ')
}

export function resetEnemies(sim: FinaleSim) {
  sim.enemies = seedEnemies()
}

function updateEnemies(sim: FinaleSim, dt: number) {
  const hunting = sim.phase === 'taser' || sim.phase === 'card' || sim.phase === 'hall'
  for (const e of sim.enemies) {
    if (e.down || e.raid) continue
    if (hunting && sees(sim, e)) {
      e.state = 'chase'
      e.lost = 0
    } else if (e.state === 'chase') {
      e.lost += dt
      if (e.lost > LOST_LIMIT) {
        e.state = 'return'
        e.lost = 0
      }
    }

    if (e.state === 'chase') {
      follow(e, sim.player, CHASE_SPEED, dt, sim.time, 0.3)
      if (hunting && dist(e.pos, sim.player) < CATCH_DIST) {
        sim.caught = CAUGHT_TIME
        return
      }
    } else if (e.state === 'return') {
      const home = e.route[Math.max(0, e.leg - 1)] ?? e.route[0]
      if (dist(e.pos, home) < 8) {
        e.state = 'patrol'
        e.lost = 0
        e.path = []
        e.goal = null
      } else {
        follow(e, home, ENEMY_SPEED, dt, sim.time, 0.6)
      }
    } else {
      const next = e.route[e.leg] ?? e.route[0]
      if (e.pause > 0) {
        // 到点先停半秒再掉头，别一帧转 180°
        e.pause -= dt
        turnTo(e, Math.atan2(next.y - e.pos.y, next.x - e.pos.x), dt)
      } else if (dist(e.pos, next) < 8) {
        e.pause = PATROL_PAUSE
        e.leg = (e.leg + 1) % e.route.length
        e.path = []
        e.goal = null
      } else {
        follow(e, next, ENEMY_SPEED, dt, sim.time, 0.6)
      }
    }
  }
}

export function updateSim(sim: FinaleSim, dt: number) {
  sim.time += dt
  sim.t += dt
  if (sim.toastT > 0) {
    sim.toastT -= dt
    if (sim.toastT <= 0) sim.toast = ''
  }
  if (sim.cool > 0) sim.cool = Math.max(0, sim.cool - dt)
  if (sim.zap) {
    sim.zap.t -= dt
    if (sim.zap.t <= 0) sim.zap = null
  }

  // 被扑倒：停住，到点回到本段起点
  if (sim.caught > 0) {
    sim.caught -= dt
    if (sim.caught <= 0) {
      respawn(sim)
      resetEnemies(sim)
    }
    return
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
      while (sim.spawned < RAID_WAVES.length && sim.t >= RAID_WAVES[sim.spawned]) {
        const gate = GATES[sim.spawned % GATES.length]
        sim.enemies.push({
          id: 100 + sim.spawned,
          pos: { ...gate.at },
          dir: Math.PI / 2,
          route: [{ ...gate.at }],
          leg: 0,
          state: 'patrol',
          lost: 0,
          down: false,
          raid: true,
          path: [],
          pathIdx: 0,
          pathAt: 0,
          goal: null,
          pause: 0,
        })
        sim.spawned += 1
      }
      const alive = sim.enemies.filter((e) => e.raid && !e.down)
      sim.paused = alive.some((e) => dist(e.pos, CONSOLE_AT) < RAID_PAUSE)
      if (!sim.paused) sim.progress = Math.min(0.75, sim.progress + dt / DEFENSE_TOTAL)
      if (sim.t >= TACKLE_AT) {
        sim.phase = 'rescue'
        sim.t = 0
        sim.rescueT = 0
      }
      break
    }
    case 'rescue': {
      sim.rescueT += dt
      // 声波器一扫，冲进来的人全部熄灯
      if (sim.rescueT > 1.2) {
        for (const e of sim.enemies) if (e.raid) e.down = true
      }
      if (sim.rescueT >= RESCUE_TOTAL) {
        sim.phase = 'done'
        sim.t = 0
      }
      break
    }
    default:
      break
  }

  if (sim.phase === 'defense') {
    for (const e of sim.enemies) {
      if (!e.raid || e.down) continue
      if (dist(e.pos, CONSOLE_AT) > RAID_STOP) step(e, CONSOLE_AT, RAID_SPEED, dt)
    }
  } else if (!sim.ghost && sim.phase !== 'rescue' && sim.phase !== 'done') {
    updateEnemies(sim, dt)
  }
}

/** 点一名敌人开枪。返回结果给界面做反馈 */
export function zapAt(sim: FinaleSim, id: number): 'hit' | 'far' | 'cool' | 'none' {
  if (!sim.taser) return 'none'
  const e = sim.enemies.find((x) => x.id === id)
  if (!e || e.down) return 'none'
  if (sim.cool > 0) return 'cool'
  if (dist(sim.player, e.pos) > ZAP_RANGE || losBlocked(sim.player, e.pos)) return 'far'
  e.down = true
  e.state = 'patrol'
  e.lost = 0
  sim.cool = ZAP_CD
  sim.zap = { from: { ...sim.player }, to: { ...e.pos }, t: 0.22 }
  return 'hit'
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
  const p = SEGMENT_POINTS[Math.min(sim.seg, SEGMENT_POINTS.length - 1)] ?? SEGMENT_POINTS[0]
  sim.player = { ...p }
  sim.path = []
  sim.target = null
  sim.caught = 0
}
