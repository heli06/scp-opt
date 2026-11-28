import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { scale } from '../../core/speed'
import { useGame } from '../../core/store'
import { TERMS } from '../../data/ch02'
import { hintsAt } from '../../data/hints'
import idleImg from '../../assets/assistant/idle.webp'
import talkImg from '../../assets/assistant/talk.webp'
import happyImg from '../../assets/assistant/happy.webp'
import thinkImg from '../../assets/assistant/think.webp'
import avatarImg from '../../assets/assistant/avatar.webp'

const ART = { idle: idleImg, talk: talkImg, happy: happyImg, think: thinkImg }

/** 剧情阶段的先后顺序，用来判断词条是否已经解锁 */
const ORDER = ['intro', 'install', 'brief', 'add', 'call', 'report', 'verdict', 'track', 'vax', 'after']

export function Assistant({ ball }: { ball: boolean }) {
  const cursor = useGame((s) => s.cursor)
  const flags = useGame((s) => s.flags)
  const stage = String(flags['stage'] ?? 'intro')
  const [open, setOpen] = useState(
    () => import.meta.env.DEV && new URLSearchParams(window.location.search).get('petopen') === '1',
  )
  const [mode, setMode] = useState<'menu' | 'terms' | 'answer'>(() =>
    import.meta.env.DEV && new URLSearchParams(window.location.search).get('petterms') === '1' ? 'terms' : 'menu',
  )
  const [text, setText] = useState('主人，有事叫我～')
  const [level, setLevel] = useState(0)
  const [bottom, setBottom] = useState(330)
  const drag = useRef<{ y: number; from: number; moved: boolean; timer: number; active: boolean } | null>(null)
  const openedAt = useRef(0)
  const suppressClick = useRef(false)

  // 换了大节点就把提示层数重置
  const sector = Math.floor(cursor / 6)
  const prevSector = useRef(sector)
  useEffect(() => {
    if (prevSector.current === sector) return
    prevSector.current = sector
    setLevel(0)
    setText('主人，有事叫我～')
    setMode('menu')
  }, [sector])

  // 主动插话由标记决定：没确认就一直挂在屏幕上，确认后写标记
  const tipQueue: { key: string; text: string; go?: () => void }[] = []
  if (flags['ch02.done'] === true && flags['reason.pantry.done'] !== true) {
    tipQueue.push({
      key: 'pet.said.pantry',
      text: '主人，两份口供都到手了，要不要把案发经过理一遍？',
      go: () => useGame.getState().setReasonOpen('pantry'),
    })
  }
  if (flags['oa.phish.available'] === true && flags['oa.phish.done'] !== true) {
    tipQueue.push({
      key: 'pet.said.college',
      text: '主人，你似乎有在音浪科技工作的同学哦~ 基金会有很多非常规手段，你看看 OA 系统里有没有能用的？',
    })
  }
  if (flags['oa.phish.done'] === true && flags['phish.sent.ok'] !== true) {
    tipQueue.push({ key: 'pet.said.phish', text: '链接生成好了，主人。去微信里发给莉娜吧。' })
  }
  if (flags['app.lina'] === true && flags['read.lina.all'] !== true) {
    tipQueue.push({ key: 'pet.said.lina', text: '桌面上多了个东西——我能进去了。里面应该有不少能看的。' })
  }
  if (flags['read.lina.ding_main'] === true) {
    tipQueue.push({
      key: 'pet.said.tufu',
      text: '这个屠夫……看来是司马的推行者呢。要不要点一下他的头像，看看详细资料？',
    })
  }
  if (flags['read.lina.wx_group'] === true) {
    tipQueue.push({ key: 'pet.said.group', text: '莉娜的同事们突然都变得好可怕……' })
  }
  // 只有读到周五那篇（察觉到不对），才提醒莉娜状态不对
  if (flags['read.lina.diary.fri'] === true) {
    tipQueue.push({ key: 'pet.said.diary', text: '莉娜好像状态不太好呢……她能支撑多久？' })
  }
  if (flags['read.lina.all'] === true) {
    tipQueue.push({
      key: 'pet.said.reason2',
      text: '主人可以去推理面板进行推理了。当然，想再看看也可以。',
      go: () => useGame.getState().setReasonOpen('yinlang'),
    })
  }
  // 玩家主动打开了菜单，就不要再让主动提示把气泡顶掉
  const tip = open ? null : (tipQueue.find((q) => flags[q.key] !== true) ?? null)

  const dismissTip = () => {
    if (tip) useGame.getState().setFlag(tip.key, true)
  }

  // 玩家开始操作（点任何地方）就收起提示，避免它一直挡着界面；
  // 用捕获阶段，先收起再让这次点击照常落到目标上。
  const tipKey = tip?.key
  useEffect(() => {
    if (!tipKey) return
    const hide = () => useGame.getState().setFlag(tipKey, true)
    window.addEventListener('pointerdown', hide, { once: true, capture: true })
    return () => window.removeEventListener('pointerdown', hide, true)
  }, [tipKey])

  const tips = hintsAt(cursor, flags)
  const stageIdx = Math.max(0, ORDER.indexOf(stage))
  const rank = (need?: string) => (need ? ORDER.indexOf(need) : -1)

  // 最近解锁的排在最前面
  const unlocked = TERMS.filter(
    (t) => (!t.need || rank(t.need) <= stageIdx) && (!t.flag || flags[t.flag] === true),
  ).sort((a, b) => rank(b.need) - rank(a.need))

  const next = () => {
    playSe('click')
    const i = Math.min(level, tips.length - 1)
    setText(tips[i])
    setLevel(i + 1)
    setMode('menu')
  }

  const ask = (a: string) => {
    playSe('click')
    setText(a)
    setMode('answer')
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!ball) return
    // 长按 250ms 才进入拖拽，短按一律当点击，避免和原生气泡/图片拖拽打架
    suppressClick.current = false
    const timer = window.setTimeout(() => {
      if (drag.current) drag.current.active = true
    }, 250)
    drag.current = { y: e.clientY, from: bottom, moved: false, timer, active: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || !ball) return
    const screenDy = d.y - e.clientY
    if (!d.active) {
      // 还没到长按时间就划走：取消长按，也不当点击
      if (Math.abs(screenDy) > 12) {
        window.clearTimeout(d.timer)
        d.moved = true
      }
      return
    }
    d.moved = true
    const stageEl = e.currentTarget.closest('.stage') as HTMLElement | null
    const scale = stageEl ? stageEl.getBoundingClientRect().width / 750 : 1
    const dy = screenDy / (scale || 1)
    setBottom(Math.max(200, Math.min(760, d.from + dy)))
  }

  /** 点球：有主动提示时先换成菜单，不要直接关掉 */
  const toggle = () => {
    playSe('open')
    if (tip) {
      dismissTip()
      openedAt.current = performance.now()
      setOpen(true)
      return
    }
    if (!open) openedAt.current = performance.now()
    setOpen(!open)
  }

  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    window.clearTimeout(d.timer)
    if (d.moved) {
      // 真正拖动过：这一次的 click 也要吞掉
      suppressClick.current = true
      return
    }
    // 这次 pointerup 已经处理了点击，后面的合成 click 直接吞掉
    suppressClick.current = true
    // 长按但没移动，仍然算一次点击；手机上的慢点按不能判成拖拽
    toggle()
  }

  /** 遮罩：刚打开的 400ms 内忽略，避免同一次点按把它关掉 */
  const closeScrim = () => {
    if (performance.now() - openedAt.current < 400) return
    setOpen(false)
    dismissTip()
  }

  const onPointerCancel = () => {
    if (drag.current) window.clearTimeout(drag.current.timer)
    drag.current = null
  }

  return (
    <>
      {ball ? (
        <button
          className="pball"
          data-test="pet-ball"
          type="button"
          style={{ bottom }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={(e) => {
            e.stopPropagation()
            if (suppressClick.current) {
              suppressClick.current = false
              return
            }
            toggle()
          }}
          aria-label="大肥鱼"
        >
          <img src={avatarImg} alt="" draggable={false} />
        </button>
      ) : (
        <button
          className="pet"
          data-test="pet-ball"
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            toggle()
          }}
          aria-label="大肥鱼"
        >
          <img src={ART.idle} alt="" />
        </button>
      )}

      {/* 手动打开的气泡才加遮罩；主动提示不加，避免吃掉玩家下一次点击 */}
      {open && !tip ? (
        <button
          className="pet-scrim"
          type="button"
          aria-label="收起"
          onPointerDown={(e) => {
            e.stopPropagation()
            closeScrim()
          }}
          onClick={closeScrim}
        />
      ) : null}

      {open || tip ? (
        <div className={ball ? 'pet-bubble is-ball' : 'pet-bubble'} style={ball ? { bottom: bottom + 96 } : undefined}>
          {tip ? (
            <>
              <p className="pet-bubble__title">大肥鱼</p>
              <p className="pet-bubble__text">{tip.text}</p>
              <div className="pet-bubble__acts">
                {tip.go ? (
                  <button
                    type="button"
                    className="pet-act is-primary"
                    data-test="pet-go"
                    onClick={() => {
                      playSe('open')
                      tip.go?.()
                      dismissTip()
                      setOpen(false)
                    }}
                  >
                    带我去
                  </button>
                ) : null}
                <button
                  type="button"
                  className="pet-act"
                  data-test="pet-dismiss"
                  onClick={() => {
                    playSe('click')
                    dismissTip()
                    setOpen(false)
                  }}
                >
                  {tip.go ? '等一下' : '知道了'}
                </button>
              </div>
            </>
          ) : mode === 'terms' ? (
            <>
              <p className="pet-bubble__title">想问哪个？最近听到的排在前面</p>
              <div className="pet-bubble__terms">
                {unlocked.map((t) => (
                  <button key={t.q} type="button" className="pet-term" onClick={() => ask(t.a)}>
                    <span>{t.q}</span>
                    <em>{t.cat}</em>
                  </button>
                ))}
              </div>
              <div className="pet-bubble__acts">
                <button
                  type="button"
                  className="pet-act"
                  onClick={() => {
                    playSe('click')
                    setMode('menu')
                  }}
                >
                  ← 返回
                </button>
                <button type="button" className="pet-act" onClick={() => setOpen(false)}>
                  没事了
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="pet-bubble__text">{text}</p>
              <div className="pet-bubble__acts">
                {mode === 'answer' ? (
                  <button
                    type="button"
                    className="pet-act is-primary"
                    onClick={() => {
                      playSe('click')
                      setMode('terms')
                    }}
                  >
                    再问一个
                  </button>
                ) : (
                  <button type="button" className="pet-act is-primary" onClick={next}>
                    下一步做什么
                  </button>
                )}
                <button
                  type="button"
                  className="pet-act"
                  onClick={() => {
                    playSe('click')
                    setMode('terms')
                  }}
                >
                  我问个概念
                </button>
                <button type="button" className="pet-act" onClick={() => setOpen(false)}>
                  没事了
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </>
  )
}

export function InstallPet({ onDone, kind = 'pet' }: { onDone: () => void; kind?: 'pet' | 'skill' }) {
  const [pct, setPct] = useState(0)

  useEffect(() => {
    if (pct >= 100) {
      const t = window.setTimeout(onDone, scale(520))
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setPct((p) => Math.min(100, p + 4 + Math.random() * 9)), scale(70))
    return () => window.clearTimeout(t)
  }, [pct, onDone])

  return (
    <div className="pet-install">
      <div className="pet-install__box">
        <img src={ART.idle} alt="" className={pct >= 100 ? 'is-in' : ''} />
        <p className="pet-install__title">{kind === 'skill' ? 'MSS19 权限模块' : '内部智能助手 v1.0'}</p>
        <div className="pet-install__bar">
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="pet-install__note">
          {pct >= 100
            ? kind === 'skill'
              ? '加载完成 · 权限模块已注入'
              : '安装完成 · 已添加到桌面'
            : `${kind === 'skill' ? '正在挂载' : '正在解压'} ${Math.round(pct)}%`}
        </p>
      </div>
    </div>
  )
}
