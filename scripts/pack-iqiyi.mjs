/**
 * 把 dist-iqiyi 打成爱奇艺轻互动可上传的 zip。
 *
 * 规范要点（interactive-app-guide/SKILL.md）：
 * - zip 根目录就是 index.html，不能多套一层目录；
 * - 资源用相对路径，入口只认 index.html；
 * - 不出现 QQ 群、赞赏码、外链，也不带幻光 SDK。
 *
 * 用法：npm run build:iqiyi && npm run pack:iqiyi
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { join, relative, sep } from 'node:path'

const ROOT = process.cwd()
const DIST = join(ROOT, 'dist-iqiyi')
const OUT_DIR = join(ROOT, 'release')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const OUT = join(OUT_DIR, `scp-opt-iqiyi-${pkg.version}.zip`)

const problems = []
const notes = []

function fail(msg) {
  problems.push(msg)
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('找不到 dist-iqiyi/index.html，先跑 npm run build:iqiyi')
  process.exit(1)
}
if (existsSync(join(DIST, 'favicon.svg'))) {
  fail('原版 favicon.svg 未清理，里面是旧组织徽记')
}

/** 递归列出产物文件（相对路径统一用 /） */
function walk(dir) {
  const out = []
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walk(full))
    else out.push({ full, rel: relative(DIST, full).split(sep).join('/'), size: st.size })
  }
  return out
}

const files = walk(DIST)
const html = readFileSync(join(DIST, 'index.html'), 'utf8')

// ---------- 包结构 ----------
if (!html.includes('static-d.iqiyi.com/webplatform/jssdk/iqiyi.js')) fail('index.html 没有引入爱奇艺 JSSDK')

