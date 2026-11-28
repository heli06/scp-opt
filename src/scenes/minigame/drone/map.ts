/**
 * 无人机关卡：一张 1500×2600 的连续楼层图。
 *
 * 底部左侧是货运电梯，往东是服务走廊和第一段伏击点；上面右侧是服务器机房，
 * 左侧是档案室，顶部中间是数据中心。三个 BEAT 是同一张图上的三个遭遇区。
 */

export const MAP_W = 1500
export const MAP_H = 2600
/** 视口 = 舞台 750 宽 ×（1334 - 86 HUD） */
export const VIEW_W = 750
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
  route: Pt[]
  loop: boolean
  startIdx: number
  startDir: 1 | -1
  patrolSpeed: number
  chaseSpeed: number
  sweepHalf: number
  sweepSpeed: number
  pause: number
}

export interface BeatDef {
  id: string
  name: string
  stop: number
  cover: Pt[]
  ambush: { x: number; y: number; r: number }
  droneStart: Pt
  guard: GuardDef
  /** 镜头左上角允许的范围 */
  cam: { xMin: number; xMax: number; yMin: number; yMax: number }
  /** 预期引诱路线，只给自动测试和调参用 */
  lure: Pt[]
  /** 保安从另一边逼近时走的备选路线 */
  lureAlt?: Pt[]
  brief: string[]
  hint: string
}

export const ROOMS: RoomDef[] = [
  { id: 'data', name: '数据中心', rect: { x: 480, y: 40, w: 700, h: 660 }, tint: '#0c141c' },
  { id: 'archive', name: '档案室', rect: { x: 80, y: 900, w: 600, h: 800 }, tint: '#0b1219' },
  { id: 'server', name: '服务器机房', rect: { x: 780, y: 1160, w: 660, h: 700 }, tint: '#0a1118' },
  { id: 'corridor', name: '服务走廊', rect: { x: 80, y: 1960, w: 1020, h: 320 }, tint: '#0b1118' },
  { id: 'service', name: '管道服务间', rect: { x: 1100, y: 1960, w: 320, h: 320 }, tint: '#0d151d' },
  { id: 'entry', name: '货运电梯', rect: { x: 80, y: 2300, w: 300, h: 260 }, tint: '#0a1016' },
  { id: 'vestibule', name: '过道', rect: { x: 380, y: 760, w: 340, h: 120 }, tint: '#0b1219' },
]

/** 墙体：挡人、挡无人机、挡视线 */
export const WALLS: Block[] = [
  { kind: 'wall', x: 0, y: 0, w: 1500, h: 20 },
  { kind: 'wall', x: 0, y: 0, w: 20, h: 2600 },
  { kind: 'wall', x: 1480, y: 0, w: 20, h: 2600 },
  { kind: 'wall', x: 0, y: 2580, w: 1500, h: 20 },

  // 数据中心
  { kind: 'wall', x: 460, y: 20, w: 20, h: 700 },
  { kind: 'wall', x: 1180, y: 20, w: 20, h: 700 },
  { kind: 'wall', x: 480, y: 20, w: 700, h: 20 },
  { kind: 'wall', x: 460, y: 700, w: 100, h: 60 },
  { kind: 'wall', x: 640, y: 700, w: 540, h: 60 },

  // 过道与档案室顶
  { kind: 'wall', x: 360, y: 760, w: 20, h: 140 },
  { kind: 'wall', x: 720, y: 760, w: 20, h: 140 },
  { kind: 'wall', x: 80, y: 880, w: 300, h: 20 },
  { kind: 'wall', x: 460, y: 880, w: 220, h: 20 },
  { kind: 'wall', x: 680, y: 880, w: 40, h: 20 },

  // 档案室
  { kind: 'wall', x: 60, y: 880, w: 20, h: 840 },
  { kind: 'wall', x: 680, y: 880, w: 20, h: 370 },
  { kind: 'wall', x: 680, y: 1330, w: 20, h: 390 },
  { kind: 'wall', x: 60, y: 1700, w: 640, h: 20 },

  // 档案室 ↔ 机房之间的过道
  { kind: 'wall', x: 760, y: 1140, w: 20, h: 110 },
  { kind: 'wall', x: 760, y: 1330, w: 20, h: 530 },

  // 服务器机房
  { kind: 'wall', x: 760, y: 1140, w: 700, h: 20 },
  { kind: 'wall', x: 1440, y: 1140, w: 20, h: 720 },
  { kind: 'wall', x: 760, y: 1860, w: 440, h: 100 },
  { kind: 'wall', x: 1280, y: 1860, w: 180, h: 100 },

  // 管道服务间
  { kind: 'wall', x: 1100, y: 1960, w: 20, h: 220 },
  { kind: 'wall', x: 1100, y: 2240, w: 20, h: 40 },
  { kind: 'wall', x: 1420, y: 1960, w: 20, h: 320 },
  { kind: 'wall', x: 1100, y: 1940, w: 100, h: 20 },
  { kind: 'wall', x: 1280, y: 1940, w: 160, h: 20 },
  { kind: 'wall', x: 1100, y: 2280, w: 320, h: 20 },
  { kind: 'wall', x: 1120, y: 2100, w: 180, h: 20 },
  { kind: 'wall', x: 1360, y: 2100, w: 60, h: 20 },

  // 服务走廊
  { kind: 'wall', x: 60, y: 1940, w: 20, h: 380 },
  { kind: 'wall', x: 60, y: 1940, w: 1040, h: 20 },
  { kind: 'wall', x: 60, y: 2280, w: 120, h: 20 },
  { kind: 'wall', x: 260, y: 2280, w: 840, h: 20 },

  // 货运电梯
  { kind: 'wall', x: 60, y: 2300, w: 20, h: 260 },
  { kind: 'wall', x: 380, y: 2300, w: 20, h: 260 },
  { kind: 'wall', x: 60, y: 2300, w: 120, h: 20 },
  { kind: 'wall', x: 260, y: 2300, w: 120, h: 20 },
  { kind: 'wall', x: 60, y: 2560, w: 340, h: 20 },
]

