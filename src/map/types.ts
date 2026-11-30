export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type MapTheme = 'cold' | 'yellow'

export type DecorKind =
  | 'ac'
  | 'pipe'
  | 'box'
  | 'hydrant'
  | 'poster'
  | 'trash'
  | 'carton'
  | 'stool'
  | 'bike'
  | 'manhole'
  | 'puddle'
  | 'crack'
  | 'wire'
  | 'laundry'
  | 'lightpool'
  | 'desk'
  | 'counter'
  | 'plant'
  | 'gate'
  | 'sofa'
  | 'staff'
  | 'door'
  | 'entrance'
  | 'silhouette'

export interface DecorItem {
  kind: DecorKind
  x: number
  y: number
  w: number
  h: number
}

export interface MapDef {
  id: string
  name: string
  cols: number
  rows: number
  /** 格坐标下的实心块，其余为空地 */
  solid: Rect[]
  /** 只有碰撞、不渲染的实心块（用来让巷子看起来延伸进黑暗） */
  invisible?: Rect[]
  /** 撞一下才能通过的墙 */
  phantom?: { id: string; rect: Rect }
  /**
   * 白天的外层刷卡门：员工循环走到门口刷卡，门开一小段时间。
   * 门的位置就是 phantom.rect；第一次穿过后由剧本 openWall 永久打开。
   */
  swipe?: {
    start: { x: number; y: number }
    exit: { x: number; y: number }
    /** 出门后继续走到的位置；不写就出门即消失 */
    leaveTo?: { x: number; y: number }
    /** 从起点走到门口要几秒 */
    walk: number
    /** 门开几秒 */
    open: number
    /** 出门后继续走几秒 */
    leave?: number
    /** 一轮几秒 */
    period: number
  }
  spawn: Record<string, { x: number; y: number }>
  zones: Record<string, Rect>
  props: { x: number; y: number; w: number; h: number }[]
  decor?: DecorItem[]
  labels: { text: string; x: number; y: number }[]
  /** 夜里的保安：在两个点之间来回走，落到视野扇形里就算被发现 */
  guards?: {
    x: number
    y: number
    tx: number
    ty: number
    /** 视野半径（格） */
    r: number
    /** 扇形半角（弧度），默认 45° */
    half?: number
    /** 站着不动的保安朝向（弧度）；会走路的按行进方向 */
    facing?: number
    /** 手电左右扫的幅度（弧度），不写就是固定朝向 */
    sweep?: number
  }[]
  /** 玩家形象：默认李原，夜里操控莉娜 */
  avatar?: 'lina'
  /** 建筑体，剧情触发后才亮起 */
  landmark?: { rect: Rect; label: string; flag: string }
  follow: 'both' | 'y'
  theme?: MapTheme
}

export const CELL = 48
