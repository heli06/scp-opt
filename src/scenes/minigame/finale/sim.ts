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
  ROOMS,
  SEGMENT_POINTS,
  TASER_AT,
  blockedAt,
  type Pt,
} from './map'

export type Phase = 'taser' | 'card' | 'boss' | 'hall' | 'defense' | 'fail' | 'tackle' | 'rescue' | 'done'

export const SPEED = 240
export const TASER_RANGE = 80
export const BOSS_RANGE = 90
export const CONSOLE_RANGE = 118
export const DEFENSE_TOTAL = 20
export const TACKLE_AT = 15
export const RESCUE_TOTAL = 16
export const FAIL_TIME = 1.2
export const ENEMY_SPEED = 102
export const CHASE_SPEED = 165
export const SIGHT_R = 280
export const SIGHT_HALF = (32 * Math.PI) / 180
export const ZAP_RANGE = 240
export const ZAP_CD = 1.5
export const CATCH_DIST = 26
export const PUSH_DIST = 18
export const OVERRUN_AT = 15
export const OVERRUN_INTERVAL = 2.5
export const OVERRUN_BATCH = 3
export const OVERRUN_SPEED = 180
export const TACKLE_TIME = 1.2
export const FORCE_TACKLE = 19
export const PROGRESS_CAP = 0.75
export const TURN_RATE = (220 * Math.PI) / 180
export const PATROL_PAUSE = 0.5
export const LOST_LIMIT = 3
export const CAUGHT_TIME = 1.1
export const RAID_SPEED = 112
/** 冲到离控制台这么近就停下按台 */
export const RAID_STOP = 95
/** 玩家靠近到这么近，就先打人 */
export const RAID_AGGRO = 250
export const RAID_AGGRO_TIME = 3
/** 追到离玩家这么近就停下开打（近身但不按倒） */
export const RAID_HOLD = 24
export const RAID_PAUSE = 108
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
  /** 围捕时扑玩家的人 */
  grab?: boolean
  /** 被光锥照到、僵在原地 */
  frozen?: boolean
  /** 目标：设备还是玩家 */
  target?: 'console' | 'player'
  aggro?: number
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
  /** 15 秒后转入围捕 */
  overrun: boolean
  overrunAt: number
  overrunWaves: number
  /** 进度涨速倍率：每来一批围捕降一次 */
  progressRate: number
  /** 按倒的剩余时间 */
  tackle: number
  /** 从对白回到行动后的缓冲，期间不会被发现 */
  grace: number
  /** 防守失败的停顿 */
  failT: number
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
    overrun: false,
    overrunAt: 0,
    overrunWaves: 0,
    progressRate: 1,
    tackle: 0,
    grace: 0,
    failT: 0,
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

/** 防守/扑倒阶段玩家不能离开大厅，留一点墙边余量 */
const HALL_PAD = 26
function clampToHall(p: Pt): Pt {
  const hall = ROOMS.find((r) => r.id === 'hall')?.rect
  if (!hall) return p
  return {
    x: Math.min(Math.max(p.x, hall.x + HALL_PAD), hall.x + hall.w - HALL_PAD),
    y: Math.min(Math.max(p.y, hall.y + HALL_PAD), hall.y + hall.h - HALL_PAD),
  }
}