/** 高机柜 / 书架：挡人、挡无人机、挡视线 */
export const TALL: Block[] = [
  // 走廊中段的管道柱，逼无人机绕行
  { kind: 'wall', x: 700, y: 2120, w: 90, h: 80, id: 'pillar' },

  // 服务器机房：北排、南排，以及西侧通道的阻挡
  { kind: 'rack', x: 860, y: 1240, w: 180, h: 160, id: 'n1' },
  { kind: 'rack', x: 1080, y: 1240, w: 180, h: 160, id: 'n2' },
  { kind: 'rack', x: 1300, y: 1240, w: 140, h: 160, id: 'n3' },
  { kind: 'rack', x: 860, y: 1600, w: 180, h: 180, id: 's1' },
  { kind: 'rack', x: 1080, y: 1600, w: 180, h: 180, id: 's2' },
  { kind: 'rack', x: 1300, y: 1600, w: 140, h: 180, id: 's3' },
  { kind: 'rack', x: 820, y: 1340, w: 80, h: 60, id: 'westblock' },

  // 档案室：两块长书架，中央书架同时挡住巡逻线到伏击点的直线
  { kind: 'shelf', x: 300, y: 1000, w: 170, h: 600, id: 'central' },
  { kind: 'shelf', x: 520, y: 1000, w: 120, h: 600, id: 'east' },
]

/** 矮障碍：挡保安，不挡无人机，也不挡视线 */
export const LOW: Block[] = [
  { kind: 'low', x: 220, y: 2140, w: 60, h: 40, id: 'crate-a' },
  { kind: 'low', x: 940, y: 2180, w: 60, h: 40, id: 'crate-b' },
  { kind: 'low', x: 500, y: 1200, w: 50, h: 40, id: 'crate-c' },
]

export const BLOCKS: Block[] = [...WALLS, ...TALL, ...LOW]

/** 特遣队推进折线 */
export const TEAM_PATH: Pt[] = [
  { x: 200, y: 2460 },
  { x: 200, y: 2300 },
  { x: 200, y: 2220 },
  { x: 1080, y: 2220 },
  { x: 1110, y: 2210 },
  { x: 1200, y: 2180 },
  { x: 1320, y: 2130 },
  { x: 1310, y: 2040 },
  { x: 1280, y: 2000 },
  { x: 1240, y: 1960 },
  { x: 1240, y: 1900 },
  { x: 1240, y: 1860 },
  { x: 1240, y: 1820 },
  { x: 1280, y: 1820 },
  { x: 820, y: 1820 },
  { x: 800, y: 1740 },
  { x: 800, y: 1600 },
  { x: 800, y: 1240 },
  { x: 840, y: 1200 },
  { x: 800, y: 1200 },
  { x: 760, y: 1260 },
  { x: 660, y: 1300 },
  { x: 660, y: 1450 },
  { x: 660, y: 1620 },
  { x: 500, y: 1650 },
  { x: 300, y: 1650 },
  { x: 220, y: 1500 },
  { x: 180, y: 1300 },
  { x: 180, y: 1150 },
  { x: 250, y: 980 },
  { x: 400, y: 880 },
  { x: 500, y: 800 },
  { x: 580, y: 740 },
  { x: 600, y: 720 },
]

const CORRIDOR_LURE: Pt[] = [
  { x: 1060, y: 2140 },
  { x: 1110, y: 2200 },
  { x: 1200, y: 2190 },
  { x: 1320, y: 2160 },
  { x: 1340, y: 2120 },
  { x: 1340, y: 2040 },
  { x: 1310, y: 2010 },
]

const SERVER_LURE: Pt[] = [
  { x: 1150, y: 1560 },
  { x: 1050, y: 1560 },
  { x: 900, y: 1560 },
  { x: 800, y: 1500 },
  { x: 800, y: 1380 },
  { x: 800, y: 1300 },
  { x: 840, y: 1200 },
]

