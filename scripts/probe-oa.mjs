/**
 * OA 测试申请：入口 → 表单 → 提交 → 审批结果作为系统通知送达。
 *   node scripts/probe-oa.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9341
const PROFILE = `${process.env.TEMP}/edge-probe-oa`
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

  await send('Page.navigate', { url: 'http://localhost:5173/?cp=7&ins=1&pet=1' })
  await sleep(2600)
  await click('.link__tabs .link-tab:nth-child(4)', 'OA 页签')

  // 1) 首页应该是入口列表，不是表单
  // 剧本那两句要自己播完，入口才会变可用
  let entries = []
  for (let i = 0; i < 20; i++) {
    entries = await evaluate(
      `[...document.querySelectorAll('.link-oa__item')].map((b) => b.textContent.trim())`,
    )
    if (entries.some((e) => e.includes('可申请'))) break
    await sleep(500)
  }
  console.log('OA 首页：', JSON.stringify(entries))
  if (entries.some((e) => e.includes('提交申请'))) throw new Error('OA 首页直接显示了表单')
  const canApply = entries.find((e) => e.includes('D 级人员测试申请'))
  if (!canApply || !canApply.includes('可申请')) {
    await shot('oa-no-entry')
    throw new Error(`D 级人员测试申请不可点：${canApply}`)
  }

  // 2) 点进去才是表单
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('.link-oa__item')].find((x) => x.textContent.includes('D 级人员测试申请'));
    b?.setAttribute('data-e2e', 'oa');
  })()`)
  await click('[data-e2e="oa"]', 'D 级人员测试申请')
  if (!(await waitFor('.oa__title'))) throw new Error('没有进入表单')
  await shot('oa-form')

  // 3) 三个下拉都要选；任务选音浪那条
  const pick = async (idx, match) => {
    await evaluate(`(() => {
      document.querySelectorAll('[data-e2e="sel"]').forEach((x) => x.removeAttribute('data-e2e'));
      const btns = [...document.querySelectorAll('.oa__selbtn')];
      btns[${idx}]?.setAttribute('data-e2e', 'sel');
    })()`)
    await click('[data-e2e="sel"]', `下拉 ${idx + 1}`)
    const list = await evaluate(`[...document.querySelectorAll('.oa__opt')].map((x) => x.textContent.trim())`)
    console.log(`下拉 ${idx + 1} 的选项：`, JSON.stringify(list))
    await evaluate(`(() => {
      const opts = [...document.querySelectorAll('.oa__opt')];
      const o = opts.find((x) => x.textContent.includes(${JSON.stringify(match)}));
      o?.setAttribute('data-e2e', 'opt');
    })()`)
    await click('[data-e2e="opt"]', `选项 ${match}`)
  }
  console.log(
    'task.yinlang =',
    await evaluate(`String(window.__game.getState().flags['task.yinlang'])`),
    '｜进度',
    await evaluate(`window.__game.getState().cursor`),
  )
  await pick(0, '音浪')
  await pick(1, '1 小时')
  await pick(2, '验证模因载体')

  await click('.oa__submit', '提交申请')

  // 4) 提交后表单消失，回到入口列表
  const gone = await evaluate(`!document.querySelector('.oa__title')`)
  const done = await evaluate(
    `document.body.textContent.includes('已提交') || document.body.textContent.includes('等待自动审批')`,
  )
  console.log('提交后表单消失：', gone ? '是' : '否', '｜看到已提交：', done ? '是' : '否')
  if (!gone) {
    await shot('oa-still-form')
    throw new Error('提交后表单没有消失')
  }
  await shot('oa-after-submit')

  // 5) 审批结果必须作为消息送达（系统通知里）
  let arrived = false
  for (let i = 0; i < 20 && !arrived; i++) {
    await sleep(500)
    const snap = await evaluate(`(() => {
      const g = window.__game.getState();
      return {
        cur: g.cursor,
        pending: g.pending ? Math.round(g.pending.at - Date.now()) + 'ms' : '-',
        waiting: g.waitingFlag,
        sys: (g.logs.sys ?? []).length,
      }
    })()`)
    if (i % 4 === 0) console.log('  ', JSON.stringify(snap))
    arrived = await evaluate(`(() => {
      const g = window.__game.getState();
      return (g.logs.sys ?? []).some((l) => l.text.includes('已被自动审批系统驳回'));
    })()`)
  }
  const banner = await evaluate(`!!document.querySelector('.toast')`)
  console.log('审批结果已送达：', arrived ? '是' : '否', '｜横幅：', banner ? '有' : '无')
  if (!arrived) {
    await shot('oa-no-result')
    throw new Error('提交后审批结果没有作为消息送达')
  }

  const cur = await evaluate(`window.__game.getState().cursor`)
  console.log('当前进度：', cur)

  // 先看通知（剧本要求看过通知才继续）
  await click('.link__tabs .link-tab', '通讯页签')
  await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')];
    const r = rows.find((x) => x.textContent.includes('系统通知'));
    r?.setAttribute('data-e2e', 'sys');
  })()`)
  await click('[data-e2e="sys"]', '系统通知')
  await sleep(800)
  await click('.link-chat__back', '返回通讯')

  // 玩家主动去找她：打开她的会话，选项就是「我要说的话」
  await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')];
    const r = rows.find((x) => x.textContent.includes('Sylvia'));
    r?.setAttribute('data-e2e', 'sylvia');
  })()`)
  await click('[data-e2e="sylvia"]', 'Sylvia 会话')
  await sleep(800)

  console.log(
    '  状态：',
    JSON.stringify(await evaluate(`(() => {
      const g = window.__game.getState()
      return {
        cur: g.cursor,
        step: (window.__script ?? [])[g.cursor]?.t ?? '?',
        thread: g.thread,
        options: (g.choice?.options ?? []).map((o) => o.label),
        btns: [...document.querySelectorAll('[data-test="choice"]')].map((b) => b.textContent),
      }
    })()`)),
  )
  const hasSay = await evaluate(
    `[...document.querySelectorAll('[data-test="choice"]')].some((b) => b.textContent.includes('站点不给批'))`,
  )
  console.log('打开她的会话，选项出现了：', hasSay ? '是' : '否')
  if (!hasSay) throw new Error('进了 Sylvia 的会话，却没有该出现的选项')

  await evaluate(`(() => {
    const b = [...document.querySelectorAll('[data-test="choice"]')].find((x) => x.textContent.includes('站点不给批'));
    b?.setAttribute('data-e2e', 'say');
  })()`)
  await click('[data-e2e="say"]', '站点不给批……')
  await sleep(1400)

  const said = await evaluate(
    `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('站点不给批'))`,
  )
  const replied = await evaluate(
    `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('降本增效'))`,
  )
  console.log('李原说了：', said ? '是' : '否', '｜兔兔回了：', replied ? '是' : '否')
  if (!said || !replied) throw new Error('说完之后对话没有继续')

  // 说完之后必须还能继续：下一个选项要出现（等她自己说完）
  let nextOpts = 0
  for (let i = 0; i < 10 && nextOpts === 0; i++) {
    await sleep(500)
    nextOpts = await evaluate(`document.querySelectorAll('[data-test="choice"]').length`)
  }
  console.log('下一组选项：', nextOpts, '｜进度', await evaluate(`window.__game.getState().cursor`))
  if (nextOpts === 0) throw new Error('她回复之后没有后续选项，流程卡住了')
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
