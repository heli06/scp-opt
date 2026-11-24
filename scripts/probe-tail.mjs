/**
 * 第三幕后半段的三处等待，逐一验证能不能触发：
 *   1) OA 接种疫苗      → oa.vax.done
 *   2) 应用商店下载音浪  → app.yinlang
 *   3) 进音浪看广告      → ad.done
 *   node scripts/probe-tail.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9348
const PROFILE = `${process.env.TEMP}/edge-probe-tail`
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
async function waitFor(selector, timeout = 6000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    const ok = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    })()`)
    if (ok) return true
    await sleep(150)
  }
  return false
}
async function click(selector, label) {
  if (!(await waitFor(selector))) throw new Error(`找不到：${label}`)
  const box = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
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
const flag = (k) => evaluate(`window.__game.getState().flags[${JSON.stringify(k)}] === true`)
const cursor = () => evaluate(`window.__game.getState().cursor`)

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

  /* ---------- 1. OA 接种疫苗 ---------- */
  await send('Page.navigate', { url: 'http://localhost:5173/?cp=9' })
  await sleep(2600)
  await click('.link__tabs .link-tab:nth-child(4)', 'OA 页签')

  const entry = await evaluate(`(() => {
    const b = [...document.querySelectorAll('.link-oa__item')].find((x) => x.textContent.includes('模因疫苗'));
    if (!b) return null;
    b.setAttribute('data-e2e', 'vax');
    return b.textContent.trim();
  })()`)
  console.log('疫苗入口：', entry)
  if (!entry || !entry.includes('可接种')) throw new Error(`疫苗入口不可用：${entry}`)
  await click('[data-e2e="vax"]', '模因疫苗接种')

  await click('.oa__submit', '查看载体')
  // 载体播放 2.6 秒后出现「完成」
  let ready = false
  for (let i = 0; i < 16 && !ready; i++) {
    await sleep(400)
    ready = await evaluate(
      `[...document.querySelectorAll('.oa__submit')].some((b) => b.textContent.includes('完成'))`,
    )
  }
  if (!ready) throw new Error('载体播完没有出现「完成」')
  await click('.oa__submit', '完成')

  await sleep(800)
  console.log('疫苗已完成：', (await flag('oa.vax.done')) ? '是' : '否', '｜进度', await cursor())
  if (!(await flag('oa.vax.done'))) throw new Error('接种完却没有写入 oa.vax.done')

  /* ---------- 2. 应用商店下载音浪 ---------- */
  await click('.link__back', '退出 SCP-Link')
  await sleep(500)
  const storeOpen = await evaluate(`(() => {
    const a = [...document.querySelectorAll('.app')].find((x) => x.textContent.includes('应用商店'));
    if (!a) return false;
    a.setAttribute('data-e2e', 'store');
    return true;
  })()`)
  if (!storeOpen) throw new Error('桌面上没有应用商店')
  await click('[data-e2e="store"]', '应用商店')
  await click('.store__btn', '获取音浪')

  let got = false
  for (let i = 0; i < 24 && !got; i++) {
    await sleep(400)
    got = await flag('app.yinlang')
  }
  console.log('音浪已安装：', got ? '是' : '否')
  if (!got) throw new Error('商店下载完却没有写入 app.yinlang')
  await click('.appwin__back', '关闭商店')

  /* ---------- 3. 进音浪看广告 ---------- */
  const openYl = await evaluate(`(() => {
    const a = [...document.querySelectorAll('.app')].find((x) => x.textContent.includes('音浪'));
    if (!a) return false;
    a.setAttribute('data-e2e', 'yl');
    return true;
  })()`)
  if (!openYl) throw new Error('桌面上没有音浪图标')
  await click('[data-e2e="yl"]', '音浪')

  let adDone = false
  for (let i = 0; i < 40 && !adDone; i++) {
    await sleep(500)
    adDone = await flag('ad.done')
    // 第一支广告放完会出现「再看一次」，点了才进第二次
    const again = await evaluate(`!!document.querySelector('.yl__again')`)
    if (again && !adDone) await click('.yl__again', '再看一次')
  }
  console.log('广告看完：', adDone ? '是' : '否', '｜进度', await cursor())
  if (!adDone) throw new Error('广告走完却没有写入 ad.done')

  await sleep(1500)
  const cur = await cursor()
  const bubble = await evaluate(`window.__game.getState().bubble?.text ?? ''`)
  console.log('最终进度：', cur, '｜气泡：', bubble)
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