const ARCHIVE_LURE: Pt[] = [
  { x: 500, y: 1200 },
  { x: 500, y: 1450 },
  { x: 500, y: 1620 },
  { x: 350, y: 1650 },
  { x: 250, y: 1580 },
  { x: 200, y: 1450 },
  { x: 180, y: 1300 },
]

const ARCHIVE_LURE_NORTH: Pt[] = [
  { x: 500, y: 1200 },
  { x: 500, y: 1000 },
  { x: 380, y: 950 },
  { x: 250, y: 1000 },
  { x: 180, y: 1150 },
  { x: 180, y: 1300 },
]

export const BEATS: BeatDef[] = [
  {
    id: 'corridor',
    name: 'B1 · 服务走廊',
    stop: 7,
    cover: [
      { x: 1290, y: 2050 },
      { x: 1330, y: 2060 },
      { x: 1350, y: 2020 },
      { x: 1300, y: 2080 },
    ],
    ambush: { x: 1310, y: 2010, r: 85 },
    droneStart: { x: 1310, y: 2060 },
    guard: {
      route: [
        { x: 700, y: 2080 },
        { x: 1000, y: 2080 },
      ],
      loop: false,
      startIdx: 1,
      startDir: -1,
      patrolSpeed: 50,
      chaseSpeed: 135,
      sweepHalf: 0.5,
      sweepSpeed: 1.5,
      pause: 1.1,
    },
    cam: { xMin: 600, xMax: 750, yMin: 1300, yMax: 1500 },
    lure: CORRIDOR_LURE,
    brief: [
      '队长：走廊东头有个巡逻的。',
      '队长：我们在管道间里等他，你把他带进来。',
      '飞手，别让他一直盯着你。',
    ],
    hint: '点地图移动无人机；被手电照到，保安会追过来',
  },
  {
    id: 'server',
    name: 'B1 · 服务器机房',
    stop: 18,
    cover: [
      { x: 820, y: 1190 },
      { x: 860, y: 1200 },
      { x: 800, y: 1220 },
      { x: 890, y: 1180 },
    ],
    ambush: { x: 840, y: 1200, r: 85 },
    droneStart: { x: 840, y: 1200 },
    guard: {
      route: [
        { x: 820, y: 1500 },
        { x: 1200, y: 1500 },
      ],
      loop: false,
      startIdx: 1,
      startDir: -1,
      patrolSpeed: 56,
      chaseSpeed: 138,
      sweepHalf: 0.5,
      sweepSpeed: 1.55,
      pause: 1,
    },
    cam: { xMin: 500, xMax: 700, yMin: 500, yMax: 800 },
    lure: SERVER_LURE,
    brief: [
      '队长：机房主通道一个，机柜挡着视线。',
      '队长：绕到柜角，把他带到西北角。',
    ],
    hint: '机柜挡视线，也挡保安的路；离开他的视线太久他会放弃',
  },
  {
    id: 'archive',
    name: 'B1 · 档案室',
    stop: 27,
    cover: [
      { x: 160, y: 1290 },
      { x: 200, y: 1300 },
      { x: 140, y: 1320 },
      { x: 220, y: 1270 },
    ],
    ambush: { x: 180, y: 1300, r: 85 },
    droneStart: { x: 180, y: 1300 },
    guard: {
      route: [
        { x: 500, y: 1050 },
        { x: 660, y: 1050 },
        { x: 660, y: 1550 },
        { x: 500, y: 1550 },
      ],
      loop: true,
      startIdx: 0,
      startDir: 1,
      patrolSpeed: 58,
      chaseSpeed: 138,
      sweepHalf: 0.6,
      sweepSpeed: 1.65,
      pause: 0.5,
    },
    cam: { xMin: 80, xMax: 350, yMin: 600, yMax: 900 },
    lure: ARCHIVE_LURE,
    lureAlt: ARCHIVE_LURE_NORTH,
    brief: [
      '队长：档案室环形巡逻，书架挡视线。',
      '队长：绕到书架西侧，把他带进来。',
    ],
    hint: '出圈或离开视线 3.5 秒他会放弃；别让他靠太近',
  },
]

/** 终局：数据中心长桌与吊灯 */
export const FINAL = {
  stop: TEAM_PATH.length - 1,
  table: { x: 700, y: 300, w: 310, h: 120 },
  light: { x: 855, y: 220 },
  cam: { xMin: 500, xMax: 500, yMin: 0, yMax: 0 },
}

/** 数据中心里的人形剪影 */
export const MEETING: Pt[] = [
  { x: 720, y: 270 },
  { x: 780, y: 258 },
  { x: 840, y: 270 },
  { x: 900, y: 258 },
  { x: 960, y: 270 },
  { x: 840, y: 450 },
  { x: 930, y: 442 },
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