export function setTarget(sim: FinaleSim, p: Pt) {
  if (sim.phase === 'boss' || sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done' || sim.phase === 'fail') return
  // 扑倒前就被抓住、救场都发生在大厅里：防守段只允许在厅内走位
  let goal = clampTarget(p)
  if (sim.phase === 'defense') goal = clampToHall(goal)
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
  const next = e.path[e.pathIdx]
  if (!next) {
    // 没算出路径（被围住/目标不可达）：原地等下一次重算，别直线撞过去
    e.pathAt = 0
    step(e, target, speed * 0.5, dt)
    return
  }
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

/** 兜底用的直线步：撞到墙/家具就不动，绝不穿过去 */
function step(e: Enemy, to: Pt, speed: number, dt: number) {
  const d = dist(e.pos, to)
  if (d < 0.001) return
  const k = Math.min(1, (speed * dt) / d)
  e.dir = Math.atan2(to.y - e.pos.y, to.x - e.pos.x)
  const nx = e.pos.x + (to.x - e.pos.x) * k
  const ny = e.pos.y + (to.y - e.pos.y) * k
  if (!blockedAt(nx, ny)) e.pos = { x: nx, y: ny }
}

/** 任意位置/朝向的视锥多边形（渲染用，射线被墙切断） */
export function conePolygon(pos: Pt, dir: number, range: number, half: number): string {
  const out: string[] = [`${pos.x.toFixed(1)},${pos.y.toFixed(1)}`]
  const rays = 12
  for (let i = 0; i <= rays; i++) {
    const a = dir - half + (half * 2 * i) / rays
    let d = range
    for (let t = 12; t <= range; t += 14) {
      if (blockedAt(pos.x + Math.cos(a) * t, pos.y + Math.sin(a) * t)) {
        d = t
        break
      }
    }
    out.push(`${(pos.x + Math.cos(a) * d).toFixed(1)},${(pos.y + Math.sin(a) * d).toFixed(1)}`)
  }
  return out.join(' ')
}

/** 视锥多边形（敌人用） */
export function conePoints(e: Enemy): string {
  return conePolygon(e.pos, e.dir, SIGHT_R, SIGHT_HALF)
}

export function resetEnemies(sim: FinaleSim) {
  sim.enemies = seedEnemies()
}

function updateEnemies(sim: FinaleSim, dt: number) {
  // 主管对白期间：所有人原地不动，别趁玩家不能动时贴上来
  if (sim.phase === 'boss') return
  const hunting =
    (sim.phase === 'taser' || sim.phase === 'card' || sim.phase === 'hall') && sim.grace <= 0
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
  if (sim.grace > 0) sim.grace = Math.max(0, sim.grace - dt)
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

  // 被扑倒/救场/结束后留在原地：不再按旧的寻路继续走
  if (sim.phase !== 'fail' && sim.phase !== 'tackle' && sim.phase !== 'rescue' && sim.phase !== 'done') {
    moveAlong(sim, dt)
  }
  // 棋子的实际位置也压在大厅内，避免贴墙时半个身子穿出去
  if (sim.phase === 'defense' || sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done') {
    sim.player = clampToHall(sim.player)
  }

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
        sim.grace = 0.6
        say(sim, '拿到临时密钥卡 · 去大厅刷卡', 3)
      }
      break
    }
    case 'hall': {
      break
    }
    case 'defense': {
      // 15 秒前：按表放普通波，直奔控制台
      if (!sim.overrun) {
        while (sim.spawned < RAID_WAVES.length && sim.t >= RAID_WAVES[sim.spawned]) {
          spawnRaider(sim, 100 + sim.spawned, GATES[sim.spawned % GATES.length].at)
          sim.spawned += 1
        }
        if (sim.t >= OVERRUN_AT) {
          sim.overrun = true
          sim.overrunAt = sim.t
        }
      }
      // 15 秒后：每 2.5 秒放 3 个扑人的，从离玩家最远的三个门
      if (sim.overrun) {
        while (sim.t >= sim.overrunAt) {
          spawnGrabbers(sim)
          sim.overrunWaves += 1
          sim.progressRate = Math.max(0.4, 1 - sim.overrunWaves * 0.15)
          sim.overrunAt += OVERRUN_INTERVAL
        }
      }

      const alive = sim.enemies.filter((e) => e.raid && !e.down)
      sim.paused = alive.some((e) => dist(e.pos, CONSOLE_AT) < RAID_PAUSE)
      // 只涨不退，永远不满
      if (!sim.paused) {
        sim.progress = Math.min(PROGRESS_CAP, sim.progress + (dt / DEFENSE_TOTAL) * sim.progressRate)
      }
      // 兜底：再神勇也撑不过 19 秒
      if (sim.t >= FORCE_TACKLE) {
        startTackle(sim)
        break
      }
      break
    }
    case 'fail': {
      sim.failT -= dt
      if (sim.failT <= 0) {
        // 回到大厅门口重来：清场、进度归零，卡保留
        sim.phase = 'hall'
        sim.t = 0
        sim.player = { ...SEGMENT_POINTS[3] }
        sim.path = []
        sim.target = null
        sim.enemies = sim.enemies.filter((e) => !e.raid)
        sim.spawned = 0
        sim.overrun = false
        sim.overrunWaves = 0
        sim.progress = 0
        sim.progressRate = 1
        sim.paused = false
        sim.grace = 0.8
      }
      break
    }
    case 'tackle': {
      sim.tackle -= dt
      if (sim.tackle <= 0) {
        sim.phase = 'rescue'
        sim.t = 0
        sim.rescueT = 0
      }
      break
    }
    case 'rescue': {
      sim.rescueT += dt
      // 声波扫到哪里，那里的人才倒
      if (sim.rescueT > WAVE_AT) {
        const r = waveRadius(sim.rescueT)
        for (const e of sim.enemies) {
          if (!e.raid || e.down) continue
          if (dist(e.pos, RESCUE_ORIGIN) >= r) continue
          const ang = Math.atan2(e.pos.y - RESCUE_ORIGIN.y, e.pos.x - RESCUE_ORIGIN.x) - WAVE_DIR
          // 只打朝向前方 180°（多给 3° 余量，免得贴边的角看着像漏）
          if (Math.abs(ang) <= Math.PI / 2 + 0.05) e.down = true
        }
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
      if (!e.raid || e.down || e.frozen) continue
      if (e.grab) {
        // 先判定接触再移动，避免已经贴到玩家身上时被这一帧的寻路推出去
        if (!sim.ghost && dist(e.pos, sim.player) < CATCH_DIST) {
          startTackle(sim)
          return
        }
        follow(e, sim.player, OVERRUN_SPEED, dt, sim.time, 0.45)
        if (!sim.ghost && dist(e.pos, sim.player) < CATCH_DIST) {
          startTackle(sim)
          return
        }
        continue
      }

      // 玩家靠得太近就先打人，走开 3 秒后再回去搞设备
      if (dist(e.pos, sim.player) < RAID_AGGRO) {
        e.target = 'player'
        e.aggro = RAID_AGGRO_TIME
      } else if (e.aggro && e.aggro > 0) {
        e.aggro -= dt
        if (e.aggro <= 0) e.target = 'console'
      }

      if (e.target === 'player') {
        if (!sim.ghost && dist(e.pos, sim.player) < CATCH_DIST) {
          // 撑过 15 秒后，普通敌人的接触也直接进扑倒/救援
          if (sim.t >= TACKLE_AT) startTackle(sim)
          else startFail(sim)
          return
        }
        if (dist(e.pos, sim.player) > RAID_HOLD) follow(e, sim.player, RAID_SPEED, dt, sim.time, 0.45)
      } else {
        const slot = consoleSlot(e.id)
        if (dist(e.pos, slot) > 6) follow(e, slot, RAID_SPEED, dt, sim.time, 0.8)
      }
    }
    separate(sim)
  } else if (!sim.ghost && sim.phase !== 'rescue' && sim.phase !== 'done') {
    updateEnemies(sim, dt)
  }
  if (sim.phase !== 'defense' && sim.phase !== 'rescue' && sim.phase !== 'done') separate(sim)
}

