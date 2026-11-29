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

/** 装饰遮挡：只影响观感，不参与寻路、视线和碰撞 */
export type PropKind = 'pipes' | 'crate' | 'cart' | 'debris'

export interface Prop extends Rect {
  kind: PropKind
  id: string
  /** 属于哪一段（lint 用来检查它压在保安来向上） */
  beat: number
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

  // 服务器机房：北排、南排；南排留出东南门到主通道的 120px 通道
  { kind: 'rack', x: 860, y: 1240, w: 180, h: 160, id: 'n1' },
  { kind: 'rack', x: 1080, y: 1240, w: 180, h: 160, id: 'n2' },
  { kind: 'rack', x: 1300, y: 1240, w: 140, h: 160, id: 'n3' },
  { kind: 'rack', x: 860, y: 1600, w: 180, h: 180, id: 's1' },
  { kind: 'rack', x: 1080, y: 1600, w: 100, h: 180, id: 's2' },
  { kind: 'rack', x: 1300, y: 1600, w: 140, h: 180, id: 's3' },
  { kind: 'rack', x: 820, y: 1340, w: 80, h: 60, id: 'westblock' },

  // 档案室：四个短书架组成阵列，书架之间留 80px 通道，巡逻环走通道
  { kind: 'shelf', x: 160, y: 980, w: 130, h: 220, id: 'shelf-a-n' },
  { kind: 'shelf', x: 370, y: 980, w: 130, h: 220, id: 'shelf-b-n' },
  { kind: 'shelf', x: 160, y: 1280, w: 130, h: 190, id: 'shelf-a-s' },
  { kind: 'shelf', x: 370, y: 1280, w: 130, h: 190, id: 'shelf-b-s' },
]

/** 矮障碍：挡保安，不挡无人机，也不挡视线 */
export const LOW: Block[] = [
  { kind: 'low', x: 220, y: 2140, w: 60, h: 40, id: 'crate-a' },
  { kind: 'low', x: 940, y: 2180, w: 60, h: 40, id: 'crate-b' },
  { kind: 'low', x: 500, y: 1200, w: 50, h: 40, id: 'crate-c' },
]

export const BLOCKS: Block[] = [...WALLS, ...TALL, ...LOW]

/**
 * 三段掩体旁的装饰遮挡。纯观感：挡在队伍和保安来向之间，让"这里能藏"读得出来，
 * 但不进 BLOCKS，不影响寻路、视线和无人机。
 */
export const PROPS: Prop[] = [
  // 服务走廊：管道托盘压在队伍头顶，东口一摞木箱留出 22px 的缝
  { kind: 'pipes', x: 398, y: 2156, w: 80, h: 46, id: 'corridor-n', beat: 0 },
  { kind: 'crate', x: 500, y: 2162, w: 56, h: 44, id: 'corridor-e', beat: 0 },

  // 服务器机房：通道西侧一台手推车，保安从北边下来时先看到它
  { kind: 'cart', x: 1182, y: 1712, w: 54, h: 70, id: 'server-n', beat: 1 },

  // 档案室：西侧推车挡住来路，北侧一堆翻倒的书架
  { kind: 'cart', x: 445, y: 1572, w: 62, h: 54, id: 'archive-w', beat: 2 },
  { kind: 'debris', x: 508, y: 1494, w: 86, h: 44, id: 'archive-n', beat: 2 },
]

/**
 * 特遣队推进折线。
 * 三段都停在保安巡逻线的入口侧（BEATS[].stop 指向这里），清完才继续往里走。
 */
export const TEAM_PATH: Pt[] = [
  { x: 200, y: 2460 }, // 0
  { x: 200, y: 2350 }, // 1
  { x: 200, y: 2300 }, // 2
  { x: 215, y: 2285 }, // 3
  { x: 235, y: 2250 }, // 4
  { x: 300, y: 2220 }, // 5
  { x: 400, y: 2215 }, // 6  ← B1 服务走廊
  { x: 540, y: 2215 }, // 7
  { x: 700, y: 2225 }, // 8
  { x: 860, y: 2225 }, // 9
  { x: 1010, y: 2225 }, // 10
  { x: 1080, y: 2220 }, // 11
  { x: 1110, y: 2210 }, // 12
  { x: 1200, y: 2195 }, // 13
  { x: 1300, y: 2155 }, // 14
  { x: 1325, y: 2110 }, // 15
  { x: 1320, y: 2040 }, // 16
  { x: 1290, y: 1990 }, // 17
  { x: 1245, y: 1945 }, // 18
  { x: 1240, y: 1880 }, // 19
  { x: 1240, y: 1820 }, // 20 ← B1 服务器机房
  { x: 1240, y: 1700 }, // 21
  { x: 1240, y: 1585 }, // 22
  { x: 1190, y: 1490 }, // 23
  { x: 1050, y: 1470 }, // 24
  { x: 900, y: 1470 }, // 25
  { x: 820, y: 1470 }, // 26
  { x: 800, y: 1420 }, // 27
  { x: 800, y: 1290 }, // 28
  { x: 770, y: 1295 }, // 29
  { x: 680, y: 1300 }, // 30
  { x: 660, y: 1360 }, // 31
  { x: 640, y: 1450 }, // 32
  { x: 615, y: 1540 }, // 33
  { x: 560, y: 1600 }, // 34 ← B1 档案室
  { x: 480, y: 1625 }, // 35
  { x: 400, y: 1640 }, // 36
  { x: 330, y: 1540 }, // 37
  { x: 330, y: 1400 }, // 38
  { x: 330, y: 1250 }, // 39
  { x: 330, y: 1050 }, // 40
  { x: 330, y: 960 }, // 41
  { x: 400, y: 890 }, // 42
  { x: 450, y: 840 }, // 43
  { x: 520, y: 800 }, // 44
  { x: 600, y: 750 }, // 45
  { x: 600, y: 720 }, // 46 终局
]

