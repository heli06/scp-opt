/**
 * 从 DEBUG 检查点进入，走完两段审讯，确认 Sylvia 会主动发消息。
 *   node scripts/probe-debug.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9338
const PROFILE = `${process.env.TEMP}/edge-probe-debug`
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

async function click(selector, label) {
  const box = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) throw new Error(`找不到：${label}`)
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: Math.round(box.x), y: Math.round(box.y), button: 'left', clickCount: 1 })
    await sleep(4)
  }
  await sleep(320)
}

const header = () => evaluate(`document.querySelector('.link-chat__who')?.textContent ?? ''`)
const opts = () => evaluate(`document.querySelectorAll('[data-test="choice"]').length`)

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

  // 从「审讯阶段」检查点进入（走的是 debug 的 jump）
  await send('Page.navigate', { url: 'http://localhost:5173/?cp=5&ins=1&pet=1' })
  await sleep(2800)

  // 应用应该已经打开在任务页，切到通讯
  await click('.link__tabs .link-tab', '通讯页签')

  for (const who of ['D-8832', 'D-9104']) {
    const ok = await evaluate(`(() => {
      const rows = [...document.querySelectorAll('.link-thread')];
      const r = rows.find((x) => x.textContent.includes(${JSON.stringify(who)}));
      if (!r) return false;
      r.setAttribute('data-e2e', 'row');
      return true;
    })()`)
    if (!ok) throw new Error(`列表里没有 ${who}`)
    await click('[data-e2e="row"]', `${who} 会话`)
    await evaluate(`document.querySelector('[data-e2e="row"]')?.removeAttribute('data-e2e')`)

    if (await evaluate(`!!document.querySelector('.subcard__btn')`)) await click('.subcard__btn', '发起审讯')
    await sleep(1500)

    const key = who === 'D-8832' ? 'd8832' : 'd9104'
    for (let i = 0; i < 60; i++) {
      const done = await evaluate(`!!window.__game.getState().flags['ch02.done.${key}']`)
      if (done) break
      const h = await header()
      if (!h.includes(who)) break
      if ((await opts()) > 0) await click('[data-test="choice"]', `${who} 选项 ${i + 1}`)
      await sleep(900)
    }

    if ((await header()).includes(who)) await click('.link-chat__back', '返回通讯')
  }

  // 等她主动发消息
  let preview = ''
  for (let i = 0; i < 20; i++) {
    await sleep(500)
    preview = await evaluate(`(() => {
      const rows = [...document.querySelectorAll('.link-thread')];
      const r = rows.find((x) => x.textContent.includes('Sylvia'));
      return r?.querySelector('.link-thread__last')?.textContent ?? '';
    })()`)
    // 现在审讯完是先等推理，她不再立刻发消息
    if (await evaluate(`window.__game.getState().waitingFlag === 'reason.pantry.done'`)) break
    if (preview.includes('有结果了没')) break
  }

  const snap = await evaluate(`(() => {
    const g = window.__game?.getState()
    if (!g) return null
    return {
      cursor: g.cursor,
      done: [g.flags['ch02.done.d8832'], g.flags['ch02.done.d9104'], g.flags['ch02.done']],
      path8: g.flags['sub.d8832.path'],
      path9: g.flags['sub.d9104.path'],
      pushing: g.pushing ? g.pushing.thread : null,
      delivering: g.delivering,
      thread: g.thread,
    }
  })()`)
  console.log('状态：', JSON.stringify(snap))
  console.log(`Sylvia 那一行：${preview}`)
  const gate = await evaluate(`window.__game.getState().waitingFlag ?? ''`)
  if (gate !== 'reason.pantry.done' && !preview.includes('有结果了没')) {
    throw new Error(`从检查点进入后，审讯做完却没有进入推理等待（waiting=${gate}）`)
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
