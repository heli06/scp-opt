/**
 * 验证「关掉 SCP-Link 之后，别人发来的消息照样送达」。
 *   node scripts/probe-push.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9335
const PROFILE = `${process.env.TEMP}/edge-probe-push`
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

  // 落在投递那一步：Sylvia 会在两秒后发消息
  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=50&ins=1&pet=1' })
  await sleep(1800)

  // 立刻退出 SCP-Link，回到桌面
  const closed = await evaluate(`(() => {
    const b = document.querySelector('.link__back')
    if (!b) return false
    b.click()
    return true
  })()`)
  if (!closed) throw new Error('没找到 SCP-Link 的返回键')
  await sleep(600)

  const onDesktop = await evaluate(`!document.querySelector('.link__chat') && !!document.querySelector('.app__label')`)
  if (!onDesktop) throw new Error('没有回到桌面')

  // 等投递完成
  await sleep(3200)

  const badge = await evaluate(`(() => {
    const app = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes('SCP-Link'))
    const b = app?.querySelector('.app__badge')
    return b ? Number(b.textContent) : 0
  })()`)

  console.log(`桌面：${onDesktop ? '已退出 SCP-Link' : '仍在应用内'}`)
  console.log(`SCP-Link 图标角标：${badge}`)
  if (!badge) throw new Error('退出应用后消息没有送达（图标没有角标）')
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
