import { findPath, isSolid, nearestWalkable } from '../../../map/astar'
import type { MapDef, Rect as GridRect } from '../../../map/types'
import {
  BEATS,
  BLOCKS,
  CELL,
  FINAL,
  MAP_H,
  MAP_W,
  TALL,
  TEAM_PATH,
  VIEW_H,
  VIEW_W,
  WALLS,
  droneBlocked,
  sightBlocked,
  type BeatDef,
  type GuardDef,
  type Pt,
} from './map'

export type SimPhase =
  | 'advance'
  | 'setup'
  | 'lure'
  | 'takedown'
  | 'clear'
  | 'finale'
  | 'flash'
  | 'fail'
  | 'done'

export type GuardState = 'patrol' | 'alert' | 'chase' | 'return' | 'takedown' | 'down'

export interface GuardSim {
  def: GuardDef
  pos: Pt
  face: number
  base: number
  state: GuardState
  routeIdx: number
  dir: 1 | -1
  pause: number
  sweep: number
  seen: number
  lost: number
  alertT: number
  path: Pt[] | null
  pathIdx: number
  pathAt: number
  goal: Pt | null
  lastSeen: Pt
  downPos: Pt | null
}

export interface DroneSim {
  phase: SimPhase
  beat: number
  time: number
  phaseT: number
  teamS: number
  advanceTo: number
  finalAdvance: boolean
  team: Pt[]
  fanT: number
  canStart: boolean
  canFlash: boolean
  started: boolean
  drone: Pt
  target: Pt
  dronePath: Pt[] | null
  dronePathIdx: number
  droneGoal: Pt | null
  camX: number
  camY: number
  guards: GuardSim[]
  lureIdx: number
  lureBranch: 0 | 1
  lureBranchSet: boolean
  ambushFlash: number
  /** 终局里开会的人开始议论的计时，-1 表示还没触发 */
  chatter: number
}

export const DRONE_SPEED = 205
export const TEAM_SPEED = 190
export const SIGHT = 250
export const CONE_HALF = 0.46
export const PATIENCE_R = 250
export const PATIENCE_T = 3.5
export const CATCH_R = 30
export const ALERT_T = 0.35
export const TAKEDOWN_T = 0.8
export const CLEAR_T = 0.7
export const SETUP_T = 1.8
export const FAIL_T = 1.1
export const FLASH_T = 1.1
/** 无人机进到离投放点多近时，开会的人开始议论 */
export const CHATTER_R = 360

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
const angleOf = (a: Pt, b: Pt) => Math.atan2(b.y - a.y, b.x - a.x)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) })
const ease = (t: number) => t * t * (3 - 2 * t)

function angleDiff(a: number, b: number) {
  let d = Math.abs(a - b) % (Math.PI * 2)
  if (d > Math.PI) d = Math.PI * 2 - d
  return d
}

function turnTo(cur: number, target: number, maxDelta: number) {
  let diff = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI
  if (diff > Math.PI) diff -= Math.PI * 2
  return cur + clamp(diff, -maxDelta, maxDelta)
}

/* ---------- 队伍路径 ---------- */

const PATH_CUM: number[] = [0]
for (let i = 1; i < TEAM_PATH.length; i++) {
  PATH_CUM[i] = PATH_CUM[i - 1] + dist(TEAM_PATH[i - 1], TEAM_PATH[i])
}
export const PATH_LEN = PATH_CUM[PATH_CUM.length - 1]
export const STOP_S = BEATS.map((b) => PATH_CUM[b.stop])
export const FINAL_S = PATH_CUM[FINAL.stop]

