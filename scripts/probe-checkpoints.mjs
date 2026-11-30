/**
 * 检查点冒烟：确认所有检查点都落在剧本里，而且跳过去不会掉回开头。
 * 不做剧情断言，只测“位置对不对”。
 */
import { boot } from './lib/harness.mjs'
import { setTimeout as sleep } from 'node:timers/promises'

const h = await boot({ port: 9374, profile: 'prototype/.cp-probe', dir: 'prototype/probe' })

try {
  await h.navigate('http://localhost:5173/?reset=1&skipTitle=1&debug=1', 3000)
  const marks = await h.ev(`window.__cpMarks ?? null`)
  if (!Array.isArray(marks) || marks.length === 0) throw new Error('页面没有暴露 __cpMarks')
  const bad = marks.filter((m) => m.step < 0)
  if (bad.length) throw new Error(`有检查点找不到 mark：${bad.map((m) => m.mark).join(', ')}`)
  console.log(`检查点 ${marks.length} 个，mark 全部存在`)

  let fail = 0
  for (let i = 0; i < marks.length; i++) {
    await h.navigate(`http://localhost:5173/?reset=1&cp=${i}`, 2500)
    const st = await h.ev(`(() => { const g = window.__game.getState(); return { cursor: g.cursor, scene: g.scene } })()`)
    const m = marks[i]
    const ok = st && st.scene !== 'boot' && st.cursor >= m.step - 1 && st.cursor <= m.step + 12
    if (!ok) {
      fail += 1
      console.log(`  ✗ ${i} ${m.label}（mark ${m.step}）→ ${JSON.stringify(st)}`)
    }
  }
  if (fail) throw new Error(`${fail} 个检查点落点不对`)

  // key 形式也要能用
  await h.navigate('http://localhost:5173/?reset=1&cp=cp.ch06.anchor', 2500)
  const keyed = await h.ev(`window.__game.getState().scene`)
  console.log('key 形式落到：', keyed)
  if (keyed === 'boot') throw new Error('?cp=cp.ch06.anchor 没有生效')

  console.log(`✔ ${marks.length} 个检查点全部可用`)
} catch (e) {
  await h.shot('probe-checkpoints-fail')
  console.error('失败：', e.message)
  process.exitCode = 1
} finally {
  h.close()
}
