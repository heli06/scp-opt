import type { MapDef } from './types'

/**
 * 音浪科技：1 楼大堂 + 9 楼 C 区。
 * 坐标单位是格，北为 -y。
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
    { x: 0, y: 0, w: 24, h: 1 },
    { x: 0, y: 19, w: 24, h: 1 },
    { x: 0, y: 0, w: 1, h: 20 },
    { x: 23, y: 0, w: 1, h: 20 },
    // 电梯厅与走廊之间的隔断
    { x: 6, y: 1, w: 1, h: 6 },
    { x: 6, y: 12, w: 1, h: 7 },
    // 走廊南侧房间隔断
    { x: 7, y: 15, w: 15, h: 1 },
    // C 区办公室外墙（门在东侧留口）
    { x: 13, y: 6, w: 1, h: 4 },
    { x: 13, y: 13, w: 1, h: 2 },
    { x: 13, y: 6, w: 9, h: 1 },
    { x: 21, y: 6, w: 1, h: 9 },
  ],
  // 刷卡门：一开始是实心，等有人开门才通
  phantom: { id: 'door9', rect: { x: 13, y: 10, w: 1, h: 3 } },
  spawn: {
    entry: { x: 3.5, y: 10 },
  },
  zones: {
    z_door: { x: 11, y: 9, w: 2, h: 4 },
    z_office: { x: 15, y: 8, w: 5, h: 4 },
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
    { kind: 'staff', x: 10.2, y: 4.6, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 9.6, y: 8.8, w: 0.9, h: 1.5 },
    { kind: 'staff', x: 16.8, y: 10.6, w: 0.9, h: 1.5 },
  ],
  follow: 'both',
  labels: [
    { text: '电梯厅', x: 2.0, y: 8.4 },
    { text: '走廊', x: 9.0, y: 17.4 },
    { text: 'C 区 · 刷卡门', x: 10.4, y: 7.6 },
    { text: '技术 VP 办公室', x: 15.6, y: 7.2 },
  ],
}

/** 夜里的 9 楼：同一套结构，加了巡逻保安；玩家换成莉娜 */
export const FLOOR9_NIGHT: MapDef = {
  ...FLOOR9,
  id: 'floor9night',
  name: '音浪科技 · 9F（夜）',
  avatar: 'lina',
  spawn: { entry: { x: 3.5, y: 10 } },
  guards: [
    // 走廊正中间来回走：正面挡在必经之路上，只有他往北走远时才能过
    { x: 8.8, y: 4.0, tx: 8.8, ty: 14.0, r: 4.2, half: Math.PI / 4 },
    // 办公室门口守着，朝北（面朝走廊出来的方向）
    { x: 17.6, y: 13.4, tx: 17.6, ty: 13.4, r: 2.8, half: Math.PI / 4, facing: -Math.PI / 2 },
  ],
  labels: [
    { text: '电梯厅', x: 2.0, y: 8.4 },
    { text: '别被看到', x: 9.0, y: 17.4 },
  ],
}
