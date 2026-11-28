import { describe, expect, it } from 'vitest'
import {
  BEATS,
  BLOCKS,
  FINAL,
  MAP_H,
  TEAM_PATH,
  VIEW_H,
  droneBlocked,
  inRect,
  segmentHitsRect,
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

describe('无人机大地图', () => {
  it('特遣队路径不穿任何墙/机柜/书架/矮障碍', () => {
    const bad: string[] = []
    for (const { a, b, i } of pathSegments()) {
      for (const r of BLOCKS) {
        if (segmentHitsRect(a, b, r)) bad.push(`段 ${i} (${a.x},${a.y})→(${b.x},${b.y}) 撞到 ${r.kind}${r.id ? ':' + r.id : ''}`)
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

  it('伏击点离巡逻线不超过耐心半径', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const samples = sampleRoute(beat.guard.route)
      const near = Math.min(...samples.map((g) => Math.hypot(g.x - beat.ambush.x, g.y - beat.ambush.y)))
      if (near > 250) bad.push(`${beat.id} 伏击点离巡逻线 ${near.toFixed(0)}px`)
    }
    expect(bad).toEqual([])
  })

  it('镜头可视带内能同时看到队员、伏击点和保安路线', () => {
    const bad: string[] = []
    for (const beat of BEATS) {
      const mid = (beat.cam.min + beat.cam.max) / 2
      const ys = [
        ...beat.cover.map((p) => p.y),
        beat.ambush.y,
        beat.droneStart.y,
        ...beat.guard.route.map((p) => p.y),
      ]
      const top = Math.min(...ys)
      const bottom = Math.max(...ys)
      if (top < mid || bottom > mid + VIEW_H) bad.push(`${beat.id} 视野 ${top}..${bottom}，镜头 ${mid}..${mid + VIEW_H}`)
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
    expect(team.y).toBeLessThanOrEqual(FINAL.cam.min + VIEW_H)
    expect(FINAL.light.y).toBeGreaterThanOrEqual(FINAL.cam.min)
    expect(FINAL.table.y + FINAL.table.h).toBeLessThanOrEqual(FINAL.cam.min + VIEW_H)
  })

  it('地图尺寸与固定坐标一致', () => {
    expect(MAP_H).toBe(2800)
    expect(TEAM_PATH[FINAL.stop].y).toBeGreaterThan(0)
    expect(droneBlocked(0, 0)).toBe(true)
    expect(inRect(375, 250, { x: 220, y: 330, w: 310, h: 120 })).toBe(false)
  })
})
