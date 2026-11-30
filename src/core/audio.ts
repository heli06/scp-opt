import bgmPrologue from '../assets/audio/bgm/mys-001.mp3'
import bgmAlley from '../assets/audio/bgm/mys-026.mp3'
import bgmShifted from '../assets/audio/bgm/hor-001.mp3'
import meShift from '../assets/audio/me/hor-094.mp3'
import bgsTown from '../assets/audio/bgs/town-2.mp3'
import seClick from '../assets/audio/se/click.mp3'
import seOpen from '../assets/audio/se/open.mp3'
import seClose from '../assets/audio/se/close.mp3'
import seNotice from '../assets/audio/se/notice.mp3'
import seType from '../assets/audio/se/type.mp3'
import seStep from '../assets/audio/se/step.mp3'
import seDeny from '../assets/audio/se/deny.mp3'
import seGlitch from '../assets/audio/se/glitch.mp3'
import seBump from '../assets/audio/se/bump.mp3'
import { lmaSetEnabled, lmaSetVolume } from '../lumimaker-audio'

export type BgmId = 'title' | 'prologue' | 'alley' | 'alley_shifted'
export type MeId = 'shift'
export type SeId = 'click' | 'open' | 'close' | 'notice' | 'type' | 'deny' | 'glitch' | 'bump'

const BGM_SRC: Record<BgmId, string> = {
  title: bgmPrologue,
  prologue: bgmPrologue,
  alley: bgmAlley,
  alley_shifted: bgmShifted,
}

const ME_SRC: Record<MeId, string> = { shift: meShift }

const SE_SRC: Record<SeId, string> = {
  click: seClick,
  open: seOpen,
  close: seClose,
  notice: seNotice,
  type: seType,
  deny: seDeny,
  glitch: seGlitch,
  bump: seBump,
}

const VOL = { bgm: 0.32, bgs: 0.14, me: 0.5, se: 0.5, step: 0.2 }
const SE_VOL: Partial<Record<SeId, number>> = { type: 0.16, click: 0.4 }
const SE_THROTTLE = 60 // 同类音效的最小间隔（毫秒）

const PREF = { bgm: 'scp-opt/audio-bgm', se: 'scp-opt/audio-se' }

function readPref(key: string, fallback: boolean): boolean {
  try {
    if (typeof localStorage === 'undefined') return fallback
    const v = localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

function writePref(key: string, on: boolean) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, on ? '1' : '0')
  } catch {
    /* 隐私模式或沙箱里写不了 */
  }
}

let bgmOn = readPref(PREF.bgm, true)
let seOn = readPref(PREF.se, true)
let unlocked = false
let pendingBgm: BgmId | null = null
let pendingBgs: 'town' | null = null

/** 让新配的场景音乐也跟随标题页/手机设置里的两个开关 */
function syncNewAudio(): void {
  lmaSetVolume('bgm', bgmOn ? 1 : 0)
  lmaSetVolume('bgs', bgmOn ? 1 : 0)
  lmaSetVolume('me', bgmOn ? 1 : 0)
  lmaSetVolume('se', seOn ? 1 : 0)
  lmaSetEnabled(bgmOn || seOn)
}

syncNewAudio()

/* ---------------- 长音频：走 <audio> 流式播放 ---------------- */

const bgmSlots = [new Audio(), new Audio()]
bgmSlots.forEach((a) => {
  a.loop = true
  a.preload = 'none'
  a.volume = 0
})
let bgmActive = 0
let bgmCurrent: BgmId | null = null
let ducked = false

const bgsEl = new Audio()
bgsEl.loop = true
bgsEl.preload = 'none'
bgsEl.volume = 0
let bgsCurrent: 'town' | null = null

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