function samplePath(s: number): { pos: Pt; dir: Pt } {
  const total = PATH_CUM[PATH_CUM.length - 1]
  if (s <= 0) {
    const a = TEAM_PATH[0]
    const b = TEAM_PATH[1]
    return { pos: { ...a }, dir: { x: b.x - a.x, y: b.y - a.y } }
  }
  if (s >= total) {
    const a = TEAM_PATH[TEAM_PATH.length - 2]
    const b = TEAM_PATH[TEAM_PATH.length - 1]
    return { pos: { ...b }, dir: { x: b.x - a.x, y: b.y - a.y } }
  }
  let i = 1
  while (i < PATH_CUM.length && s > PATH_CUM[i]) i++
  const a = TEAM_PATH[i - 1]
  const b = TEAM_PATH[i]
  const seg = PATH_CUM[i] - PATH_CUM[i - 1] || 1
  const t = (s - PATH_CUM[i - 1]) / seg
  return {
    pos: { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) },
    dir: { x: (b.x - a.x) / seg, y: (b.y - a.y) / seg },
  }
}

const TEAM_BACK = [0, 28, 56, 84]
const TEAM_SIDE = [0, 10, -10, 4]

export function formationAt(s: number): Pt[] {
  const { pos, dir } = samplePath(s)
  const len = Math.hypot(dir.x, dir.y) || 1
  const dx = dir.x / len
  const dy = dir.y / len
  return TEAM_BACK.map((back, i) => ({
    x: pos.x - dx * back - dy * TEAM_SIDE[i],
    y: pos.y - dy * back + dx * TEAM_SIDE[i],
  }))
}

/* ---------- 保安寻路网格 ---------- */

const COLS = Math.ceil(MAP_W / CELL)
const ROWS = Math.ceil(MAP_H / CELL)
const EMPTY_WALLS = new Set<string>()

function toGridRect(r: { x: number; y: number; w: number; h: number }): GridRect {
  const x = Math.floor(r.x / CELL)
  const y = Math.floor(r.y / CELL)
  const x2 = Math.ceil((r.x + r.w) / CELL)
  const y2 = Math.ceil((r.y + r.h) / CELL)
  return { x, y, w: Math.max(1, x2 - x), h: Math.max(1, y2 - y) }
}

const GRID: MapDef = {
  id: 'drone-guard',
  name: 'drone',
  cols: COLS,
  rows: ROWS,
  solid: BLOCKS.map(toGridRect),
  spawn: {},
  zones: {},
  props: [],
  labels: [],
  follow: 'both',
}

/** 无人机网格：矮障碍可以飞越，只挡墙和高柜 */
const DRONE_GRID: MapDef = {
  ...GRID,
  id: 'drone-air',
  solid: [...WALLS, ...TALL].map(toGridRect),
}

const cellOf = (p: Pt) => ({ x: Math.floor(p.x / CELL), y: Math.floor(p.y / CELL) })
const cellCenter = (c: { x: number; y: number }): Pt => ({ x: (c.x + 0.5) * CELL, y: (c.y + 0.5) * CELL })

function pathTo(g: GuardSim, target: Pt): Pt[] | null {
  const rawS = cellOf(g.pos)
  const rawT = cellOf(target)
  const s = isSolid(GRID, rawS.x, rawS.y, EMPTY_WALLS) ? nearestWalkable(GRID, rawS, EMPTY_WALLS, 5) : rawS
  const t = isSolid(GRID, rawT.x, rawT.y, EMPTY_WALLS) ? nearestWalkable(GRID, rawT, EMPTY_WALLS, 5) : rawT
  if (!s || !t) return null
  const path = findPath(GRID, s, t, EMPTY_WALLS)
  if (!path) return null
  return path.map(cellCenter)
}

function pathToDrone(start: Pt, target: Pt): Pt[] | null {
  const rawS = cellOf(start)
  const rawT = cellOf(target)
  const s = isSolid(DRONE_GRID, rawS.x, rawS.y, EMPTY_WALLS)
    ? nearestWalkable(DRONE_GRID, rawS, EMPTY_WALLS, 6)
    : rawS
  const t = isSolid(DRONE_GRID, rawT.x, rawT.y, EMPTY_WALLS)
    ? nearestWalkable(DRONE_GRID, rawT, EMPTY_WALLS, 6)
    : rawT
  if (!s || !t) return null
  const path = findPath(DRONE_GRID, s, t, EMPTY_WALLS)
  return path ? path.map(cellCenter) : null
}

