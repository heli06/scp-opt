/**
 * 单个行为的精确测量：别人主动发消息时，应该先「正在输入」两秒再出现。
 *   node scripts/probe.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9334
const PROFILE = `${process.env.TEMP}/edge-probe`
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

  // 直接落在「她主动发消息」那一步
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=52&ins=1&pet=1' })

  const t0 = Date.now()
  let typedAt = 0
  let msgAt = 0
  for (let i = 0; i < 80; i++) {
    const s = await evaluate(`({
      typing: document.querySelectorAll('.link-typing').length,
      msg: [...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('有结果了没')),
    })`)
    if (!typedAt && s.typing) typedAt = Date.now() - t0
    if (s.msg) {
      msgAt = Date.now() - t0
      break
    }
    await sleep(100)
  }

  console.log(`正在输入出现：${typedAt}ms`)
  console.log(`消息出现：${msgAt}ms`)
  if (!msgAt) throw new Error('一直没有收到消息')
  if (msgAt < 1500) throw new Error(`太快了：${msgAt}ms，应该等两秒`)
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
