/**
 * 坏结局探针：直接落到劝降信的选择，点「加入 MCD」，确认进坏结局。
 * 这条分支自动通关永远不会走，必须单独测。
 */
import { boot } from './lib/harness.mjs'
import { setTimeout as sleep } from 'node:timers/promises'

const h = await boot({ port: 9361, profile: `${process.env.TEMP}/edge-probe-bad`, dir: 'prototype/probe' })

try {
  await h.navigate('http://localhost:5173/?reset=1&skipTitle=1&fast=3', 2800)

  const idx = await h.ev(`(() => {
    const s = window.__script || [];
    return s.findIndex((x) => x.t === 'choice' && x.options?.some((o) => o.label === '加入 MCD'));
  })()`)
  if (idx < 0) throw new Error('剧本里找不到「加入 MCD」的选项')

  const flags = {
    'link.locked': true,
    'mail.mcd': true,
    'mail.read.mcd': true,
    'mail.report': true,
    'mail.pro.read': true,
    'task.mail': true,
    'read.mail.all': true,
    'reason.mail.done': true,
  }
  await h.ev(`window.__game.getState().jump(${idx}, ${JSON.stringify(flags)})`)
  await sleep(1000)

  const opened = await h.clickText('.mailitem', '关于您人生的下一步选择')
  if (!opened) throw new Error('邮箱里没有劝降信')
  await sleep(700)

  const hasChoice = await h.ev(`!!document.querySelector('[data-test="choice"]')`)
  if (!hasChoice) throw new Error('打开劝降信后没有出现选项')

  const picked = await h.clickText('[data-test="choice"]', '加入 MCD')
  if (!picked) throw new Error('点不到「加入 MCD」')
  await sleep(1000)

  const end = await h.ev(`({
    scene: window.__game.getState().scene,
    title: document.querySelector('.end__title')?.textContent ?? '',
    bad: !!document.querySelector('.end--bad'),
  })`)
  console.log('结局：', JSON.stringify(end))
  if (!end.bad || !end.title.includes('加入 MCD')) throw new Error('没有进入「加入 MCD」的坏结局')
  console.log('✔ MCD 坏结局')
} catch (e) {
  await h.shot('probe-badend-fail')
  console.error('失败：', e.message)
  process.exitCode = 1
} finally {
  h.close()
}
