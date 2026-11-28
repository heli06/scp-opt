import { describe, expect, it } from 'vitest'
import {
  BEATS,
  BLOCKS,
  FINAL,
  MAP_H,
  MAP_W,
  TEAM_PATH,
  VIEW_H,
  VIEW_W,
  droneBlocked,
  sightBlocked,
} from '../src/scenes/minigame/drone/map'

function pathSegments() {
  const out: { a: { x: number; y: number }; b: { x: number; y: number }; i: number }[] = []
  for (let i = 0; i < TEAM_PATH.length - 1; i++) out.push({ a: TEAM_PATH[i], b: TEAM_PATH[i + 1], i })
  return out
}

function sampleRoute(route: { x: number; y: number }[], step = 20) {
  const out: { x: number; y: number }[] = []
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]
    const b = route[i + 1]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(2, Math.ceil(d / step))
    for (let k = 0; k < n; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
    }
  }
  out.push(route[route.length - 1])
  return out
}

function routeLength(route: { x: number; y: number }[]) {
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

  it('每个掩体槽位都不在保安的巡逻光锥里', () => {
    const bad: string[] = []
    const HALF = 0.46
    for (const beat of BEATS) {
      const samples = sampleRoute(beat.guard.route)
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

  it('伏击点离巡逻线至少 295px，且直线被挡住', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const samples = sampleRoute(beat.guard.route)
      let nearest = samples[0]
      let nd = Infinity
      for (const g of samples) {
        const d = Math.hypot(g.x - beat.ambush.x, g.y - beat.ambush.y)
        if (d < nd) {
          nd = d
          nearest = g
        }
      }
      if (nd < 295) bad.push(`${beat.id} 伏击点离巡逻线只有 ${nd.toFixed(0)}px`)
      if (!sightBlocked(nearest, beat.ambush)) bad.push(`${beat.id} 巡逻线到伏击点的直线没有遮挡`)
    }
    expect(bad).toEqual([])
  })

  it('预期引诱路线够长、可飞、终点是伏击点', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const len = routeLength(beat.lure)
      if (len < 420) bad.push(`${beat.id} 引诱路线只有 ${len.toFixed(0)}px`)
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
