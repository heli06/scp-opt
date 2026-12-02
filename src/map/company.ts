import type { MapDef } from './types'

/**
 * 音浪科技：1 楼大堂 + 9 楼 C 区。
 * 坐标单位是格，北为 -y。
 *
 * 九楼结构：电梯厅 —— 外层刷卡门 —— 走廊 —— 办公室门（实心）
 * 李原全程不进办公室；外层刷卡门才是要跟员工混进去的那道门。
 */

export const LOBBY: MapDef = {
  id: 'lobby',
  name: '音浪科技 · 1F',
  cols: 24,
  rows: 30,
  theme: 'yellow',
  solid: [
    // 外墙
    { x: 0, y: 0, w: 24, h: 1 },
    { x: 0, y: 29, w: 24, h: 1 },
    { x: 0, y: 0, w: 1, h: 30 },
    { x: 23, y: 0, w: 1, h: 30 },
    // 前台
    { x: 4, y: 6, w: 6, h: 1 },
    // 电梯井
    { x: 17, y: 3, w: 1, h: 6 },
    { x: 21, y: 3, w: 1, h: 6 },
    { x: 17, y: 3, w: 5, h: 1 },
    // 底部留一个门洞（x19），否则电梯厅是封死的
    { x: 17, y: 8, w: 2, h: 1 },
    { x: 20, y: 8, w: 1, h: 1 },
    // 商铺隔断
    { x: 2, y: 16, w: 8, h: 1 },
    { x: 13, y: 16, w: 8, h: 1 },
  ],
  spawn: {
    entry: { x: 11.5, y: 26.5 },
  },
  zones: {
    z_lift: { x: 18, y: 4, w: 3, h: 3 },
  },
  props: [
    // 前台桌、绿植箱、休息区沙发
    { x: 4.2, y: 5.4, w: 5.6, h: 0.6 },
    { x: 2.4, y: 12.5, w: 1.2, h: 1.2 },
    { x: 15.5, y: 12.5, w: 1.2, h: 1.2 },
    { x: 7.2, y: 20.5, w: 3.4, h: 0.9 },
    { x: 12.4, y: 20.5, w: 3.4, h: 0.9 },
    { x: 2.4, y: 17.4, w: 2.6, h: 0.8 },
    { x: 15.4, y: 17.4, w: 2.6, h: 0.8 },
  ],
  decor: [
    { kind: 'lightpool', x: 10.6, y: 14.2, w: 2.6, h: 1.8 },
    { kind: 'lightpool', x: 4.4, y: 22.2, w: 2.2, h: 1.6 },
    { kind: 'poster', x: 1.15, y: 8.2, w: 0.5, h: 0.7 },
    { kind: 'poster', x: 22.3, y: 12.2, w: 0.5, h: 0.7 },
    { kind: 'trash', x: 8.2, y: 18.4, w: 0.9, h: 1 },
    { kind: 'carton', x: 20.4, y: 11.2, w: 0.9, h: 0.7 },
    // 咖啡角、绿植和走动的人
    { kind: 'counter', x: 17.2, y: 6.2, w: 3.4, h: 1.2 },
    { kind: 'plant', x: 15.4, y: 8.4, w: 1, h: 1.4 },
    { kind: 'plant', x: 3.0, y: 12.6, w: 1, h: 1.4 },
    { kind: 'staff', x: 18.6, y: 8.6, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 9.2, y: 9.4, w: 0.9, h: 1.5 },
    // 前台、闸机、绿植、休息区、走动的人
    { kind: 'counter', x: 4.2, y: 5.4, w: 5.6, h: 1.0 },
    { kind: 'gate', x: 10.2, y: 22.6, w: 3.2, h: 1.2 },
    { kind: 'plant', x: 2.2, y: 12.2, w: 1.6, h: 1.8 },
    { kind: 'plant', x: 15.4, y: 12.2, w: 1.6, h: 1.8 },
    { kind: 'plant', x: 20.6, y: 17.2, w: 1.4, h: 1.6 },
    { kind: 'sofa', x: 7.0, y: 20.4, w: 3.8, h: 1.1 },
    { kind: 'sofa', x: 12.2, y: 20.4, w: 3.8, h: 1.1 },
    { kind: 'staff', x: 6.2, y: 6.6, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 12.6, y: 24.2, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 18.4, y: 14.2, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 3.6, y: 19.6, w: 0.9, h: 1.5 },
  ],
  follow: 'both',
  labels: [
    { text: '前台 · 访客登记', x: 4.2, y: 5.2 },
    { text: '花园 / 休息区', x: 4.2, y: 14.4 },
    { text: '园区商铺', x: 13.4, y: 18.4 },
    { text: '电梯', x: 18.2, y: 2.2 },
  ],
}

