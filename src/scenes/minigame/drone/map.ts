/**
 * 无人机关卡：一张连续的 750×2800 楼层图。
 *
 * 坐标 y 向下：底部是货运电梯入口，往上依次是服务走廊、服务器机房、档案室、
 * 数据中心。特遣队沿 TEAM_PATH 一路推进，三个 BEAT 只是同一张图上的三个
 * 遭遇区，不是三个独立场景。
 */

export const MAP_W = 750
export const MAP_H = 2800
/** 视口高度 = 舞台 1334 - 顶部 HUD 86 */
export const VIEW_H = 1248
/** 保安寻路网格 */
export const CELL = 20

export interface Pt {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type BlockKind = 'wall' | 'rack' | 'shelf' | 'low'

export interface Block extends Rect {
  kind: BlockKind
  id?: string
}

export interface RoomDef {
  id: string
  name: string
  rect: Rect
  tint: string
}

export interface GuardDef {
  /** 巡逻折线；loop=true 时首尾相接 */
  route: Pt[]
  loop: boolean
  /** 初始在第几个点，朝哪个方向走 */
  startIdx: number
  startDir: 1 | -1
  patrolSpeed: number
  chaseSpeed: number
  /** 手电左右扫的幅度（弧度） */
  sweepHalf: number
  sweepSpeed: number
  /** 到端点停几秒 */
  pause: number
}

export interface BeatDef {
  id: string
  name: string
  /** 特遣队在这一段停下的 TEAM_PATH 下标 */
  stop: number
  /** 四名队员的掩体槽位 */
  cover: Pt[]
  ambush: { x: number; y: number; r: number }
  droneStart: Pt
  guard: GuardDef
  /** 镜头中心允许的范围（世界坐标 top） */
  cam: { min: number; max: number }
  brief: string[]
  hint: string
}

export const ROOMS: RoomDef[] = [
  { id: 'data', name: '数据中心', rect: { x: 40, y: 30, w: 670, h: 730 }, tint: '#0c141c' },
  { id: 'archive', name: '档案室', rect: { x: 80, y: 860, w: 600, h: 540 }, tint: '#0b1219' },
  { id: 'server', name: '服务器机房', rect: { x: 80, y: 1460, w: 610, h: 620 }, tint: '#0a1118' },
  { id: 'corridor', name: '服务走廊', rect: { x: 80, y: 2140, w: 500, h: 340 }, tint: '#0b1118' },
  { id: 'alcove', name: '管道凹位', rect: { x: 600, y: 2300, w: 120, h: 180 }, tint: '#0d151d' },
  { id: 'entry', name: '货运电梯', rect: { x: 90, y: 2520, w: 600, h: 270 }, tint: '#0a1016' },
]

/** 墙体：挡人、挡无人机、挡视线 */
export const WALLS: Block[] = [
  { kind: 'wall', x: 0, y: 0, w: 750, h: 30 },
  { kind: 'wall', x: 0, y: 30, w: 40, h: 730 },
  { kind: 'wall', x: 710, y: 30, w: 40, h: 730 },
  { kind: 'wall', x: 0, y: 760, w: 340, h: 60 },
  { kind: 'wall', x: 410, y: 760, w: 340, h: 60 },
  { kind: 'wall', x: 0, y: 820, w: 80, h: 580 },
  { kind: 'wall', x: 680, y: 820, w: 70, h: 580 },
  { kind: 'wall', x: 0, y: 1400, w: 180, h: 60 },
  { kind: 'wall', x: 250, y: 1400, w: 500, h: 60 },
  { kind: 'wall', x: 0, y: 1460, w: 80, h: 620 },
  { kind: 'wall', x: 690, y: 1460, w: 60, h: 620 },
  { kind: 'wall', x: 0, y: 2080, w: 560, h: 60 },
  { kind: 'wall', x: 630, y: 2080, w: 120, h: 60 },
  { kind: 'wall', x: 0, y: 2140, w: 80, h: 340 },
  { kind: 'wall', x: 580, y: 2140, w: 20, h: 160 },
  { kind: 'wall', x: 580, y: 2280, w: 170, h: 20 },
  { kind: 'wall', x: 580, y: 2300, w: 20, h: 20 },
  { kind: 'wall', x: 580, y: 2380, w: 20, h: 100 },
  { kind: 'wall', x: 720, y: 2300, w: 30, h: 180 },
  { kind: 'wall', x: 0, y: 2480, w: 140, h: 40 },
  { kind: 'wall', x: 210, y: 2480, w: 370, h: 40 },
  { kind: 'wall', x: 580, y: 2480, w: 170, h: 40 },
  { kind: 'wall', x: 0, y: 2520, w: 90, h: 270 },
  { kind: 'wall', x: 690, y: 2520, w: 60, h: 270 },
  { kind: 'wall', x: 0, y: 2790, w: 750, h: 10 },
]

/** 高机柜 / 书架：挡人、挡无人机、挡视线 */
export const TALL: Block[] = [
  // 服务器机房四组机柜，中间留主通道和横巷
  { kind: 'rack', x: 140, y: 1520, w: 170, h: 160, id: 'nw' },
  { kind: 'rack', x: 390, y: 1520, w: 160, h: 160, id: 'ne' },
  { kind: 'rack', x: 140, y: 1820, w: 170, h: 160, id: 'sw' },
  { kind: 'rack', x: 390, y: 1820, w: 160, h: 160, id: 'se' },
  // 机房东侧的服务隔断，中间开口
  { kind: 'rack', x: 570, y: 1680, w: 20, h: 80, id: 'part-n' },
  { kind: 'rack', x: 570, y: 1800, w: 20, h: 60, id: 'part-s' },
  // 档案室书架
  { kind: 'shelf', x: 110, y: 900, w: 130, h: 440, id: 'west' },
  { kind: 'shelf', x: 300, y: 900, w: 130, h: 180, id: 'cn' },
  { kind: 'shelf', x: 300, y: 1160, w: 130, h: 180, id: 'cs' },
  { kind: 'shelf', x: 490, y: 900, w: 130, h: 180, id: 'en' },
  { kind: 'shelf', x: 490, y: 1160, w: 130, h: 180, id: 'es' },
]

/** 矮障碍：挡保安，不挡无人机，也不挡视线 */
export const LOW: Block[] = [
  { kind: 'low', x: 300, y: 2360, w: 120, h: 34, id: 'pipe-a' },
  { kind: 'low', x: 470, y: 2180, w: 62, h: 48, id: 'crate-a' },
  { kind: 'low', x: 520, y: 2000, w: 70, h: 40, id: 'crate-b' },
]

export const BLOCKS: Block[] = [...WALLS, ...TALL, ...LOW]

/** 特遣队推进折线 */
export const TEAM_PATH: Pt[] = [
  { x: 160, y: 2680 },
  { x: 160, y: 2520 },
  { x: 160, y: 2460 },
  { x: 560, y: 2460 },
  { x: 560, y: 2360 },
  { x: 620, y: 2360 },
  { x: 650, y: 2460 },
  { x: 620, y: 2360 },
  { x: 560, y: 2360 },
  { x: 560, y: 2300 },
  { x: 570, y: 2160 },
  { x: 570, y: 2100 },
  { x: 630, y: 2040 },
  { x: 640, y: 1980 },
  { x: 630, y: 1900 },
  { x: 630, y: 1788 },
  { x: 540, y: 1752 },
  { x: 400, y: 1740 },
  { x: 110, y: 1740 },
  { x: 110, y: 1500 },
  { x: 215, y: 1460 },
  { x: 215, y: 1430 },
  { x: 215, y: 1360 },
  { x: 400, y: 1360 },
  { x: 650, y: 1360 },
  { x: 660, y: 1250 },
  { x: 630, y: 1200 },
  { x: 660, y: 1160 },
  { x: 660, y: 1080 },
  { x: 660, y: 950 },
  { x: 660, y: 880 },
  { x: 560, y: 860 },
  { x: 420, y: 860 },
  { x: 375, y: 840 },
]

export const BEATS: BeatDef[] = [
  {
    id: 'corridor',
    name: 'B1 · 服务走廊',
    stop: 6,
    cover: [
      { x: 620, y: 2450 },
      { x: 665, y: 2470 },
      { x: 700, y: 2430 },
      { x: 700, y: 2462 },
    ],
    ambush: { x: 630, y: 2400, r: 85 },
    droneStart: { x: 640, y: 2360 },
    guard: {
      route: [
        { x: 220, y: 2260 },
        { x: 560, y: 2260 },
      ],
      loop: false,
      startIdx: 1,
      startDir: -1,
      patrolSpeed: 50,
      chaseSpeed: 116,
      sweepHalf: 0.52,
      sweepSpeed: 1.5,
      pause: 1.1,
    },
    cam: { min: 1180, max: 1552 },
    brief: [
      '队长：前面拐角有一个。',
      '队长：那个凹位，我们在那儿等他。',
      '飞手，用无人机把他引过来。',
    ],
    hint: '点地图移动无人机；被手电照到，保安会追过来',
  },
  {
    id: 'server',
    name: 'B1 · 服务器机房',
    stop: 14,
    cover: [
      { x: 640, y: 1900 },
      { x: 665, y: 1910 },
      { x: 620, y: 1930 },
      { x: 670, y: 1880 },
    ],
    ambush: { x: 595, y: 1790, r: 85 },
    droneStart: { x: 630, y: 1815 },
    guard: {
      route: [
        { x: 350, y: 1520 },
        { x: 350, y: 2020 },
      ],
      loop: false,
      startIdx: 1,
      startDir: -1,
      patrolSpeed: 56,
      chaseSpeed: 120,
      sweepHalf: 0.5,
      sweepSpeed: 1.55,
      pause: 1,
    },
    cam: { min: 900, max: 1400 },
    brief: [
      '队长：机房主通道一个，机柜挡着视线。',
      '队长：绕到柜角，把他带进横巷。',
    ],
    hint: '机柜挡视线，也挡保安的路',
  },
  {
    id: 'archive',
    name: 'B1 · 档案室',
    stop: 26,
    cover: [
      { x: 620, y: 1200 },
      { x: 650, y: 1220 },
      { x: 600, y: 1230 },
      { x: 660, y: 1180 },
    ],
    ambush: { x: 590, y: 1140, r: 85 },
    droneStart: { x: 610, y: 1120 },
    guard: {
      route: [
        { x: 270, y: 1120 },
        { x: 460, y: 1120 },
      ],
      loop: false,
      startIdx: 0,
      startDir: 1,
      patrolSpeed: 58,
      chaseSpeed: 120,
      sweepHalf: 0.6,
      sweepSpeed: 1.65,
      pause: 0.9,
    },
    cam: { min: 350, max: 700 },
    brief: [
      '队长：档案室环形巡逻，书架挡视线。',
      '队长：等他走到近侧，再把他带进中间路口。',
    ],
    hint: '出圈 3.5 秒他会放弃；别让他靠太近',
  },
]

/** 终局：数据中心长桌与吊灯 */
export const FINAL = {
  stop: TEAM_PATH.length - 1,
  table: { x: 220, y: 330, w: 310, h: 120 },
  light: { x: 375, y: 250 },
  cam: { min: 0, max: 0 },
}

/** 数据中心里的人形剪影（开会的人 + 莉娜） */
export const MEETING: Pt[] = [
  { x: 270, y: 300 },
  { x: 325, y: 286 },
  { x: 380, y: 300 },
  { x: 435, y: 286 },
  { x: 490, y: 300 },
  { x: 380, y: 470 },
  { x: 470, y: 466 },
]

export function inRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad
}

