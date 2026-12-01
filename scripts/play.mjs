/**
 * 自动通关：从 reset 开始，一路点到结局。不用任何跳转。
 *
 * 它只认「屏幕上有什么」和「剧本这一刻要求什么」，不认我写的台词，
 * 所以不会像分片测试那样绕过真正会坏的那段代码。
 *
 *   node scripts/play.mjs            完整跑，输出里程碑
 *   node scripts/play.mjs --verbose  每一步都打印
 */
import { boot } from './lib/harness.mjs'
import { setTimeout as sleep } from 'node:timers/promises'

const VERBOSE = process.argv.includes('--verbose')
/** --from=里程碑名：从上次生成的快照起跑（快照必须来自一次全绿的通关） */
const FROM = (process.argv.find((a) => a.startsWith('--from=')) ?? '').slice(7)
/** --slice=检查点 key：直接从某个检查点起跑（不依赖 milestones.json） */
const SLICE = (process.argv.find((a) => a.startsWith('--slice=')) ?? '').slice(8)
/** --to=里程碑名：跑到这个里程碑就停，用于只验一段 */
const TO = (process.argv.find((a) => a.startsWith('--to=')) ?? '').slice(5)
/** --save：把每个里程碑的状态写下来，供下次起跑 */
const SAVE = process.argv.includes('--save')
const MILE_FILE = 'prototype/milestones.json'
/** 开发期倍速：只影响等待与动画，不影响任何判定 */
const FAST = 3

let h = null
let send = null
let evaluate = null
let clickSel = null
let clickText = null
let shot = null

/* ---------- 读状态 ---------- */

const snapshot = () =>
  evaluate(`(() => {
    const g = window.__game.getState();
    const st = (window.__script || [])[g.cursor] || {};
    const logs = g.logs || {};
    return {
      cursor: g.cursor,
      scene: g.scene,
      thread: g.thread,
      step: st.t,
      event: st.event || null,
      zone: st.zone || null,
      key: st.key || null,
      app: st.app || null,
      tab: st.tab || null,
      auto: st.auto === true,
      hint: st.hint || null,
      waiting: g.waiting || null,
      installing: !!g.installing,
      pushing: g.pushing || null,
      choice: g.choice
        ? g.choice.options.map((o) => ({ label: o.label, bad: !!o.badEnd, goto: o.goto || null }))
        : null,
      flags: g.flags || {},
      counts: Object.fromEntries(Object.entries(logs).map(([k, v]) => [k, v.length])),
      texts: Object.fromEntries(Object.entries(logs).map(([k, v]) => [k, v.map((l) => l.text).join('\\n')])),
    };
  })()`)

const ui = () =>
  evaluate(`(() => {
    const has = (s) => {
      const el = document.querySelector(s);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    };
    return {
      cine: has('.cine'),
      end: has('.end'),
      badEnd: has('.end--bad'),
      bubble: has('.link-msg') ? false : has('.map') && !!document.querySelector('.bub'),
      map: has('.map__canvas'),
      phone: has('.phone'),
      home: has('.home'),
      app: has('.appwin'),
      tabs: has('.link__tabs'),
      choices: document.querySelectorAll('[data-test="choice"]').length,
      subStart: has('.subcard__btn'),
      cont: has('.link-continue'),
      file: has('.filecard'),
      threads: document.querySelectorAll('.link-thread').length,
      oaForm: has('.oa__title'),
      oaItems: document.querySelectorAll('.link-oa__item').length,
      selBtns: document.querySelectorAll('.oa__selbtn').length,
      submit: has('.oa__submit'),
      store: has('.store'),
      again: has('.yl__again'),
      endTitle: document.querySelector('.end__title')?.textContent ?? '',
    };
  })()`)

/* ---------- 手机操作 ---------- */

const TABS = { chat: 0, task: 1, notice: 2, oa: 3, me: 4 }

/** 大肥鱼的气泡会盖住桌面图标和页签，点之前先关掉 */
async function dismissPet() {
  if (!(await evaluate(`!!document.querySelector('.pet-bubble')`))) return
  // 推理气泡先点「等一下」，不要让它挡住页签
  if (await clickSel('[data-test="pet-reason-wait"]')) {
    await sleep(320)
    return
  }
  if (await clickSel('[data-test="pet-send"]')) {
    await sleep(350)
    return
  }
  // 主动提示：有跳转的是「等一下」，纯提示是「知道了」
  if (await clickText('[data-test="pet-dismiss"]', '等一下')) {
    await sleep(320)
    return
  }
  if (await clickText('[data-test="pet-dismiss"]', '知道了')) {
    await sleep(320)
    return
  }
  // 手动打开的气泡
  if (await clickText('[data-test="pet-dismiss"]', '没事了')) {
    await sleep(320)
    return
  }
  if (!(await clickSel('[data-test="pet-ball"]'))) await clickSel('[data-test="pet-ball"]')
  await sleep(320)
}

const TAB_LABEL = { chat: '通讯', task: '任务', notice: '通知', oa: 'OA', me: '我的' }

async function openTab(name) {
  await dismissPet();
  const label = TAB_LABEL[name]
  if (!label) return false
  const on = await evaluate(
    `([...document.querySelectorAll('.link-tab')].find((t) => t.classList.contains('is-on'))?.textContent ?? '').includes(${JSON.stringify(label)})`,
  )
  if (on) return false
  // 进了会话底部页签会收起：先退回列表，才能点别的页签
  if (await evaluate(`!!document.querySelector('.link__tabs.is-hidden')`)) {
    await evaluate(`document.querySelector('.link-chat__back')?.click()`)
    await sleep(400)
  }
  const ok = await clickText('.link-tab', label)
  await sleep(350)
  return ok
}

async function openLinkApp() {
  if (await evaluate(`!!document.querySelector('.link__tabs')`)) return
  // 别的应用开着：可能还在二级页面（比如微信群），一路退回桌面
  for (let i = 0; i < 5; i++) {
    if (await evaluate(`!document.querySelector('.appwin')`)) break
    const back =
      (await clickSel('.appwin__back')) ||
      (await clickSel('.wx__close')) ||
      (await clickSel('.link__back')) ||
      (await clickSel('.home-bar'))
    if (!back) break
    await sleep(400)
  }
  if (await evaluate(`!!document.querySelector('.home') && !document.querySelector('.appwin')`)) {
    await dismissPet()
    await clickText('.app', 'SCP-Link')
    await sleep(700)
  }
}

