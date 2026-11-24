/**
 * 快速连点：看「往南到第二个路口」这条到达判定还能不能触发。
 *   node scripts/probe-fast.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9346
const PROFILE = `${process.env.TEMP}/edge-probe-fast`
rmSync(PROFILE, { recursive: true, force: true })

const browser = spawn(
  EDGE,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--window-size=800,1400',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

let ws
let seq = 0
const waiting = new Map()
const send = (method, params = {}) => {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }))
}
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true })
  return r.result?.value
}
const snap = () =>
  evaluate(`(() => {
    const g = window.__game.getState()
    const p = window.__map.pos()
    return {
      cursor: g.cursor,
      bubble: g.bubble?.text ?? '',
      waiting: g.waiting ? g.waiting.event + ':' + (g.waiting.zone ?? '') : null,
      pos: { x: +p.x.toFixed(1), y: +p.y.toFixed(1) },
      walk: window.__map.state(),
    }
  })()`)

async function main() {
  let url
  for (let i = 0; i < 40 && !url; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json())
      url = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl
    } catch {
      /* 等 */
    }
    if (!url) await sleep(250)
  }
  ws = new WebSocket(url)
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    const w = waiting.get(m.id)
    if (!w) return
    waiting.delete(m.id)
    m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result)
  }
  await new Promise((r) => (ws.onopen = r))
  await send('Page.enable')
  await send('Runtime.enable')

  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=8' })
  await sleep(1300)
  console.log('起始：', JSON.stringify(await snap()))

  // 像玩家那样：一直点屏幕上能看到的、往南最远的那个格子，快速连点
  for (let i = 0; i < 16; i++) {
    const pt = await evaluate(`(() => {
      let best = null
      for (let y = 6; y < 30; y++) {
        for (let x = 7; x < 13; x++) {
          const c = window.__map.probeCell(x, y)
          if (c.solid || !c.path) continue
          const s = window.__map.screen(x, y)
          if (s.y > 1250) continue
          if (!best || s.y > best.sy) best = { ...s, sy: s.y, cell: { x, y } }
        }
      }
      return best
    })()`)
    if (!pt) break
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', {
        type,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        button: 'left',
        clickCount: 1,
      })
      await sleep(4)
    }
    if (i === 0) console.log('第一下点到：', JSON.stringify(pt.cell))
    await sleep(180)
  }
  console.log('连点完：', JSON.stringify(await snap()))

  for (let i = 0; i < 16; i++) {
    await sleep(500)
    const s = await snap()
    console.log(`  ${(i + 1) * 0.5}s`, JSON.stringify(s))
    if (s.cursor >= 10) {
      console.log('到达判定正常触发：', JSON.stringify(s))
      return
    }
  }
  throw new Error(`连点之后到达判定没触发：${JSON.stringify(await snap())}`)
}

main()
  .catch((e) => {
    console.error('失败：', e.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(200)
    ws?.close()
    browser.kill()
  })
