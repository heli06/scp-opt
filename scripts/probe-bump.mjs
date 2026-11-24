/** 验证撞墙触发：把角色挪到墙前，看剧情是否自己推进 */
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

  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=16' })
  await sleep(2600)

  const before = await evaluate(`window.__map ? { pos: window.__map.pos(), ready: window.__map.ready() } : null`)
  console.log('就位：', JSON.stringify(before))
  if (!before) throw new Error('地图探针没挂上')

  // 从走廊南边点墙：看它能不能自己走到位并撞进去
  await evaluate(`window.__map.put(1.5, 12)`)
  await sleep(300)
  await evaluate(`window.__map.moveTo(1.5, 3.2)`)
  await sleep(2600)

  const after = await evaluate(`window.__map.pos()`)
  const bubble = await evaluate(`document.querySelector('.bub__text')?.textContent ?? ''`)
  console.log('撞后位置：', JSON.stringify(after))
  console.log('当前气泡：', bubble)

  if (after.y > 4) throw new Error('没有穿过去：角色还在墙南侧')
  if (!bubble) throw new Error('剧情没有推进：撞完没有任何后续')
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