/* ---------- 保安 ---------- */

function firstTarget(g: GuardSim): number {
  const n = g.def.route.length
  let i = g.routeIdx + g.dir
  if (i < 0 || i >= n) {
    if (g.def.loop) i = (i + n) % n
    else {
      g.dir = (g.dir * -1) as 1 | -1
      i = g.routeIdx + g.dir
    }
  }
  return i
}

export function createGuard(def: GuardDef): GuardSim {
  const pos = { ...def.route[def.startIdx] }
  const g: GuardSim = {
    def,
    pos,
    face: 0,
    base: 0,
    state: 'patrol',
    routeIdx: def.startIdx,
    dir: def.startDir,
    pause: 0.7,
    sweep: 0,
    seen: 0,
    lost: 0,
    alertT: 0,
    path: null,
    pathIdx: 1,
    pathAt: 0,
    goal: null,
    lastSeen: { ...pos },
    downPos: null,
  }
  const ti = firstTarget(g)
  g.base = angleOf(pos, def.route[ti])
  g.face = g.base
  return g
}

function moveToward(pos: Pt, target: Pt, speed: number, dt: number): { pos: Pt; done: boolean } {
  const d = dist(pos, target)
  if (d < 0.5) return { pos: { ...target }, done: true }
  const step = Math.min(speed * dt, d)
  return {
    pos: { x: pos.x + ((target.x - pos.x) / d) * step, y: pos.y + ((target.y - pos.y) / d) * step },
    done: step >= d - 0.001,
  }
}

function updatePatrol(g: GuardSim, dt: number) {
  const def = g.def
  if (g.pause > 0) {
    g.pause -= dt
    g.face = g.base + Math.sin(g.sweep) * def.sweepHalf
    g.sweep += dt * def.sweepSpeed
    return
  }
  const ti = firstTarget(g)
  const target = def.route[ti]
  g.base = angleOf(g.pos, target)
  const r = moveToward(g.pos, target, def.patrolSpeed, dt)
  g.pos = r.pos
  if (r.done) {
    g.routeIdx = ti
    if (!def.loop && (ti === 0 || ti === def.route.length - 1)) g.pause = def.pause
    if (def.loop && ti === 0) g.pause = 0.25
  }
  g.face = g.base + Math.sin(g.sweep) * def.sweepHalf
  g.sweep += dt * def.sweepSpeed
}

function nearestRouteIdx(g: GuardSim): number {
  let best = 0
  let bd = Infinity
  g.def.route.forEach((p, i) => {
    const d = dist(g.pos, p)
    if (d < bd) {
      bd = d
      best = i
    }
  })
  return best
}

function updateReturn(g: GuardSim, dt: number) {
  if (!g.path || g.pathIdx >= g.path.length) {
    const idx = nearestRouteIdx(g)
    g.path = pathTo(g, g.def.route[idx])
    g.pathIdx = 1
    g.pathAt = 0
  }
  if (g.path && g.pathIdx < g.path.length) {
    const target = g.path[g.pathIdx]
    const r = moveToward(g.pos, target, g.def.chaseSpeed * 0.72, dt)
    g.pos = r.pos
    if (r.done) g.pathIdx++
    g.face = angleOf(g.pos, target)
    return
  }
  const idx = nearestRouteIdx(g)
  if (dist(g.pos, g.def.route[idx]) < 18) {
    g.state = 'patrol'
    g.routeIdx = idx
    g.dir = idx >= g.def.route.length - 1 ? -1 : 1
    g.pause = 0.45
    g.lost = 0
    g.seen = 0
    g.path = null
  }
}

function canSee(g: GuardSim, drone: Pt): boolean {
  if (dist(g.pos, drone) > SIGHT) return false
  if (angleDiff(g.face, angleOf(g.pos, drone)) > CONE_HALF) return false
  return !sightBlocked(g.pos, drone)
}

