/**
 * 防守探针：等被控员工逼近控制台，确认重启进度会暂停。
 * 全流程只验证“能走到结局”，这个时序状态它看不出来。
 */
import { boot } from './lib/harness.mjs'
import { setTimeout as sleep } from 'node:timers/promises'

const h = await boot({ port: 9362, profile: `${process.env.TEMP}/edge-probe-def`, dir: 'prototype/probe' })

try {
  await h.navigate('http://localhost:5173/?reset=1&skipTitle=1&fast=3', 2800)

  const idx = await h.ev(`(() => {
    const s = window.__script || [];
    return s.findIndex((x) => x.t === 'minigame' && x.kind === 'defense');
  })()`)
  if (idx < 0) throw new Error('剧本里找不到稳定锚防守')

  const flags = {
    'link.locked': true,
    'link.restored': true,
    'skill.installed': true,
    'key.got': true,
    'mail.mcd': true,
    'mail.refuse': true,
    'mail.report': true,
    'task.mail': true,
    'read.mail.all': true,
    'reason.mail.done': true,
    'wx.tutu': true,
  }
  await h.ev(`window.__game.getState().jump(${idx}, ${JSON.stringify(flags)})`)

  let st = null
  for (let i = 0; i < 90; i++) {
    st = await h.ev(`window.__mg ? window.__mg.state() : null`)
    if (st?.paused) break
    await sleep(250)
  }
  if (!st) throw new Error('防守场景没有起来')
  if (!st.paused) throw new Error('20 秒内没有员工逼近控制台，暂停逻辑没被测到')

  const before = st.progress
  await sleep(1200)
  const after = await h.ev(`window.__mg.state().progress`)
  console.log(`进度：${before.toFixed(3)} → ${after.toFixed(3)}（暂停=${st.paused}）`)
  if (after - before > 0.005) throw new Error('员工逼近时进度没有暂停')
  console.log('✔ 防守进度暂停')
} catch (e) {
  await h.shot('probe-defense-fail')
  console.error('失败：', e.message)
  process.exitCode = 1
} finally {
  h.close()
}
