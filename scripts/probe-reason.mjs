/**
 * 推理面板：入口、填错、报错处数、大肥鱼帮修一处、提交、汇报解锁。
 *   node scripts/probe-reason.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9354
const PROFILE = `${process.env.TEMP}/edge-probe-reason`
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
const inbox = new Map()
const send = (method, params = {}) => {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((res, rej) => inbox.set(id, { res, rej }))
}
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true })
  if (r.exceptionDetails) return undefined
  return r.result?.value
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(`prototype/e2e/${name}.png`, Buffer.from(data, 'base64'))
}
async function clickSel(sel, nth = 0) {
  const box = await evaluate(`(() => {
    const el = document.querySelectorAll(${JSON.stringify(sel)})[${nth}];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) return false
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
  await sleep(260)
  return true
}
async function clickText(sel, text) {
  const box = await evaluate(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(text)}));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) return false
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
  await sleep(300)
  return true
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
    const w = inbox.get(m.id)
    if (!w) return
    inbox.delete(m.id)
    m.error ? w.rej(new Error(m.error.message)) : w.res(m.result)
  }
  await new Promise((r) => (ws.onopen = r))
  await send('Page.enable')
  await send('Runtime.enable')

  // 检查点：审讯已做完，剧本正等着推理
  await send('Page.navigate', { url: 'http://localhost:5173/?cp=6' })
  await sleep(3000)

  const step = await evaluate(`(() => {
    const g = window.__game.getState()
    return { cursor: g.cursor, waiting: g.waitingFlag, done: g.flags['reason.pantry.done'] === true }
  })()`)
  console.log('起点：', JSON.stringify(step))
  if (step.done) throw new Error('这个检查点不该已经推理完成')

  // 任务列表里应该有「推理」按钮
  await clickText('.link-tab', '任务')
  await sleep(500)
  const hasGo = await evaluate(`!!document.querySelector('[data-test="task-reason"]')`)
  console.log('任务行上的推理入口：', hasGo ? '有' : '没有')
  if (!hasGo) throw new Error('待推理状态，任务列表没有推理按钮')
  await clickSel('[data-test="task-reason"]')
  await sleep(700)
  if (!(await evaluate(`!!document.querySelector('.reason')`))) {
    await clickSel('[data-test="task-reason"]')
    await sleep(700)
  }
  await shot('reason-open')

  if (!(await evaluate(`!!document.querySelector('.reason')`))) throw new Error('没能打开推理面板')

  const answers = await evaluate(`window.__cases.find((c) => c.id === 'pantry').answers`)
  const bank = await evaluate(`window.__cases.find((c) => c.id === 'pantry').bank`)
  const wrongAt = 3 // 这个是 D-9104，故意填成 D-8832
  const wrongWord = 'D-8832'
  if (!bank.includes(wrongWord)) throw new Error('词库里没有用来填错的词')

  for (let i = 0; i < answers.length; i++) {
    await clickSel('.reason__blank', i)
    await clickText('[data-test="reason-word"]', i === wrongAt ? wrongWord : answers[i])
  }

  const filled = await evaluate(
    `document.querySelectorAll('.reason__blank.is-filled').length`,
  )
  console.log('已填：', filled, '/', answers.length)

  await clickSel('[data-test="reason-submit"]')
  await sleep(500)
  const msg = await evaluate(`document.querySelector('.reason__wrong')?.textContent ?? ''`)
  const offer = await evaluate(`!!document.querySelector('.reason__pet')`)
  console.log('提交后的提示：', msg, '｜大肥鱼主动问：', offer ? '是' : '否')
  if (!msg.includes('1')) throw new Error(`错处数量不对：${msg}`)
  if (!offer) throw new Error('填错了，大肥鱼没有主动提出帮忙')

  // 让它修一处
  await clickText('.reason__pet-btn', '帮我修正一个错误')
  await sleep(600)
  const afterHelp = await evaluate(`document.querySelector('.reason__wrong')?.textContent ?? '(没有错误提示了)'`)
  const filledNow = await evaluate(`(() => {
    const el = document.querySelectorAll('.reason__blank')[${wrongAt}]
    return el?.textContent.trim() ?? ''
  })()`)
  console.log('帮修之后：', afterHelp, '｜第 4 空现在是：', filledNow)
  if (filledNow !== answers[wrongAt]) throw new Error('大肥鱼没有把错的那一处改对')

  await clickSel('[data-test="reason-submit"]')
  await sleep(800)
  const done = await evaluate(`(() => {
    const g = window.__game.getState()
    return {
      done: g.flags['reason.pantry.done'] === true,
      conclusion: document.querySelector('.reason__done-text')?.textContent ?? '',
    }
  })()`)
  console.log('提交结果：', JSON.stringify(done))
  if (!done.done) throw new Error('全部对了却还没通过')
  await shot('reason-done')

  // 收起卷宗，等她来消息
  await clickText('[data-test="reason-submit"]', '收起卷宗')
  await sleep(600)

  let arrived = false
  for (let i = 0; i < 16 && !arrived; i++) {
    await sleep(500)
    arrived = await evaluate(`(() => {
      const g = window.__game.getState()
      return (g.logs.sylvia ?? []).some((l) => l.text.includes('我看了你那份梳理'))
    })()`)
  }
  console.log('Sylvia 来消息：', arrived ? '是' : '否')
  if (!arrived) throw new Error('推理完成后 Sylvia 没有发来消息')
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