function startTakedown(sim: DroneSim, g: GuardSim) {
  sim.phase = 'takedown'
  sim.phaseT = 0
  sim.ambushFlash = 1
  g.state = 'takedown'
  g.face = angleOf(g.pos, BEATS[sim.beat].ambush)
  g.path = null
}

function startFail(sim: DroneSim) {
  sim.phase = 'fail'
  sim.phaseT = 0
  sim.canStart = false
}

function updateGuardChase(sim: DroneSim, g: GuardSim, dt: number) {
  const beat = BEATS[sim.beat]
  // 一旦进入追击，保安会盯着 250px 内、没被墙挡住的无人机；
  // 无人机躲到机柜后/跑出范围，他才只能去最后看到的位置找。
  const tracked =
    dist(g.pos, sim.drone) <= PATIENCE_R && !sightBlocked(g.pos, sim.drone)
  if (tracked) {
    g.lastSeen = { ...sim.drone }
    g.lost = 0
  } else {
    g.lost += dt
  }

  if (g.lost >= PATIENCE_T) {
    g.state = 'return'
    g.lost = 0
    g.path = null
    return
  }
  if (dist(g.pos, beat.ambush) < beat.ambush.r) {
    startTakedown(sim, g)
    return
  }
  if (dist(g.pos, sim.drone) < CATCH_R) {
    startFail(sim)
    return
  }

  const goal = g.lastSeen
  if (!g.path || sim.time - g.pathAt > 0.3 || !g.goal || dist(g.goal, goal) > 18) {
    g.path = pathTo(g, goal)
    g.pathIdx = 1
    g.pathAt = sim.time
    g.goal = { ...goal }
  }
  if (g.path && g.pathIdx < g.path.length) {
    const target = g.path[g.pathIdx]
    const r = moveToward(g.pos, target, g.def.chaseSpeed, dt)
    g.pos = r.pos
    if (r.done) g.pathIdx++
  }
  g.face = angleOf(g.pos, tracked ? sim.drone : g.lastSeen)
}

function updateGuard(sim: DroneSim, g: GuardSim, dt: number) {
  if (g.state === 'down') return
  if (g.state === 'takedown') return

  if (g.state === 'patrol' || g.state === 'return') {
    if (g.state === 'patrol') updatePatrol(g, dt)
    else updateReturn(g, dt)
    if (sim.phase === 'lure') {
      if (canSee(g, sim.drone)) g.seen += dt
      else g.seen = Math.max(0, g.seen - dt * 2)
      if (g.seen >= 0.15) {
        g.state = 'alert'
        g.alertT = 0
        g.seen = 0
        g.path = null
      }
    } else {
      g.seen = 0
    }
    return
  }

  if (g.state === 'alert') {
    g.face = turnTo(g.face, angleOf(g.pos, sim.drone), dt * 6)
    g.alertT += dt
    if (g.alertT >= ALERT_T) {
      g.state = 'chase'
      g.lost = 0
      g.path = null
      g.pathAt = 0
    }
    return
  }

  if (g.state === 'chase') updateGuardChase(sim, g, dt)
}

/* ---------- 队伍 / 无人机 / 镜头 ---------- */

function updateTeam(sim: DroneSim, dt: number) {
  if (sim.phase === 'advance') {
    sim.teamS = Math.min(sim.advanceTo, sim.teamS + TEAM_SPEED * dt)
    sim.team = formationAt(sim.teamS)
    return
  }
  if (sim.phase === 'setup') sim.fanT = Math.min(1, sim.phaseT / 0.5)
  if (
    sim.phase === 'setup' ||
    sim.phase === 'lure' ||
    sim.phase === 'takedown' ||
    sim.phase === 'clear' ||
    sim.phase === 'fail'
  ) {
    const beat = BEATS[sim.beat]
    const base = formationAt(STOP_S[sim.beat])
    const t = ease(sim.fanT)
    sim.team = base.map((p, i) => lerpPt(p, beat.cover[i], t))
    return
  }
  if (sim.phase === 'finale' || sim.phase === 'flash' || sim.phase === 'done') {
    sim.team = formationAt(FINAL_S)
  }
}

