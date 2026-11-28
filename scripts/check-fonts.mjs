/**
 * 字号规矩：所有 CSS 字号必须走 --fs-*，canvas 字号必须走 fontOf()。
 * 运行：node scripts/check-fonts.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const errors = []

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

// CSS：font-size: 12px 这类写死；0 / inherit 放行
for (const file of readdirSync('src/styles').filter((f) => f.endsWith('.css'))) {
  const full = join('src/styles', file)
  const lines = readFileSync(full, 'utf8').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (/font-size:\s*[1-9]\d*px/.test(line)) {
      errors.push(`${full}:${i + 1} 字号写死，改成 var(--fs-*)：${line.trim()}`)
    }
  })
}

// canvas：ctx.font = '13px ...' 这类写死
for (const full of walk('src').filter((f) => /\.(ts|tsx)$/.test(f))) {
  const lines = readFileSync(full, 'utf8').split(/\r?\n/)
  lines.forEach((line, i) => {
    if (/ctx\.font\s*=\s*(['"`])[^'"`\n]*\d+px/.test(line)) {
      errors.push(`${full}:${i + 1} canvas 字号写死，改成 fontOf()：${line.trim()}`)
    }
  })
}

if (errors.length) {
  console.error(`字号检查未通过：${errors.length} 处`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}

console.log('字号检查通过：CSS 全部引用 --fs-*，canvas 全部引用 fontOf()')