/** 在小游戏画布里按它的逻辑视口坐标点一下 */
async function clickArena(x, y) {
  const r = await evaluate(`(() => {
    const el = document.querySelector('.mg__arena, .drone__arena');
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top, w: b.width, h: b.height };
  })()`)
  if (!r) return false
  const v = (await evaluate(`window.__mg?.view?.() ?? null`)) ?? { w: 750, h: 1150 }
  const px = r.x + (x / v.w) * r.w
  const py = r.y + (y / v.h) * r.h
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', {
      type,
      x: Math.round(px),
      y: Math.round(py),
      button: 'left',
      clickCount: 1,
    })
    await sleep(4)
  }
  return true
}

async function openThread(name) {
  await openLinkApp()
  await openTab('chat')
  await sleep(150)
  const already = await evaluate(
    `(document.querySelector('.link-chat__who')?.textContent ?? '').includes(${JSON.stringify(name)})`,
  )
  if (already) return false
  // 已经在别的会话里：先退回列表
  if (await evaluate(`!!document.querySelector('.link-chat__who')`)) {
    await clickSel('.link-chat__back')
    await sleep(220)
  }
  const ok = await clickText('.link-thread', name)
  await sleep(420)
  return ok
}

const WX_ROW = { lina: '莉娜', team: '临时行动组', tutu: '兔兔' }

/** 微信：从桌面图标进来先停在通讯列表，再点进会话 */
async function openWeChatThread(name) {
  if (await evaluate(`!!document.querySelector('.wx')`)) {
    const cur = await evaluate(`document.querySelector('.appwin__title')?.textContent ?? ''`)
    if (cur === name) return false
  }
  if (await evaluate(`!!document.querySelector('.appwin') && !document.querySelector('.wx')`)) {
    await clickSel('.appwin__back')
    await sleep(450)
  }
  if (!(await evaluate(`!!document.querySelector('.wx')`))) {
    if (!(await evaluate(`!!document.querySelector('.home')`))) {
      await clickSel('.appwin__back')
      await sleep(400)
    }
    if (!(await clickText('.app', '微信'))) return false
    await sleep(750)
  }
  const onChatTab = await evaluate(
    `[...document.querySelectorAll('.wx__tab')].some((t) => t.classList.contains('is-on') && t.textContent.includes('微信'))`,
  )
  if (!onChatTab) {
    await clickText('.wx__tab', '微信')
    await sleep(350)
  }
  if (!(await evaluate(`!!document.querySelector('.wx__row')`))) {
    await clickSel('.appwin__back')
    await sleep(400)
  }
  const ok = await clickText('.wx__row', name)
  await sleep(500)
  return ok
}

async function addContact(name) {
  const key = name === 'D-8832' ? 'd8832' : 'd9104'
  if (await evaluate(`window.__game.getState().flags['ch02.added.${key}'] === true`)) return false
  await openLinkApp()
  await openTab('chat')
  if (await evaluate(`!!document.querySelector('.link-chat__who')`)) {
    await clickSel('.link-chat__back')
    await sleep(300)
  }
  const typed = await evaluate(`(() => {
    const el = document.querySelector('.link-search__input');
    if (!el) return false;
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    set.call(el, ${JSON.stringify(name)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`)
  if (!typed) return false
  await sleep(400)
  await clickText('.link-hit__btn', '加入通讯')
  await sleep(500)
  return true
}

async function interrogate(who, key) {
  const done = await evaluate(`window.__game.getState().flags['ch02.done.${key}'] === true`)
  if (done) return true
  await openThread(who)
  if (await evaluate(`!!document.querySelector('.subcard__btn')`)) {
    await clickSel('.subcard__btn')
    await sleep(1200)
  }
  for (let i = 0; i < 60; i++) {
    if (await evaluate(`window.__game.getState().flags['ch02.done.${key}'] === true`)) break
    const inThread = await evaluate(`!!document.querySelector('.link-chat__who')`)
    if (!inThread) break
    if ((await evaluate(`document.querySelectorAll('[data-test="choice"]').length`)) > 0) {
      await clickSel('[data-test="choice"]')
      await sleep(900)
    } else {
      await sleep(700)
    }
  }
  if (await evaluate(`!!document.querySelector('.link-chat__head') || !!document.querySelector('.link-chat__back')`)) {
    await clickSel('.link-chat__back')
    await sleep(400)
  }
  return evaluate(`window.__game.getState().flags['ch02.done.${key}'] === true`)
}

async function pickSelect(index, match) {
  await clickSel('.oa__selbtn', index)
  await sleep(240)
  const ok = await clickText('.oa__opt', match)
  await sleep(240)
  return ok
}

let oaLogged = false
async function oaDtest() {
  if (await evaluate(`window.__game.getState().flags['oa.dtest.submitted'] === true`)) return true
  await openLinkApp()
  const switched = await openTab('oa')
  if (!oaLogged) {
    oaLogged = true
    console.log(
      '  [OA] 切页签 =',
      switched,
      '｜linkTab =',
      await evaluate(`window.__game.getState().linkTab`),
      '｜入口数 =',
      await evaluate(`document.querySelectorAll('.link-oa__item').length`),
    )
  }
  const inForm = await evaluate(`!!document.querySelector('.oa__title')`)
  if (!inForm) {
    await clickText('.link-oa__item', 'D 级人员测试申请')
    await sleep(500)
  }
  await pickSelect(0, '音浪')
  await pickSelect(1, '1 小时')
  await pickSelect(2, '验证模因载体')
  await clickSel('.oa__submit')
  await sleep(700)
  return evaluate(`window.__game.getState().flags['oa.dtest.submitted'] === true`)
}

async function oaVax() {
  if (await evaluate(`window.__game.getState().flags['oa.vax.done'] === true`)) return true
  await openLinkApp()
  await openTab('oa')
  if (!(await evaluate(`!!document.querySelector('.oa__title')`))) {
    await clickText('.link-oa__item', '模因疫苗')
    await sleep(500)
  }
  await clickSel('.oa__submit')
  for (let i = 0; i < 12; i++) {
    await sleep(400)
    const ready = await evaluate(`[...document.querySelectorAll('.oa__submit')].some((b) => b.textContent.includes('完成'))`)
    if (ready) break
  }
  await clickSel('.oa__submit')
  await sleep(600)
  return evaluate(`window.__game.getState().flags['oa.vax.done'] === true`)
}