/** 点选半径：覆盖 58px 棋子并留出手机手指容错 */
export const PICK_R = 56

/** 在点击点附近挑一个敌人：范围内有多个才取最近 */
export function pickEnemy(sim: FinaleSim, at: Pt): number | null {
  let best: { id: number; d: number } | null = null
  for (const e of sim.enemies) {
    if (e.down) continue
    const d = dist(e.pos, at)
    if (d > PICK_R) continue
    if (!best || d < best.d) best = { id: e.id, d }
  }
  return best ? best.id : null
}

/** 点一名敌人开枪。返回结果给界面做反馈 */
export function zapAt(sim: FinaleSim, id: number): 'hit' | 'far' | 'blocked' | 'cool' | 'none' {
  if (!sim.taser) return 'none'
  const e = sim.enemies.find((x) => x.id === id)
  if (!e || e.down) return 'none'
  if (sim.cool > 0) return 'cool'
  if (dist(sim.player, e.pos) > ZAP_RANGE) return 'far'
  if (losBlocked(sim.player, e.pos)) return 'blocked'
  e.down = true
  e.state = 'patrol'
  e.lost = 0
  sim.cool = ZAP_CD
  sim.zap = { from: { ...sim.player }, to: { ...e.pos }, t: 0.22 }
  return 'hit'
}

