/**
 * 用真实鼠标点击走一遍关键路径。
 * 起一个带调试端口的浏览器，通过 DevTools 协议发点击事件，每步截图。
 *
 *   node scripts/e2e.mjs
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9333
const BASE = 'http://localhost:5173'
const OUT = 'prototype/e2e'
const PROFILE = `${process.env.TEMP}/edge-e2e`

rmSync(PROFILE, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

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

function send(method, params = {}) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }))
}

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json())
      const page = list.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* 还没起来 */
    }
    await sleep(250)
  }
  throw new Error('浏览器没起来')
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text ?? 'evaluate 失败')
  return res.result?.value
}

async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(res.data, 'base64'))
}

/** 找到元素中心点，真的按下再抬起 */
async function click(selector, label) {
  const box = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) throw new Error(`找不到可点击元素：${label} (${selector})`)
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', {
      type,
      x: Math.round(box.x),
      y: Math.round(box.y),
      button: 'left',
      clickCount: 1,
    })
    await sleep(40)
  }
  await sleep(360)
}

async function main() {
  const url = await connect()
  ws = new WebSocket(url)
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    const w = waiting.get(msg.id)
    if (!w) return
    waiting.delete(msg.id)
    if (msg.error) w.reject(new Error(msg.error.message))
    else w.resolve(msg.result)
  }
  await new Promise((r) => (ws.onopen = r))

  await send('Page.enable')
  await send('Runtime.enable')

  // 从「事故报告已打开」开始，后面全部用真实点击
  await send('Page.navigate', { url: `${BASE}/?reset=1&step=48&ins=1&pet=1&task=1` })
  await sleep(2600)
  await shot('01-report')

  // 加两个联系人：点报告里那两个蓝色编号
  await click('.namechip', '第一个蓝色编号')
  await shot('02-added-one')
  const chips = await evaluate(`document.querySelectorAll('.namechip').length`)
  if (chips > 1) await click('.namechip:not(.is-added)', '第二个蓝色编号')
  await shot('03-both-added')

  // 回通讯列表
  await click('.link__tabs .link-tab', '通讯页签')
  await shot('04-list')

  // 点 D-8832
  const hit = await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')];
    const row = rows.find((r) => r.textContent.includes('D-8832'));
    if (!row) return false;
    row.setAttribute('data-e2e', 'd8832');
    return true;
  })()`)
  if (!hit) throw new Error('通讯列表里没有 D-8832')
  await click('[data-e2e="d8832"]', 'D-8832 会话')
  await shot('05-thread')

  // 点「发起审讯」
  await click('.subcard__btn', '发起审讯')
  await shot('06-first-line')

  await sleep(2600)
  await shot('07-after-reply')

  const msgs = await evaluate(`document.querySelectorAll('.link-msg:not(.link-typing)').length`)
  const opts = await evaluate(`document.querySelectorAll('.link-choice__btn').length`)
  console.log(`消息数 ${msgs} / 选项数 ${opts}`)
  if (msgs < 2) throw new Error('审讯没有推进：消息数不足')
  if (opts < 1) throw new Error('审讯没有出现下一步选项')

  console.log('通过')
}

main()
  .catch(async (e) => {
    console.error('失败：', e.message)
    try {
      await shot('99-fail')
    } catch {
      /* 忽略 */
    }
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(300)
    try {
      ws?.close()
    } catch {
      /* 忽略 */
    }
    browser.kill()
  })