async function installYinlang() {
  await dismissPet();
  if (await evaluate(`window.__game.getState().flags['app.yinlang'] === true`)) return true
  if (await evaluate(`!!document.querySelector('.appwin')`)) {
    await clickSel('.link__back, .appwin__back')
    await sleep(400)
  }
  await clickText('.app', '应用商店')
  await sleep(600)
  await clickSel('.store__btn')
  for (let i = 0; i < 20; i++) {
    await sleep(400)
    if (await evaluate(`window.__game.getState().flags['app.yinlang'] === true`)) break
  }
  await clickSel('.appwin__back')
  await sleep(400)
  return evaluate(`window.__game.getState().flags['app.yinlang'] === true`)
}

async function watchAd() {
  await dismissPet();
  if (await evaluate(`window.__game.getState().flags['ad.done'] === true`)) return true
  // 打开音浪：必须先真的回到桌面，再点图标；点完要确认打开
  for (let attempt = 0; attempt < 6; attempt++) {
    if (await evaluate(`!!document.querySelector('.yl')`)) break
    // 还有应用开着（或正在收起）：先关掉，这一轮不点图标
    if (await evaluate(`!!document.querySelector('.appwin')`)) {
      await clickSel('.link__back, .appwin__back')
      await sleep(700)
      continue
    }
    if (!(await evaluate(`!!document.querySelector('.home')`))) {
      await sleep(500)
      continue
    }
    await clickText('.app', '音浪')
    await sleep(1100)
  }

  if (!(await evaluate(`!!document.querySelector('.yl')`))) {
    const info = await evaluate(`(() => {
      const el = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes('音浪'));
      const r = el?.getBoundingClientRect();
      const hit = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
      return {
        home: !!document.querySelector('.home'),
        appwin: !!document.querySelector('.appwin'),
        hit: hit ? hit.tagName + '.' + (hit.className.baseVal ?? hit.className) : 'none',
      };
    })()`)
    console.log('  [广告] 坐标点不开，图标上盖着：', JSON.stringify(info))
    // 兜底：直接触发元素自己的点击，确认是「被遮住」还是「按钮没接线」
    await evaluate(`(() => {
      const el = [...document.querySelectorAll('.app')].find((a) => a.textContent.includes('音浪'));
      el?.click();
    })()`)
    await sleep(900)
    if (!(await evaluate(`!!document.querySelector('.yl')`))) {
      console.log('  [广告] 脚本点击也打不开')
      return false
    }
    console.log('  [广告] 脚本点击能打开 → 图标被别的东西挡住了')
  }
  for (let i = 0; i < 30; i++) {
    if (await evaluate(`window.__game.getState().flags['ad.done'] === true`)) break
    if (await evaluate(`!!document.querySelector('.yl__again')`)) {
      await clickSel('.yl__again')
      await sleep(400)
    } else {
      await sleep(500)
    }
  }
  return evaluate(`window.__game.getState().flags['ad.done'] === true`)
}

/* ---------- 地图操作 ---------- */

async function walkZone(zone) {
  const cell = await evaluate(`(() => {
    const m = window.__map;
    if (!m) return null;
    const r = (m.zones()[${JSON.stringify(zone)}]);
    if (!r) return null;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        const c = m.probeCell(x, y);
        if (!c.solid && c.path > 0) return { x, y };
      }
    }
    return null;
  })()`)
  if (!cell) return false

  // 有巡逻保安：等这条路上没人在看，再走过去
  const clear = async () =>
    evaluate(`(() => {
      const m = window.__map;
      if (!m || !m.guards) return true;
      const gs = m.guards();
      if (!gs.length) return true;
      const p = m.player();
      if (!p) return true;
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const px = p.x + ((${cell.x} + 0.5) - p.x) * (i / steps);
        const py = p.y + ((${cell.y} + 0.5) - p.y) * (i / steps);
        for (const g of gs) {
          const d = Math.hypot(g.x - px, g.y - py);
          if (d > g.r) continue;
          const a = Math.atan2(py - g.y, px - g.x);
          let diff = Math.abs(a - g.dir) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < g.half) return false;
        }
      }
      return true;
    })()`)

  for (let i = 0; i < 60; i++) {
    if (await clear()) break
    await sleep(220)
  }

  await evaluate(`window.__map.moveTo(${cell.x}, ${cell.y})`)
  return true
}

async function bumpWall() {
  const ph = await evaluate(`(() => { const m = window.__map; if (!m) return null; const p = m.phantom(); return p ? p.rect : null })()`)
  if (!ph) return false
  await evaluate(`window.__map.moveTo(${ph.x + Math.floor(ph.w / 2)}, ${ph.y})`)
  return true
}

/* ---------- 第六幕：邮件、夺权、劝降、救援 ---------- */

async function openMailTask() {
  await openLinkApp()
  await openTab('task')
  await sleep(350)
  if (await evaluate(`!!document.querySelector('.link-chat__back--top')`)) {
    await clickSel('.link-chat__back--top')
    await sleep(350)
  }
  const opened = await clickText('[data-test="task-card"]', '屠明远邮件分析')
  await sleep(700)
  return opened
}

async function readMails() {
  if (await evaluate(`window.__game.getState().flags['read.mail.all'] === true`)) return true
  const opened = await openMailTask()
  if (!opened) return false
  for (const id of ['zhou', 'margin', 'pitch', 'reply', 'better', 'accept']) {
    const ok = await clickSel(`[data-test="mail-${id}"]`)
    if (!ok) continue
    await sleep(420)
    await clickSel('.mailcrawl__back')
    await sleep(240)
  }
  return evaluate(`window.__game.getState().flags['read.mail.all'] === true`)
}

async function readProMail() {
  if (await evaluate(`window.__game.getState().flags['mail.pro.read'] === true`)) return true
  const opened = await openMailTask()
  if (!opened) return false
  await clickSel('[data-test="mail-pro"]')
  await sleep(500)
  await clickSel('.mailcrawl__back')
  await sleep(240)
  return evaluate(`window.__game.getState().flags['mail.pro.read'] === true`)
}

async function openMcdMail() {
  if (!(await evaluate(`!!document.querySelector('.mailapp')`))) {
    await clickText('.app', '邮件')
    await sleep(700)
  }
  const ok = await clickText('.mailitem', '关于您人生的下一步选择')
  await sleep(700)
  return ok
}

/* ---------- 里程碑 ---------- */

const reasonPanelOpen = () => evaluate(`!!document.querySelector('.reason')`)
const reasonOpenId = () => evaluate(`window.__game.getState().reasonOpen`)

