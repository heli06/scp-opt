/**
 * 无人机大地图：从 cp.ch05.drone 起，自动把三段引完，拍关键状态。
 *   node scripts/probe-drone.mjs
 */
import { setTimeout as sleep } from 'node:timers/promises'
import { boot } from './lib/harness.mjs'

const h = await boot({ port: 9367, profile: 'prototype/.probe-drone-2', dir: 'prototype/probe' })
const { ev, click, shot, navigate } = h

async function clickArena(x, y) {
  const r = await ev(`(() => {
    const el = document.querySelector('.drone__arena');
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top, w: b.width, h: b.height };
  })()`)
  if (!r) return false
  const v = (await ev(`window.__mg?.view?.() ?? null`)) ?? { w: 750, h: 1248 }
  const px = r.x + (x / v.w) * r.w
  const py = r.y + (y / v.h) * r.h
  for (const type of ['mousePressed', 'mouseReleased']) {
    await h.send('Input.dispatchMouseEvent', {
      type,
      x: Math.round(px),
      y: Math.round(py),
      button: 'left',
      clickCount: 1,
    })
    await sleep(4)
  }
  return true
}

async function main() {
  await navigate('http://localhost:5173/?cp=cp.ch05.drone&debug=1', 3200)

  for (let i = 0; i < 30; i++) {
    if (await ev(`!!window.__mg && !!document.querySelector('.drone__arena')`)) break
    await sleep(300)
  }
  await shot('drone-01-start')
  console.log('开场：', await ev(`JSON.stringify({ phase: window.__mg.state().phase, beat: window.__mg.state().beat })`))

  const seen = new Set()
  let last = ''
  let startClicked = false
  let lastDown = 0
  let flashed = false
  const t0 = Date.now()

  for (let step = 0; step < 900; step++) {
    if (Date.now() - t0 > 120000) {
      console.log('最后状态：', JSON.stringify(await ev(`window.__mg?.state?.() ?? null`)))
      throw new Error('无人机关卡超时')
    }
    const st = await ev(`window.__mg?.state?.() ?? null`)
    if (!st) {
      // 投完闪光后组件会卸载、进入后面的过场，这是正常结束
      const gone = await ev(`!document.querySelector('.drone')`)
      if (flashed && gone && lastDown === 3) {
        await shot('drone-09-done')
        console.log('结束：闪光后离开小游戏，已制服 3')
        console.log('通过')
        return
      }
      await sleep(300)
      continue
    }
    lastDown = st.down
    const key = `${st.phase}/${st.beat}/${st.guard?.state}`
    if (key !== last) {
      last = key
      console.log(`${st.phase.padEnd(9)} beat ${st.beat} · 保安 ${st.guard.state} · 已制服 ${st.down}`)
    }
    if (step % 25 === 0) {
      console.log('  ...', key, 'drone', Math.round(st.drone.x), Math.round(st.drone.y), 'guard', Math.round(st.guard.x), Math.round(st.guard.y), 'lost', st.guard.lost.toFixed(2))
    }

    if (st.phase === 'setup' && st.canStart && !startClicked) {
      startClicked = true
      await click('[data-test="drone-start"]')
      await sleep(500)
      continue
    }

    if (st.phase === 'lure') {
      if (!seen.has('chase') && st.guard.state === 'chase') {
        seen.add('chase')
        await shot('drone-03-chase')
      }
      if (!seen.has('beat1') && st.beat === 1) {
        seen.add('beat1')
        await shot('drone-05-server')
      }
      if (!seen.has('beat2') && st.beat === 2) {
        seen.add('beat2')
        await shot('drone-06-archive')
      }
      const p = await ev(`window.__mg.guide()`)
      if (p) await clickArena(p.x, p.y)
      await sleep(360)
      continue
    }

    if (st.phase === 'takedown' && !seen.has('takedown')) {
      seen.add('takedown')
      await shot('drone-04-takedown')
      await sleep(300)
      continue
    }

    if (st.phase === 'finale') {
      if (!seen.has('finale')) {
        seen.add('finale')
        await shot('drone-07-finale')
      }
      if (!seen.has('banter') && st.chatter > 2.2) {
        seen.add('banter')
        await shot('drone-07b-banter')
      }
      if (st.canFlash) {
        if (!seen.has('ready')) {
          seen.add('ready')
          await shot('drone-07c-ready')
          // 等开会的人把话说完再投，顺带确认按钮一直亮着
          await sleep(1600)
          continue
        }
        await click('[data-test="drone-flash"]')
        flashed = true
        await sleep(500)
        continue
      }
      // 玩家自己把无人机飞进投放圈
      const p = await ev(`window.__mg.guide()`)
      if (p) await clickArena(p.x, p.y)
      await sleep(340)
      continue
    }

    if (st.phase === 'flash' && !seen.has('flash')) {
      seen.add('flash')
      await shot('drone-08-flash')
      await sleep(600)
      continue
    }

    if (st.phase === 'done') {
      await shot('drone-09-done')
      const final = await ev(`window.__mg.state()`)
      console.log('结束：', final.phase, '已制服', final.down)
      if (final.down !== 3) throw new Error(`只制服了 ${final.down} 个`)
      console.log('通过')
      return
    }

    await sleep(300)
  }
  throw new Error('无人机关卡超时')
}

main()
  .catch((e) => {
    console.error('失败：', e.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(200)
    h.close()
  })
