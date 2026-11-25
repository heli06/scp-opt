/**
 * 回归：靠「推进」走到等待标记上时，等待必须挂上。
 * （画面不动的那条分支曾经漏了 waitingFlag，导致标记达成也没人听）
 *   node scripts/probe-wait.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9342
const PROFILE = `${process.env.TEMP}/edge-probe-wait`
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

  // 从「等一下要去 OA 申请」那两句对话之前开始，一路靠推进走到等待标记
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=56&ins=1&pet=1' })
  await sleep(7000)

  const snap = await evaluate(`(() => {
    const g = window.__game.getState()
    return { cursor: g.cursor, waiting: g.waitingFlag, pending: g.pending ? 'Y' : 'N' }
  })()`)
  console.log('状态：', JSON.stringify(snap))

  if (snap.waiting !== 'oa.dtest.submitted') {
    throw new Error(`走到等待步骤却没挂上等待：waiting=${snap.waiting}`)
  }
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