/** 把当前打开的卷宗按标准答案填满并提交 */
async function fillReason(id) {
  const answers = await evaluate(
    `(window.__cases || []).find((c) => c.id === ${JSON.stringify(id)})?.answers ?? []`,
  )
  if (!answers.length) return false
  for (let i = 0; i < answers.length; i++) {
    // 按空位编号点，不能按 DOM 顺序（模板里编号可以不连续）
    await evaluate(`document.querySelector('.reason__blank[data-slot="${i}"]')?.click()`)
    await sleep(110)
    await clickText('[data-test="reason-word"]', answers[i])
    await sleep(110)
  }
  const filled = await evaluate(`document.querySelectorAll('.reason__blank.is-filled').length`)
  if (VERBOSE) console.log(`  [推理] ${id}：填了 ${filled}/${answers.length}`)
  if (filled < answers.length) return false

  await clickSel('[data-test="reason-submit"]')
  await sleep(900)
  if (await evaluate(`window.__game.getState().flags['reason.${id}.done'] === true`)) return true

  // 万一有词没点上：让大肥鱼把错的修掉，再提交一次
  for (let i = 0; i < 3; i++) {
    if (!(await evaluate(`!!document.querySelector('.reason__pet-btn')`))) break
    await clickText('.reason__pet-btn', '帮我修正一个错误')
    await sleep(500)
  }
  await clickSel('[data-test="reason-submit"]')
  await sleep(700)
  return evaluate(`window.__game.getState().flags['reason.${id}.done'] === true`)
}

/** 收起卷宗；按钮点不到就直接关状态，避免下一轮又停在面板上 */
async function closeReasonPanel() {
  if (!(await reasonPanelOpen())) return true
  await clickText('[data-test="reason-close"]', '收起卷宗')
  await sleep(400)
  if (await reasonPanelOpen()) {
    await evaluate(`window.__game.getState().setReasonOpen(null)`)
    await sleep(300)
  }
  return !(await reasonPanelOpen())
}

/**
 * 推理：从任务列表那一行的「去推理」进去，按答案点词，再提交。
 * 大肥鱼的「带我去」也会直接拉开卷宗，所以面板已经开着时不再走入口。
 */
async function solveReason(id) {
  const already = await evaluate(`window.__game.getState().flags['reason.${id}.done'] === true`)
  if (already) {
    await closeReasonPanel()
    return true
  }

  if (!(await reasonPanelOpen())) {
    await openLinkApp()
    // dismissPet 可能点了大肥鱼的「带我去」，顺手把卷宗拉起来
    await openTab('task')
    await sleep(300)
    if (!(await reasonPanelOpen())) {
      if (await evaluate(`!!document.querySelector('.link-chat__back--top')`)) {
        await clickSel('.link-chat__back--top')
        await sleep(300)
      }
      const opened = await clickText('[data-test="task-reason"]', '推理')
      await sleep(opened ? 700 : 500)
      // 任务列表的按钮先打开任务详情；再从详情头部的入口进推理
      if (opened && !(await reasonPanelOpen())) {
        await evaluate(`document.querySelector('[data-test="task-reason"]')?.click()`)
        await sleep(600)
      }
      if (!opened && !(await reasonPanelOpen())) {
        if (VERBOSE) console.log('  [推理] 任务行上没有可点的「去推理」')
        return false
      }
    }
  }

  const openId = await reasonOpenId()
  if (openId !== id) {
    if (VERBOSE) console.log(`  [推理] 卷宗不对：期望 ${id}，实际 ${openId}`)
    return false
  }

  const done = await fillReason(id)
  // 收起卷宗，否则面板一直盖着页签
  if (done) await closeReasonPanel()
  await sleep(300)
  return done
}

/* ---------- 第四幕：钓鱼、读记录、特遣队 ---------- */

/** 一路退回桌面；应用自己的返回键可能是 .link__back 或 .appwin__back */
async function toDesktop() {
  for (let i = 0; i < 6; i++) {
    if (await evaluate(`!!document.querySelector('.home') && !document.querySelector('.appwin')`)) return true
    await evaluate(
      `(document.querySelector('.link__back') || document.querySelector('.appwin__back') || document.querySelector('.wx__close') || document.querySelector('.home-bar'))?.click()`,
    )
    await sleep(420)
  }
  return false
}

/** OA 申请钓鱼工具：选类型 → 生成 → 复制 */
async function applyPhish() {
  if (await evaluate(`window.__game.getState().flags['oa.phish.done'] === true`)) return true
  await openLinkApp()
  await openTab('oa')
  await sleep(300)
  if (!(await clickText('.link-oa__item', '钓鱼攻击工具'))) return false
  await sleep(500)
  await clickSel('.oa__selbtn')
  await sleep(300)
  await clickText('.oa__opt', '二次元周边')
  await sleep(300)
  await clickSel('.oa__submit')
  await sleep(700)
  for (let i = 0; i < 4; i++) {
    await clickText('.oa__copy', '复制')
    await sleep(320)
    if (await evaluate(`!!window.__game.getState().clipboard`)) break
  }
  return evaluate(`!!window.__game.getState().clipboard`)
}

/** 微信里把链接粘给莉娜 */
async function sendPhish() {
  if (await evaluate(`window.__game.getState().flags['phish.sent.ok'] === true`)) return true
  await dismissPet()
  await toDesktop()
  if (!(await clickText('.app', '微信'))) return false
  await sleep(650)
  if (!(await clickText('.wx__row', '莉娜'))) return false
  await sleep(500)
  if (!(await clickSel('.wx__paste'))) return false
  await sleep(600)
  return evaluate(`window.__game.getState().flags['phish.sent.ok'] === true`)
}

