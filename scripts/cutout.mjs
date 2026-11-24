// 一次性工具：把白底立绘抠成透明 PNG，并生成一张桌面预览
// 用法：node scripts/cutout.mjs <输入> <输出png> [预览png]
import sharp from 'sharp'
import path from 'node:path'

const [, , input, output, preview] = process.argv
if (!input || !output) {
  console.error('用法：node scripts/cutout.mjs <输入图> <输出png> [预览png]')
  process.exit(1)
}

const TOL = 34 // 与背景色的单通道容差
const FEATHER = 1 // 边缘羽化半径

const img = sharp(input).ensureAlpha()
const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
const { width: W, height: H, channels } = info
const px = new Uint8ClampedArray(data)

// 取四角平均色作为背景基准：白底、浅蓝底、浅灰底都能处理
const corners = [0, W - 1, (H - 1) * W, (H - 1) * W + W - 1]
const ref = corners.reduce(
  (a, p) => ({ r: a.r + px[p * channels] / 4, g: a.g + px[p * channels + 1] / 4, b: a.b + px[p * channels + 2] / 4 }),
  { r: 0, g: 0, b: 0 },
)

/** 与背景色足够接近、且整体偏亮，才算背景候选 */
const isBgLike = (i) => {
  const r = px[i]
  const g = px[i + 1]
  const b = px[i + 2]
  // 纯白底：四角可能取到角色颜色，单独兜一条
  if (Math.min(r, g, b) >= 236) return true
  if (Math.min(r, g, b) < 170) return false
  return Math.abs(r - ref.r) <= TOL && Math.abs(g - ref.g) <= TOL && Math.abs(b - ref.b) <= TOL
}

// 从四边泛洪，只清掉与边缘连通的白色，保住围裙、褶边这些内部浅色
const bg = new Uint8Array(W * H)
const stack = []
for (let x = 0; x < W; x++) {
  stack.push(x, 0, x, H - 1)
}
for (let y = 0; y < H; y++) {
  stack.push(0, y, W - 1, y)
}

while (stack.length) {
  const y = stack.pop()
  const x = stack.pop()
  if (x < 0 || y < 0 || x >= W || y >= H) continue
  const p = y * W + x
  if (bg[p]) continue
  if (!isBgLike(p * channels)) continue
  bg[p] = 1
  stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1)
}

// 二值 alpha
const alpha = new Float32Array(W * H)
for (let p = 0; p < W * H; p++) alpha[p] = bg[p] ? 0 : 1

// 简单 3x3 羽化，避免锯齿
if (FEATHER > 0) {
  const src = Float32Array.from(alpha)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sum = 0
      let n = 0
      for (let dy = -FEATHER; dy <= FEATHER; dy++) {
        for (let dx = -FEATHER; dx <= FEATHER; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          sum += src[ny * W + nx]
          n++
        }
      }
      alpha[y * W + x] = sum / n
    }
  }
}

let cleared = 0
for (let p = 0; p < W * H; p++) {
  const a = Math.round(alpha[p] * 255)
  px[p * channels + 3] = a
  if (a === 0) cleared++
}

const out = sharp(Buffer.from(px), { raw: { width: W, height: H, channels } })
  .png()
  .trim({ threshold: 1 })

await out.toFile(output)
console.log(`抠图完成：${path.basename(output)}  ${W}x${H}  清除背景 ${((cleared / (W * H)) * 100).toFixed(1)}%`)

if (preview) {
  const pet = await sharp(output).resize({ height: 300 }).png().toBuffer()
  const petMeta = await sharp(pet).metadata()
  const base = await sharp('src/assets/wallpaper/bg.jpg')
    .resize(750, 1334, { fit: 'cover' })
    .modulate({ brightness: 0.82 })
    .png()
    .toBuffer()

  await sharp(base)
    .composite([
      {
        input: pet,
        left: Math.round((750 - (petMeta.width ?? 300)) / 2),
        top: 720,
      },
    ])
    .png()
    .toFile(preview)
  console.log(`预览已生成：${path.basename(preview)}`)
}
