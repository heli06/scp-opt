import { describe, expect, it } from 'vitest'
import {
  BEATS,
  BLOCKS,
  FINAL,
  MAP_H,
  MAP_W,
  PROPS,
  TALL,
  TEAM_PATH,
  VIEW_H,
  VIEW_W,
  WALLS,
  droneBlocked,
  guardBlocked,
  inRect,
  sightBlocked,
} from '../src/scenes/minigame/drone/map'

type P = { x: number; y: number }
type R = { x: number; y: number; w: number; h: number }

/** 保安路线：环形巡逻要补上收尾那一段 */
function guardLine(beat: (typeof BEATS)[number]): P[] {
  const pts = [...beat.guard.route]
  if (beat.guard.loop) pts.push(pts[0])
  return pts
}

function walkPath(from: number, to: number, step = 10): P[] {
  const out: P[] = [{ ...TEAM_PATH[from] }]
  for (let i = from; i < to; i++) {
    const a = TEAM_PATH[i]
    const b = TEAM_PATH[i + 1]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(1, Math.ceil(d / step))
    for (let k = 1; k <= n; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
    }
  }
  return out
}

function sampleRoute(route: P[], step = 20, closed = false) {
  const src = closed ? [...route, route[0]] : route
  const out: P[] = [{ ...src[0] }]
  for (let i = 0; i < src.length - 1; i++) {
    const a = src[i]
    const b = src[i + 1]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(1, Math.ceil(d / step))
    for (let k = 1; k <= n; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
    }
  }
  return out
}

function distToSegment(p: P, a: P, b: P) {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t))
}

function distToRect(p: P, r: R) {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w))
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h))
  return Math.hypot(dx, dy)
}

function nearestOnLine(p: P, line: P[]) {
  let best = Infinity
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distToSegment(p, line[i], line[i + 1]))
  return best
}

function pathSegments() {
  const out: { a: P; b: P; i: number }[] = []
  for (let i = 0; i < TEAM_PATH.length - 1; i++) out.push({ a: TEAM_PATH[i], b: TEAM_PATH[i + 1], i })
  return out
}

function routeLength(route: P[]) {
  let n = 0
  for (let i = 0; i < route.length - 1; i++) n += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].y - route[i].y)
  return n
}

