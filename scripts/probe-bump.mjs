/**
 * 撞墙的四种点法都必须能过去；隔太远则不许传送过去。
 *   node scripts/probe-bump.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9337
const PROFILE = `${process.env.TEMP}/edge-probe-bump`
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

/** 墙占 y=3 这一行（x0..2）；人从南侧过来。cell 是格子下标 */
const CASES = [
  { name: '点在墙正中', cell: [1, 3], pass: true },
  { name: '点在墙后一格', cell: [1, 2], pass: true },
  { name: '点在墙前一格', cell: [1, 4], pass: true },
  { name: '点在墙前两格', cell: [1, 5], pass: true },
  { name: '点在墙前五格', cell: [1, 8], pass: false },
]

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

  let failed = 0
  for (const c of CASES) {
    await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=16' })
    await sleep(2500)
    const ready = await evaluate(`window.__map?.ready() ?? false`)
    if (!ready) throw new Error('剧情没有停在等撞墙那一步')

    // 从走廊南边出发
    await evaluate(`window.__map.put(1.5, 9)`)
    await sleep(200)
    await evaluate(`window.__map.moveTo(${c.cell[0]}, ${c.cell[1]})`)
    await sleep(3200)

    const pos = await evaluate(`window.__map.pos()`)
    const passed = pos.y < 4
    console.log(
      `${c.name.padEnd(7)} → y=${pos.y.toFixed(2)}  ${passed ? '穿过去了' : '还在这边'}`,
      passed === c.pass ? '✓' : '✗',
    )
    if (passed !== c.pass) failed++
  }

  if (failed) throw new Error(`${failed} 个点法结果不对`)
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
