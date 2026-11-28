/** 任务简报里的现场影像与休谟曲线，全部代码绘制，不引图片素材。 */
import { fontOf } from '../../../core/fonts'

const W = 750
const H = 562

let seed = 20261124
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff
  return seed / 0x7fffffff
}

function room(ctx: CanvasRenderingContext2D, withDispenser: boolean) {
  ctx.fillStyle = '#0b0f14'
  ctx.fillRect(0, 0, W, H)

  const wall = ctx.createLinearGradient(0, 0, 0, 340)
  wall.addColorStop(0, '#1c242e')
  wall.addColorStop(1, '#151c24')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, W, 340)

  const floor = ctx.createLinearGradient(0, 340, 0, H)
  floor.addColorStop(0, '#111820')
  floor.addColorStop(1, '#0a0e13')
  ctx.fillStyle = floor
  ctx.fillRect(0, 340, W, H - 340)
  ctx.strokeStyle = 'rgba(170,205,230,0.16)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(0, 340)
  ctx.lineTo(W, 340)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(160,195,220,0.05)'
  ctx.lineWidth = 1
  for (let i = 1; i < 6; i++) {
    const y = 340 + i * 40
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  const lamp = ctx.createRadialGradient(370, 6, 8, 370, 6, 380)
  lamp.addColorStop(0, 'rgba(200,226,244,0.30)')
  lamp.addColorStop(0.35, 'rgba(150,190,220,0.10)')
  lamp.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = lamp
  ctx.fillRect(0, 0, W, 460)
  ctx.fillStyle = 'rgba(220,240,255,0.85)'
  ctx.fillRect(340, 6, 62, 6)

  const pool = ctx.createRadialGradient(400, 470, 20, 400, 470, 300)
  pool.addColorStop(0, 'rgba(150,190,225,0.10)')
  pool.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = pool
  ctx.fillRect(80, 330, 640, 232)

  ctx.fillStyle = '#0d1319'
  ctx.fillRect(660, 120, 88, 220)
  ctx.strokeStyle = 'rgba(170,205,230,0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(660.5, 120.5, 87, 219)

  if (!withDispenser) return

  const dx = 420
  const dy = 369
  const dw = 120
  const dh = 131
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath()
  ctx.ellipse(dx + dw / 2, dy + dh + 4, dw * 0.52, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(120,180,225,0.16)'
  ctx.fillRect(dx + 52, dy - 16, 16, 18)
  ctx.strokeStyle = 'rgba(178,216,244,0.40)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(dx + 52, dy - 16, 16, 18)
  ctx.beginPath()
  ctx.ellipse(dx + 60, dy - 34, 24, 22, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(120,180,225,0.16)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(178,216,244,0.40)'
  ctx.stroke()

  ctx.fillStyle = '#1c242e'
  ctx.fillRect(dx, dy, dw, dh)
  ctx.strokeStyle = 'rgba(184,216,240,0.44)'
  ctx.lineWidth = 1.6
  ctx.strokeRect(dx + 0.5, dy + 0.5, dw - 1, dh - 1)

  ctx.fillStyle = 'rgba(5,9,13,0.66)'
  ctx.fillRect(dx + 14, dy + 16, dw - 28, 40)
  ctx.fillStyle = 'rgba(214,238,255,0.26)'
  ctx.fillRect(dx + 16, dy + 50, dw - 32, 4)
  ctx.fillStyle = 'rgba(206,232,252,0.9)'
  ctx.fillRect(dx + 26, dy + 22, 5, 15)
  ctx.fillRect(dx + 78, dy + 22, 5, 15)
  ctx.fillStyle = 'rgba(96,210,160,0.9)'
  ctx.fillRect(dx + 18, dy + 5, 8, 5)
  ctx.fillStyle = 'rgba(224,82,82,0.6)'
  ctx.fillRect(dx + 94, dy + 5, 8, 5)
}

function armPath(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  l1: number,
  l2: number,
  width: number,
) {
  let dx = hx - sx
  let dy = hy - sy
  let d = Math.hypot(dx, dy)
  const maxD = l1 + l2 - 1
  if (d > maxD) {
    dx *= maxD / d
    dy *= maxD / d
    d = maxD
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const ux = dx / d
  const uy = dy / d
  const ex = sx + ux * a - uy * hh
  const ey = sy + uy * a + ux * hh
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.lineTo(sx + dx, sy + dy)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#0a0e13'
  ctx.lineWidth = width + 3
  path()
  ctx.stroke()
  ctx.strokeStyle = '#243040'
  ctx.lineWidth = width
  path()
  ctx.stroke()
}

interface Pose {
  x: number
  feet: number
  h: number
  leftHand?: { x: number; y: number }
  rightHand?: { x: number; y: number }
}

function person(ctx: CanvasRenderingContext2D, o: Pose) {
  const { x, feet, h } = o
  const headR = h * 0.098
  const headY = feet - h * 0.855
  const shoulderY = feet - h * 0.73
  const hipY = feet - h * 0.45
  const bodyW = h * 0.3

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(x, feet + 3, h * 0.13, 8, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#0a0e13'
  ctx.lineWidth = h * 0.075
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - h * 0.055, hipY)
  ctx.lineTo(x - h * 0.075, feet)
  ctx.moveTo(x + h * 0.055, hipY)
  ctx.lineTo(x + h * 0.075, feet)
  ctx.stroke()
  ctx.strokeStyle = '#1f2a37'
  ctx.lineWidth = h * 0.055
  ctx.beginPath()
  ctx.moveTo(x - h * 0.055, hipY)
  ctx.lineTo(x - h * 0.075, feet - 2)
  ctx.moveTo(x + h * 0.055, hipY)
  ctx.lineTo(x + h * 0.075, feet - 2)
  ctx.stroke()

  const l1 = h * 0.19
  const l2 = h * 0.185
  if (o.leftHand) armPath(ctx, x - bodyW * 0.42, shoulderY + 6, o.leftHand.x, o.leftHand.y, l1, l2, h * 0.055)
  if (o.rightHand) armPath(ctx, x + bodyW * 0.42, shoulderY + 6, o.rightHand.x, o.rightHand.y, l1, l2, h * 0.055)

  const g = ctx.createLinearGradient(x, shoulderY, x, hipY)
  g.addColorStop(0, '#26323f')
  g.addColorStop(1, '#131a22')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(x - bodyW * 0.42, shoulderY)
  ctx.quadraticCurveTo(x - bodyW * 0.5, hipY - h * 0.04, x - bodyW * 0.4, hipY + h * 0.02)
  ctx.lineTo(x + bodyW * 0.4, hipY + h * 0.02)
  ctx.quadraticCurveTo(x + bodyW * 0.5, hipY - h * 0.04, x + bodyW * 0.42, shoulderY)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(176,212,240,0.5)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.strokeStyle = '#1b242e'
  ctx.lineWidth = h * 0.052
  ctx.beginPath()
  ctx.moveTo(x, headY + headR * 0.6)
  ctx.lineTo(x, shoulderY + 3)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(x, headY, headR, 0, Math.PI * 2)
  ctx.fillStyle = '#1e2833'
  ctx.fill()
  ctx.strokeStyle = 'rgba(186,220,246,0.55)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, headY, headR - 1, Math.PI * 1.08, Math.PI * 1.92)
  ctx.lineTo(x + headR - 1, headY + headR * 0.25)
  ctx.lineTo(x - headR + 1, headY + headR * 0.25)
  ctx.closePath()
  ctx.fillStyle = '#141b23'
  ctx.fill()
}

function phoneInHand(ctx: CanvasRenderingContext2D, x: number, y: number, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.shadowColor = 'rgba(160,215,255,0.95)'
  ctx.shadowBlur = 18
  ctx.fillStyle = 'rgba(215,238,255,0.96)'
  ctx.beginPath()
  ctx.roundRect(-8, -14, 16, 28, 2.5)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(70,150,210,0.75)'
  ctx.beginPath()
  ctx.roundRect(-6, -11, 12, 22, 1.5)
  ctx.fill()
  ctx.restore()
}

function cupShape(ctx: CanvasRenderingContext2D, x: number, y: number, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = '#232d38'
  ctx.strokeStyle = 'rgba(198,226,250,0.7)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(-11, -19, 22, 38, 3.5)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(208,234,255,0.5)'
  ctx.fillRect(-11, -12, 22, 3)
  ctx.restore()
}

function noodles(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#1d262f'
  ctx.strokeStyle = 'rgba(190,220,245,0.45)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x - 12, y - 14)
  ctx.lineTo(x + 12, y - 14)
  ctx.lineTo(x + 9, y + 4)
  ctx.lineTo(x - 9, y + 4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgba(200,225,245,0.2)'
  ctx.lineWidth = 1.1
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(x - 7 + i * 7, y - 18)
    ctx.quadraticCurveTo(x - 4 + i * 7, y - 30, x - 7 + i * 7, y - 40)
    ctx.stroke()
  }
}

function phoneOnFloor(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.3)
  ctx.shadowColor = 'rgba(170,220,255,0.95)'
  ctx.shadowBlur = 30
  ctx.fillStyle = 'rgba(225,242,255,0.95)'
  ctx.beginPath()
  ctx.roundRect(-19, -11, 38, 22, 3)
  ctx.fill()
  ctx.shadowBlur = 0
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 18)
  g.addColorStop(0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.55, 'rgba(150,205,245,0.6)')
  g.addColorStop(1, 'rgba(90,145,195,0.15)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(-17, -9, 34, 18, 2)
  ctx.fill()
  ctx.restore()
}

function splash(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  for (let i = 0; i < 8; i++) {
    const t = i / 7
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 40 + t * 55, y - 30 + t * 16, x + 105 + t * 62, y - 6 + t * 62)
    ctx.strokeStyle = `rgba(214,238,255,${0.5 - t * 0.15})`
    ctx.lineWidth = 2.2 - t * 0.8
    ctx.stroke()
  }
  for (let i = 0; i < 20; i++) {
    const a = -0.9 + rnd() * 1.5
    const d = 55 + rnd() * 95
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1.2 + rnd() * 2, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(220,242,255,0.55)'
    ctx.fill()
  }
  ctx.restore()
}

function lyingPerson(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.05)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(-10, 14, 92, 12, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#18202a'
  ctx.strokeStyle = 'rgba(175,210,238,0.44)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.roundRect(-88, -24, 150, 44, 20)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = '#111820'
  ctx.lineWidth = 15
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-88, 0)
  ctx.lineTo(-132, 16)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(80, -2, 17, 0, Math.PI * 2)
  ctx.fillStyle = '#1a232d'
  ctx.fill()
  ctx.strokeStyle = 'rgba(180,215,242,0.46)'
  ctx.stroke()
  ctx.lineWidth = 12
  ctx.strokeStyle = '#111820'
  ctx.beginPath()
  ctx.moveTo(20, 6)
  ctx.lineTo(40, 34)
  ctx.stroke()
  ctx.restore()
}

