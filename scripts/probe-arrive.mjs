/**
 * 回归：玩家提前站进目标区域，等待挂上时也要立刻判为「到了」。
 * 撞墙前那段对话丢的就是这个：人早就站在墙角，之后再没有「刚进入」的变化。
 *   node scripts/probe-arrive.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9343
const PROFILE = `${process.env.TEMP}/edge-probe-arrive`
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

  // 先在墙上那段对话附近挂载地图
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=14' })
  await sleep(900)

  // 人主动站进墙角区域（此时剧本没有任何等待，区域记录因此「已经在这里」）
  await evaluate(`window.__map.put(1.5, 5)`)
  await sleep(500)
  console.log('站进去：', JSON.stringify(await snap()))

  // 这时才把「走到北墙」这个等待挂上
  await evaluate(`window.__game.getState().jump(13, {}, 'reset')`)
  await sleep(1200)

  const after = await snap()
  console.log('等待挂上之后：', JSON.stringify(after))

  if (after.waiting) throw new Error('人已经在区域里，等待却一直没被满足')
  if (!after.bubble.includes('可北边是墙')) {
    throw new Error(`没有出现撞墙前的那句对话，当前：${JSON.stringify(after)}`)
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