describe('无人机大地图', () => {
  it('特遣队路径不穿任何墙/机柜/书架/矮障碍', () => {
    const bad: string[] = []
    for (const { a, b, i } of pathSegments()) {
      for (const r of BLOCKS) {
        const minX = Math.min(a.x, b.x)
        const maxX = Math.max(a.x, b.x)
        const minY = Math.min(a.y, b.y)
        const maxY = Math.max(a.y, b.y)
        if (maxX < r.x || minX > r.x + r.w || maxY < r.y || minY > r.y + r.h) continue
        // 只检查真正穿过矩形内部的段；擦边交给可视化检查
        const t = 0.5
        const mx = a.x + (b.x - a.x) * t
        const my = a.y + (b.y - a.y) * t
        if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) {
          bad.push(`段 ${i} (${a.x},${a.y})→(${b.x},${b.y}) 撞到 ${r.kind}${r.id ? ':' + r.id : ''}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('每段队伍在上一个停点之后、本段掩体之前就停下，不提前贴近保安巡逻线', () => {
    const bad: string[] = []
    for (let bi = 0; bi < BEATS.length; bi++) {
      const beat = BEATS[bi]
      const from = bi === 0 ? 0 : BEATS[bi - 1].stop
      const line = guardLine(beat)
      for (const p of walkPath(from, beat.stop)) {
        const d = nearestOnLine(p, line)
        if (d < 120) {
          bad.push(`${beat.id} 队伍在 (${p.x.toFixed(0)},${p.y.toFixed(0)}) 离巡逻线只有 ${d.toFixed(0)}px`)
          break
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('每个掩体槽位都不在保安的巡逻光锥里', () => {
    const bad: string[] = []
    const HALF = 0.46
    for (const beat of BEATS) {
      const samples = sampleRoute(beat.guard.route, 20, beat.guard.loop)
      for (let i = 0; i < beat.cover.length; i++) {
        const c = beat.cover[i]
        const exposed = samples.filter((g, k) => {
          const next = samples[Math.min(samples.length - 1, k + 1)]
          const prev = samples[Math.max(0, k - 1)]
          const base = Math.atan2(next.y - prev.y, next.x - prev.x)
          for (let s = -1; s <= 1; s += 0.25) {
            const face = base + beat.guard.sweepHalf * s
            const d = Math.hypot(c.x - g.x, c.y - g.y)
            if (d > 250) continue
            let diff = Math.abs(Math.atan2(c.y - g.y, c.x - g.x) - face) % (Math.PI * 2)
            if (diff > Math.PI) diff = Math.PI * 2 - diff
            if (diff < HALF && !sightBlocked(g, c)) return true
          }
          return false
        })
        if (exposed.length) bad.push(`${beat.id} 槽位 ${i} 暴露 ${exposed.length}/${samples.length}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('伏击点离巡逻线 295–480px，最后一段引诱路线视线通畅', () => {
    // 保安是循着 lastSeen 追过来的：伏击点要足够远（他看不见、队伍也不算提前贴上去），
    // 但最后一段必须在他视线里，否则他会停在失去目标的地方。
    const bad: string[] = []
    for (const beat of BEATS) {
      const samples = sampleRoute(beat.guard.route, 20, beat.guard.loop)
      let nd = Infinity
      for (const g of samples) nd = Math.min(nd, Math.hypot(g.x - beat.ambush.x, g.y - beat.ambush.y))
      if (nd < 295) bad.push(`${beat.id} 伏击点离巡逻线只有 ${nd.toFixed(0)}px`)
      if (nd > 480) bad.push(`${beat.id} 伏击点离巡逻线 ${nd.toFixed(0)}px，追回来太远`)
      const tail = beat.lure[beat.lure.length - 2]
      if (sightBlocked(tail, beat.ambush)) bad.push(`${beat.id} 最后一段引诱路线被挡住，保安会追丢`)
    }
    expect(bad).toEqual([])
  })

  it('预期引诱路线够长、可飞、终点是伏击点', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const len = routeLength(beat.lure)
      if (len < 220) bad.push(`${beat.id} 引诱路线只有 ${len.toFixed(0)}px`)
      const end = beat.lure[beat.lure.length - 1]
      if (Math.hypot(end.x - beat.ambush.x, end.y - beat.ambush.y) > 40) bad.push(`${beat.id} 路线终点不在伏击点`)
      for (let i = 0; i < beat.lure.length - 1; i++) {
        const a = beat.lure[i]
        const b = beat.lure[i + 1]
        for (let k = 0; k <= 10; k++) {
          const x = a.x + ((b.x - a.x) * k) / 10
          const y = a.y + ((b.y - a.y) * k) / 10
          if (droneBlocked(x, y)) {
            bad.push(`${beat.id} 路线第 ${i} 段撞到障碍 (${x.toFixed(0)},${y.toFixed(0)})`)
            break
          }
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('掩体旁有装饰遮挡，压在保安来向上，且不占掩体槽位', () => {
    const bad: string[] = []
    for (let bi = 0; bi < BEATS.length; bi++) {
      const beat = BEATS[bi]
      const props = PROPS.filter((p) => p.beat === bi)
      if (!props.length) {
        bad.push(`${beat.id} 掩体旁没有装饰遮挡`)
        continue
      }
      // 至少一件要骑在「伏击点 → 巡逻线最近点」的连线上
      const samples = sampleRoute(beat.guard.route, 20, beat.guard.loop)
      let nearest = samples[0]
      let nd = Infinity
      for (const g of samples) {
        const d = Math.hypot(g.x - beat.ambush.x, g.y - beat.ambush.y)
        if (d < nd) {
          nd = d
          nearest = g
        }
      }
      if (!props.some((p) => Math.hypot(p.x + p.w / 2 - beat.ambush.x, p.y + p.h / 2 - beat.ambush.y) < 190)) {
        bad.push(`${beat.id} 没有一件装饰贴着掩体`)
      }
      const onGuardSide = props.some((p) => {
        const cx = p.x + p.w / 2
        const cy = p.y + p.h / 2
        return Math.hypot(cx - nearest.x, cy - nearest.y) < nd
      })
      if (!onGuardSide) bad.push(`${beat.id} 装饰没挡在保安这一侧`)
      const from = bi === 0 ? 0 : BEATS[bi - 1].stop
      const approach = walkPath(from, beat.stop)
      for (const p of props) {
        for (const c of beat.cover) {
          if (inRect(c.x, c.y, p)) bad.push(`${beat.id} 装饰 ${p.id} 压住了掩体槽位`)
        }
        if (inRect(beat.ambush.x, beat.ambush.y, p)) bad.push(`${beat.id} 装饰 ${p.id} 压住了伏击点`)
        for (const r of [...TALL, ...WALLS]) {
          if (p.x < r.x + r.w && r.x < p.x + p.w && p.y < r.y + r.h && r.y < p.y + p.h) {
            bad.push(`${beat.id} 装饰 ${p.id} 穿进了 ${r.kind}${r.id ? ':' + r.id : ''}`)
          }
        }
        for (const q of approach) {
          if (inRect(q.x, q.y, p)) {
            bad.push(`${beat.id} 装饰 ${p.id} 压在队伍推进路线上`)
            break
          }
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('保安路线全程在高障碍之间：离柜子/书架至少 35px，不压任何障碍', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      for (const p of sampleRoute(beat.guard.route, 20, beat.guard.loop)) {
        if (guardBlocked(p.x, p.y)) bad.push(`${beat.id} 保安路线压在障碍上 (${p.x.toFixed(0)},${p.y.toFixed(0)})`)
        for (const r of TALL) {
          const d = distToRect(p, r)
          if (d < 35) {
            bad.push(`${beat.id} 保安路线离 ${r.kind}${r.id ? ':' + r.id : ''} 只有 ${d.toFixed(0)}px`)
          }
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('镜头可视带内能同时看到队员、伏击点、无人机起点和保安路线', () => {
    const bad: string[] = []
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
    for (const beat of BEATS) {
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
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      if (maxX - minX > VIEW_W) bad.push(`${beat.id} x 方向装不下`)
      if (maxY - minY > VIEW_H) bad.push(`${beat.id} y 方向装不下`)
      const tx = clamp((minX + maxX) / 2 - VIEW_W / 2, beat.cam.xMin, beat.cam.xMax)
      const ty = clamp((minY + maxY) / 2 - VIEW_H / 2, beat.cam.yMin, beat.cam.yMax)
      if (minX < tx || maxX > tx + VIEW_W) bad.push(`${beat.id} x 方向出画`)
      if (minY < ty || maxY > ty + VIEW_H) bad.push(`${beat.id} y 方向出画`)
    }
    expect(bad).toEqual([])
  })

  it('无人机起点在初始巡逻位置看不见', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const g = beat.guard.route[beat.guard.startIdx]
      const d = beat.droneStart
      const near = Math.hypot(g.x - d.x, g.y - d.y)
      if (near < 250 && !sightBlocked(g, d)) bad.push(`${beat.id} 起点暴露`)
    }
    expect(bad).toEqual([])
  })

  it('终局镜头能同时看到队伍停点和吊灯', () => {
    const team = TEAM_PATH[FINAL.stop]
    const cam = FINAL.cam
    expect(team.x).toBeGreaterThanOrEqual(cam.xMin)
    expect(team.x).toBeLessThanOrEqual(cam.xMin + VIEW_W)
    expect(team.y).toBeGreaterThanOrEqual(cam.yMin)
    expect(team.y).toBeLessThanOrEqual(cam.yMin + VIEW_H)
    expect(FINAL.light.y).toBeGreaterThanOrEqual(cam.yMin)
    expect(FINAL.light.y).toBeLessThanOrEqual(cam.yMin + VIEW_H)
  })

  it('地图尺寸与固定坐标一致', () => {
    expect(MAP_W).toBe(1500)
    expect(MAP_H).toBe(2600)
    expect(VIEW_W).toBe(750)
    expect(VIEW_H).toBe(1248)
    expect(droneBlocked(0, 0)).toBe(true)
  })
})