/** 莉娜手机里把五份记录都读到底，再看一眼屠夫的名片 */
async function readAllRecords() {
  if (await evaluate(`window.__game.getState().flags['read.lina.all'] === true`)) return true
  await dismissPet()
  await toDesktop()
  if (!(await evaluate(`!!document.querySelector('.lina__grid')`))) {
    if (!(await clickText('.app', '莉娜的手机'))) return false
    await sleep(700)
  }

  const backToLinaHome = async () => {
    for (let i = 0; i < 3; i++) {
      if (await evaluate(`!!document.querySelector('.lina__grid')`)) return
      await evaluate(`document.querySelector('.lina .appwin__back')?.click()`)
      await sleep(350)
    }
  }
  const readDoc = async (app, name) => {
    await backToLinaHome()
    await evaluate(
      `[...document.querySelectorAll('.lina__grid .app')].find((a) => a.textContent.includes(${JSON.stringify(app)}))?.click()`,
    )
    await sleep(420)
    await evaluate(`(() => {
      const row = [...document.querySelectorAll('.link-thread')].find((a) => a.textContent.includes(${JSON.stringify(name)}));
      if (row) { row.click(); return true }
      // 日记是卡片列表，点第一张就进正文
      const card = document.querySelector('[data-test="diary-card"]');
      if (card) { card.click(); return true }
      return false
    })()`)
    await sleep(520)
    await evaluate(`(() => {
      const el = document.querySelector('.lina__body');
      if (!el) return;
      el.scrollTop = el.scrollHeight;
      el.dispatchEvent(new Event('scroll', { bubbles: true }));
    })()`)
    await sleep(520)
  }

  await readDoc('钉钉', '技术研发大群')
  // 屠夫的名片：点消息里的头像进资料页
  await evaluate(`document.querySelector('[data-test="avatar-屠"]')?.click()`)
  await sleep(500)
  await evaluate(`document.querySelector('.lina .appwin__back')?.click()`)
  await sleep(350)

  await readDoc('钉钉', '余斌')
  await readDoc('微信', '老周')
  await readDoc('微信', '如厕')
  await readDoc('日记', '日记')
  await evaluate(`document.querySelector('.lina .appwin__back')?.click()`)
  await sleep(400)
  return evaluate(`window.__game.getState().flags['read.lina.all'] === true`)
}

/** OA 申请远程精神催眠：weak 第一次，strong 第二次 */
async function submitHypno(strength = 'weak') {
  const doneKey = strength === 'strong' ? 'oa.hypno.done' : 'hypno.weak.done'
  if (await evaluate(`window.__game.getState().flags['${doneKey}'] === true`)) return true
  await openLinkApp()
  await openTab('oa')
  await sleep(300)
  if (!(await clickText('.link-oa__item', '远程精神催眠'))) return false
  await sleep(500)
  if (strength === 'strong') {
    await clickText('.oa__pill', '强模因')
    await sleep(250)
  }
  await clickSel('.oa__submit')
  await sleep(600)
  // 模因申请通过后是「已生成 + 复制」页，先复制再回微信
  if (await clickSel('.oa__copy')) await sleep(300)
  return evaluate(`window.__game.getState().flags['${doneKey}'] === true`)
}

/** 把剪贴板里的模因图发到莉娜微信 */
async function sendMeme() {
  await dismissPet()
  await toDesktop()
  await clickText('.app', '微信')
  await sleep(700)
  if (await evaluate(`!!document.querySelector('.wx__row')`)) {
    await clickText('.wx__row', '莉娜')
    await sleep(500)
  }
  const ok = await clickSel('.wx__paste')
  await sleep(700)
  return ok
}

/** OA 申请机动特遣队（这次会被打回） */
async function submitTeam() {
  if (await evaluate(`window.__game.getState().flags['oa.team.submitted'] === true`)) return true
  await openLinkApp()
  await openTab('oa')
  await sleep(300)
  if (!(await clickText('.link-oa__item', '机动特遣队'))) return false
  await sleep(500)
  await clickSel('.oa__submit')
  await sleep(600)
  return evaluate(`window.__game.getState().flags['oa.team.submitted'] === true`)
}

const MILESTONES = [
  ['装好 SCP-Link', (s) => s.flags['link.installed'] === true],
  ['大肥鱼装好', (s) => s.flags['pet.installed'] === true],
  ['撞墙穿过去', (s) => s.flags['wall.north'] === true],
  ['到达基金会楼层', (s) => (s.texts.sylvia ?? '').includes('又见面了')],
  ['两段审讯完成', (s) => s.flags['ch02.done'] === true],
  ['Sylvia 来消息', (s) => (s.texts.sylvia ?? '').includes('我看了你那份梳理')],
  ['推理完成', (s) => s.flags['reason.pantry.done'] === true],
  ['OA 驳回送达', (s) => s.flags['oa.rejected'] === true],
  ['主动汇报', (s) => (s.texts.sylvia ?? '').includes('站点不给批')],
  ['疫苗完成', (s) => s.flags['oa.vax.done'] === true],
  ['音浪装好', (s) => s.flags['app.yinlang'] === true],
  ['广告看完', (s) => s.flags['ad.done'] === true],
  ['拿到莉娜的手机', (s) => s.flags['app.lina'] === true],
  ['读完五份记录', (s) => s.flags['read.lina.all'] === true],
  ['第二份推理', (s) => s.flags['reason.yinlang.done'] === true],
  ['拿到访客许可', (s) => s.flags['sms.permit'] === true],
  ['进入九楼', (s) => s.flags['ch04.floor9'] === true],
  ['贴好窃听器', (s) => s.flags['ch04.planted'] === true],
  ['夜间取回窃听器', (s) => s.flags['ch04.retrieved'] === true],
  ['莉娜来质问', (s) => (s.texts.lina ?? '').includes('王八蛋')],
  ['三人小组成立', (s) => s.flags['wx.team'] === true],
  ['莉娜报名加班', (s) => (s.texts.team ?? '').includes('报上名了')],
  ['数据中心潜入', (s) => s.scene === 'minigame'],
  ['邮件任务下发', (s) => s.flags['task.mail'] === true],
  ['读完屠夫邮件', (s) => s.flags['read.mail.all'] === true],
  ['第三份推理', (s) => s.flags['reason.mail.done'] === true],
  ['汇报触发夺权', (s) => s.scene === 'takeover'],
  ['权限被冻结', (s) => s.flags['link.locked'] === true],
  ['拒绝 MCD', (s) => s.flags['mail.refuse'] === true],
  ['装上 skill', (s) => s.flags['skill.installed'] === true],
  ['拿到稳定锚卡', (s) => s.flags['key.got'] === true],
  ['日后谈开始', (s) => s.flags['after.start'] === true],
  ['看完通报与文档', (s) => s.flags['read.after.notice'] === true && s.flags['read.after.doc'] === true],
  ['莉娜告别', (s) => s.flags['after.lina'] === true],
  ['兔兔的悄悄话', (s) => (s.texts.tutu ?? '').includes('A secret makes a woman woman')],
  ['进入自由探索', (s) => s.flags['pet.said.after'] === true],
]

function reached(s) {
  return MILESTONES.filter(([, f]) => f(s)).map(([n]) => n)
}

/* ---------- 主循环 ---------- */

