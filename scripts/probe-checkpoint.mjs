/**
 * 从调试检查点进去，用真实鼠标点击往后走，验证不会死锁
 *   node scripts/probe-checkpoint.mjs
 */
import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9383
const PROFILE = `${process.env.TEMP}/edge-probe-cp`
rmSync(PROFILE, { recursive: true, force: true })
const b = spawn(EDGE, ['--headless=new','--disable-gpu','--no-first-run',`--remote-debugging-port=${PORT}`,`--user-data-dir=${PROFILE}`,'--window-size=560,1100','about:blank'], { stdio: 'ignore' })

let ws, seq = 0
const inbox = new Map()
const send = (m, p = {}) => { const id = ++seq; ws.send(JSON.stringify({ id, method: m, params: p })); return new Promise((res, rej) => inbox.set(id, { res, rej })) }
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result?.value
const state = () => ev(`(() => { const g = window.__game.getState(); return { cur: g.cursor, scene: g.scene, wait: g.waitingFlag, flagOK: g.flags['oa.phish.available'] === true } })()`)

async function clickBox(box, wait = 500) {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: Math.round(box.x), y: Math.round(box.y), button: 'left', clickCount: 1 })
    await sleep(8)
  }
  await sleep(wait)
}
async function clickSel(sel, wait) {
  const box = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); if (r.width < 2) return null; return { x: r.left + r.width/2, y: r.top + r.height/2 } })()`)
  if (!box) return false
  await sleep(120)
  await clickBox(box, wait)
  return true
}
async function clickText(sel, text, wait) {
  const box = await ev(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(text)})); if (!el) return null; const r = el.getBoundingClientRect(); if (r.width < 2) return null; return { x: r.left + r.width/2, y: r.top + r.height/2 } })()`)
  if (!box) return false
  await clickBox(box, wait)
  return true
}

async function openFromMenu(label) {
  await send('Page.navigate', { url: 'http://localhost:5173/?debug=1' })
  await sleep(3000)
  await clickSel('.dbg__btn', 400)
  return clickText('.dbg__panel button', label, 900)
}

async function main() {
  let url
  for (let i = 0; i < 40 && !url; i++) {
    try { const l = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r => r.json()); url = l.find(t => t.type === 'page')?.webSocketDebuggerUrl } catch {}
    if (!url) await sleep(250)
  }
  ws = new WebSocket(url)
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const w = inbox.get(m.id); if (!w) return; inbox.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result) }
  await new Promise(r => (ws.onopen = r))
  await send('Page.enable'); await send('Runtime.enable')

  // ---------- 第四幕 · 钓鱼取证 ----------
  console.log('== 第四幕 · 钓鱼取证 ==')
  await openFromMenu('第四幕 · 钓鱼取证')
  console.log('跳完：', JSON.stringify(await state()))

  await clickText('.app', 'SCP-Link', 800)
  await clickText('.link-tab', 'OA', 700)
  const oa = await ev(`[...document.querySelectorAll('.link-oa__item')].map((x) => x.textContent.trim()).slice(0, 3)`)
  console.log('OA 前三项：', JSON.stringify(oa))

  console.log('点钓鱼入口：', await clickText('.link-oa__item', '钓鱼', 700))
  console.log('表单打开：', (await ev(`!!document.querySelector('.oa__title')`)) ? '是' : '否')

  await clickSel('.oa__selbtn', 400)
  await clickText('.oa__opt', '二次元周边', 400)
  await clickSel('.oa__submit', 700)
  console.log('申请完成：', await ev(`window.__game.getState().flags['oa.phish.done'] === true`))
  console.log(
    '复制按钮现场：',
    JSON.stringify(
      await ev(`(() => {
        const b = document.querySelector('.oa__copy')
        const r = b?.getBoundingClientRect()
        return {
          has: !!b,
          text: b?.textContent ?? '',
          x: r ? Math.round(r.left + r.width / 2) : null,
          y: r ? Math.round(r.top + r.height / 2) : null,
          winH: window.innerHeight,
          formTitle: document.querySelector('.oa__title')?.textContent ?? '',
        }
      })()`),
    ),
  )
  await clickText('.oa__copy', '复制', 500)
  console.log('剪贴板：', await ev(`window.__game.getState().clipboard`))

  await clickSel('.link__back', 500)
  await clickText('.app', '微信', 800)
  await clickText('.wx__row', '莉娜', 600)
  console.log('粘贴按钮：', (await ev(`!!document.querySelector('.wx__paste')`)) ? '有' : '没有')
  await clickSel('.wx__paste', 800)
  console.log('发出去：', await ev(`window.__game.getState().flags['phish.sent.ok'] === true`))
  await sleep(4000)
  console.log('桌面出现莉娜的手机：', await ev(`window.__game.getState().flags['app.lina'] === true`), '｜进度', await ev(`window.__game.getState().cursor`))

  // ---------- 第三幕 · 收尾 ----------
  console.log('== 第三幕 · 收尾 ==')
  await openFromMenu('第三幕 · 收尾')
  console.log('跳完：', JSON.stringify(await state()))
  await clickText('.app', 'SCP-Link', 800)
  await clickText('.link-tab', '通讯', 500)
  await clickText('.link-thread', 'Sylvia', 700)
  console.log('会话内容尾部：', JSON.stringify(await ev(`[...document.querySelectorAll('.link-msg')].slice(-2).map((m) => m.textContent.trim().slice(0, 20))`)))
  console.log('进度：', await ev(`window.__game.getState().cursor`), '｜等：', await ev(`String(window.__game.getState().waitingFlag)`))
}
main().finally(async () => { await sleep(200); ws?.close(); b.kill() })
