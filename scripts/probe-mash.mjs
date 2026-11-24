/**
 * 连点：每 120ms 点一下，台词必须跟着翻，且不能跳过等待。
 *   node scripts/probe-mash.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9347
const PROFILE = `${process.env.TEMP}/edge-probe-mash`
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
    return { cursor: g.cursor, bubble: g.bubble?.text ?? '', waiting: g.waiting ? g.waiting.event : null }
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

  // 从第二幕开头那几句连点：bubble → bubble → wait → bubble ...
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=8' })
  await sleep(1400)
  console.log('起始：', JSON.stringify(await snap()))

  const pt = await evaluate(`(() => {
    const c = document.querySelector('.map__canvas')
    const r = c.getBoundingClientRect()
    return { x: r.left + r.width * 0.7, y: r.top + r.height * 0.8 }
  })()`)

  const seen = []
  for (let i = 0; i < 10; i++) {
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
    await sleep(120)
    const s = await snap()
    seen.push(`${s.cursor}${s.bubble ? ':' + s.bubble.slice(0, 6) : ''}${s.waiting ? '/' + s.waiting : ''}`)
  }
  console.log('连点过程：', seen.join('  '))

  const after = await snap()
  console.log('连点后：', JSON.stringify(after))
  if (after.cursor < 9) throw new Error(`连点十下，台词一下都没翻（cursor=${after.cursor}）`)
  console.log('通过')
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
