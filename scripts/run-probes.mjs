/**
 * 串行跑分片测试：一个挂了不影响后面，最后给一张表。
 * 每个 probe 自己起浏览器、自己占端口，所以必须串行。
 */
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

const ONLY = process.argv.slice(2)
const ORDER = [
  'probe-checkpoints.mjs',
  'probe-infil.mjs',
  'probe-checkpoint.mjs',
  'probe-reason.mjs',
  'probe-delivery.mjs',
  'probe-wait.mjs',
  'probe-notify.mjs',
  'probe-oa.mjs',
  'probe-push.mjs',
  'probe-arrive.mjs',
  'probe-bump.mjs',
  'probe-front.mjs',
  'probe-tail.mjs',
  'probe-fast.mjs',
  'probe-mash.mjs',
  'probe-audio.mjs',
  'probe-debug.mjs',
  'probe-errors.mjs',
  'probe-badend.mjs',
  'probe-defense.mjs',
]

const all = readdirSync('scripts').filter((f) => /^probe-.*\.mjs$/.test(f))
const list = ONLY.length ? ONLY : [...ORDER.filter((f) => all.includes(f)), ...all.filter((f) => !ORDER.includes(f)).sort()]

console.log(`串行跑 ${list.length} 个探针\n`)
const results = []

for (const file of list) {
  const t0 = Date.now()
  process.stdout.write(`▶ ${file} ... `)
  const r = spawnSync(process.execPath, [`scripts/${file}`], {
    stdio: 'pipe',
    encoding: 'utf8',
    timeout: 240000,
  })
  const sec = ((Date.now() - t0) / 1000).toFixed(1)
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  const ok = r.status === 0
  results.push({ file, ok, sec })
  console.log(ok ? `OK ${sec}s` : `FAIL ${sec}s`)
  if (!ok) {
    const tail = out.trim().split('\n').slice(-8).join('\n')
    if (tail) console.log(tail.replace(/^/gm, '    '))
  }
}

const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length}/${results.length} 通过`)
if (bad.length) {
  console.log(`失败：${bad.map((b) => b.file).join(' / ')}`)
  process.exitCode = 1
}
