/**
 * 用真实鼠标点击走关键路径。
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

async function waitFor(selector, timeout = 4000) {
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
  if (!(await waitFor(selector))) {
    const now = await evaluate(`document.querySelector('.link-chat__who')?.textContent ?? '(不在会话里)'`)
    throw new Error(`找不到可点击元素：${label} (${selector})，当前：${now}`)
  }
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
    await sleep(4)
  }
  await sleep(320)
  const head = await evaluate(`document.querySelector('.link-chat__who')?.textContent ?? '(列表)'`)
  console.log(`  点击「${label}」→ ${head}`)
}

const counts = () =>
  evaluate(`({
    me: document.querySelectorAll('.link-msg.is-me').length,
    other: document.querySelectorAll('.link-msg:not(.is-me):not(.link-typing)').length,
    opts: document.querySelectorAll('[data-test="choice"]').length,
    typing: document.querySelectorAll('.link-typing').length,
  })`)

const header = () => evaluate(`document.querySelector('.link-chat__who')?.textContent ?? ''`)

/**
 * 一路点选项，直到离开这个会话或没有可点的。
 * 一旦会话标题变了（说明剧情已经把我们带到别处）立刻停手，
 * 否则会继续点下去，把第三幕的定性选项也点了。
 */
async function finishThread(name, max = 30) {
  for (let i = 0; i < max; i++) {
    const now = await header()
    if (!now.includes(name)) break
    const c = await counts()
    if (c.opts > 0 && c.typing === 0) {
      await click('[data-test="choice"]', `${name} 第 ${i + 1} 个选项`)
      await sleep(1200)
      continue
    }
    if (c.opts === 0 && c.typing === 0) {
      await sleep(600)
      const again = await counts()
      if (again.opts === 0 && again.typing === 0) break
    }
    await sleep(900)
  }
  await shot(`${name}-done`)
  return counts()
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

  // 从事故报告开始，后面全部真实点击
  await send('Page.navigate', { url: `${BASE}/?reset=1&step=48&ins=1&pet=1&task=1` })
  await sleep(2600)
  await shot('01-report')

  await click('.namechip', '第一个蓝色编号')
  const more = await evaluate(`document.querySelectorAll('.namechip:not(.is-added)').length`)
  if (more > 0) await click('.namechip:not(.is-added)', '第二个蓝色编号')
  await shot('02-added')

  // 回通讯，逐个审讯
  await click('.link__tabs .link-tab', '通讯页签')
  await shot('03-list')

  for (const who of ['D-8832', 'D-9104']) {
    const ok = await evaluate(`(() => {
      const rows = [...document.querySelectorAll('.link-thread')];
      const row = rows.find((r) => r.textContent.includes(${JSON.stringify(who)}));
      if (!row) return false;
      row.setAttribute('data-e2e', 'target');
      return true;
    })()`)
    if (!ok) throw new Error(`通讯列表里没有 ${who}`)
    await click('[data-e2e="target"]', `${who} 会话`)
    await evaluate(`document.querySelector('[data-e2e="target"]')?.removeAttribute('data-e2e')`)

    const first = await evaluate(`!!document.querySelector('.subcard__btn')`)
    if (first) await click('.subcard__btn', `${who} 发起审讯`)
    else await click('[data-test="choice"]', `${who} 继续`)

    // 我说完，对面不能立刻回
    const said = await counts()
    await sleep(350)
    const beforeReply = await counts()
    if (beforeReply.other > said.other) {
      await shot(`${who}-instant-reply`)
      throw new Error(`${who} 的审讯里对面秒回了（自己说完 ${said.me} 条时对面已有 ${beforeReply.other} 条）`)
    }

    await sleep(1500)
    await finishThread(who)

    // 开场那句不能丢
    const opening = await evaluate(
      `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('我是调查员李原'))`,
    )
    if (!opening) throw new Error(`${who} 的审讯记录里没有李原的开场提问`)

    // 还在他的话里就退回列表，准备下一个
    const now = await header()
    if (now.includes(who)) await click('.link-chat__back', '返回通讯')
  }

  // 列表里每一行都要有预览，不能出现「暂无消息」
  const previews = await evaluate(
    `[...document.querySelectorAll('.link-thread__last')].map((e) => e.textContent.trim())`,
  )
  console.log('列表预览', previews)
  if (previews.some((p) => p.includes('暂无消息'))) {
    await shot('04-empty-preview')
    throw new Error(`会话列表里有空预览：${JSON.stringify(previews)}`)
  }

  // 审讯完了：先去把案发经过理一遍，她才会有回音
  await click('.link__tabs .link-tab:nth-child(2)', '任务')
  await sleep(600)
  if (!(await evaluate(`!!document.querySelector('[data-test="task-reason"]')`))) {
    await shot('04-no-reason-entry')
    const why = await evaluate(`(() => {
      const g = window.__game.getState()
      return {
        cursor: g.cursor,
        done: g.flags['ch02.done'] === true,
        d8: g.flags['ch02.done.d8832'] === true,
        d9: g.flags['ch02.done.d9104'] === true,
        tasks: document.querySelectorAll('.task-card').length,
        linkTab: g.linkTab,
      }
    })()`)
    throw new Error(`审讯做完了，任务列表却没有「推理」入口：${JSON.stringify(why)}`)
  }
  await click('[data-test="task-reason"]', '推理')
  await sleep(700)
  // 任务列表先进入详情，再从详情入口打开推理面板
  if (!(await evaluate(`!!document.querySelector('.reason')`))) {
    await click('[data-test="task-reason"]', '梳理案情')
    await sleep(700)
  }
  const answers = await evaluate(`window.__cases.find((c) => c.id === 'pantry').answers`)
  for (let i = 0; i < answers.length; i++) {
    await evaluate(`document.querySelectorAll('.reason__blank')[${i}]?.click()`)
    await sleep(80)
    await evaluate(`(() => {
      const want = ${JSON.stringify(answers[i])};
      const el = [...document.querySelectorAll('[data-test="reason-word"]')].find((w) => w.textContent.trim() === want);
      el?.click();
    })()`)
    await sleep(120)
  }
  await evaluate(`document.querySelector('[data-test="reason-submit"]')?.click()`)
  await sleep(900)
  if (!(await evaluate(`window.__game.getState().flags['reason.pantry.done'] === true`))) {
    await shot('04-reason-failed')
    throw new Error('推理没有通过')
  }
  await evaluate(`document.querySelector('[data-test="reason-submit"]')?.click()`)
  await sleep(500)

  // 玩家此时的真实操作：退出 SCP-Link，回到桌面，等一会儿再回来
  await click('.link__back', '退出 SCP-Link')
  await sleep(600)
  const onDesktop = await evaluate(`!document.querySelector('.link-chat') && !!document.querySelector('.app__label')`)
  if (!onDesktop) {
    await shot('04-stuck-in-app')
    throw new Error('没能退出 SCP-Link')
  }

  // 投递是 2 秒，加上后续几拍
  await sleep(3600)

  const badge = await evaluate(`(() => {
    const app = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes('SCP-Link'))
    const b = app?.querySelector('.app__badge')
    return b ? 1 : 0
  })()`)
  console.log(`退出应用后图标有红点：${badge ? '是' : '否'}`)
  if (!badge) {
    await shot('04-no-badge')
    throw new Error('退出 SCP-Link 之后消息没有送达（图标无角标）')
  }
  await shot('04-badge')

  // 重新打开应用：列表里应该已经有她的新消息
  await evaluate(`(() => {
    const app = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes('SCP-Link'))
    app?.click()
    return !!app
  })()`)
  await sleep(900)
  // 上次停在任务页，先切回通讯
  await click('.link__tabs .link-tab:nth-child(1)', '通讯')
  await sleep(500)

  const row = await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')]
    const r = rows.find((x) => x.textContent.includes('Sylvia'))
    if (!r) return null
    return {
      text: r.querySelector('.link-thread__last')?.textContent ?? '',
      badge: r.querySelector('.link-thread__badge')?.textContent ?? '',
    }
  })()`)
  console.log('Sylvia 那一行：', JSON.stringify(row))
  // 她的话会自己往下播完，所以这里断言的是「有未读」，不是具体某一句话
  if (!row || !row.badge) {
    await shot('04-no-row')
    throw new Error(`Sylvia 那行没有新消息：${JSON.stringify(row)}`)
  }

  await evaluate(`(() => {
    const rows = [...document.querySelectorAll('.link-thread')]
    const r = rows.find((x) => x.textContent.includes('Sylvia'))
    r?.setAttribute('data-e2e', 'sylvia')
  })()`)
  await click('[data-e2e="sylvia"]', 'Sylvia 会话')
  await sleep(600)

  const arrived = await evaluate(
    `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('我看了你那份梳理'))`,
  )
  if (!arrived) {
    await shot('04-no-message')
    throw new Error('点进会话后没有看到 Sylvia 的消息')
  }
  const who = await evaluate(`document.querySelector('.link-chat__who')?.textContent ?? ''`)
  if (!who.includes('Sylvia')) throw new Error(`进错了会话：${who}`)
  await shot('04-sylvia')

  // 最后一条消息不能被选项条盖住
  await sleep(500)
  const overlap = await evaluate(`(() => {
    const list = document.querySelector('.link-chat__msgs');
    const msgs = [...document.querySelectorAll('.link-msg')];
    const last = msgs[msgs.length - 1];
    const bar = document.querySelector('.link-choice');
    const diag = list ? { st: list.scrollTop, sh: list.scrollHeight, ch: list.clientHeight } : null;
    if (!last) return { ok: false, why: '没有消息', diag };
    if (!bar) return { ok: true, diag };
    const a = last.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    return { ok: a.bottom <= b.top + 1, lastBottom: Math.round(a.bottom), barTop: Math.round(b.top), diag };
  })()`)
  if (!overlap.ok) {
    await shot('04-overlap')
    throw new Error(`最后一条消息被选项条遮住：${JSON.stringify(overlap)}`)
  }

  // 汇报之后她要接着往下说（这一段不再有选项，全靠数据层推进）
  let briefed = false
  for (let i = 0; i < 24 && !briefed; i++) {
    briefed = await evaluate(
      `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('我看了你那份梳理'))`,
    )
    if (!briefed) await sleep(300)
  }
  if (!briefed) throw new Error('她看完梳理后没有回应')

  let next = false
  for (let i = 0; i < 30 && !next; i++) {
    next = await evaluate(
      `[...document.querySelectorAll('.link-msg')].some((m) => m.textContent.includes('接下来你就对音浪APP'))`,
    )
    if (!next) await sleep(400)
  }
  if (!next) throw new Error('汇报之后对话没有继续到音浪那一段')

  await shot('05-after-reply')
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