/** 线段与矩形是否相交（用于视线和路径校验） */
export function segmentHitsRect(a: Pt, b: Pt, r: Rect): boolean {
  const minX = Math.min(a.x, b.x)
  const maxX = Math.max(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxY = Math.max(a.y, b.y)
  if (maxX < r.x || minX > r.x + r.w || maxY < r.y || minY > r.y + r.h) return false

  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx === 0 && dy === 0) return inRect(a.x, a.y, r)

  let t0 = 0
  let t1 = 1
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0
    const t = q / p
    if (p < 0) {
      if (t > t1) return false
      if (t > t0) t0 = t
    } else {
      if (t < t0) return false
      if (t < t1) t1 = t
    }
    return true
  }
  return (
    clip(-dx, a.x - r.x) &&
    clip(dx, r.x + r.w - a.x) &&
    clip(-dy, a.y - r.y) &&
    clip(dy, r.y + r.h - a.y)
  )
}

/** 视线：被墙 / 高机柜 / 书架挡住 */
export function sightBlocked(a: Pt, b: Pt): boolean {
  return [...WALLS, ...TALL].some((r) => segmentHitsRect(a, b, r))
}

/** 保安能不能走：所有障碍都挡 */
export function guardBlocked(x: number, y: number): boolean {
  return BLOCKS.some((r) => inRect(x, y, r))
}

/** 无人机能不能走：矮障碍可以飞越 */
export function droneBlocked(x: number, y: number): boolean {
  return [...WALLS, ...TALL].some((r) => inRect(x, y, r))
}
