/**
 * 第四幕 S2 手机段视觉检查：过期短信 → Sylvia 对话 → 第一次模因申请/复制 → 微信模因卡。
 * 只截前半段，后半段强模因由 play.mjs 全流程覆盖。
 *   node scripts/probe-s2.mjs
 */
import { setTimeout as sleep } from 'node:timers/promises'
import { boot } from './lib/harness.mjs'

const h = await boot({ port: 9363, profile: 'prototype/.probe-s2', dir: 'prototype/e2e' })
const ev = h.ev
const clickSel = h.click
const clickText = h.clickText
const shot = h.shot
const flag = (k) => ev(`window.__game.getState().flags[${JSON.stringify(k)}] === true`)
const count = (sel) => ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`)

async function dismissPet() {
  if (!(await ev(`!!document.querySelector('.pet-bubble')`))) return
  if (await clickSel('[data-test="pet-send"]')) {
    await sleep(350)
    return
  }
  if (await clickText('[data-test="pet-dismiss"]', '等一下')) {
    await sleep(320)
    return
  }
  if (await clickText('[data-test="pet-dismiss"]', '知道了')) {
    await sleep(320)
    return
  }
  if (await clickText('[data-test="pet-dismiss"]', '没事了')) {
    await sleep(320)
    return
  }
  if (!(await clickSel('[data-test="pet-ball"]'))) await clickSel('[data-test="pet-ball"]')
  await sleep(320)
}

async function openLinkApp() {
  if (await ev(`!!document.querySelector('.link__tabs')`)) return
  if (await ev(`!!document.querySelector('.appwin')`)) {
    await clickSel('.appwin__back')
    await sleep(400)
  }
  await dismissPet()
  await clickText('.app', 'SCP-Link')
  await sleep(700)
}

async function openTab(name) {
  await dismissPet()
  if (await ev(`!!document.querySelector('.link__tabs')`)) {
    const on = await ev(
      `([...document.querySelectorAll('.link-tab')].find((t) => t.classList.contains('is-on'))?.textContent ?? '').includes(${JSON.stringify(name)})`,
    )
    if (!on) {
      await clickText('.link-tab', name)
      await sleep(400)
    }
    return
  }
}

async function toDesktop() {
  for (let i = 0; i < 6; i++) {
    if (await ev(`!!document.querySelector('.home') && !document.querySelector('.appwin')`)) return
    await ev(`(document.querySelector('.link__back') || document.querySelector('.appwin__back'))?.click()`)
    await sleep(450)
  }
}

async function sendMeme() {
  await dismissPet()
  await toDesktop()
  await clickText('.app', '微信')
  await sleep(700)
  if (await count('.wx__row') > 0) {
    await clickText('.wx__row', '莉娜')
    await sleep(500)
  }
  const ok = await clickSel('.wx__paste')
  await sleep(1000)
  return ok
}

async function main() {
  await h.navigate('http://localhost:5173/?reset=1&cp=cp.ch04.evening&debug=1', 3200)

  // 电梯下行 + 黑屏字幕 → 短信
  await clickSel('.cine')
  await sleep(800)
  await clickSel('.cine')
  await sleep(1000)
  console.log('  场景：', await ev(`window.__game.getState().scene`))
  await shot('ch04-s2-sms')
  console.log('  截图 ch04-s2-sms')

  const back = await clickSel('.appwin__back')
  console.log('  短信返回：', back)
  await sleep(900)
  // 大肥鱼提醒去找兔兔；玩家自己点开 SCP-Link
  await dismissPet()
  await openLinkApp()
  await sleep(900)
  await shot('ch04-s2-chat')
  console.log('  截图 ch04-s2-chat')

  // 点完 Sylvia 的四个选项，直到 OA 开放
  for (let i = 0; i < 70 && !(await flag('oa.hypno.available')); i++) {
    if ((await count('[data-test="choice"]')) > 0) {
      await clickSel('[data-test="choice"]')
      await sleep(900)
    } else {
      await sleep(400)
    }
  }
  console.log('  OA 开放：', await flag('oa.hypno.available'))

  // 第一次 OA：标准强度
  await openLinkApp()
  await openTab('OA')
  await clickText('.link-oa__item', '远程精神催眠')
  await sleep(600)
  await clickSel('.oa__submit')
  await sleep(800)
  await shot('ch04-s2-meme1')
  console.log('  截图 ch04-s2-meme1')
  const copied = await clickSel('.oa__copy')
  console.log('  复制模因图 #1：', copied)
  await sleep(300)
  await clickSel('.oa__submit')
  await sleep(400)

  // 微信发第一张
  const sent = await sendMeme()
  console.log('  发出模因图 #1：', sent)
  await shot('ch04-s2-wechat1')
  console.log('  截图 ch04-s2-wechat1')

  console.log('✔ S2 手机段检查完成')
}

main()
  .catch(async (e) => {
    console.error('失败：', e.message)
    await shot('ch04-s2-fail')
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(150)
    h.close()
  })