function fade(el: HTMLAudioElement, to: number, ms = 700) {
  const from = el.volume
  const start = performance.now()
  const tick = () => {
    const k = Math.min(1, (performance.now() - start) / ms)
    el.volume = clamp01(from + (to - from) * k)
    if (k < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

const bgmTarget = () => (ducked ? VOL.bgm * 0.3 : VOL.bgm)

/* ---------------- 短音频：走 Web Audio，避免媒体元素数量上限 ---------------- */

let ctx: AudioContext | null = null
const buffers = new Map<string, AudioBuffer>()
const loading = new Map<string, Promise<AudioBuffer | null>>()
const seLast = new Map<string, number>()

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

function loadBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = buffers.get(url)
  if (cached) return Promise.resolve(cached)
  const inflight = loading.get(url)
  if (inflight) return inflight

  const c = getCtx()
  if (!c) return Promise.resolve(null)

  const p = fetch(url)
    .then((r) => r.arrayBuffer())
    .then((raw) => c.decodeAudioData(raw))
    .then((buf) => {
      buffers.set(url, buf)
      loading.delete(url)
      return buf
    })
    .catch(() => {
      loading.delete(url)
      return null
    })

  loading.set(url, p)
  return p
}

/** 预热：进入某个场景前把要用的短音频解码好 */
export function preloadAudio(ids: SeId[]) {
  ids.forEach((id) => void loadBuffer(SE_SRC[id]))
}

function playBuffer(url: string, gain: number, onEnded: (() => void) | undefined, gate: () => boolean) {
  if (!gate()) return
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  void loadBuffer(url).then((buf) => {
    if (!buf || !gate()) return
    const src = c.createBufferSource()
    src.buffer = buf
    const g = c.createGain()
    g.gain.value = gain
    src.connect(g)
    g.connect(c.destination)
    if (onEnded) src.onended = onEnded
    src.start()
  })
}

/* ---------------- 对外接口 ---------------- */

// 解锁之后如果某次 play() 仍然失败（切后台、解码失败），下一次点击再试一次。
// 之前只处理了「还没解锁」的情况，解锁后失败就永远静音了。
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => {
    if (pendingBgm) {
      const id = pendingBgm
      pendingBgm = null
      playBgm(id)
    }
    if (pendingBgs) {
      const id = pendingBgs
      pendingBgs = null
      bgsCurrent = null
      playBgs(id)
    }
  })
}

export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  const c = getCtx()
  if (c && c.state === 'suspended') void c.resume()

  if (pendingBgm) {
    const id = pendingBgm
    pendingBgm = null
    playBgm(id)
  }
  if (pendingBgs) {
    const id = pendingBgs
    pendingBgs = null
    bgsCurrent = null
    playBgs(id)
  }
}

/** 开发期：记录音频调用，方便查"为什么没声了" */
const trace: string[] = []
function log(what: string): void {
  if (!import.meta.env.DEV) return
  trace.push(`${Math.round(performance.now())} ${what}`)
  if (trace.length > 80) trace.shift()
}
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__audio = () => ({
    trace,
    current: bgmCurrent,
    active: bgmActive,
    bgmOn,
    seOn,
    slots: bgmSlots.map((s, i) => `${i}:${s.paused ? 'paused' : 'playing'}:${s.volume.toFixed(2)}`),
    bgs: bgsCurrent,
  })
}

/**
 * 每次请求都带一个编号。play() 是异步的，如果期间又来了新的请求，
 * 旧请求回来时不能再改音量、更不能去暂停「现在正在播的那个槽」。
 * 之前点一下地图就没声，就是旧请求回来把新槽暂停了。
 */
let bgmGen = 0

export function playBgm(id: BgmId | null) {
  if (id === bgmCurrent) {
    pendingBgm = null
    return
  }
  const gen = ++bgmGen
  log(`bgm ${id ?? 'null'} (当前槽 ${bgmActive})`)
  // 新场景请求会顶掉上一段没播出来的 pending，避免它以后被解锁事件重新播出来
  pendingBgm = null
  const prev = bgmSlots[bgmActive]
  bgmCurrent = id
  if (!bgmOn) return

  if (!id) {
    fade(prev, 0, 600)
    window.setTimeout(() => {
      if (gen !== bgmGen) return
      log(`pause 槽 ${bgmSlots.indexOf(prev)}（来自 null）`)
      prev.pause()
    }, 650)
    return
  }

  const next = bgmSlots[1 - bgmActive]
  bgmActive = 1 - bgmActive
  next.src = BGM_SRC[id]
  next.volume = 0

  next
    .play()
    .then(() => {
      if (gen !== bgmGen) return
      fade(next, bgmTarget(), 900)
      fade(prev, 0, 900)
      window.setTimeout(() => {
        if (gen !== bgmGen) return
        prev.pause()
      }, 950)
    })
    .catch(() => {
      if (gen !== bgmGen) return
      pendingBgm = id
      bgmCurrent = null
      bgmActive = 1 - bgmActive
    })
}