export const FLOOR9: MapDef = {
  id: 'floor9',
  name: '音浪科技 · 9F',
  cols: 24,
  rows: 20,
  theme: 'cold',
  solid: [
    // 外墙
    { x: 0, y: 0, w: 24, h: 1 },
    { x: 0, y: 19, w: 24, h: 1 },
    { x: 0, y: 0, w: 1, h: 20 },
    { x: 23, y: 0, w: 1, h: 20 },
    // 电梯厅与走廊之间的隔断，中间留外层刷卡门
    { x: 6, y: 1, w: 1, h: 7 },
    { x: 6, y: 11, w: 1, h: 8 },
    // 走廊南侧房间隔断
    { x: 7, y: 15, w: 15, h: 1 },
    // C 区办公室：门是实心的，李原不进去，只贴在门外
    { x: 13, y: 6, w: 1, h: 9 },
    { x: 13, y: 6, w: 9, h: 1 },
    { x: 21, y: 6, w: 1, h: 9 },
  ],
  // 外层刷卡门：一开始是实心，员工刷卡才开；第一次进去后由剧本永久打开
  phantom: { id: 'door9', rect: { x: 6, y: 8, w: 1, h: 3 } },
  swipe: {
    start: { x: 9.2, y: 10 },
    exit: { x: 3.8, y: 10 },
    leaveTo: { x: 2.2, y: 13.8 },
    walk: 1.6,
    open: 2,
    leave: 1.6,
    period: 6,
  },
  spawn: {
    entry: { x: 3.5, y: 10 },
  },
  zones: {
    z_lift: { x: 1, y: 2, w: 3, h: 2 },
    // 刷卡门 3 格高，触发区必须盖满整个门洞，否则能从门下沿溜进去；
    // 左边留出半格，避免出生点直接落进触发区
    z_outer: { x: 4.5, y: 8, w: 2.5, h: 3 },
    z_corridor: { x: 7, y: 8, w: 2, h: 3 },
    z_door: { x: 11, y: 10, w: 2, h: 3 },
    z_test: { x: 3, y: 5, w: 2, h: 2 },
  },
  props: [
    // 工位、会议室桌、饮水机
    { x: 8.2, y: 3.2, w: 3.2, h: 0.9 },
    { x: 8.2, y: 5.4, w: 3.2, h: 0.9 },
    { x: 8.2, y: 7.6, w: 3.2, h: 0.9 },
    { x: 8.2, y: 9.8, w: 3.2, h: 0.9 },
    { x: 15.4, y: 8.2, w: 4.2, h: 1.2 },
    { x: 19.6, y: 11.4, w: 1, h: 1.4 },
  ],
  decor: [
    { kind: 'lightpool', x: 9.4, y: 12.2, w: 2.4, h: 2 },
    { kind: 'lightpool', x: 16.2, y: 10.4, w: 2, h: 1.4 },
    { kind: 'poster', x: 1.15, y: 4.2, w: 0.5, h: 0.7 },
    { kind: 'trash', x: 12.2, y: 12.4, w: 0.9, h: 1 },
    // 开放工位、绿植、会议桌
    { kind: 'desk', x: 8.2, y: 3.2, w: 3.2, h: 1.2 },
    { kind: 'desk', x: 8.2, y: 5.4, w: 3.2, h: 1.2 },
    { kind: 'desk', x: 8.2, y: 7.6, w: 3.2, h: 1.2 },
    { kind: 'desk', x: 8.2, y: 9.8, w: 3.2, h: 1.2 },
    { kind: 'desk', x: 15.4, y: 8.2, w: 4.2, h: 1.4 },
    { kind: 'plant', x: 7.4, y: 12.6, w: 1.4, h: 1.6 },
    { kind: 'plant', x: 20.4, y: 8.2, w: 1.2, h: 1.4 },
    // 白天走廊里的员工
    { kind: 'staff', x: 10.2, y: 4.6, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 9.6, y: 8.8, w: 0.9, h: 1.5 },
    // 门内屠夫的剪影和办公桌
    { kind: 'silhouette', x: 15.2, y: 10.4, w: 0.9, h: 1.5 },
    // 办公室门、电梯门
    { kind: 'door', x: 12.8, y: 10, w: 0.2, h: 3 },
    { kind: 'door', x: 1.0, y: 2.2, w: 0.2, h: 2 },
  ],
  follow: 'both',
  labels: [
    { text: '电梯', x: 1.6, y: 4.6 },
    { text: '电梯厅', x: 2.0, y: 8.4 },
    { text: 'C 区 · 刷卡门', x: 6.6, y: 7.2 },
    { text: '走廊', x: 8.0, y: 12.6 },
    { text: '技术 VP 办公室', x: 14.2, y: 7.2 },
  ],
}

/** 夜里的 9 楼：同一套结构，走廊里有两个巡逻保安；玩家换成莉娜 */
export const FLOOR9_NIGHT: MapDef = {
  ...FLOOR9,
  id: 'floor9night',
  name: '音浪科技 · 9F（夜）',
  avatar: 'lina',
  spawn: { entry: { x: 3.5, y: 10 } },
  // 夜里没有员工刷卡，外层门用白天 openWall 留下的状态
  swipe: undefined,
  // 夜里的办公室和走廊是空的：不要白天的员工、灯池和屠夫剪影
  decor: FLOOR9.decor?.filter(
    (d) => d.kind !== 'staff' && d.kind !== 'lightpool' && d.kind !== 'silhouette',
  ),
  guards: [
    // 走廊正中间来回走，手电左右扫：只有他扫开时才能过
    { x: 9.0, y: 3.0, tx: 9.0, ty: 13.0, r: 4.0, half: Math.PI / 4, sweep: 0.9 },
    // 办公室上方巡逻，不堵办公室门口
    { x: 15.0, y: 2.5, tx: 19.5, ty: 2.5, r: 3.2, half: Math.PI / 4, sweep: 0.6 },
  ],
  labels: [...FLOOR9.labels, { text: '别被看到', x: 9.2, y: 13.8 }],
}
