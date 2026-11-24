/** 打印页面里的运行时异常，用来查地图黑屏 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9336
const URL = process.argv[2] ?? 'http://localhost:5173/?reset=1&step=17'
const PROFILE = `${process.env.TEMP}/edge-probe-err`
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
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails
      console.log('异常：', d.exception?.description ?? d.text)
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      console.log('console.error：', m.params.args.map((a) => a.value ?? a.description).join(' '))
    }
    const w = waiting.get(m.id)
    if (!w) return
    waiting.delete(m.id)
    m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result)
  }
  await new Promise((r) => (ws.onopen = r))
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Page.navigate', { url: URL })
  await sleep(4000)

  const info = await send('Runtime.evaluate', {
    expression: `(() => {
      const map = document.querySelector('.map')
      const kids = map ? [...map.children].map((el) => {
        const cs = getComputedStyle(el)
        return el.className + ' | opacity=' + cs.opacity + ' bg=' + cs.backgroundColor + ' z=' + cs.zIndex
      }) : []
      const stage = document.querySelector('.stage > *')
      const all = [document.querySelector('.map__canvas')].filter(Boolean).map((el) => {
        const r = el.getBoundingClientRect()
        return 'canvas rect ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' @' + Math.round(r.top)
      })
      return { kids, all, stage: stage?.className ?? '' }
    })()`,
    returnByValue: true,
  })
  console.log(JSON.stringify(info.result?.value, null, 1))

  // 用 CDP 自己截图，排除 --screenshot 的虚拟时间干扰
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync('prototype/probe-shot.png', Buffer.from(shot.data, 'base64'))
  console.log('已截图 prototype/probe-shot.png')
}

main()
  .catch((e) => console.error('失败：', e.message))
  .finally(async () => {
    await sleep(200)
    ws?.close()
    browser.kill()
  })
