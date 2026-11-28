/**
 * 第四幕：钓鱼 → 微信发链接 → 注入 → 莉娜的手机 → 读完 → 推理 → 汇报 → 特遣队被退回 → 短信
 *   node scripts/probe-infil.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync, mkdirSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9361
const PROFILE = `${process.env.TEMP}/edge-probe-infil`
rmSync(PROFILE, { recursive: true, force: true })
mkdirSync('prototype/e2e', { recursive: true })

const browser = spawn(
  EDGE,
  ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=800,1400', 'about:blank'],
  { stdio: 'ignore' },
)

let ws
let seq = 0
const inbox = new Map()
const send = (m, p = {}) => {
  const id = ++seq
  ws.send(JSON.stringify({ id, method: m, params: p }))
  return new Promise((res, rej) => inbox.set(id, { res, rej }))
}
const ev = async (e) => {
  const r = await send('Runtime.evaluate', { expression: e, returnByValue: true })
  return r.result?.value
}
async function shot(name) {
  if (!ws) return
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  const { writeFileSync } = await import('node:fs')
  writeFileSync(`prototype/e2e/${name}.png`, Buffer.from(data, 'base64'))
}
async function clickSel(sel, nth = 0, wait = 320) {
  const box = await ev(`(() => {
    const el = document.querySelectorAll(${JSON.stringify(sel)})[${nth}];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) return false
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: Math.round(box.x), y: Math.round(box.y), button: 'left', clickCount: 1 })
    await sleep(5)
  }
  await sleep(wait)
  return true
}
async function clickText(sel, text, wait = 360) {
  const box = await ev(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(text)}));
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    if (r.width < 2) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (!box) return false
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: Math.round(box.x), y: Math.round(box.y), button: 'left', clickCount: 1 })
    await sleep(5)
  }
  await sleep(wait)
  return true
}
const flag = (k) => ev(`window.__game.getState().flags[${JSON.stringify(k)}] === true`)
async function waitFor(fn, ms = 8000, label = '') {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await fn()) return true
    await sleep(250)
  }
  throw new Error(`等待超时：${label}`)
}

async function main() {
  let url
  for (let i = 0; i < 40 && !url; i++) {
    try {
      const l = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json())
      url = l.find((t) => t.type === 'page')?.webSocketDebuggerUrl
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

  await send('Page.navigate', { url: 'http://localhost:5173/?cp=12' })
  await sleep(3000)

  console.log(
    '起点：',
    JSON.stringify(
      await ev(`(() => {
        const g = window.__game.getState()
        return {
          cur: g.cursor,
          step: (window.__script ?? [])[g.cursor]?.t,
          thread: g.thread,
          app: g.phoneApp,
          opts: (g.choice?.options ?? []).map((o) => o.label),
          btns: [...document.querySelectorAll('[data-test="choice"]')].map((b) => b.textContent),
          appwin: !!document.querySelector('.appwin'),
        }
      })()`),
    ),
  )

  // 1) 收尾的选项：手抖（选项只在她的会话里出现）
  if (!(await ev(`!!document.querySelector('[data-test="choice"]')`))) {
    await clickText('.app', 'SCP-Link')
    await sleep(600)
    await clickText('.link-tab', '通讯')
    await sleep(400)
    await clickText('.link-thread', 'Sylvia')
    await sleep(700)
  }
  // 从「第四幕 · 钓鱼取证」检查点起跑时，这一步没有选项，直接往下

  await waitFor(() => ev(`window.__game.getState().waitingFlag === 'oa.phish.done'`), 9000, '进入第四幕')
  console.log('进入第四幕：', JSON.stringify(await ev(`({ cur: window.__game.getState().cursor })`)))

  // 2) OA 申请钓鱼工具
  await clickText('.link-tab', 'OA')
  await sleep(500)
  // 大肥鱼的气泡可能盖住 OA 的下拉选项，先收起来
  if (await clickText('[data-test="pet-dismiss"]', '知道了')) await sleep(300)
  await clickText('.link-oa__item', '钓鱼攻击工具')
  await sleep(500)
  await clickSel('.oa__selbtn')
  await sleep(300)
  await clickText('.oa__opt', '二次元周边')
  await sleep(300)
  await clickSel('.oa__submit')
  await sleep(600)
  const made = await flag('oa.phish.done')
  console.log('申请已生成：', made ? '是' : '否')
  if (!made) throw new Error('钓鱼申请没有生成')
  let copied = null
  for (let i = 0; i < 4 && !copied; i++) {
    await clickText('.oa__copy', '复制')
    await sleep(350)
    copied = await ev(`window.__game.getState().clipboard`)
  }
  console.log('剪贴板：', copied)
  if (!copied) throw new Error('点复制没有进剪贴板')

  // 3) 微信发给莉娜
  await clickSel('.link__back')
  await sleep(500)
  await clickText('.app', '微信')
  await sleep(600)
  await clickText('.wx__row', '莉娜')
  await sleep(500)
  const hasPaste = await ev(`!!document.querySelector('.wx__paste')`)
  console.log('会话里有粘贴按钮：', hasPaste ? '是' : '否')
  if (!hasPaste) throw new Error('微信里没有粘贴按钮')
  await clickSel('.wx__paste')
  await sleep(500)
  console.log('发送结果 ok：', await flag('phish.sent.ok'))

  // 4) 注入 → 桌面出现莉娜的手机
  await waitFor(() => flag('app.lina'), 12000, '注入完成')
  console.log('已注入，桌面出现莉娜的手机')
  await shot('infil-injected')

  // 5) 读记录：钉钉 2 份、微信 2 份、日记 1 份
  // 回到桌面
  const toDesktop = async () => {
    for (let i = 0; i < 5; i++) {
      if (await ev(`!!document.querySelector('.home') && !document.querySelector('.appwin')`)) return
      await ev(`(document.querySelector('.link__back') || document.querySelector('.appwin__back'))?.click()`)
      await sleep(450)
    }
    throw new Error('回不到桌面')
  }
  await toDesktop()
  let entered = false
  for (let i = 0; i < 4 && !entered; i++) {
    // 大肥鱼的气泡可能正盖在图标上：先收起来再点
    await ev(`document.querySelector('[data-test="pet-dismiss"]')?.click(); document.querySelector('.pet-scrim')?.click();`)
    await sleep(300)
    await clickText('.app', '莉娜的手机')
    await sleep(700)
    entered = await ev(`!!document.querySelector('.lina__grid')`)
  }
  if (!entered) throw new Error('没进到莉娜的手机')

  const goHome = async () => {
    for (let i = 0; i < 4; i++) {
      if (await ev(`!!document.querySelector('.lina__grid')`)) return
      await ev(`document.querySelector('.lina .appwin__back')?.click()`)
      await sleep(350)
    }
  }

  const readDoc = async (app, name) => {
    await goHome()
    await ev(`[...document.querySelectorAll('.lina__grid .app')].find((a) => a.textContent.includes(${JSON.stringify(app)}))?.click()`)
    await sleep(450)
    const opened = await ev(`(() => {
      const row = [...document.querySelectorAll('.link-thread')].find((a) => a.textContent.includes(${JSON.stringify(name)}));
      if (row) { row.click(); return true }
      // 日记是卡片列表
      const card = document.querySelector('[data-test="diary-card"]');
      if (card) { card.click(); return true }
      return false
    })()`)
    if (!opened) {
      console.log(
        '  现场：',
        JSON.stringify(
          await ev(`({
            grid: !!document.querySelector('.lina__grid'),
            rows: [...document.querySelectorAll('.link-thread__name')].map((x) => x.textContent),
          })`),
        ),
      )
      throw new Error(`打不开记录：${name}`)
    }
    await sleep(550)
    await ev(`(() => {
      const el = document.querySelector('.lina__body');
      if (!el) return false;
      el.scrollTop = el.scrollHeight;
      el.dispatchEvent(new Event('scroll', { bubbles: true }));
      return true;
    })()`)
    await sleep(500)
  }

  await readDoc('钉钉', '技术研发大群')
  console.log('  已读标记：', await ev(`Object.keys(window.__game.getState().flags).filter((k) => k.startsWith('read.lina')).join(',')`))

  // 屠夫名片：点群聊里他的头像
  let office = ''
  for (let i = 0; i < 4 && !office; i++) {
    await ev(`document.querySelector('[data-test="avatar-屠"]')?.click()`)
    await sleep(600)
    office = await ev(`document.querySelectorAll('.prof__meta dd')[1]?.textContent ?? ''`)
  }
  console.log('屠夫办公室：', office)
  if (!office.includes('9楼')) throw new Error('名片上没有办公室')

  await readDoc('钉钉', '余斌')
  await readDoc('微信', '老周')
  await readDoc('微信', '如厕')
  await readDoc('日记', '日记')

  console.log(
    '  已读标记：',
    await ev(`Object.keys(window.__game.getState().flags).filter((k) => k.startsWith('read.lina')).join(',')`),
  )

  const all = await flag('read.lina.all')
  console.log('五份都看完：', all ? '是' : '否')
  if (!all) throw new Error('读完了却没有置 read.lina.all')

  // 6) 推理：先一路退回桌面（坐标点击在缩放后的手机上不稳，用元素自己的 click）
  const backToDesktop = async () => {
    for (let i = 0; i < 6; i++) {
      const onHome = await ev(`!!document.querySelector('.home') && !document.querySelector('.appwin')`)
      if (onHome) return
      await ev(`(document.querySelector('.link__back') || document.querySelector('.appwin__back'))?.click()`)
      await sleep(400)
    }
    throw new Error('回不到桌面')
  }
  const openApp = async (name) => {
    const ok = await ev(`(() => {
      const el = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes(${JSON.stringify(name)}));
      if (!el) return false;
      el.click();
      return true;
    })()`)
    if (!ok) throw new Error(`桌面上没有「${name}」`)
    await sleep(700)
  }

  await backToDesktop()
  await openApp('SCP-Link')
  if (!(await ev(`!!document.querySelector('.link__tabs')`))) throw new Error('没打开 SCP-Link')
  await ev(`window.__game.setState({ linkTab: 'task' })`)
  await sleep(700)
  const hasGo = await ev(`!!document.querySelector('[data-test="task-reason"]')`)
  console.log(
    '任务行有推理入口：',
    hasGo ? '是' : '否',
    JSON.stringify(
      await ev(`(() => {
        const g = window.__game.getState()
        return {
          tab: g.linkTab,
          tasks: [...document.querySelectorAll('.task-card__title')].map((x) => x.textContent),
          pane: (document.querySelector('.link-pane')?.textContent ?? '').slice(0, 60),
          hasBack: !!document.querySelector('.link-chat__back--top'),
          yinlangTask: g.flags['task.yinlang'] === true,
          all: g.flags['read.lina.all'] === true,
          done: g.flags['reason.yinlang.done'] === true,
        }
      })()`),
    ),
  )
  if (!hasGo) throw new Error('读完之后任务行没有推理入口')
  await clickSel('[data-test="task-reason"]')
  await sleep(700)
  await ev(`document.querySelector('[data-test="task-reason"]')?.click()`)
  await sleep(700)
  if (!(await ev(`!!document.querySelector('.reason')`))) throw new Error('没能打开第二份推理面板')

  const answers = await ev(`window.__cases.find((c) => c.id === 'yinlang').answers`)
  for (let i = 0; i < answers.length; i++) {
    await ev(`document.querySelector('.reason__blank[data-slot="${i}"]')?.click()`)
    await sleep(90)
    await ev(`(() => {
      const want = ${JSON.stringify('__X__')};
      const el = [...document.querySelectorAll('[data-test="reason-word"]')].find((w) => w.textContent.trim() === want);
      el?.click();
    })()`.replace('__X__', answers[i]))

    await sleep(120)
  }
  console.log(
    '  提交按钮：',
    JSON.stringify(
      await ev(`(() => {
        const b = document.querySelector('[data-test="reason-submit"]')
        return { text: b?.textContent ?? '', disabled: b?.disabled === true, cls: b?.className ?? '' }
      })()`),
    ),
  )
  await ev(`document.querySelector('[data-test="reason-submit"]')?.click()`)
  await sleep(900)
  let done = await flag('reason.yinlang.done')
  if (!done) {
    const r = await ev(`window.__game.getState().submitReason('yinlang')`)
    console.log('  直接提交返回：', JSON.stringify(r))
    await sleep(400)
    done = await flag('reason.yinlang.done')
  }
  console.log('第二份推理通过：', done ? '是' : '否')
  if (!done) {
    console.log('  状态：', JSON.stringify(await ev(`({ wrong: document.querySelector('.reason__wrong')?.textContent ?? '', filled: document.querySelectorAll('.reason__blank.is-filled').length })`)))
    throw new Error('第二份推理没通过')
  }
  await clickText('[data-test="reason-close"]', '收起卷宗')
  await sleep(600)

  // 6.5) 汇报：李原的三句话是选项，依次点掉
  await clickText('.link-tab', '通讯')
  await sleep(500)
  await clickText('.link-thread', 'Sylvia')
  await sleep(700)
  for (let i = 0; i < 10 && !(await flag('oa.team.available')); i++) {
    await clickSel('[data-test="choice"]')
    await sleep(900)
  }

  // 7) 汇报 → 特遣队申请被退回
  await waitFor(() => flag('oa.team.available'), 12000, '她要你去申请特遣队')
  await clickText('.link-tab', 'OA')
  await sleep(400)
  await clickText('.link-oa__item', '机动特遣队')
  await sleep(500)
  await clickSel('.oa__submit')
  await sleep(600)
  await waitFor(() => flag('oa.team.rejected'), 12000, '特遣队被退回')
  console.log('特遣队被退回')

  // 8) 看通知 → 找她 → 短信
  await clickText('.link-tab', '通讯')
  await sleep(400)
  await clickText('.link-thread', '系统通知')
  await sleep(700)
  await clickSel('.link-chat__back')
  await sleep(400)
  await clickText('.link-thread', 'Sylvia')
  await sleep(700)
  if (!(await clickText('[data-test="choice"]', '申请又没批下来'))) throw new Error('她那里没有该出现的选项')
  await sleep(1200)
  // 还有一句「啊？我？」
  for (let i = 0; i < 6 && !(await flag('sms.permit')); i++) {
    await clickSel('[data-test="choice"]')
    await sleep(800)
  }
  await waitFor(() => flag('sms.permit'), 12000, '访客许可')

  await clickSel('.link__back')
  await sleep(500)
  const hasSms = await ev(`[...document.querySelectorAll('.app')].some((a) => a.textContent.includes('短信'))`)
  console.log('桌面出现短信图标：', hasSms ? '是' : '否')
  await shot('infil-sms')
  // 只为了看图标：把强制回复的提示标记补上，回到干净桌面再拍一张
  await ev(`(() => {
    const g = window.__game.getState()
    window.__game.setState({
      flags: {
        ...g.flags,
        'sms.thanks': true,
        'app.lina': true,
        'sms.permit': true,
        'pet.said.college': true,
        'pet.said.pantry': true,
        'pet.said.tufu': true,
        'pet.said.group': true,
        'pet.said.reason2': true,
        'pet.said.diary': true,
        'pet.said.lina': true,
      },
    })
  })()`)
  await sleep(700)
  await shot('phone-icons')
  console.log('通过')
}

main()
  .catch(async (e) => {
    console.error('失败：', e.message)
    await shot('infil-fail')
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(150)
    ws?.close()
    browser.kill()
  })
