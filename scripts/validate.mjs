import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const CONTENT_DIR = 'src/content'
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
  'end',
])

let errors = 0
let files = 0
let steps = 0

function fail(file, index, message) {
  errors += 1
  const at = index === null ? file : `${file} [${index}]`
  console.error(`  ✗ ${at} ${message}`)
}

const entries = readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.json'))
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
    if (!step || typeof step !== 'object') {
      fail(file, i, '不是对象')
      return
    }
    if (!ALLOWED.has(step.t)) {
      fail(file, i, `未知指令类型 t=${step.t}`)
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
      if (step.style != null && step.style !== 'subtitle' && step.style !== 'type') {
        fail(file, i, `cinematic 的 style 只能是 subtitle 或 type，收到 ${step.style}`)
      }
    }
    if (step.t === 'end' && (typeof step.title !== 'string' || !step.title.trim())) {
      fail(file, i, 'end 缺少 title')
    }
    if (step.t === 'chat') {
      if (typeof step.who !== 'string' || !step.who.trim()) fail(file, i, 'chat 缺少 who')
      if (typeof step.text !== 'string' || !step.text.trim()) fail(file, i, 'chat 缺少 text')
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
    if (step.t === 'push' && (typeof step.thread !== 'string' || !step.thread.trim())) {
      fail(file, i, 'push 缺少 thread')
    }
    if (step.t === 'phone' && step.tab != null) {
      const tabs = ['chat', 'task', 'notice', 'oa', 'me']
      if (!tabs.includes(step.tab)) fail(file, i, `phone 的 tab 不认识：${step.tab}`)
    }
  })
}

if (errors > 0) {
  console.error(`\n内容校验未通过：${errors} 处问题（${files} 个文件）`)
  process.exit(1)
}

console.log(`内容校验通过：${files} 个文件 / ${steps} 条指令`)
