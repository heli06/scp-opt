import { describe, expect, it } from 'vitest'
import { BEATS, FINAL } from '../src/scenes/minigame/drone/map'
import {
  CONE_HALF,
  PATIENCE_R,
  PATIENCE_T,
  createDroneSim,
  createGuard,
  guidePoint,
  guardCount,
  setDroneTarget,
  startFinalFlash,
  startLure,
  updateDroneSim,
  type DroneSim,
} from '../src/scenes/minigame/drone/sim'

function makeLure(): DroneSim {
  const sim = createDroneSim()
  sim.phase = 'lure'
  sim.started = true
  sim.beat = 0
  const g = sim.guards[0]
  // 固定在巡逻起点，暂停足够久，方便测光锥
  g.pause = 999
  g.sweep = 0
  g.base = 0
  g.face = 0
  sim.drone = { x: g.pos.x + 120, y: g.pos.y }
  sim.target = { ...sim.drone }
  return sim
}

describe('无人机模拟：视野', () => {
  it('正前方在光锥里会被发现，背后不会', () => {
    // 位置放在走廊东段，避开本段伏击圈，免得追进来直接触发制服
    const front = makeLure()
    const g = front.guards[0]
    g.pos = { x: 900, y: 2050 }
    front.drone = { x: 1030, y: 2050 }
    front.target = { ...front.drone }
    for (let i = 0; i < 20; i++) updateDroneSim(front, 0.05)
    expect(['alert', 'chase']).toContain(front.guards[0].state)

    const back = makeLure()
    const b = back.guards[0]
    b.pos = { x: 900, y: 2050 }
    back.drone = { x: 780, y: 2050 }
    back.target = { ...back.drone }
    for (let i = 0; i < 20; i++) updateDroneSim(back, 0.05)
    expect(back.guards[0].state).toBe('patrol')
  })

  it('光锥角度和常数一致', () => {
    expect(CONE_HALF).toBeGreaterThan(0.3)
    expect(CONE_HALF).toBeLessThan(0.7)
  })
})

describe('无人机模拟：耐心', () => {
  it('出圈 3.5 秒才放弃，回圈会清零', () => {
    const sim = createDroneSim()
    sim.phase = 'lure'
    sim.started = true
    const g = sim.guards[0]
    g.state = 'chase'
    g.pos = { x: 260, y: 2260 }
    g.pause = 999
    sim.drone = { x: 800, y: 2260 }
    sim.target = { ...sim.drone }
    expect(Math.hypot(g.pos.x - sim.drone.x, g.pos.y - sim.drone.y)).toBeGreaterThan(PATIENCE_R)

    for (let i = 0; i < 60; i++) {
      g.pos = { x: 260, y: 2260 }
      sim.drone = { x: 800, y: 2260 }
      updateDroneSim(sim, 0.05)
    }
    expect(g.state).toBe('chase')
    expect(g.lost).toBeGreaterThan(2.8)

    // 回圈内一秒，计时清掉
    for (let i = 0; i < 20; i++) {
      g.pos = { x: 260, y: 2260 }
      sim.drone = { x: 360, y: 2260 }
      updateDroneSim(sim, 0.05)
    }
    expect(g.lost).toBe(0)

    for (let i = 0; i < 80; i++) {
      g.pos = { x: 260, y: 2260 }
      sim.drone = { x: 800, y: 2260 }
      updateDroneSim(sim, 0.05)
    }
    expect(g.state).toBe('return')
  })

  it('耐心时间常数是 3.5 秒', () => {
    expect(PATIENCE_T).toBe(3.5)
  })
})

