import type { MapDef, Rect } from './types'

export function inRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h
}

export function isSolid(map: MapDef, cx: number, cy: number, openWalls: Set<string>): boolean {
  if (cx < 0 || cy < 0 || cx >= map.cols || cy >= map.rows) return true
  if (map.phantom && !openWalls.has(map.phantom.id) && inRect(cx, cy, map.phantom.rect)) return true
  for (const r of map.solid) if (inRect(cx, cy, r)) return true
  if (map.invisible) {
    for (const r of map.invisible) if (inRect(cx, cy, r)) return true
  }
  return false
}

interface Node {
  x: number
  y: number
  g: number
  f: number
  parent: Node | null
}

/** 四方向 A*，返回格坐标路径（含起点） */
export function findPath(
  map: MapDef,
  start: { x: number; y: number },
  goal: { x: number; y: number },
  openWalls: Set<string>,
): { x: number; y: number }[] | null {
  const sx = Math.floor(start.x)
  const sy = Math.floor(start.y)
  const gx = Math.floor(goal.x)
  const gy = Math.floor(goal.y)
  if (isSolid(map, gx, gy, openWalls)) return null
  if (sx === gx && sy === gy) return [{ x: sx, y: sy }]

  const open: Node[] = []
  const seen = new Map<string, number>()
  const key = (x: number, y: number) => `${x},${y}`
  const h = (x: number, y: number) => Math.abs(x - gx) + Math.abs(y - gy)

  open.push({ x: sx, y: sy, g: 0, f: h(sx, sy), parent: null })
  seen.set(key(sx, sy), 0)

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]

  while (open.length) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i
    const cur = open.splice(bi, 1)[0]

    if (cur.x === gx && cur.y === gy) {
      const path: { x: number; y: number }[] = []
      let n: Node | null = cur
      while (n) {
        path.push({ x: n.x, y: n.y })
        n = n.parent
      }
      return path.reverse()
    }

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      if (isSolid(map, nx, ny, openWalls)) continue
      const ng = cur.g + 1
      const k = key(nx, ny)
      const prev = seen.get(k)
      if (prev !== undefined && prev <= ng) continue
      seen.set(k, ng)
      open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny), parent: cur })
    }
  }
  return null
}

/** 找离目标最近的可走格 */
export function nearestWalkable(
  map: MapDef,
  goal: { x: number; y: number },
  openWalls: Set<string>,
  radius = 3,
): { x: number; y: number } | null {
  const gx = Math.floor(goal.x)
  const gy = Math.floor(goal.y)
  let best: { x: number; y: number; d: number } | null = null
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = gx + dx
      const y = gy + dy
      if (isSolid(map, x, y, openWalls)) continue
      const d = dx * dx + dy * dy
      if (!best || d < best.d) best = { x, y, d }
    }
  }
  return best ? { x: best.x, y: best.y } : null
}