/** 引诱路线：从保安前方的挑衅点，退到入口侧的伏击点 */
const CORRIDOR_LURE: Pt[] = [
  { x: 640, y: 2150 },
  { x: 560, y: 2190 },
  { x: 470, y: 2215 },
  { x: 400, y: 2215 },
]

const SERVER_LURE: Pt[] = [
  { x: 1150, y: 1520 },
  { x: 1235, y: 1570 },
  { x: 1240, y: 1700 },
  { x: 1240, y: 1810 },
]

const ARCHIVE_LURE: Pt[] = [
  { x: 330, y: 1320 },
  { x: 330, y: 1460 },
  { x: 330, y: 1560 },
  { x: 450, y: 1605 },
  { x: 560, y: 1600 },
]

export const BEATS: BeatDef[] = [
  {
    id: 'corridor',
    name: 'B1 · 服务走廊',
    stop: 6,
    cover: [
      { x: 380, y: 2195 },
      { x: 420, y: 2210 },
      { x: 365, y: 2230 },
      { x: 435, y: 2225 },
    ],
    ambush: { x: 400, y: 2215, r: 85 },
    droneStart: { x: 400, y: 2215 },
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
    cam: { xMin: 250, xMax: 400, yMin: 1300, yMax: 1352 },
    lure: CORRIDOR_LURE,
    brief: [
      '队长：走廊东头有个巡逻的。',
      '队长：前面有保安巡逻。我们在这里埋伏。',
      '队长：飞手，用无人机把保安引过来。',
    ],
    hint: '点地图移动无人机；被手电照到，保安会追过来',
  },
  {
    id: 'server',
    name: 'B1 · 服务器机房',
    stop: 20,
    cover: [
      { x: 1220, y: 1795 },
      { x: 1260, y: 1810 },
      { x: 1205, y: 1830 },
      { x: 1285, y: 1800 },
    ],
    ambush: { x: 1240, y: 1810, r: 85 },
    droneStart: { x: 1240, y: 1810 },
    guard: {
      route: [
        { x: 820, y: 1500 },
        { x: 1200, y: 1500 },
      ],
      loop: false,
      startIdx: 0,
      startDir: 1,
      patrolSpeed: 56,
      chaseSpeed: 138,
      sweepHalf: 0.5,
      sweepSpeed: 1.55,
      pause: 1,
    },
    cam: { xMin: 600, xMax: 720, yMin: 950, yMax: 1100 },
    lure: SERVER_LURE,
    brief: [
      '队长：机房主通道，发现保安一名。',
      '队长：还是老办法，用无人机把他引过来。',
    ],
    hint: '机柜挡视线，也挡保安的路；离开他的视线太久他会放弃',
  },
  {
    id: 'archive',
    name: 'B1 · 档案室',
    stop: 34,
    cover: [
      { x: 540, y: 1580 },
      { x: 580, y: 1600 },
      { x: 515, y: 1620 },
      { x: 605, y: 1605 },
    ],
    ambush: { x: 560, y: 1600, r: 85 },
    droneStart: { x: 560, y: 1600 },
    guard: {
      route: [
        { x: 120, y: 940 },
        { x: 330, y: 940 },
        { x: 330, y: 1240 },
        { x: 120, y: 1240 },
      ],
      loop: true,
      startIdx: 1,
      startDir: 1,
      patrolSpeed: 58,
      chaseSpeed: 138,
      sweepHalf: 0.6,
      sweepSpeed: 1.65,
      pause: 0.5,
    },
    cam: { xMin: 0, xMax: 60, yMin: 620, yMax: 720 },
    lure: ARCHIVE_LURE,
    brief: [
      '队长：还有个保安。我们就在这堆杂物后埋伏。',
      '队长：飞手，靠你了，还是老办法。',
    ],
    hint: '出圈或离开视线 3.5 秒他会放弃；别让他靠太近',
  },
]

/** 终局：数据中心长桌与吊灯 */
export const FINAL = {
  stop: TEAM_PATH.length - 1,
  table: { x: 700, y: 300, w: 310, h: 120 },
  light: { x: 855, y: 220 },
  /** 投放点：无人机飞进这个圈，下方出现投弹按钮 */
  drop: { x: 855, y: 320, r: 80 },
  cam: { xMin: 500, xMax: 500, yMin: 0, yMax: 0 },
  /** 终局开始时队长说的话 */
  brief: [
    '队长：抵达数据中心。目标任务都在开会。做好突击准备。',
    '队长：飞手，用无人机飞进去扔闪光弹。',
  ],
  /** 无人机闯进去时开会的人说的话，按顺序冒出来 */
  chatter: [
    { text: '什么东西在响？', x: 726, y: 248 },
    { text: '哪来的无人机？', x: 956, y: 238 },
    { text: '是警察吗……', x: 846, y: 434 },
  ],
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