function clampTarget(p: Pt): Pt {
  const x = clamp(p.x, 12, MAP_W - 12)
  const y = clamp(p.y, 12, MAP_H - 12)
  if (!droneBlocked(x, y)) return { x, y }
  for (let r = 12; r <= 90; r += 12) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const nx = clamp(x + Math.cos(a) * r, 12, MAP_W - 12)
      const ny = clamp(y + Math.sin(a) * r, 12, MAP_H - 12)
      if (!droneBlocked(nx, ny)) return { x: nx, y: ny }
    }
  }
  return { x, y }
}

function updateDrone(sim: DroneSim, dt: number) {
  // 推进是过场：无人机跟着队伍走，不做碰撞，避免在门框/墙角落卡住
  if (sim.phase === 'advance') {
    const team = sim.team[0] ?? { x: 0, y: 0 }
    const t = { x: team.x, y: team.y - 80 }
    sim.drone = lerpPt(sim.drone, t, Math.min(1, dt * 5))
    sim.target = { ...sim.drone }
    sim.dronePath = null
    sim.droneGoal = null
    return
  }

  // 目标变了就重新规划一条绕墙的航线；矮障碍不挡无人机
  if (!sim.dronePath || !sim.droneGoal || dist(sim.droneGoal, sim.target) > 12) {
    sim.droneGoal = { ...sim.target }
    sim.dronePath = pathToDrone(sim.drone, sim.target)
    sim.dronePathIdx = 1
  }
  if (sim.dronePath && sim.dronePathIdx < sim.dronePath.length) {
    const target = sim.dronePath[sim.dronePathIdx]
    const r = moveToward(sim.drone, target, DRONE_SPEED, dt)
    sim.drone = r.pos
    if (r.done) sim.dronePathIdx++
    return
  }

  const d = dist(sim.drone, sim.target)
  if (d < 0.6) return
  const step = Math.min(DRONE_SPEED * dt, d)
  const dx = ((sim.target.x - sim.drone.x) / d) * step
  const dy = ((sim.target.y - sim.drone.y) / d) * step
  const tryMove = (nx: number, ny: number) => {
    if (!droneBlocked(nx, ny)) {
      sim.drone = { x: nx, y: ny }
      return true
    }
    return false
  }
  if (tryMove(sim.drone.x + dx, sim.drone.y + dy)) return
  if (tryMove(sim.drone.x + dx, sim.drone.y)) return
  if (tryMove(sim.drone.x, sim.drone.y + dy)) return
}

function updateCamera(sim: DroneSim, dt: number) {
  let tx = sim.camX
  let ty = sim.camY
  if (sim.phase === 'advance') {
    const c = sim.team[0] ?? { x: 375, y: 1400 }
    tx = c.x - VIEW_W / 2
    ty = c.y - VIEW_H * 0.62
  } else if (
    sim.phase === 'setup' ||
    sim.phase === 'lure' ||
    sim.phase === 'takedown' ||
    sim.phase === 'clear' ||
    sim.phase === 'fail'
  ) {
    const beat = BEATS[sim.beat]
    const xs = [
      ...beat.cover.map((p) => p.x),
      beat.ambush.x,
      beat.droneStart.x,
      ...beat.guard.route.map((p) => p.x),
    ]
    const ys = [
      ...beat.cover.map((p) => p.y),
      beat.ambush.y,
      beat.droneStart.y,
      ...beat.guard.route.map((p) => p.y),
    ]
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2
    tx = clamp(cx - VIEW_W / 2, beat.cam.xMin, beat.cam.xMax)
    ty = clamp(cy - VIEW_H / 2, beat.cam.yMin, beat.cam.yMax)
  } else if (sim.phase === 'finale' || sim.phase === 'flash' || sim.phase === 'done') {
    tx = FINAL.cam.xMin
    ty = FINAL.cam.yMin
  }
  tx = clamp(tx, 0, MAP_W - VIEW_W)
  ty = clamp(ty, 0, MAP_H - VIEW_H)
  sim.camX += (tx - sim.camX) * Math.min(1, dt * 6)
  sim.camY += (ty - sim.camY) * Math.min(1, dt * 6)
}

