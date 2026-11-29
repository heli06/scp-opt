import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const CONTENT_DIR = 'src/content'
const MAP_FILE = 'src/map/alley.ts'

const ALLOWED = new Set([
  'cinematic',
  'phone',
  'map',
  'bubble',
  'wait',
  'openWall',
  'setFlag',
  'chat',
  'choice',
  'install',
  'waitFlag',
  'mark',
  'badend',
  'push',
  'label',
  'jump',
  'file',
  'recall',
  'end',
  'minigame',
  'takeover',
])

/** 这些标记由界面/代码在运行时写入，剧本里不会出现 setFlag */
const RUNTIME_FLAGS = [
  /^ch02\.done(\.d\d+)?$/,
  /^ch02\.added(\.d\d+)?$/,
  /^oa\.dtest\.submitted$/,
  /^oa\.vax\.done$/,
  /^notice\.read$/,
  /^app\.[a-z]+$/,
  /^ad\.done$/,
  /^pet\.installed$/,
  /^pet\.said\./,
  /^link\.installed$/,
  /^mail\.[a-z.]+$/,
  /^hypno\.[a-z.]+$/,
  /^meme\.[a-z.]+$/,
  /^read\.mail\.[a-z]+$/,
  /^read\.after\.[a-z.]+$/,
  /^seen\..+$/,
  // 推理完成由面板写入
  /^reason\.[a-z]+\.done$/,
  // 钓鱼工具与注入
  /^oa\.phish\.(available|done)$/,
  /^phish\.[a-z.]+$/,
  // 莉娜手机：读完每一份、看完名片
  /^read\.lina\.[a-z_]+$/,
  // 特遣队
  /^oa\.team\.(available|submitted|rejected)$/,
  // 精神催眠
  /^oa\.hypno\.(available|done)$/,
  // 访客许可
  /^sms\.permit$/,
  /^sms\.expired$/,
  /^sms\.thanks$/,
]

const THREADS = new Set(['sylvia', 'd8832', 'd9104', 'sys', 'lina', 'team', 'tutu'])

let errors = 0
let files = 0
let steps = 0
const records = []

function fail(file, index, message) {
  errors += 1
  const at = index === null ? file : `${file} [${index}]`
  console.error(`  ✗ ${at} ${message}`)
}

