import { useEffect, useRef } from 'react'

const W = 210
const H = 140

/** 微信里发出的模因载体：弱图是低清歪脸，强图是红色竖瞳 */
export function MemeCanvas({
  variant,
  className = '',
}: {
  variant: 'weak' | 'strong'
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    let raf = 0
    const start = performance.now()

    if (variant === 'weak') {
      // 先在 105×70 的小画布上画，再关掉插值放大，得到低清梗图的颗粒感
      const low = document.createElement('canvas')
      low.width = 105
      low.height = 70
      const lc = low.getContext('2d')
      if (!lc) return

      const draw = (now: number) => {
        const t = (now - start) / 1000
        lc.imageSmoothingEnabled = false

        // 紫黑底 + 低频横向压缩纹
        lc.fillStyle = '#1a1226'
        lc.fillRect(0, 0, 105, 70)
        const bg = lc.createRadialGradient(52, 36, 4, 52, 36, 54)
        bg.addColorStop(0, 'rgba(92, 58, 124, 0.55)')
        bg.addColorStop(1, 'rgba(15, 8, 24, 0)')
        lc.fillStyle = bg
        lc.fillRect(0, 0, 105, 70)
        lc.fillStyle = 'rgba(150, 100, 190, 0.05)'
        for (let y = 2; y < 70; y += 6) lc.fillRect(0, y, 105, 1)

        // 低清压缩块：位置固定，亮度缓慢跳变
        const seed = Math.floor(t * 7)
        for (let i = 0; i < 16; i++) {
          const x = (i * 37 + 11) % 100
          const y = (i * 23 + 7) % 64
          const a = 0.03 + ((seed + i) % 3) * 0.012
          lc.fillStyle = `rgba(200, 170, 230, ${a})`
          lc.fillRect(x, y, 2 + (i % 3), 2)
        }

        const cx = 52 + Math.sin(t * 0.7) * 1.4
        const cy = 36 + Math.cos(t * 0.53) * 0.9
        const r = 25
        lc.save()
        lc.translate(cx, cy)
        lc.rotate(Math.sin(t * 0.6) * 0.03)

        // 色差边
        lc.fillStyle = 'rgba(255, 0, 120, 0.16)'
        lc.beginPath()
        lc.ellipse(-1.2, 0.6, r, r * 0.92, 0, 0, Math.PI * 2)
        lc.fill()
        lc.fillStyle = 'rgba(0, 230, 255, 0.14)'
        lc.beginPath()
        lc.ellipse(1.2, -0.4, r, r * 0.92, 0, 0, Math.PI * 2)
        lc.fill()

        // 病态黄的脸
        lc.fillStyle = '#e8d27a'
        lc.beginPath()
        lc.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2)
        lc.fill()
        lc.strokeStyle = '#4a3414'
        lc.lineWidth = 1
        lc.stroke()

        // 额头高光
        lc.fillStyle = 'rgba(255, 255, 230, 0.18)'
        lc.beginPath()
        lc.ellipse(-7, -13, 8, 4, -0.3, 0, Math.PI * 2)
        lc.fill()

        // 腮红
        lc.fillStyle = 'rgba(210, 80, 130, 0.32)'
        lc.beginPath()
        lc.ellipse(-15, 7, 5, 3, 0, 0, Math.PI * 2)
        lc.fill()
        lc.beginPath()
        lc.ellipse(16, 6, 4.5, 2.8, 0, 0, Math.PI * 2)
        lc.fill()

        // 大小不一的眼睛，偶尔眨一下
        const blink = Math.sin(t * 2.1) > 0.985 ? 0.15 : 1
        const ex = Math.sin(t * 0.9) * 0.7
        const ey = Math.cos(t * 0.7) * 0.5
        drawFaceEye(lc, -9 + ex, -4 + ey, 3.2, 4.4 * blink)
        drawFaceEye(lc, 10 + ex, -3 + ey, 3.8, 3.8 * blink)

        // 一高一低的眉毛
        lc.strokeStyle = '#3b2410'
        lc.lineWidth = 1
        lc.beginPath()
        lc.moveTo(-13, -10)
        lc.lineTo(-5, -11.5)
        lc.stroke()
        lc.beginPath()
        lc.moveTo(6, -10.5)
        lc.lineTo(14, -9)
        lc.stroke()

        // 太宽的笑
        const grin = 1.5 + Math.sin(t * 1.4) * 0.8
        lc.strokeStyle = '#2a0f18'
        lc.lineWidth = 2.4
        lc.lineCap = 'round'
        lc.beginPath()
        lc.moveTo(-11, 8)
        lc.quadraticCurveTo(0, 15 + grin, 12, 8)
        lc.stroke()
        lc.strokeStyle = 'rgba(255, 230, 210, 0.18)'
        lc.lineWidth = 1
        lc.beginPath()
        lc.moveTo(-9, 10)
        lc.quadraticCurveTo(0, 15 + grin, 10, 10)
        lc.stroke()

        lc.restore()

        // 几块盖在画面上的压缩噪点
        lc.fillStyle = 'rgba(160, 130, 210, 0.06)'
        lc.fillRect(4, 58, 30, 3)
        lc.fillRect(75, 10, 22, 2)
        lc.fillRect(62, 52, 9, 4)

        ctx.imageSmoothingEnabled = false
        ctx.clearRect(0, 0, W, H)
        ctx.drawImage(low, 0, 0, W, H)

        const vg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 132)
        vg.addColorStop(0, 'rgba(0,0,0,0)')
        vg.addColorStop(1, 'rgba(5,2,10,0.45)')
        ctx.fillStyle = vg
        ctx.fillRect(0, 0, W, H)

        raf = requestAnimationFrame(draw)
      }

      raf = requestAnimationFrame(draw)
    } else {
      const draw = (now: number) => {
        const elapsed = (now - start) / 1000
        drawStrong(ctx, elapsed)
        raf = requestAnimationFrame(draw)
      }
      raf = requestAnimationFrame(draw)
    }

    return () => cancelAnimationFrame(raf)
  }, [variant])

  return (
    <canvas
      ref={ref}
      className={`wx__meme ${className}`}
      role="img"
      aria-label={variant === 'weak' ? '模因图 #1' : '强模因图 #2'}
    />
  )
}

function drawFaceEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  ctx.fillStyle = '#1b1012'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, Math.max(0.4, ry), 0, 0, Math.PI * 2)
  ctx.fill()
  if (ry > 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.beginPath()
    ctx.ellipse(x - rx * 0.3, y - ry * 0.3, rx * 0.28, ry * 0.28, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawStrong(ctx: CanvasRenderingContext2D, t: number) {
  const cx = W / 2
  const cy = H / 2
  const intro = Math.min(t, 3.2)
  const idle = Math.max(0, t - 3.2)

  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#070307'
  ctx.fillRect(0, 0, W, H)

  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 105)
  glow.addColorStop(0, 'rgba(120, 8, 18, 0.55)')
  glow.addColorStop(0.45, 'rgba(60, 4, 10, 0.25)')
  glow.addColorStop(1, 'rgba(4, 2, 6, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // 向内旋转的环
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(t * 0.18)
  for (let i = 0; i < 7; i++) {
    const r = 18 + i * 13
    ctx.strokeStyle = `rgba(170, 22, 32, ${0.18 - i * 0.014})`
    ctx.lineWidth = i % 2 ? 1 : 1.5
    ctx.beginPath()
    ctx.arc(0, 0, r, i * 0.7, Math.PI * 2 - i * 0.4)
    ctx.stroke()
  }
  ctx.restore()

  // 放射纤维
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-t * 0.08)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2
    ctx.strokeStyle = 'rgba(140, 14, 24, 0.12)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22)
    ctx.lineTo(Math.cos(a) * 98, Math.sin(a) * 98)
    ctx.stroke()
  }
  ctx.restore()

  const open = Math.min(1, intro / 0.8)
  const narrow = 1 - Math.max(0, Math.min(1, (intro - 2.4) / 0.8))
  const breathe = 1 + Math.sin(t * 1.2) * 0.04
  // 首轮缓慢推近；之后停在首轮终点附近轻轻呼吸，避免越放越大，也避免接缝跳一下
  const endScale = 0.94 + 3.2 * 0.012
  const scale = intro < 3.2 ? 0.94 + intro * 0.012 : endScale + Math.sin(idle * 0.55) * 0.012

  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale * breathe, scale * breathe)
  ctx.scale(1, 0.25 + open * 0.75)

  // 红色巩膜 / 竖眼
  const lens = ctx.createRadialGradient(0, 0, 4, 0, 0, 62)
  lens.addColorStop(0, '#ff6a5a')
  lens.addColorStop(0.35, '#c31d2b')
  lens.addColorStop(0.75, '#5d0812')
  lens.addColorStop(1, '#1a0206')
  ctx.fillStyle = lens
  ctx.beginPath()
  ctx.moveTo(0, -58)
  ctx.quadraticCurveTo(42, -34, 42, 0)
  ctx.quadraticCurveTo(42, 34, 0, 58)
  ctx.quadraticCurveTo(-42, 34, -42, 0)
  ctx.quadraticCurveTo(-42, -34, 0, -58)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 120, 110, 0.35)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // 瞳孔：先睁开，最后收成一条竖缝；循环时保持竖缝
  const pupilW = 3 + open * 7 * narrow
  const pupilH = 30 + open * 24
  ctx.fillStyle = '#050204'
  ctx.beginPath()
  ctx.ellipse(0, 0, Math.max(2, pupilW), pupilH, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 90, 80, 0.35)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 230, 220, 0.55)'
  ctx.beginPath()
  ctx.ellipse(-10, -28, 3, 9, -0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // 扫描线只在第一轮出现；循环时不再重复闪
  if (t < 2.8) {
    const y = ((t * 70) % (H + 20)) - 10
    ctx.fillStyle = 'rgba(255, 70, 70, 0.16)'
    ctx.fillRect(0, y, W, 1)
    ctx.fillStyle = 'rgba(255, 70, 70, 0.08)'
    ctx.fillRect(0, y + 2, W, 1)
  }

  const vg = ctx.createRadialGradient(cx, cy, 30, cx, cy, 120)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.6)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)
}
