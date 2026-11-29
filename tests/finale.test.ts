import { describe, expect, it } from 'vitest'
import {
  BOSS_AT,
  CONSOLE_AT,
  TASER_AT,
  blockedAt,
} from '../src/scenes/minigame/finale/map'
import {
  CAUGHT_TIME,
  RESCUE_TOTAL,
  TACKLE_AT,
  createSim,
  nearConsole,
  pathTo,
  setTarget,
  swipe,
  updateSim,
} from '../src/scenes/minigame/finale/sim'

function run(sec: number, dt = 0.05) {
  const sim = createSim()
  sim.ghost = true
  for (let t = 0; t < sec; t += dt) updateSim(sim, dt)
  return sim
}

describe('终局关卡：地图', () => {
  it('地板之外不可走，控制台本身不可走', () => {
    expect(blockedAt(10, 10)).toBe(true)
    expect(blockedAt(180, 160)).toBe(false)
    expect(blockedAt(CONSOLE_AT.x, CONSOLE_AT.y)).toBe(true)
  })

  it('从起点到控制台有通路', () => {
    expect(pathTo({ x: 180, y: 160 }, CONSOLE_AT).length).toBeGreaterThan(10)
  })
})

describe('终局关卡：流程', () => {
  it('拿枪 → 找主管 → 拿卡 → 刷卡 → 被按倒 → 通关', () => {
    const sim = createSim()
    sim.ghost = true
    expect(sim.phase).toBe('taser')

    setTarget(sim, TASER_AT)
    for (let t = 0; t < 25; t += 0.05) updateSim(sim, 0.05)
    expect(sim.taser).toBe(true)
    expect(sim.phase).toBe('card')

    setTarget(sim, BOSS_AT)
    for (let t = 0; t < 45; t += 0.05) updateSim(sim, 0.05)
    expect(sim.card).toBe(true)
    expect(sim.phase).toBe('hall')

    setTarget(sim, CONSOLE_AT)
    for (let t = 0; t < 45; t += 0.05) updateSim(sim, 0.05)
    expect(nearConsole(sim)).toBe(true)
    swipe(sim)
    expect(sim.phase).toBe('defense')

    for (let t = 0; t < TACKLE_AT + 0.3; t += 0.1) updateSim(sim, 0.1)
    expect(sim.phase).toBe('rescue')

    for (let t = 0; t < RESCUE_TOTAL + 0.5; t += 0.1) updateSim(sim, 0.1)
    expect(sim.phase).toBe('done')
  })

  it('没拿卡不能刷卡', () => {
    const sim = run(1)
    swipe(sim)
    expect(sim.phase).toBe('taser')
  })

  it('主管对白没说完不会给卡', () => {
    const sim = createSim()
    sim.ghost = true
    // 先拿枪，才能进入找主管的阶段
    setTarget(sim, TASER_AT)
    for (let t = 0; t < 30 && sim.phase !== 'card'; t += 0.05) updateSim(sim, 0.05)
    setTarget(sim, BOSS_AT)
    // 再走到主管面前，进入对白
    for (let t = 0; t < 40 && sim.phase !== 'boss'; t += 0.05) updateSim(sim, 0.05)
    expect(sim.phase).toBe('boss')

    // 对白刚开头：还不能有卡
    for (let t = 0; t < 2; t += 0.05) updateSim(sim, 0.05)
    expect(sim.phase).toBe('boss')
    expect(sim.card).toBe(false)

    // 说完才给
    for (let t = 0; t < 10; t += 0.05) updateSim(sim, 0.05)
    expect(sim.card).toBe(true)
  })
})

describe('终局关卡：敌人', () => {
  it('进入视锥就会被发现并追过来', () => {
    const sim = createSim()
    const e = sim.enemies[0]
    e.pos = { x: 420, y: 600 }
    e.dir = Math.PI
    e.state = 'patrol'
    sim.player = { x: 200, y: 600 }
    updateSim(sim, 0.05)
    expect(sim.enemies[0].state).toBe('chase')
  })

  it('碰到就算失败，停顿后回到本段起点', () => {
    const sim = createSim()
    sim.player = { x: 200, y: 160 }
    const e = sim.enemies[0]
    e.pos = { x: 226, y: 160 }
    e.dir = Math.PI
    e.state = 'chase'
    updateSim(sim, 0.05)
    expect(sim.caught).toBeGreaterThan(0)

    for (let t = 0; t < CAUGHT_TIME + 0.2; t += 0.05) updateSim(sim, 0.05)
    expect(sim.caught).toBe(0)
    expect(Math.round(sim.player.x)).toBe(180)
    expect(Math.round(sim.player.y)).toBe(160)
  })

  it('跟丢 3 秒会放弃追击', () => {
    const sim = createSim()
    sim.player = { x: 180, y: 160 }
    const e = sim.enemies[0]
    e.pos = { x: 1200, y: 600 }
    e.dir = 0
    e.state = 'chase'
    for (let t = 0; t < 3.6; t += 0.05) updateSim(sim, 0.05)
    expect(sim.enemies[0].state).not.toBe('chase')
  })
})