function overlay(ctx: CanvasRenderingContext2D, stamp: string) {
  ctx.save()
  ctx.fillStyle = 'rgba(46,86,116,0.09)'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = `rgba(205,228,248,${rnd() * 0.055})`
    ctx.fillRect(rnd() * W, rnd() * H, 1, 1)
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)'
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)
  const vg = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 500)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.58)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  ctx.save()
  ctx.font = `${fontOf('note')} ui-monospace, Consolas, monospace`
  ctx.fillStyle = 'rgba(196,220,240,0.62)'
  ctx.fillText('CAM-03  B3 茶水间', 20, 28)
  ctx.fillText('REC', W - 62, 28)
  ctx.fillStyle = 'rgba(228,84,84,0.9)'
  ctx.beginPath()
  ctx.arc(W - 76, 23, 4.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = `${fontOf('sub')} ui-monospace, Consolas, monospace`
  ctx.fillStyle = 'rgba(222,240,255,0.8)'
  const t = `2026-11-24 ${stamp}`
  ctx.fillText(t, W - ctx.measureText(t).width - 20, H - 20)
  ctx.restore()
}

export function drawCCTV(canvas: HTMLCanvasElement, frame: 1 | 2 | 3) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = W * dpr
  canvas.height = H * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  seed = 20261124
  room(ctx, true)

  if (frame === 1) {
    person(ctx, { x: 380, feet: 510, h: 240, leftHand: { x: 330, y: 400 }, rightHand: { x: 444, y: 416 } })
    phoneInHand(ctx, 328, 394, -0.12)
    cupShape(ctx, 444, 410, 0.03)
    person(ctx, { x: 640, feet: 506, h: 228, leftHand: { x: 600, y: 400 }, rightHand: { x: 676, y: 424 } })
    noodles(ctx, 598, 394)
    overlay(ctx, '15:29:58')
    return
  }

  if (frame === 2) {
    person(ctx, { x: 380, feet: 510, h: 240, leftHand: { x: 330, y: 400 }, rightHand: { x: 478, y: 342 } })
    phoneInHand(ctx, 328, 394, -0.12)
    cupShape(ctx, 484, 336, 1.5)
    splash(ctx, 492, 338)
    person(ctx, { x: 640, feet: 506, h: 228, leftHand: { x: 604, y: 386 }, rightHand: { x: 672, y: 400 } })
    overlay(ctx, '15:30:01')
    return
  }

  person(ctx, { x: 380, feet: 510, h: 240, leftHand: { x: 340, y: 470 }, rightHand: { x: 420, y: 472 } })
  lyingPerson(ctx, 630, 476)
  phoneOnFloor(ctx, 352, 526)
  cupShape(ctx, 406, 522, 1.57)
  overlay(ctx, '15:30:05')
}