/* ---------- 状态机 ---------- */

function advanceToBeat(sim: DroneSim, next: number) {
  sim.beat = next
  sim.phase = 'advance'
  sim.phaseT = 0
  sim.advanceTo = STOP_S[next]
  sim.finalAdvance = false
  sim.fanT = 0
  sim.canStart = false
  sim.lureIdx = 0
  sim.lureBranch = 0
  sim.lureBranchSet = false
}

export function createDroneSim(): DroneSim {
  const team = formationAt(0)
  const drone = { x: 200, y: 2400 }
  return {
    phase: 'advance',
    beat: 0,
    time: 0,
    phaseT: 0,
    teamS: 0,
    advanceTo: STOP_S[0],
    finalAdvance: false,
    team,
    fanT: 0,
    canStart: false,
    canFlash: false,
    started: false,
    drone,
    target: { ...drone },
    dronePath: null,
    dronePathIdx: 1,
    droneGoal: null,
    camX: clamp(team[0].x - VIEW_W / 2, 0, MAP_W - VIEW_W),
    camY: clamp(team[0].y - VIEW_H * 0.62, 0, MAP_H - VIEW_H),
    guards: BEATS.map((b) => createGuard(b.guard)),
    lureIdx: 0,
    lureBranch: 0,
    lureBranchSet: false,
    ambushFlash: 0,
    chatter: -1,
  }
}

export function startLure(sim: DroneSim) {
  if (sim.phase !== 'setup' || !sim.canStart) return
  sim.started = true
  sim.phase = 'lure'
  sim.phaseT = 0
  sim.canStart = false
  sim.lureIdx = 0
  sim.lureBranch = 0
  sim.lureBranchSet = false
}

export function setDroneTarget(sim: DroneSim, p: Pt) {
  if (sim.phase !== 'lure' && sim.phase !== 'finale') return
  sim.target = clampTarget(p)
}

export function startFinalFlash(sim: DroneSim) {
  if (sim.phase !== 'finale' || !sim.canFlash) return
  sim.phase = 'flash'
  sim.phaseT = 0
  sim.canFlash = false
}

function resetBeat(sim: DroneSim) {
  const beat = BEATS[sim.beat]
  sim.guards[sim.beat] = createGuard(beat.guard)
  sim.drone = { ...beat.droneStart }
  sim.target = { ...beat.droneStart }
  sim.dronePath = null
  sim.dronePathIdx = 1
  sim.droneGoal = null
  sim.phase = 'setup'
  sim.phaseT = 0
  sim.fanT = 1
  sim.canStart = false
  sim.canFlash = false
  sim.lureIdx = 0
  sim.lureBranch = 0
  sim.lureBranchSet = false
  sim.ambushFlash = 0
}