// ---------- 资源路径 ----------
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
for (const ref of refs) {
  if (/^(https?:)?\/\//i.test(ref) && !ref.includes('static-d.iqiyi.com')) fail(`index.html 引用了外部资源：${ref}`)
  if (/^\/[^/]/.test(ref)) fail(`index.html 用了绝对路径：${ref}`)
  if (ref.startsWith('./')) {
    const target = join(DIST, ref.slice(2).split('?')[0])
    if (!existsSync(target)) fail(`index.html 引用的文件不存在：${ref}`)
  }
}

// ---------- 受限 / 不该出现的内容 ----------
const scanTargets = files.filter((f) => /\.(html|js|css|json)$/.test(f.rel))
const banned = [
  { re: /1109840140/, why: 'QQ 群号' },
  { re: /赞赏码/, why: '赞赏码' },
  { re: /github\.com/i, why: '外链' },
  { re: /66rpg|lumimaker-sdk/i, why: '幻光 SDK 残留' },
  { re: /版权相关|COPYRIGHT|幻光文游|deepseek-whale-girl|CC-BY-SA-4\.0/, why: '版权相关模块残留' },
  { re: /M50 6|M24 17\.5|M20\.4 12/, why: '原三箭头组织徽记残留' },
  { re: /游戏|\\u6e38\\u620f/, why: '“游戏”字样（爱奇艺版应为“互动”）' },
  { re: /[¥￥]|\\u00a5|\\uffe5/, why: '人民币符号' },
  { re: /SCP[ -]?(?:基金会|Link|LINK|CN|文档|项目|内部分发)|基金会/, why: 'SCP / 基金会字样' },
  {
    re: /二级烫伤|猝死|电击枪|扑倒|按倒|围攻|重伤|恐怖|癫痫|角色死亡|毛细血管|感染者|被感染员工/,
    why: '血腥暴力 / 恐怖猎奇相关措辞',
  },
  {
    re: /异常与(?:恐怖|悬疑)描写|角色(?:死亡|出事)|(?:模因污染|认知异常)与心理暗示|光敏性(?:癫痫|闪烁)警惕|本作包含：|title__warning-list|title__credits/,
    why: '原版标题页警告残留（必须整块不进包）',
  },
  { re: /\beval\s*\(/, why: 'eval 调用' },
  { re: /new\s+Function\s*\(/, why: 'new Function' },
]
for (const file of scanTargets) {
  const text = readFileSync(file.full, 'utf8')
  for (const { re, why } of banned) {
    if (re.test(text)) fail(`${file.rel} 里出现${why}`)
  }
}

// ---------- 体积提示 ----------
const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
const big = files.filter((f) => f.size > 2 * 1024 * 1024)
for (const f of big) notes.push(`大文件 ${f.rel} ${(f.size / 1024 / 1024).toFixed(1)} MB`)

if (problems.length) {
  console.error('包检查未通过：')
  for (const p of problems) console.error(' - ' + p)
  process.exit(1)
}

// ---------- 写 zip ----------
const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function dosTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  return { time, day }
}

const localParts = []
const centralParts = []
let offset = 0
const now = new Date()
const { time, day } = dosTime(now)

for (const file of files) {
  const raw = readFileSync(file.full)
  const crc = crc32(raw)
  const packed = deflateRawSync(raw, { level: 9 })
  const name = Buffer.from(file.rel, 'utf8')

  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0x0800, 6)
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(time, 10)
  local.writeUInt16LE(day, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(packed.length, 18)
  local.writeUInt32LE(raw.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)

  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0x0800, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(time, 12)
  central.writeUInt16LE(day, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(packed.length, 20)
  central.writeUInt32LE(raw.length, 24)
  central.writeUInt16LE(name.length, 28)
  central.writeUInt16LE(0, 30)
  central.writeUInt16LE(0, 32)
  central.writeUInt16LE(0, 34)
  central.writeUInt16LE(0, 36)
  central.writeUInt32LE(0, 38)
  central.writeUInt32LE(offset, 42)

  localParts.push(local, name, packed)
  centralParts.push(central, name)
  offset += local.length + name.length + packed.length
}

const centralBuf = Buffer.concat(centralParts)
const eocd = Buffer.alloc(22)
eocd.writeUInt32LE(0x06054b50, 0)
eocd.writeUInt16LE(0, 4)
eocd.writeUInt16LE(0, 6)
eocd.writeUInt16LE(files.length, 8)
eocd.writeUInt16LE(files.length, 10)
eocd.writeUInt32LE(centralBuf.length, 12)
eocd.writeUInt32LE(offset, 16)
eocd.writeUInt16LE(0, 20)

mkdirSync(OUT_DIR, { recursive: true })
writeFileSync(OUT, Buffer.concat([...localParts, centralBuf, eocd]))

// ---------- 回读校验：确认 zip 能正常解出，且条目名都是 / 分隔 ----------
const zipBuf = readFileSync(OUT)
const eocdAt = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
if (eocdAt < 0) fail('zip 缺少中央目录结尾标记')
const entryCount = zipBuf.readUInt16LE(eocdAt + 10)
const cdOffset = zipBuf.readUInt32LE(eocdAt + 16)
if (entryCount !== files.length) fail(`zip 条目数不符：${entryCount} != ${files.length}`)

let at = cdOffset
for (let i = 0; i < entryCount; i++) {
  if (zipBuf.readUInt32LE(at) !== 0x02014b50) {
    fail('zip 中央目录损坏')
    break
  }
  const method = zipBuf.readUInt16LE(at + 10)
  const crc = zipBuf.readUInt32LE(at + 16)
  const csize = zipBuf.readUInt32LE(at + 20)
  const usize = zipBuf.readUInt32LE(at + 24)
  const nameLen = zipBuf.readUInt16LE(at + 28)
  const extraLen = zipBuf.readUInt16LE(at + 30)
  const commentLen = zipBuf.readUInt16LE(at + 32)
  const localAt = zipBuf.readUInt32LE(at + 42)
  const name = zipBuf.subarray(at + 46, at + 46 + nameLen).toString('utf8')
  if (name.includes('\\') || name.startsWith('/')) fail(`zip 条目路径不规范：${name}`)
  const localNameLen = zipBuf.readUInt16LE(localAt + 26)
  const localExtraLen = zipBuf.readUInt16LE(localAt + 28)
  const dataAt = localAt + 30 + localNameLen + localExtraLen
  const packedData = zipBuf.subarray(dataAt, dataAt + csize)
  const raw = method === 8 ? inflateRawSync(packedData) : packedData
  if (raw.length !== usize || crc32(raw) !== crc) fail(`zip 条目解压校验失败：${name}`)
  at += 46 + nameLen + extraLen + commentLen
}

const zipSize = statSync(OUT).size
console.log(`包检查通过：${files.length} 个文件，原始 ${(totalBytes / 1024 / 1024).toFixed(2)} MB`)
console.log(`已生成 ${relative(ROOT, OUT)}（${(zipSize / 1024 / 1024).toFixed(2)} MB，解压校验 ${entryCount} 条通过）`)
console.log('根目录：' + readdirSync(DIST).join(' / '))
for (const n of notes) console.log('提示：' + n)
