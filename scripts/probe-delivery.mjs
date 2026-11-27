/**
 * 审讯结束后留在 SCP-Link 里不动，采样看消息到底有没有送到。
 *   node scripts/probe-delivery.mjs
 * 采样表里：cursor / pending 状态 / delivering / 日志条数 / 屏幕条数 / 横幅
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9339
const PROFILE = `${process.env.TEMP}/edge-probe-delivery`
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
  await sleep(320)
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

    // 故意不点返回：第二个审讯结束后就停在这儿，模拟玩家切来切去
    if (who === 'D-8832' && (await header()).includes(who)) {
      await click('.link-chat__back', '返回通讯')
    }
  }

  // 审讯完之后，剧本先等推理；这一步做完，才会开始投递
const waitReason = await evaluate(`window.__game.getState().waitingFlag ?? ''`)
console.log('审讯后的等待：', waitReason || '(无)')
if (waitReason === 'reason.pantry.done') {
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
  await evaluate(`document.querySelector('[data-test="reason-submit"]')?.click()`)
  await sleep(500)
  console.log('推理完成：', await evaluate(`window.__game.getState().flags['reason.pantry.done'] === true`))
}

const base = await evaluate(`(window.__game.getState().logs.sylvia ?? []).length`)
  console.log(`审讯完成，停在 D-9104 会话里开始采样（Sylvia 现有 ${base} 条）…\n`)
  const t0 = Date.now()
  let arrivedAt = 0
  let sawBanner = false

  for (let i = 0; i < 24; i++) {
    const snap = await evaluate(`(() => {
      const g = window.__game.getState()
      const p = g.pending
      return {
        cursor: g.cursor,
        pending: p ? Math.max(0, Math.round(p.at - Date.now())) + 'ms/' + p.kind : '-',
        delivering: g.delivering ? 'Y' : 'N',
        log: (g.logs.sylvia ?? []).length,
        screen: document.querySelectorAll('.link-msg').length,
        banner: !!document.querySelector('.toast'),
        head: document.querySelector('.link-chat__who')?.textContent ?? '(列表)',
      }
    })()`)
    if (snap.banner) sawBanner = true
    if (snap.log > base && !arrivedAt) arrivedAt = Date.now() - t0
    console.log(
      String(Date.now() - t0).padStart(5),
      'cursor', String(snap.cursor).padEnd(3),
      '本轮等待', String(snap.pending).padEnd(12),
      '投递中', snap.delivering,
      'Sylvia记录', String(snap.log).padEnd(3),
      '屏幕消息', String(snap.screen).padEnd(3),
      '横幅', snap.banner ? '有' : '无',
      '当前', snap.head,
    )
    await sleep(500)
  }

  console.log('')
  console.log(`消息进入记录：${arrivedAt ? arrivedAt + 'ms' : '始终没有'}`)
  console.log(`期间出现过横幅：${sawBanner ? '是' : '否'}`)
  if (!arrivedAt) throw new Error('审讯结束后，消息始终没有进入 Sylvia 的记录')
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