function spawnRaider(sim: FinaleSim, id: number, at: Pt) {
  sim.enemies.push({
    id,
    pos: { ...at },
    dir: Math.PI / 2,
    route: [{ ...at }],
    leg: 0,
    state: 'patrol',
    lost: 0,
    down: false,
    raid: true,
    target: 'console',
    aggro: 0,
    path: [],
    pathIdx: 0,
    pathAt: 0,
    goal: null,
    pause: 0,
  })
}

/** 从离玩家最远的三个门各放一个扑人的 */
function spawnGrabbers(sim: FinaleSim) {
  const far = [...GATES]
    .sort((a, b) => dist(b.at, sim.player) - dist(a.at, sim.player))
    .slice(0, OVERRUN_BATCH)
  for (const g of far) {
    const id = 200 + sim.enemies.length
    spawnRaider(sim, id, g.at)
    const e = sim.enemies[sim.enemies.length - 1]
    e.grab = true
  }
}

/** 控制台周围 8 个站位，按 id 分配，避免全挤在同一个点上 */
export function consoleSlot(id: number): Pt {
  const i = id % 8
  const a = (i / 8) * Math.PI * 2 + 0.35
  return { x: CONSOLE_AT.x + Math.cos(a) * RAID_STOP, y: CONSOLE_AT.y + Math.sin(a) * RAID_STOP }
}

/** 角色之间的推挤：只解决“叠在一起”，不会挡住抓取判定 */
function separate(sim: FinaleSim) {
  for (const e of sim.enemies) {
    if (e.down) continue
    const d = dist(e.pos, sim.player)
    if (d <= 0.01 || d >= PUSH_DIST) continue
    const k = ((PUSH_DIST - d) / d) * 0.5
    const dx = (e.pos.x - sim.player.x) * k
    const dy = (e.pos.y - sim.player.y) * k
    const ex = e.pos.x + dx
    const ey = e.pos.y + dy
    if (!blockedAt(ex, ey)) e.pos = { x: ex, y: ey }
    const px = sim.player.x - dx
    const py = sim.player.y - dy
    if (!blockedAt(px, py)) sim.player = { x: px, y: py }
  }

  // 敌人之间也互相让开，别叠成一坨
  const list = sim.enemies.filter((e) => !e.down)
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      const d = dist(a.pos, b.pos)
      if (d <= 0.01 || d >= 40) continue
      const k = ((40 - d) / d) * 0.5
      const dx = (b.pos.x - a.pos.x) * k
      const dy = (b.pos.y - a.pos.y) * k
      if (!blockedAt(a.pos.x - dx, a.pos.y - dy)) a.pos = { x: a.pos.x - dx, y: a.pos.y - dy }
      if (!blockedAt(b.pos.x + dx, b.pos.y + dy)) b.pos = { x: b.pos.x + dx, y: b.pos.y + dy }
    }
  }
}

function startFail(sim: FinaleSim) {
  if (sim.phase !== 'defense') return
  sim.phase = 'fail'
  sim.t = 0
  sim.failT = FAIL_TIME
  sim.paused = false
}

function startTackle(sim: FinaleSim) {
  if (sim.phase === 'tackle' || sim.phase === 'rescue' || sim.phase === 'done') return
  sim.phase = 'tackle'
  sim.t = 0
  sim.tackle = TACKLE_TIME
  sim.path = []
  sim.target = null
  sim.paused = false
}

/** 声波的发源地（A 的盾前）与波半径 */
export const RESCUE_ORIGIN = { x: 380, y: 2340 }
/** 声波朝向：正东（从西门口横扫整个大厅） */
export const WAVE_DIR = 0

export const WAVE_MAX = 960
export const WAVE_AT = 3.0

export function waveRadius(t: number): number {
  return Math.max(0, Math.min(WAVE_MAX, (t - WAVE_AT) * 520))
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
