/**
 * 通知层：人退到桌面（应用关着）时，新消息也必须弹通知条；点它直接进会话。
 *   node scripts/probe-notify.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9349
const PROFILE = `${process.env.TEMP}/edge-probe-notify`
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
    await send('Input.dispatchMouseEvent', {
      type,
      x: Math.round(box.x),
      y: Math.round(box.y),
      button: 'left',
      clickCount: 1,
    })
    await sleep(4)
  }
  await sleep(350)
}
const header = () => evaluate(`document.querySelector('.link-chat__who')?.textContent ?? '(列表)'`)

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

  await send('Page.navigate', { url: 'http://localhost:5173/?cp=5&ins=1&pet=1' })
  await sleep(2800)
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
    await sleep(1400)

    const key = who === 'D-8832' ? 'd8832' : 'd9104'
    for (let i = 0; i < 60; i++) {
      const done = await evaluate(`!!window.__game.getState().flags['ch02.done.${key}']`)
      if (done) break
      if (!(await header()).includes(who)) break
      if ((await evaluate(`document.querySelectorAll('[data-test="choice"]').length`)) > 0) {
        await click('[data-test="choice"]', `${who} 选项 ${i + 1}`)
      }
      await sleep(700)
    }
    if ((await header()).includes(who)) await click('.link-chat__back', '返回通讯')
  }

  // 审讯完之后先推理，她才会发消息
  await evaluate(`window.__game.getState().setReasonOpen('pantry')`)
  await sleep(700)
  const answers = await evaluate(`window.__cases.find((c) => c.id === 'pantry').answers`)
  for (let i = 0; i < answers.length; i++) {
    await evaluate(`document.querySelectorAll('.reason__blank')[${i}]?.click()`)
    await sleep(80)
    await evaluate(`(() => {
      const want = ${JSON.stringify(answers[i])};
      const el = [...document.querySelectorAll('[data-test="reason-word"]')].find((w) => w.textContent.trim() === want);
      el?.click();
    })()`)
    await sleep(110)
  }
  await evaluate(`document.querySelector('[data-test="reason-submit"]')?.click()`)
  await sleep(800)
  await evaluate(`document.querySelector('[data-test="reason-close"]')?.click()`)
  await sleep(500)

  // 关键一步：退到桌面，让应用关掉
  await click('.link__back', '退出 SCP-Link')
  await sleep(400)
  const onHome = await evaluate(`!document.querySelector('.link__tabs') && !!document.querySelector('.home')`)
  console.log('已在桌面：', onHome ? '是' : '否')
  if (!onHome) throw new Error('没能退出到桌面')

  // 等投递（2 秒）+ 余量
  let toast = false
  for (let i = 0; i < 16 && !toast; i++) {
    await sleep(400)
    toast = await evaluate(`!!document.querySelector('.toast')`)
  }
  console.log('桌面上弹出通知条：', toast ? '是' : '否')
  if (!toast) throw new Error('应用关着的时候没有通知条')

  const text = await evaluate(`document.querySelector('.toast')?.textContent ?? ''`)
  console.log('通知内容：', text)
  if (!text.includes('Sylvia')) throw new Error(`通知条内容不对：${text}`)

  // 点通知 → 直接进她的会话
  await click('.toast', '通知条')
  console.log('  openReq =', await evaluate(`String(window.__game.getState().openReq)`))
  await sleep(900)
  console.log('  之后 openReq =', await evaluate(`String(window.__game.getState().openReq)`))
  const head = await header()
  const arrived = await evaluate(
    `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('我看了你那份梳理'))`,
  )
  console.log('点开后进入：', head, '｜消息在：', arrived ? '是' : '否')
  if (!head.includes('Sylvia') || !arrived) throw new Error('点通知没有进到对应会话')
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