const entries = readdirSync(CONTENT_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
if (entries.length === 0) {
  console.error(`内容目录里没有 json：${CONTENT_DIR}`)
  process.exit(1)
}

for (const file of entries) {
  const full = join(CONTENT_DIR, file)
  let data
  try {
    data = JSON.parse(readFileSync(full, 'utf8'))
  } catch (err) {
    fail(file, null, `JSON 解析失败：${err.message}`)
    continue
  }

  files += 1

  if (!Array.isArray(data.steps) || data.steps.length === 0) {
    fail(file, null, '缺少非空的 steps 数组')
    continue
  }

  data.steps.forEach((step, i) => {
    steps += 1
    records.push({ file, i, step })
    if (!step || typeof step !== 'object') {
      fail(file, i, '不是对象')
      return
    }
    if (!ALLOWED.has(step.t)) {
      fail(file, i, `未知指令类型 t=${step.t}`)
      return
    }
    if (step.t === 'minigame' && !['drone', 'finale'].includes(step.kind)) {
      fail(file, i, `minigame 的 kind 不认识：${step.kind}`)
      return
    }
    if (step.t === 'minigame' && !['drone', 'finale'].includes(step.kind)) {
      fail(file, i, `minigame 的 kind 不认识：${step.kind}`)
      return
    }
    if (step.t === 'cinematic') {
      const hasText = typeof step.text === 'string' && step.text.trim().length > 0
      const hasLines =
        Array.isArray(step.lines) &&
        step.lines.length > 0 &&
        step.lines.every((l) => typeof l === 'string' && l.trim().length > 0)
      if (!hasText && !hasLines) {
        fail(file, i, 'cinematic 需要 text 或非空的 lines')
      }
      if (step.style != null && !['subtitle', 'type', 'mss19', 'elevator', 'pet'].includes(step.style)) {
        fail(file, i, `cinematic 的 style 不认识：${step.style}`)
      }
    }
    if (step.t === 'end' && (typeof step.title !== 'string' || !step.title.trim())) {
      fail(file, i, 'end 缺少 title')
    }
    if (step.t === 'chat') {
      if (typeof step.who !== 'string' || !step.who.trim()) fail(file, i, 'chat 缺少 who')
      if (typeof step.text !== 'string' || !step.text.trim()) fail(file, i, 'chat 缺少 text')
    }
    if (step.t === 'bubble' && (typeof step.text !== 'string' || !step.text.trim())) {
      fail(file, i, 'bubble 缺少 text')
    }
    if (step.t === 'choice') {
      if (!Array.isArray(step.options) || step.options.length === 0) {
        fail(file, i, 'choice 缺少非空的 options')
      } else {
        step.options.forEach((o, k) => {
          if (!o || typeof o.label !== 'string' || !o.label.trim()) {
            fail(file, i, `choice 第 ${k + 1} 个选项缺少 label`)
          }
        })
      }
    }
    if (step.t === 'waitFlag' && (typeof step.key !== 'string' || !step.key.trim())) {
      fail(file, i, 'waitFlag 缺少 key')
    }
    if (step.t === 'choice' && step.thread != null && !THREADS.has(step.thread)) {
      fail(file, i, `选项的会话不存在：${step.thread}`)
    }
    if (step.t === 'push' && (typeof step.thread !== 'string' || !step.thread.trim())) {
      fail(file, i, 'push 缺少 thread')
    }
    if (step.t === 'phone' && step.tab != null) {
      const tabs = ['chat', 'task', 'notice', 'oa', 'me']
      if (!tabs.includes(step.tab)) fail(file, i, `phone 的 tab 不认识：${step.tab}`)
    }
    if (step.t === 'label' && (typeof step.id !== 'string' || !step.id.trim())) {
      fail(file, i, 'label 缺少 id')
    }
    if (step.t === 'jump' && (typeof step.to !== 'string' || !step.to.trim())) {
      fail(file, i, 'jump 缺少 to')
    }
  })
}

/* ---------- 跨文件的流程连通性 ---------- */

const labels = new Map()
const usedLabels = new Set()
const setKeys = new Set()
const waitFlags = []
const waitZones = []

for (const { file, i, step } of records) {
  if (step.t === 'label') {
    if (labels.has(step.id)) fail(file, i, `标签重复：${step.id}`)
    labels.set(step.id, i)
  }
  if (step.t === 'setFlag') setKeys.add(step.key)
  if (step.t === 'openWall') setKeys.add(`wall.${step.wall}`)
  if (step.t === 'waitFlag') waitFlags.push({ file, i, key: step.key })
  if (step.t === 'wait' && step.zone) waitZones.push({ file, i, zone: step.zone })
  if (step.t === 'jump') usedLabels.add(step.to)
  if (step.t === 'choice') {
    for (const o of step.options ?? []) if (o?.goto) usedLabels.add(o.goto)
  }
}

// 跳转目标必须存在
for (const { file, i, step } of records) {
  if (step.t === 'jump' && !labels.has(step.to)) {
    fail(file, i, `jump 指向不存在的标签：${step.to}`)
  }
  if (step.t === 'choice') {
    for (const o of step.options ?? []) {
      if (o?.goto && !labels.has(o.goto)) {
        fail(file, i, `选项跳转到不存在的标签：${o.goto}`)
      }
    }
  }
  if (step.t === 'push' && !THREADS.has(step.thread)) {
    fail(file, i, `push 的会话不存在：${step.thread}`)
  }
}

// 等待的标记必须有人写
for (const { file, i, key } of waitFlags) {
  const fromScript = setKeys.has(key)
  const fromRuntime = RUNTIME_FLAGS.some((re) => re.test(key))
  if (!fromScript && !fromRuntime) {
    fail(file, i, `等待的标记 ${key} 没有任何地方会写它，流程会卡死`)
  }
}

// 等待的区域必须在实际地图里
// 区域名从所有地图文件里收集
const MAP_FILES = ['src/map/alley.ts', 'src/map/company.ts']
const mapSrc = MAP_FILES.map((f) => readFileSync(f, 'utf8')).join('\n')
const zones = new Set([...mapSrc.matchAll(/\b(z_[a-z_0-9]+)\s*:/g)].map((m) => m[1]))
for (const { file, i, zone } of waitZones) {
  if (!zones.has(zone)) {
    fail(file, i, `等待的区域在地图里不存在：${zone}（现有 ${[...zones].join(' / ')}）`)
  }
}

// 死标签：定义了但没人跳过去（可能是漏了跳转）
for (const [id, at] of labels) {
  if (!usedLabels.has(id)) {
    fail(join(CONTENT_DIR, '…'), at, `标签 ${id} 没有任何跳转指向它，那段剧情永远走不到`)
  }
}

if (errors > 0) {
  console.error(`\n内容校验未通过：${errors} 处问题（${files} 个文件）`)
  process.exit(1)
}

console.log(
  `内容校验通过：${files} 个文件 / ${steps} 条指令 / ${labels.size} 个标签 / ` +
    `${waitFlags.length} 个等待标记 / ${waitZones.length} 个等待区域`,
)
