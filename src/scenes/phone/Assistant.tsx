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
  const [bottom, setBottom] = useState(200)
  /** 主动提示：审讯做完、案件还没梳理时，冒一次 */
  const [nudge, setNudge] = useState(false)
  const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null)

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

  // 审讯做完、案件还没梳理：主动提示一次，玩家看完就不再打扰
  useEffect(() => {
    if (flags['ch02.done'] !== true) return
    if (flags['reason.pantry.done'] === true) return
    if (flags['reason.pantry.prompted'] === true) return
    setNudge(true)
    setOpen(true)
    useGame.getState().setFlag('reason.pantry.prompted', true)
  }, [flags])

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
    drag.current = { y: e.clientY, from: bottom, moved: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag.current || !ball) return
    const stageEl = e.currentTarget.closest('.stage') as HTMLElement | null
    const scale = stageEl ? stageEl.getBoundingClientRect().width / 750 : 1
    const dy = (drag.current.y - e.clientY) / (scale || 1)
    if (Math.abs(dy) > 6) drag.current.moved = true
    setBottom(Math.max(120, Math.min(980, drag.current.from + dy)))
  }

  const onPointerUp = () => {
    const moved = drag.current?.moved ?? false
    drag.current = null
    if (moved) return
    playSe('open')
    setOpen((o) => !o)
  }

  return (
    <>
      {ball ? (
        <button
          className="pball"
          type="button"
          style={{ bottom }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          aria-label="大肥鱼"
        >
          <img src={avatarImg} alt="" />
        </button>
      ) : (
        <button
          className="pet"
          type="button"
          onClick={() => {
            playSe('open')
            setOpen((o) => !o)
          }}
          aria-label="大肥鱼"
        >
          <img src={ART.idle} alt="" />
        </button>
      )}

      {open ? (
        <div className={ball ? 'pet-bubble is-ball' : 'pet-bubble'} style={ball ? { bottom: bottom + 96 } : undefined}>
          {nudge ? (
            <>
              <p className="pet-bubble__title">大肥鱼</p>
              <p className="pet-bubble__text">主人，两份口供都到手了，要不要把案发经过理一遍？</p>
              <div className="pet-bubble__acts">
                <button
                  type="button"
                  className="pet-act is-primary"
                  onClick={() => {
                    playSe('open')
                    setNudge(false)
                    setOpen(false)
                    useGame.getState().setReasonOpen('pantry')
                  }}
                >
                  带我去
                </button>
                <button
                  type="button"
                  className="pet-act"
                  onClick={() => {
                    playSe('click')
                    setNudge(false)
                    setOpen(false)
                  }}
                >
                  等一下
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

export function InstallPet({ onDone }: { onDone: () => void }) {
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
        <p className="pet-install__title">内部智能助手 v1.0</p>
        <div className="pet-install__bar">
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="pet-install__note">{pct >= 100 ? '安装完成 · 已添加到桌面' : `正在解压 ${Math.round(pct)}%`}</p>
      </div>
    </div>
  )
}