async function main() {
  h = await boot({ dir: 'prototype/e2e' })
  send = h.send
  evaluate = h.ev
  clickSel = h.click
  clickText = h.clickText
  shot = h.shot
  process.on('exit', () => h?.close())

  await h.navigate(
    SLICE
      ? `http://localhost:5173/?cp=${SLICE}&debug=1&fast=${FAST}`
      : `http://localhost:5173/?reset=1&skipTitle=1&fast=${FAST}`,
    SLICE ? 3400 : 2600,
  )

  // 从里程碑起跑：用上一次全绿通关存下的状态
  let seeded = []
  if (SLICE) {
    const at = MILESTONES.findIndex(([n]) => n === '数据中心潜入')
    if (at < 0) throw new Error('切片缺少「数据中心潜入」这个里程碑')
    seeded = MILESTONES.slice(0, at + 1).map(([n]) => n)
    // 从第六幕后半段起跑时，夺权演出已经过去；它没有 flag，只能手动记为已过
    if (SLICE.startsWith('cp.ch06.') || SLICE.startsWith('cp.ch07.')) seeded.push('汇报触发夺权')
    console.log(`切片：从检查点「${SLICE}」起跑，之前的 ${seeded.length} 个里程碑视为已过`)
  } else if (FROM) {
    const { readFileSync } = await import('node:fs')
    const all = JSON.parse(readFileSync(MILE_FILE, 'utf8'))
    const start = all[FROM]
    if (!start) throw new Error(`没有 ${FROM} 的快照，先跑一次 --save`)
    await evaluate(
      `window.__game.getState().jump(${start.cursor}, ${JSON.stringify(start.flags)}, 'merge')`,
    )
    await sleep(1200)
    const at = MILESTONES.findIndex(([n]) => n === FROM)
    seeded = MILESTONES.slice(0, at + 1).map(([n]) => n)
    console.log(
      `从「${FROM}」起跑（进度 ${start.cursor}）。注意：前半段剧本若改过，这份快照就作废，请跑全程。`,
    )
  }

  const t0 = Date.now()
  let lastSig = ''
  let still = 0
  let lastCursor = -1
  const log = []
  let marked = new Set(seeded)

  for (let step = 0; step < 900; step++) {
    const s = await snapshot()
    const d = await ui()
    if (!s) {
      await sleep(400)
      continue
    }

    for (const name of reached(s)) {
      if (!marked.has(name)) {
        marked.add(name)
        const at = ((Date.now() - t0) / 1000).toFixed(1)
        console.log(`  ✓ ${at}s  ${name}`)
        if (SAVE) {
          const { readFileSync, writeFileSync, mkdirSync } = await import('node:fs')
          mkdirSync('prototype', { recursive: true })
          let all = {}
          try {
            all = JSON.parse(readFileSync(MILE_FILE, 'utf8'))
          } catch {
            all = {}
          }
          all[name] = { cursor: s.cursor, flags: s.flags }
          writeFileSync(MILE_FILE, JSON.stringify(all, null, 2))
        }
      }
    }

    if (TO && marked.has(TO)) {
      console.log(`\n切片到「${TO}」完成，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s，进度 ${s.cursor}`)
      return
    }

    // 日后谈没有 end 场景：大肥鱼说完「知道了」就进自由探索
    if (s.flags['after.done'] === true) {
      if (await evaluate(`!!document.querySelector('.pet-bubble')`)) {
        await dismissPet()
        await sleep(500)
        continue
      }
      if (s.flags['pet.said.after'] === true) {
        await shot('play-end')
        const miss = MILESTONES.filter(([n]) => !marked.has(n)).map(([n]) => n)
        console.log(`\n通关（自由探索），用时 ${((Date.now() - t0) / 1000).toFixed(1)}s，进度 ${s.cursor}`)
        if (miss.length) {
          console.log(`未经过的里程碑：${miss.join(' / ')}`)
          process.exitCode = 1
        } else {
          console.log('所有里程碑都经过了')
        }
        return
      }
    }
    if (d.badEnd) {
      await shot('play-badend')
      throw new Error(`走到了坏结局（进度 ${s.cursor}）`)
    }

    // 进度守卫：状态长时间不变就是卡住了
    const sig = [
      s.cursor,
      s.scene,
      s.counts.sylvia,
      s.counts.d8832,
      s.counts.d9104,
      Object.keys(s.flags).length,
      d.choices,
      s.waiting?.event ?? '',
    ].join('|')
    if (sig === lastSig) still += 1
    else {
      still = 0
      lastSig = sig
    }
    if (still > 55) {
      await shot('play-stuck')
      const view = await evaluate(`(() => ({
        home: !!document.querySelector('.home'),
        appwin: !!document.querySelector('.appwin'),
        term: !!document.querySelector('.term'),
        pet: !!document.querySelector('.pet-install'),
        link: !!document.querySelector('.link__tabs'),
        apps: [...document.querySelectorAll('.app')].map((a) => a.textContent.trim()),
        title: document.querySelector('.appwin__title')?.textContent ?? '',
        tabOn: [...document.querySelectorAll('.link-tab')].findIndex((t) => t.classList.contains('is-on')),
        tabs: [...document.querySelectorAll('.link-tab')].map((t) => {
          const r = t.getBoundingClientRect();
          return { t: t.textContent.trim().slice(0, 4), y: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) };
        }),
        atOA: (() => {
          const t = [...document.querySelectorAll('.link-tab')][3];
          if (!t) return 'no-tab';
          const r = t.getBoundingClientRect();
          const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return el ? el.tagName + '.' + el.className : 'none';
        })(),
        oaItems: [...document.querySelectorAll('.link-oa__item')].map((x) => x.textContent.trim()),
        linkTab: window.__game?.getState?.().linkTab ?? '?',
        oaForm: !!document.querySelector('.oa__title'),
        sels: [...document.querySelectorAll('.oa__selbtn')].map((x) => x.textContent.trim()),
        submit: document.querySelector('.oa__submit')?.textContent ?? '',
      }))()`)
      console.log('现场：', JSON.stringify(view))
      throw new Error(
        `卡住了：进度 ${s.cursor}（${s.step}${s.key ? '/' + s.key : ''}）场景 ${s.scene} 等待 ${JSON.stringify(s.waiting)} 选项中 ${d.choices} flag=${JSON.stringify(
          Object.fromEntries(Object.entries(s.flags).filter(([k]) => k.startsWith('oa.') || k === 'ch02.done')),
        )}`,
      )
    }

    if (s.cursor !== lastCursor) {
      lastCursor = s.cursor
      if (VERBOSE) console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] 进度 ${s.cursor} ${s.step ?? ''}`)
    }

    // 0.2) 小游戏：无人机按探针指引飞，防守点最近的员工
    if (s.scene === 'minigame') {
      still = 0
      const mg = await evaluate(`window.__mg ? window.__mg.state() : null`)
      if (mg) {
        if (mg.phase === 'setup' && mg.canStart) {
          await clickSel('[data-test="drone-start"]')
          await sleep(500)
          continue
        }
        if (mg.phase === 'lure') {
          const p = await evaluate(`window.__mg.guide()`)
          if (p) await clickArena(p.x, p.y)
          await sleep(420)
          continue
        }
        if (mg.phase === 'finale') {
          if (mg.canFlash) {
            await clickSel('[data-test="drone-flash"]')
            await sleep(500)
            continue
          }
          // 终局要自己把无人机飞进投放圈
          const p = await evaluate(`window.__mg.guide()`)
          if (p) await clickArena(p.x, p.y)
          await sleep(380)
          continue
        }
        if (mg.phase === 'fight') {
          if (mg.ready) {
            const p = await evaluate(`window.__mg.guide()`)
            if (p) await clickArena(p.x, p.y)
          }
          await sleep(240)
          continue
        }
      }
      const fn = await evaluate(`window.__fn ? window.__fn.state() : null`)
      if (fn) {
        // 自动化不玩潜行：直接关掉敌人，避免随机被抓打乱节奏
        await evaluate(`window.__fn.ghost(true)`)
        if (fn.phase === 'hall' && fn.near) {
          await evaluate(`window.__fn.swipe()`)
          await sleep(500)
          continue
        }
        const where =
          fn.phase === 'taser' ? 'taser' : fn.phase === 'card' ? 'boss' : fn.phase === 'hall' ? 'console' : null
        if (where) {
          await evaluate(`window.__fn.go('${where}')`)
          await sleep(700)
          continue
        }
        await sleep(600)
        continue
      }
      await sleep(400)
      continue
    }

    // 0.1) 夺权演出：等最后的「确定」
    if (s.scene === 'takeover') {
      still = 0
      if (await evaluate(`!!document.querySelector('[data-test="takeover-ok"]')`)) {
        await clickSel('[data-test="takeover-ok"]')
        await sleep(500)
      } else {
        await sleep(600)
      }
      continue
    }

    // 0) 安装动画挡着屏幕：等它演完，别在底下乱点
    if (await evaluate(`!!document.querySelector('.term') || !!document.querySelector('.pet-install')`)) {
      await sleep(700)
      continue
    }

    // 0.4) 被保安看到：点重来，等一会儿再走
    if (await evaluate(`!!document.querySelector('.map__caught')`)) {
      await clickSel('.map__caught-btn')
      await sleep(1400)
      continue
    }

    // 0.5) 推理面板开着：直接按答案解掉（大肥鱼的「带我去」会直接把卷宗拉起来）
    if (await reasonPanelOpen()) {
      still = 0
      const openId = await reasonOpenId()
      if (!openId || !(await solveReason(openId))) {
        await shot('play-reason-fail')
        throw new Error(`推理卷宗 ${openId ?? '(未知)'} 没能解开（进度 ${s.cursor}）`)
      }
      continue
    }

    // 1) 任何「继续」类按钮
    if (d.cont) {
      await clickSel('.link-continue')
      await sleep(400)
      continue
    }

    // 1.5) 横幅：点了就进对应会话（剧情等玩家时优先走这条路）
    if (d.choices === 0 && (await evaluate(`!!document.querySelector('.toast')`))) {
      await clickSel('.toast')
      await sleep(700)
      continue
    }

    // 2) 选项（避开坏结局）
    if (d.choices > 0) {
      const opts = s.choice ?? []
      // 走主线：优先选不跳转的（带 goto 的分支是坏结局或岔路）
      let pick = opts.findIndex((o) => !o.bad && !o.goto)
      if (pick < 0) pick = opts.findIndex((o) => !o.bad)
      if (pick < 0) pick = 0
      await clickSel('[data-test="choice"]', pick)
      await sleep(500)
      continue
    }

    // 2.2) 大肥鱼气泡里的按钮（带我去 / 赶紧汇报）：点了直接跳会话
    if (await evaluate(`!!document.querySelector('[data-test="pet-go"]')`)) {
      await clickSel('[data-test="pet-go"]')
      await sleep(700)
      continue
    }

    // 2.3) 技能包：install 步骤要玩家自己点卡片上的「安装」
    if (s.step === 'install' && (await evaluate(`!!document.querySelector('[data-test="skill-install"]')`))) {
      await clickSel('[data-test="skill-install"]')
      await sleep(900)
      continue
    }

    // 2.5) 聊天里的文件卡片（安装包）——只有此刻剧本在等它被点才点
    if (s.step === 'file') {
      if (d.file) {
        await clickSel('.filecard')
        await sleep(600)
        continue
      }
      if (await evaluate(`!!document.querySelector('[data-test="wx-file"]')`)) {
        await clickSel('[data-test="wx-file"]')
        await sleep(600)
        continue
      }
    }

    // 3) 审讯开场卡
    if (d.subStart) {
      await clickSel('.subcard__btn')
      await sleep(900)
      continue
    }

    // 4) 过场字幕
    if (d.cine) {
      await clickSel('.cine')
      await sleep(500)
      continue
    }

    // 5) 地图
    if (s.scene === 'map') {
      if (s.waiting?.event === 'arrive' && s.waiting.zone) {
        await walkZone(s.waiting.zone)
        await sleep(500)
        continue
      }
      if (s.waiting?.event === 'bump') {
        await bumpWall()
        await sleep(500)
        continue
      }
      if (d.bubble) {
        await clickSel('.map__canvas')
        await sleep(400)
        continue
      }
      // 没有等待也没有气泡：可能是还没走到目标，先点一下墙/地面
      await clickSel('.map__canvas')
      await sleep(400)
      continue
    }

    // 6) 手机：等标记的几种情况
    if (s.scene === 'phone') {
      // 剧本要求打开某个应用（或停在桌面等玩家去点）
      if (s.step === 'phone') {
        // auto：别人发来消息，剧情自己往下走，别替玩家乱点
        if (s.auto) {
          await sleep(500)
          continue
        }
        const inApp = await evaluate(`!!document.querySelector('.appwin')`)
        // 剧本只说「点开某个应用」：该应用没开着就点图标；开着就继续用（邮件还要点开信件、下载）
        if (!s.app && !s.tab && !s.thread) {
          const fromHint = s.hint ? (s.hint.match(/「(.+?)」/) ?? [])[1] : null
          const want = fromHint || 'SCP-Link'
          const cur = await evaluate(`(() => {
            if (document.querySelector('.link__tabs')) return 'SCP-Link'
            if (document.querySelector('.mailapp')) return '邮件'
            if (document.querySelector('.store')) return '应用商店'
            if (document.querySelector('.yl')) return '音浪'
            return ''
          })()`)
          if (inApp && cur && !want.includes(cur)) {
            await clickSel('.appwin__back')
            await sleep(400)
            continue
          }
          if (!inApp) {
            // 大肥鱼的气泡可能盖住桌面图标
            await dismissPet()
            await clickText('.app', want)
            await sleep(800)
            continue
          }
          // 应用已经对了：往下走，处理信件、下载这些
        }
        if (!inApp) {
          // 大肥鱼的气泡可能盖住桌面图标
          await dismissPet()
          // 提示里写了「点某应用」，就点那个
          const fromHint = s.hint ? (s.hint.match(/「(.+?)」/) ?? [])[1] : null
          const name =
            s.app === 'wechat' || s.app === 'chat'
              ? '微信'
              : s.app === 'store'
                ? '应用商店'
                : s.app === 'sms'
                  ? '短信'
                  : fromHint || 'SCP-Link'
          await clickText('.app', name)
          await sleep(800)
          continue
        }
        // 短信只负责展示：按返回退出，剧情进桌面，再自己点 SCP-Link
        if (s.app === 'sms' && inApp) {
          await clickSel('.appwin__back')
          await sleep(700)
          continue
        }
        // 页签和会话一起处理，不能只切页签就进入下一轮（会一直停在页签上）
        let acted = false
        if (s.tab) acted = (await openTab(s.tab)) || acted
        const wxApp = s.app === 'wechat' || s.app === 'chat'
        if (s.thread && wxApp) acted = (await openWeChatThread(WX_ROW[s.thread] ?? s.thread)) || acted
        else if (s.thread) acted = (await openThread(s.thread === 'sylvia' ? 'Sylvia' : s.thread)) || acted
        if (acted) {
          await sleep(600)
          continue
        }
        // 已经在该在的地方了，往下走：应用里可能还有邮件、下载等操作

      }

      if (s.step === 'waitFlag') {
        if (s.key === 'read.after.notice' || s.key === 'read.after.doc') {
          await openLinkApp()
          await openTab('notice')
          await sleep(350)
          const title = s.key === 'read.after.notice' ? '关于“司马系统”渗透事件的善后通报' : 'SCP-CN-9527'
          if (await clickText('.link-notice.is-tap', title)) {
            await sleep(500)
            await clickSel('.doc-bar__x')
            await sleep(400)
          }
          continue
        }
        if (s.key === 'read.mail.all') {
        await readMails()
        continue
      }
      if (s.key === 'reason.mail.done') {
        await solveReason('mail')
        continue
      }
      if (s.key === 'mail.pro.read') {
        await readProMail()
        continue
      }
      if (s.key === 'mail.read.mcd') {
        await openMcdMail()
        continue
      }
      if (s.key === 'reason.pantry.done') {
          await solveReason('pantry')
          continue
        }
        if (s.key === 'ch02.done') {
          await addContact('D-8832')
          await addContact('D-9104')
          await interrogate('D-8832', 'd8832')
          await interrogate('D-9104', 'd9104')
          continue
        }
        if (s.key === 'oa.dtest.submitted') {
          await oaDtest()
          continue
        }
        if (s.key === 'notice.read') {
          await openThread('系统通知')
          await sleep(700)
          continue
        }
        if (s.key === 'oa.vax.done') {
          await oaVax()
          continue
        }
        if (s.key === 'app.yinlang') {
          await installYinlang()
          continue
        }
        if (s.key === 'ad.done') {
          await watchAd()
          continue
        }
        if (s.key === 'oa.phish.done') {
          await applyPhish()
          continue
        }
        if (s.key === 'phish.sent.ok') {
          await sendPhish()
          continue
        }
        if (s.key === 'read.lina.all') {
          await readAllRecords()
          continue
        }
        if (s.key === 'reason.yinlang.done') {
          await solveReason('yinlang')
          continue
        }
        if (s.key === 'oa.team.submitted') {
          await submitTeam()
          continue
        }
        if (s.key === 'hypno.weak.done') {
          await submitHypno('weak')
          continue
        }
        if (s.key === 'meme.weak.sent.ok') {
          await sendMeme()
          continue
        }
        if (s.key === 'sms.thanks') {
          await dismissPet()
          continue
        }
        if (s.key === 'oa.hypno.done') {
          await submitHypno('strong')
          continue
        }
        if (s.key === 'meme.strong.sent.ok') {
          await sendMeme()
          continue
        }
      }

      // 选项在别的会话里：打开它（会话名以 store 里的当前会话为准）
      if (s.step === 'choice' && d.choices === 0) {
        if (s.thread) {
          const opened = WX_ROW[s.thread]
            ? await openWeChatThread(WX_ROW[s.thread])
            : await openThread(s.thread === 'sylvia' ? 'Sylvia' : s.thread)
          await sleep(opened ? 600 : 400)
          continue
        }
        await openLinkApp()
        await sleep(500)
        continue
      }

      // 应用里的常规操作：收件箱 → 邮件 → 下载
      if (await evaluate(`document.querySelectorAll('.mailitem').length > 0 && !document.querySelector('.maildetail')`)) {
        await clickSel('.mailitem')
        await sleep(500)
        continue
      }
      if (await evaluate(`!!document.querySelector('.attach__btn')`)) {
        await clickSel('.attach__btn')
        await sleep(600)
        continue
      }
      if (await evaluate(`!!document.querySelector('.store__btn')`)) {
        await clickSel('.store__btn')
        await sleep(600)
        continue
      }

      // 普通对话 / 投递 / 安装动画：等着
      await sleep(500)
      continue
    }

    await sleep(400)
  }
  throw new Error('超过最大步数仍未通关')
}

main()
  .catch(async (e) => {
    console.error('失败：', e.message)
    try {
      const s = await snapshot()
      console.error('最后状态：', JSON.stringify({ cursor: s?.cursor, step: s?.step, scene: s?.scene, waiting: s?.waiting, flags: s?.flags && Object.keys(s.flags).length }))
    } catch {
      /* ignore */
    }
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(200)
    h?.close()
  })
