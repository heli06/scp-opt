/**
 * 第四幕九楼视觉检查：白天外层门、贴窃听器按钮、门内屠夫气泡、夜间走廊、
 * 玩家图标、电梯上下行。全部用真实鼠标事件点按钮。
 *   node scripts/probe-floor9.mjs
 */
import { writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { boot } from './lib/harness.mjs'

const h = await boot({ port: 9362, profile: 'prototype/.probe-floor9', dir: 'prototype/e2e' })
const ev = h.ev
const nav = h.navigate
const shot = h.shot

async function still(name, ms = 900) {
  await sleep(ms)
  await shot(name)
  console.log(`  截图 ${name}`)
}

async function main() {
  // 白天：九楼电梯厅与外层刷卡门
  await nav('http://localhost:5173/?reset=1&cp=cp.ch04.floor9&debug=1', 3200)
  await still('ch04-floor9-day', 600)

  let doorOpen = false
  for (let i = 0; i < 36; i++) {
    doorOpen = (await ev(`window.__map?.door?.().open === true`)) === true
    if (doorOpen) break
    await sleep(200)
  }
  console.log('  外层刷卡门打开：', doorOpen ? '是' : '否')
  if (doorOpen) await shot('ch04-door-open')

  // 白天：办公室门外、贴上去按钮、门内屠夫四句
  await nav('http://localhost:5173/?reset=1&cp=cp.ch04.evening&debug=1', 3200)
  const act = await ev(
    `(window.__script ?? []).findIndex((s) => s.t === 'wait' && s.event === 'act')`,
  )
  console.log('  act 步骤：', act)
  if (act >= 0) {
    await ev(`window.__game.getState().jump(${act}, window.__game.getState().flags, 'merge')`)
    await sleep(1000)
    await ev(`window.__map?.put(11.5, 10.5)`)
    await sleep(1000)
    await shot('ch04-corridor-day')
    console.log('  截图 ch04-corridor-day')
    const clicked = await h.click('[data-test="map-act"]')
    console.log('  贴上去按钮：', clicked ? '已点' : '没找到')
    await sleep(700)
    await shot('ch04-butch-bubble')
    console.log('  截图 ch04-butch-bubble')
  }

  // 夜间走廊：莉娜、保安手电、三句开场
  await nav('http://localhost:5173/?reset=1&cp=cp.ch04.night&debug=1', 3200)
  await still('ch04-corridor-night', 600)
  const pp = await ev(`window.__map?.pos()`)
  const p = pp
    ? await ev(`window.__map?.screen(${Math.floor(pp.x)}, ${Math.floor(pp.y)})`)
    : null
  if (p) {
    const clip = {
      x: Math.max(0, p.x - 120),
      y: Math.max(0, p.y - 120),
      width: 240,
      height: 240,
      scale: 1,
    }
    const { data } = await h.send('Page.captureScreenshot', { format: 'png', clip })
    writeFileSync(`${h.dir}/ch04-icon.png`, Buffer.from(data, 'base64'))
    console.log('  截图 ch04-icon')
  }

  // 电梯：1F→9F 与 9F→1F
  const lifts = await ev(`(window.__script ?? [])
    .map((s, i) => (s.t === 'cinematic' && s.style === 'elevator' ? { i, floor: s.lines?.[0] ?? '' } : null))
    .filter(Boolean)`)
  console.log('  电梯步骤：', JSON.stringify(lifts))
  if (Array.isArray(lifts) && lifts[0]) {
    await ev(`window.__game.getState().jump(${lifts[0].i}, window.__game.getState().flags, 'merge')`)
    await still('ch04-elevator-up', 1000)
    await still('ch04-elevator-open', 1700)
  }
  if (Array.isArray(lifts) && lifts[1]) {
    await ev(`window.__game.getState().jump(${lifts[1].i}, window.__game.getState().flags, 'merge')`)
    await still('ch04-elevator-down', 1300)
  }

  const state = await ev(`(() => {
    const g = window.__game.getState()
    return {
      cur: g.cursor,
      step: (window.__script ?? [])[g.cursor]?.t,
      flags: Object.keys(g.flags).filter((k) => k.startsWith('ch04') || k.startsWith('wall.') || k.startsWith('meme') || k.startsWith('sms')),
    }
  })()`)
  console.log('  状态：', JSON.stringify(state))
  console.log('✔ 九楼视觉检查完成')
}

main()
  .catch(async (e) => {
    console.error('失败：', e.message)
    await shot('ch04-probe-fail')
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(150)
    h.close()
  })