/** 休谟指数曲线：15:29:00 起 70 秒 */
export function drawHume(canvas: HTMLCanvasElement) {
  const w = 750
  const h = 380
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  ctx.fillStyle = '#0b0f14'
  ctx.fillRect(0, 0, w, h)

  const padL = 76
  const padR = 30
  const padT = 34
  const padB = 52
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const yOf = (v: number) => padT + plotH * (1 - (v - 96) / 6)
  const xOf = (s: number) => padL + (plotW * s) / 70

  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1
  ctx.font = `${fontOf('time')} ui-monospace, Consolas, monospace`
  ctx.fillStyle = 'rgba(233,239,246,0.42)'
  for (const v of [96, 97, 98, 99, 100, 101, 102]) {
    const y = yOf(v)
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(w - padR, y)
    ctx.stroke()
    ctx.fillText(String(v), 30, y + 5)
  }
  // 横轴用绝对时间，不用 +30s 这种相对刻度
  const clock = (sec: number) => {
    const base = 15 * 3600 + 29 * 60
    const t = base + sec
    const hh = String(Math.floor(t / 3600) % 24).padStart(2, '0')
    const mm = String(Math.floor(t / 60) % 60).padStart(2, '0')
    const ss = String(t % 60).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
  }
  for (const s of [0, 15, 30, 45, 60, 70]) {
    const x = xOf(s)
    ctx.beginPath()
    ctx.moveTo(x, padT)
    ctx.lineTo(x, h - padB)
    ctx.stroke()
    const label = clock(s)
    const tw = ctx.measureText(label).width
    const lx = Math.min(Math.max(x - tw / 2, 6), w - tw - 6)
    ctx.fillText(label, lx, h - 26)
  }

  ctx.strokeStyle = 'rgba(110,231,168,0.45)'
  ctx.setLineDash([6, 5])
  ctx.beginPath()
  ctx.moveTo(padL, yOf(100))
  ctx.lineTo(w - padR, yOf(100))
  ctx.stroke()
  ctx.setLineDash([])

  // 59 秒前在 100 附近微抖，60~61 秒下探到 98，之后回升
  const pts: [number, number][] = []
  for (let s = 0; s <= 70; s += 1) {
    let v = 100
    if (s < 59) v = 100 + Math.sin(s * 0.55) * 0.12 + (rnd() - 0.5) * 0.05
    else if (s === 59) v = 99.9
    else if (s === 60) v = 98.6
    else if (s === 61) v = 98.0
    else if (s === 62) v = 98.9
    else if (s === 63) v = 99.6
    else v = 100 + (rnd() - 0.5) * 0.12
    pts.push([xOf(s), yOf(v)])
  }

  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1])
  ctx.strokeStyle = '#7fd0e8'
  ctx.lineWidth = 2.4
  ctx.stroke()

  const deep = pts[61]
  ctx.beginPath()
  ctx.arc(deep[0], deep[1], 5, 0, Math.PI * 2)
  ctx.fillStyle = '#e0a352'
  ctx.fill()
  ctx.fillStyle = 'rgba(224,163,82,0.9)'
  ctx.font = `${fontOf('sub')} ui-monospace, Consolas, monospace`
  ctx.fillText('98', deep[0] + 10, deep[1] + 5)

  ctx.fillStyle = 'rgba(233,239,246,0.5)'
  ctx.font = `${fontOf('sub')} -apple-system, "PingFang SC", sans-serif`
  ctx.fillText('B3 茶水间 · 休谟指数监测', padL, 22)
}
