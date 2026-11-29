/**
 * 终局：基金会杭州分站。
 * 世界 1500×2600，室内按「房间地板 + 隔断」描述，地板之外一律不可走。
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Pt {
  x: number
  y: number
}

export const MAP_W = 1500
export const MAP_H = 2600
export const VIEW_W = 750
export const VIEW_H = 1248
/** 寻路格 */
export const CELL = 20

/** 可走的地板（房间）。地板之外是墙体，既不可走也不渲染成地面 */
export const ROOMS: { id: string; rect: Rect; tint: string }[] = [
  { id: 'office', rect: { x: 80, y: 80, w: 1340, h: 620 }, tint: '#141d26' },
  { id: 'corridor', rect: { x: 80, y: 700, w: 1340, h: 120 }, tint: '#111a22' },
  { id: 'sylvia', rect: { x: 1000, y: 820, w: 420, h: 300 }, tint: '#16202a' },
  { id: 'south', rect: { x: 620, y: 820, w: 140, h: 980 }, tint: '#111a22' },
  { id: 'meeting', rect: { x: 100, y: 1400, w: 520, h: 360 }, tint: '#161d26' },
  { id: 'hall', rect: { x: 380, y: 1800, w: 740, h: 720 }, tint: '#101a24' },
]

/** 隔断 / 家具：都挡人 */
export const BLOCKS: Rect[] = [
  // 办公区与走廊之间：只留 640–760 的门
  { x: 80, y: 690, w: 560, h: 20 },
  { x: 760, y: 690, w: 660, h: 20 },
  // 走廊与兔兔工位之间：门 1060–1160
  { x: 1000, y: 810, w: 60, h: 20 },
  { x: 1160, y: 810, w: 260, h: 20 },
  // 走廊与南廊之间：门 620–760（南廊本身就在这段开口下）
  { x: 80, y: 810, w: 540, h: 20 },
  { x: 760, y: 810, w: 240, h: 20 },
  // 南廊与会议室之间：门 y 1560–1660
  { x: 610, y: 1400, w: 20, h: 160 },
  { x: 610, y: 1660, w: 20, h: 100 },
  // 南廊与大厅之间：门 x 620–770
  { x: 380, y: 1790, w: 240, h: 20 },
  { x: 770, y: 1790, w: 350, h: 20 },
  // 大厅西 / 东 / 南 三个门（防守时从这里进人）
  { x: 370, y: 1800, w: 20, h: 480 },
  { x: 370, y: 2400, w: 20, h: 120 },
  { x: 1110, y: 1800, w: 20, h: 480 },
  { x: 1110, y: 2400, w: 20, h: 120 },
  { x: 380, y: 2510, w: 310, h: 20 },
  { x: 810, y: 2510, w: 310, h: 20 },

  // 办公区隔断
  { x: 380, y: 80, w: 40, h: 300 },
  { x: 920, y: 80, w: 40, h: 300 },
  { x: 560, y: 380, w: 40, h: 300 },
  // 工位（矮，但对人也算挡）
  { x: 160, y: 200, w: 180, h: 80 },
  { x: 420, y: 200, w: 180, h: 80 },
  { x: 680, y: 200, w: 180, h: 80 },
  { x: 160, y: 470, w: 180, h: 80 },
  { x: 420, y: 470, w: 180, h: 80 },
  { x: 680, y: 470, w: 180, h: 80 },
  // 兔兔的工位桌
  { x: 1120, y: 960, w: 240, h: 100 },
  // 会议桌
  { x: 200, y: 1480, w: 340, h: 200 },
  // 大厅：4 号稳定锚控制台
  { x: 690, y: 2100, w: 120, h: 120 },
]

/** 交互点 */
export const PLAYER_START: Pt = { x: 180, y: 160 }
export const TASER_AT: Pt = { x: 1240, y: 1060 }
export const BOSS_AT: Pt = { x: 560, y: 1660 }
export const CONSOLE_AT: Pt = { x: 750, y: 2160 }

/** 分段复活点 */
export const SEGMENT_POINTS: Pt[] = [
  { x: 180, y: 160 }, // S0 办公区入口
  { x: 1240, y: 1090 }, // S1 拿到枪
  { x: 660, y: 1620 }, // S2 拿到卡
]

/** 防守段四个门的刷人点 */
export const GATES: { id: string; at: Pt }[] = [
  { id: 'n', at: { x: 700, y: 1816 } },
  { id: 'w', at: { x: 396, y: 2340 } },
  { id: 'e', at: { x: 1104, y: 2340 } },
  { id: 's', at: { x: 750, y: 2504 } },
]

/** 巡逻路线（第二批启用） */
export const PATROLS: { id: string; pts: Pt[]; speed?: number }[] = [
  { id: 'e1', pts: [{ x: 200, y: 600 }, { x: 880, y: 600 }] },
  { id: 'e2', pts: [{ x: 300, y: 140 }, { x: 1250, y: 140 }] },
  { id: 'e3', pts: [{ x: 1060, y: 900 }, { x: 1360, y: 900 }] },
  { id: 'e4', pts: [{ x: 690, y: 980 }, { x: 690, y: 1700 }] },
  { id: 'e5', pts: [{ x: 160, y: 1450 }, { x: 540, y: 1450 }] },
]

export const LABELS: { text: string; x: number; y: number }[] = [
  { text: '办公区', x: 110, y: 104 },
  { text: '主走廊', x: 110, y: 722 },
  { text: '兔兔的工位', x: 1030, y: 848 },
  { text: '会议室', x: 120, y: 1424 },
  { text: '4 号稳定锚 · 控制台', x: 420, y: 1836 },
]

/** 主管的话：沿用原有剧本，不新增台词 */
export const BOSS_LINES: string[] = [
  '陈恪：竟然是站点的新人，本事不小啊。',
  '李原：主管，稳定锚的临时密钥——',
  '陈恪：这张卡拿去，刷一下就行。能不能保住站点，看你了。',
]

/** 救援段台词 */
export const RESCUE_LINES = {
  sylvia: '笨蛋原。每次都得我来收尾。',
  medic: '医疗组：血压稳定，抬走。',
}

export function inRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h
}

/** 地板之外或压在家具上都不可走 */
export function blockedAt(px: number, py: number): boolean {
  let onFloor = false
  for (const r of ROOMS) {
    if (inRect(px, py, r.rect)) {
      onFloor = true
      break
    }
  }
  if (!onFloor) return true
  for (const b of BLOCKS) if (inRect(px, py, b)) return true
  return false
}
