/**
 * 坏结局回滚：选错 → 记忆清除 → 回到定性那一刻 → 选项必须重新出现。
 *   node scripts/probe-rollback.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9340
const PROFILE = `${process.env.TEMP}/edge-probe-rollback`
rmSync(PROFILE, { recursive: true, force: true })
mkdirSync('prototype/e2e', { recursive: true })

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

async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(`prototype/e2e/${name}.png`, Buffer.from(data, 'base64'))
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
  await sleep(400)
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

  // 直接从「定性」那一拍开始
  await send('Page.navigate', { url: 'http://localhost:5173/?cp=6&ins=1&pet=1' })
  await sleep(2600)

  // 打开 Sylvia 的会话，选项才会出现
  await click('.link__tabs .link-tab', '通讯页签')
  const opened = await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')];
    const r = rows.find((x) => x.textContent.includes('Sylvia'));
    if (!r) return false;
    r.setAttribute('data-e2e', 'sylvia');
    return true;
  })()`)
  if (!opened) throw new Error('列表里没有 Sylvia')
  await click('[data-e2e="sylvia"]', 'Sylvia 会话')
  await sleep(800)

  const opts = await evaluate(
    `[...document.querySelectorAll('.link-choice__btn')].map((b) => b.textContent.trim())`,
  )
  console.log('定性选项：', JSON.stringify(opts))
  if (opts.length === 0) {
    await shot('rollback-no-options')
    throw new Error('定性这一步没有出现选项')
  }

  // 选错的
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('.link-choice__btn')].find((x) => x.textContent.includes('普通违规'));
    b?.setAttribute('data-e2e', 'bad');
  })()`)
  await click('[data-e2e="bad"]', '定性：普通违规')

  // 四句嘲讽要点「点击继续」，点完才黑屏
  let isBad = false
  for (let i = 0; i < 30 && !isBad; i++) {
    await sleep(400)
    isBad = await evaluate(`!!document.querySelector('.end--bad')`)
    if (isBad) break
    const hasNext = await evaluate(`!!document.querySelector('.link-continue')`)
    if (hasNext) await click('.link-continue', '点击继续')
  }
  if (!isBad) {
    await shot('rollback-no-badend')
    throw new Error('选了错误答案却没有进入记忆清除')
  }
  await shot('rollback-badend')

  // 坏结局这一遍不能出现「手抖了」那段（那是另一条分支的剧情）
  const leaked = await evaluate(`(() => {
    const g = window.__game.getState()
    const all = Object.values(g.logs).flat().map((l) => l.text)
    return all.some((t) => t.includes('手抖了') || t.includes('把记录整理一下'))
  })()`)
  console.log('坏结局记录里是否混入后续剧情：', leaked ? '有（错误）' : '没有')
  if (leaked) throw new Error('走了坏结局，却把后面的剧情也写进了记录')

  // 回滚
  await click('.end__btn--bad', '回到定性那一刻')
  await sleep(1400)

  const backScene = await evaluate(`!!document.querySelector('.link__tabs') || !!document.querySelector('.link__back')`)
  if (!backScene) {
    await shot('rollback-no-scene')
    throw new Error('回滚后没有回到 SCP-Link')
  }

  // 重新进 Sylvia
  await evaluate(`(() => {
    const tabs = [...document.querySelectorAll('.link-tab')];
    const t = tabs.find((x) => x.textContent.includes('通讯'));
    t?.click();
  })()`)
  await sleep(500)
  await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')];
    const r = rows.find((x) => x.textContent.includes('Sylvia'));
    r?.setAttribute('data-e2e', 'sylvia');
  })()`)
  await click('[data-e2e="sylvia"]', 'Sylvia 会话')
  await sleep(800)

  const after = await evaluate(
    `[...document.querySelectorAll('.link-choice__btn')].map((b) => b.textContent.trim())`,
  )
  const said = await evaluate(
    `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('这件事应该是普通违规'))`,
  )
  console.log('回滚后选项：', JSON.stringify(after))
  console.log('记录里还有「这件事应该是普通违规」：', said ? '有' : '没有')
  await shot('rollback-after')

  if (after.length === 0) throw new Error('回滚后选项没有恢复，玩家会卡死')
  if (said) throw new Error('回滚后仍然保留着上一次的选择台词')

  // 重选正确的，确认能继续
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('.link-choice__btn')].find((x) => x.textContent.includes('异常事件'));
    b?.setAttribute('data-e2e', 'good');
  })()`)
  await click('[data-e2e="good"]', '定性：异常事件')
  await sleep(1800)

  const moved = await evaluate(`window.__game.getState().cursor > 54`)
  if (!moved) throw new Error('重选之后剧情没有继续推进')
  console.log('重选后进度：', await evaluate(`window.__game.getState().cursor`))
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
