/**
 * 测试脚本共用的浏览器基座。
 * 只负责「把浏览器拉起来、连上 CDP、点得到东西、拍得到图」，
 * 剧情相关的判断留在各自脚本里。
 */
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { resolve } from 'node:path'

export const DEFAULT_EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

export async function boot({
  edge = DEFAULT_EDGE,
  port = 9352,
  profile,
  dir = 'prototype/e2e',
  width = 800,
  height = 1400,
} = {}) {
  // 端口被上一次没退干净的浏览器占着时，别再连上去：换一个端口和全新的 profile
  const free = async (p) => {
    try {
      await fetch(`http://127.0.0.1:${p}/json/version`)
      return false
    } catch {
      return true
    }
  }
  for (let i = 0; i < 40 && !(await free(port)); i++) port += 1
  profile = resolve(profile ?? `${process.env.TEMP}/edge-harness-${port}`)
  // Chromium 对相对的 user-data-dir 会直接退出（退出码 21），这里统一转绝对路径
  dir = resolve(dir)
  try {
    rmSync(profile, { recursive: true, force: true })
  } catch {
    /* 旧浏览器进程还占着目录，换一个新目录即可 */
  }
  mkdirSync(dir, { recursive: true })

  const browser = spawn(
    edge,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  )

  let url
  for (let i = 0; i < 40 && !url; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json())
      url = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl
    } catch {
      /* 浏览器还没起来 */
    }
    if (!url) await sleep(250)
  }
  if (!url) throw new Error('浏览器没有起来，检查 Edge 路径和端口')

  const ws = new WebSocket(url)
  let seq = 0
  const inbox = new Map()
  const send = (method, params = {}) => {
    const id = ++seq
    ws.send(JSON.stringify({ id, method, params }))
    return new Promise((res, rej) => inbox.set(id, { res, rej }))
  }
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

  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true })
    if (r.exceptionDetails) return undefined
    return r.result?.value
  }

  const click = async (sel, nth = 0) => {
    const box = await ev(`(() => {
      const el = document.querySelectorAll(${JSON.stringify(sel)})[${nth}];
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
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
    return true
  }

  const clickText = async (sel, text) => {
    const box = await ev(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(text)}));
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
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
    return true
  }

  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${dir}/${name}.png`, Buffer.from(data, 'base64'))
  }

  const navigate = async (target, wait = 2600) => {
    await send('Page.navigate', { url: target })
    await sleep(wait)
  }

  const close = () => {
    try {
      ws.close()
    } catch {
      /* 已经断了 */
    }
    try {
      browser.kill()
    } catch {
      /* 已经退了 */
    }
  }

  return { send, ev, click, clickText, shot, navigate, close, ws, browser, dir }
}

/** 失败现场：一张截图 + 一份状态，方便第二天直接看 */
export function dumpState(dir, name, data) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${dir}/${name}.json`, JSON.stringify(data, null, 2))
}