export function updateDroneSim(sim: DroneSim, rawDt: number) {
  const dt = Math.min(0.05, Math.max(0, rawDt))
  sim.time += dt
  sim.phaseT += dt
  sim.ambushFlash = Math.max(0, sim.ambushFlash - dt * 1.6)

  const guard = sim.guards[sim.beat]
  if (sim.phase !== 'fail' && sim.phase !== 'done') updateGuard(sim, guard, dt)
  if (guard.state === 'return') {
    sim.lureIdx = 0
    sim.lureBranch = 0
    sim.lureBranchSet = false
  }

  switch (sim.phase) {
    case 'advance': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      if (sim.teamS >= sim.advanceTo - 0.01) {
        sim.teamS = sim.advanceTo
        sim.team = formationAt(sim.teamS)
        if (sim.finalAdvance) {
          sim.phase = 'finale'
          sim.phaseT = 0
          sim.canFlash = false
        } else {
          sim.phase = 'setup'
          sim.phaseT = 0
          sim.fanT = 0
          sim.canStart = false
          // 过场结束，无人机落回这一段的起飞点
          sim.drone = { ...BEATS[sim.beat].droneStart }
          sim.target = { ...sim.drone }
        }
      }
      break
    }
    case 'setup': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      if (sim.beat === 0 && !sim.started) {
        // 第一段：等玩家读队长的话，按「起飞」
        sim.canStart = true
      } else if (sim.phaseT >= SETUP_T) {
        sim.phase = 'lure'
        sim.phaseT = 0
        sim.canStart = false
        sim.lureIdx = 0
        sim.lureBranch = 0
        sim.lureBranchSet = false
      }
      break
    }
    case 'lure': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      break
    }
    case 'takedown': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      if (sim.phaseT >= TAKEDOWN_T) {
        guard.state = 'down'
        guard.downPos = { ...guard.pos }
        sim.phase = 'clear'
        sim.phaseT = 0
      }
      break
    }
    case 'clear': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      if (sim.phaseT >= CLEAR_T) {
        if (sim.beat < BEATS.length - 1) {
          advanceToBeat(sim, sim.beat + 1)
        } else {
          sim.phase = 'advance'
          sim.phaseT = 0
          sim.advanceTo = FINAL_S
          sim.finalAdvance = true
          sim.fanT = 0
        }
      }
      break
    }
    case 'finale': {
      updateTeam(sim, dt)
      updateDrone(sim, dt)
      // 玩家自己把无人机飞进投放圈；进圈才能投弹
      sim.canFlash = dist(sim.drone, FINAL.drop) < FINAL.drop.r
      if (sim.chatter < 0 && dist(sim.drone, FINAL.drop) < CHATTER_R) sim.chatter = 0
      if (sim.chatter >= 0) sim.chatter += dt
      break
    }
    case 'flash': {
      updateTeam(sim, dt)
      if (sim.phaseT >= FLASH_T) sim.phase = 'done'
      break
    }
    case 'fail': {
      updateTeam(sim, dt)
      if (sim.phaseT >= FAIL_T) resetBeat(sim)
      break
    }
    case 'done':
      break
  }

  updateCamera(sim, dt)
}

/* ---------- 给 UI / 自动通关用的只读信息 ---------- */

export function activeGuard(sim: DroneSim): GuardSim {
  return sim.guards[sim.beat]
}

export function guidePoint(sim: DroneSim): Pt | null {
  // 终局：给玩家指投放圈，进圈后不再给指引（按钮已经亮了）
  if (sim.phase === 'finale') return sim.canFlash ? null : { ...FINAL.drop }
  if (sim.phase !== 'lure') return null
  const g = activeGuard(sim)
  const beat = BEATS[sim.beat]
  if (g.state === 'alert' || g.state === 'chase') {
    if (!sim.lureBranchSet) {
      sim.lureBranch = g.pos.y > sim.drone.y + 20 && beat.lureAlt ? 1 : 0
      sim.lureBranchSet = true
    }
    const route = sim.lureBranch === 1 && beat.lureAlt ? beat.lureAlt : beat.lure
    const last = route.length - 1
    // 保安离当前路点还有 220px 就往下退，别等他贴到脸上
    if (sim.lureIdx < last && dist(g.pos, route[sim.lureIdx]) < 220) sim.lureIdx++
    return { ...route[Math.min(sim.lureIdx, last)] }
  }
  // 还没被发现：去引诱路线的起点等手电扫过来
  return { ...beat.lure[0] }
}

export function beatOf(sim: DroneSim): BeatDef {
  return BEATS[sim.beat]
}

export function guardCount(sim: DroneSim): number {
  return sim.guards.filter((g) => g.state === 'down').length
}