describe('无人机模拟：失败与制服', () => {
  it('靠得太近会失败', () => {
    const sim = createDroneSim()
    sim.phase = 'lure'
    sim.started = true
    const g = sim.guards[0]
    g.state = 'chase'
    g.pos = { x: 260, y: 2260 }
    sim.drone = { x: 270, y: 2260 }
    updateDroneSim(sim, 0.05)
    expect(sim.phase).toBe('fail')
  })

  it('进伏击圈会进入制服，0.8 秒后变灰', () => {
    const sim = createDroneSim()
    sim.phase = 'lure'
    sim.started = true
    sim.beat = 1
    const g = sim.guards[1]
    g.state = 'chase'
    g.pos = { ...BEATS[1].ambush }
    sim.drone = { x: BEATS[1].ambush.x - 60, y: BEATS[1].ambush.y }
    updateDroneSim(sim, 0.05)
    expect(sim.phase).toBe('takedown')
    for (let i = 0; i < 20; i++) updateDroneSim(sim, 0.05)
    expect(g.state).toBe('down')
    expect(sim.phase).toBe('clear')
  })
})

describe('无人机模拟：整关自动推进', () => {
  it('用 guide 能从入口一路走到终局', () => {
    const sim = createDroneSim()
    let steps = 0
    for (; steps < 8000; steps++) {
      if (sim.phase === 'setup' && sim.canStart) startLure(sim)
      if (sim.phase === 'lure' || sim.phase === 'finale') {
        const p = guidePoint(sim)
        if (p) setDroneTarget(sim, p)
      }
      if (sim.phase === 'finale' && sim.canFlash) startFinalFlash(sim)
      updateDroneSim(sim, 0.05)
      if (sim.phase === 'done') break
    }
    expect(sim.phase).toBe('done')
    expect(guardCount(sim)).toBe(3)
    expect(sim.time).toBeGreaterThan(30)
    expect(FINAL.stop).toBeGreaterThan(0)
    expect(steps).toBeLessThan(8000)
  })
})

describe('无人机模拟：保安重置', () => {
  it('失败的段重开后，之前的保安仍然是 down', () => {
    const sim = createDroneSim()
    sim.phase = 'lure'
    sim.started = true
    sim.beat = 1
    sim.guards[0].state = 'down'
    sim.guards[0].downPos = { ...sim.guards[0].pos }
    const g = sim.guards[1]
    g.state = 'chase'
    g.pos = { x: 350, y: 1790 }
    sim.drone = { x: 360, y: 1790 }
    updateDroneSim(sim, 0.05)
    expect(sim.phase).toBe('fail')
    for (let i = 0; i < 30; i++) updateDroneSim(sim, 0.05)
    expect(sim.guards[0].state).toBe('down')
    expect(sim.guards[1].state).toBe('patrol')
    expect(sim.phase).toBe('setup')
  })
})

describe('无人机模拟：终局投放', () => {
  it('不进投放圈不能投弹，进圈后按钮才可用', () => {
    const sim = createDroneSim()
    sim.phase = 'finale'
    sim.time = 60
    sim.drone = { x: 600, y: 640 }
    sim.target = { ...sim.drone }
    updateDroneSim(sim, 0.05)
    expect(sim.canFlash).toBe(false)
    startFinalFlash(sim)
    expect(sim.phase).toBe('finale')

    sim.drone = { ...FINAL.drop }
    sim.target = { ...sim.drone }
    updateDroneSim(sim, 0.05)
    expect(sim.canFlash).toBe(true)
    expect(sim.chatter).toBeGreaterThanOrEqual(0)
    startFinalFlash(sim)
    expect(sim.phase).toBe('flash')
  })

  it('引导点会把无人机带进投放圈', () => {
    const sim = createDroneSim()
    sim.phase = 'finale'
    sim.drone = { x: 600, y: 640 }
    sim.target = { ...sim.drone }
    let steps = 0
    for (; steps < 2000; steps++) {
      const p = guidePoint(sim)
      if (!p) break
      setDroneTarget(sim, p)
      updateDroneSim(sim, 0.05)
    }
    expect(sim.canFlash).toBe(true)
    expect(steps).toBeLessThan(2000)
  })
})

describe('guard 初始状态', () => {
  it('每个保安都从路线端点开始', () => {
    for (const beat of BEATS) {
      const g = createGuard(beat.guard)
      expect(g.routeIdx).toBe(beat.guard.startIdx)
      expect(g.state).toBe('patrol')
    }
  })
})