/** 当前在播的 BGM，用来判断场景是否已经换了 */
export function bgmNow(): BgmId | null {
  return bgmCurrent
}

export function playBgs(id: 'town' | null) {
  if (id === bgsCurrent) {
    pendingBgs = null
    return
  }
  bgsCurrent = id
  pendingBgs = null
  if (!bgmOn) return
  if (!id) {
    fade(bgsEl, 0, 600)
    window.setTimeout(() => bgsEl.pause(), 650)
    return
  }
  if (!bgsEl.src) bgsEl.src = bgsTown
  bgsEl.volume = 0
  bgsEl
    .play()
    .then(() => fade(bgsEl, VOL.bgs, 1200))
    .catch(() => {
      pendingBgs = id
      bgsCurrent = null
    })
}

export function playMe(id: MeId) {
  if (!bgmOn) return
  ducked = true
  const active = bgmSlots[bgmActive]
  if (!active.paused) fade(active, bgmTarget(), 200)

  playBuffer(
    ME_SRC[id],
    VOL.me,
    () => {
      ducked = false
      const el = bgmSlots[bgmActive]
      if (!el.paused) fade(el, bgmTarget(), 900)
    },
    () => bgmOn,
  )
}

export function playSe(id: SeId) {
  if (!seOn) return
  const now = performance.now()
  const last = seLast.get(id) ?? -1e9
  if (now - last < SE_THROTTLE) return
  seLast.set(id, now)
  playBuffer(SE_SRC[id], SE_VOL[id] ?? VOL.se, undefined, () => seOn)
}

/* ---------------- 脚步：走路时循环，停下就停 ---------------- */

let stepSrc: AudioBufferSourceNode | null = null
let stepGain: GainNode | null = null
let stepWanted = false

export function startSteps() {
  if (!seOn || stepWanted) return
  stepWanted = true
  const c = getCtx()
  if (!c) return

  void loadBuffer(seStep).then((buf) => {
    if (!buf || !stepWanted || stepSrc || !seOn) return
    if (c.state === 'suspended') void c.resume()
    const src = c.createBufferSource()
    src.buffer = buf
    src.loop = true
    const g = c.createGain()
    g.gain.setValueAtTime(0, c.currentTime)
    g.gain.linearRampToValueAtTime(VOL.step, c.currentTime + 0.12)
    src.connect(g)
    g.connect(c.destination)
    src.start()
    stepSrc = src
    stepGain = g
  })
}

export function stopSteps() {
  stepWanted = false
  const c = getCtx()
  if (!c || !stepSrc || !stepGain) return
  const src = stepSrc
  const g = stepGain
  stepSrc = null
  stepGain = null
  g.gain.cancelScheduledValues(c.currentTime)
  g.gain.setValueAtTime(g.gain.value, c.currentTime)
  g.gain.linearRampToValueAtTime(0, c.currentTime + 0.15)
  window.setTimeout(() => {
    try {
      src.stop()
    } catch {
      // 已经停了，忽略
    }
  }, 220)
}

export function setBgmEnabled(on: boolean) {
  if (bgmOn === on) return
  bgmOn = on
  writePref(PREF.bgm, on)
  syncNewAudio()
  if (!on) {
    ducked = false
    bgmSlots.forEach((a) => {
      a.pause()
      a.volume = 0
    })
    bgsEl.pause()
    return
  }
  ducked = false
  if (pendingBgm) {
    const id = pendingBgm
    pendingBgm = null
    bgmCurrent = null
    playBgm(id)
  } else if (bgmCurrent) {
    const id = bgmCurrent
    bgmCurrent = null
    playBgm(id)
  }
  if (pendingBgs) {
    const id = pendingBgs
    pendingBgs = null
    bgsCurrent = null
    playBgs(id)
  } else if (bgsCurrent) {
    const id = bgsCurrent
    bgsCurrent = null
    playBgs(id)
  }
}

export function setSeEnabled(on: boolean) {
  if (seOn === on) return
  seOn = on
  writePref(PREF.se, on)
  syncNewAudio()
  if (!on) stopSteps()
}

export function isBgmEnabled() {
  return bgmOn
}

export function isSeEnabled() {
  return seOn
}
