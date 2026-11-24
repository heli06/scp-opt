/** 一次性排查：量一下聊天区、选项条、外层滚动容器的实际尺寸 */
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

  await send('Page.navigate', { url: 'http://localhost:5173/?reset=1&step=55&ins=1&pet=1' })
  await sleep(3000)

  const data = await evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
    const body = q('.link__body');
    const chat = q('.link-chat');
    const msgs = q('.link-chat__msgs');
    const bar = q('.link-choice');
    return {
      body: box(body),
      bodyScroll: body ? { sh: body.scrollHeight, ch: body.clientHeight } : null,
      chat: box(chat),
      msgs: box(msgs),
      msgsScroll: msgs ? { sh: msgs.scrollHeight, ch: msgs.clientHeight, top: msgs.scrollTop } : null,
      bar: box(bar),
      lastMsg: box(document.querySelectorAll('.link-msg')[document.querySelectorAll('.link-msg').length - 1]),
    };
  })()`)

  console.log(JSON.stringify(data, null, 2))
}

main()
  .catch((e) => console.error('失败', e.message))
  .finally(async () => {
    await sleep(200)
    ws?.close()
    browser.kill()
  })
