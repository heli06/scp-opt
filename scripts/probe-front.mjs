/**
 * 复现「点墙前那一格，什么都没发生」。
 * 用真实鼠标事件点画布，走玩家那条路径。
 *   node scripts/probe-front.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9344
const PROFILE = `${process.env.TEMP}/edge-probe-front`
rmSync(PROFILE, { recursive: true, force: true })
mkdirSync('prototype/e2e', { recursive: true })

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
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(`prototype/e2e/${name}.png`, Buffer.from(data, 'base64'))
}
async function clickAt(pt, label) {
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
  console.log(`  点击「${label}」→ ${JSON.stringify(pt)}`)
  await sleep(400)
}

const snap = () =>
  evaluate(`(() => {
    const g = window.__game.getState()
    const p = window.__map.pos()
    return {
      cursor: g.cursor,
      bubble: g.bubble?.text ?? '',
      waiting: g.waiting ? g.waiting.event + (g.waiting.zone ? ':' + g.waiting.zone : '') : null,
      pos: { x: +p.x.toFixed(2), y: +p.y.toFixed(2) },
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

  // 停在「再往北走到底」这句上，人还在走廊中段
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=12' })
  await sleep(1200)
  await evaluate(`window.__map.put(1.5, 8)`)
  await sleep(400)
  console.log('起始：', JSON.stringify(await snap()))

  // 真实点一下墙前那一格（cell 1,4）
  const pt = await evaluate(`window.__map.screen(1, 4)`)
  await clickAt(pt, '墙前那一格')
  console.log('点完：', JSON.stringify(await snap()))

  // 跟着看 10 秒
  for (let i = 0; i < 20; i++) {
    await sleep(500)
    const s = await snap()
    if (i % 4 === 0) console.log(`  ${(i + 1) * 0.5}s`, JSON.stringify(s))
    if (s.pos.y < 3 || s.bubble.includes('过来了')) {
      console.log('穿过去了：', JSON.stringify(s))
      await shot('front-passed')
      return
    }
  }
  await shot('front-stuck')
  throw new Error(`十秒内没有撞过去：${JSON.stringify(await snap())}`)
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
