import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { scale } from '../../core/speed'
import { SCRIPT } from '../../core/script'
import { useGame } from '../../core/store'
import { canReason, isDone } from '../../core/reason'
import { TERMS } from '../../data/glossary'
import { CASES } from '../../data/reasoning'
import { hintsAt } from '../../data/hints'
import { IS_IQIYI } from '../../core/platform'
import { rewardAd } from '@reward-ad'
import { HINT_FREE, HINT_GRANT, HINT_QUOTA_KEY, consumeQuota, grantQuota, quotaOf } from '../../core/adQuota'
import idleImg from '../../assets/assistant/idle.webp'
import petIdleImg from '../../assets/assistant/pet-idle.webp'
import petTalkImg from '../../assets/assistant/pet-talk.webp'
import petThinkImg from '../../assets/assistant/pet-think.webp'
import petHappyImg from '../../assets/assistant/pet-happy.webp'
import petSleepImg from '../../assets/assistant/pet-sleep.webp'
import petAlertImg from '../../assets/assistant/pet-alert.webp'
import ballIdleImg from '../../assets/assistant/ball-idle.webp'
import ballHappyImg from '../../assets/assistant/ball-happy.webp'
import ballSleepImg from '../../assets/assistant/ball-sleep.webp'
import ballAlertImg from '../../assets/assistant/ball-alert.webp'

type PetExpr = 'idle' | 'talk' | 'think' | 'happy' | 'sleep' | 'alert'

/** 安装动画仍用原来的 idle，桌面立绘和小圆球用新的 Q 版素材 */
const ART = { idle: idleImg }

const PET_ART: Record<PetExpr, string> = {
  idle: petIdleImg,
  talk: petTalkImg,
  think: petThinkImg,
  happy: petHappyImg,
  sleep: petSleepImg,
  alert: petAlertImg,
}

const BALL_ART: Record<PetExpr, string> = {
  idle: ballIdleImg,
  talk: ballIdleImg,
  think: ballIdleImg,
  happy: ballHappyImg,
  sleep: ballSleepImg,
  alert: ballAlertImg,
}

let petArtPreloaded = false

/** 所有姿态先解码好，切图时不会先空一帧 */
function preloadPetArt() {
  if (petArtPreloaded) return
  petArtPreloaded = true
  for (const src of new Set([...Object.values(PET_ART), ...Object.values(BALL_ART), ART.idle])) {
    const img = new Image()
    img.src = src
    if (img.decode) void img.decode().catch(() => {})
  }
}

const IDLE_SLEEP_MS = import.meta.env.DEV ? 15000 : 45000

/** 剧情阶段的先后顺序，用来判断词条是否已经解锁 */
const ORDER = ['intro', 'install', 'brief', 'add', 'call', 'report', 'verdict', 'track', 'vax', 'after']

/** 夜间潜入那一幕：过了这个点，白天的提示不该再冒出来 */
const NIGHT_MAP_AT = SCRIPT.findIndex((s) => s.t === 'map' && s.scene === 'floor9night')

export function Assistant({ ball }: { ball: boolean }) {
  const cursor = useGame((s) => s.cursor)
  const flags = useGame((s) => s.flags)
  const viewThread = useGame((s) => s.viewThread)
  const uiOpenTask = useGame((s) => s.uiOpenTask)
  const stage = String(flags['stage'] ?? 'intro')
  const activeReason = CASES.find((c) => canReason(flags, c) && !isDone(flags, c.id)) ?? null
  const activeReasonId = activeReason?.id ?? null
  const [open, setOpen] = useState(
    () => import.meta.env.DEV && new URLSearchParams(window.location.search).get('petopen') === '1',
  )
  const [mode, setMode] = useState<'menu' | 'terms' | 'answer'>(() =>
    import.meta.env.DEV && new URLSearchParams(window.location.search).get('petterms') === '1' ? 'terms' : 'menu',
  )
  const [text, setText] = useState('主人，有事叫我～')
  const [level, setLevel] = useState(0)
  const hintLeft = quotaOf(flags, HINT_QUOTA_KEY, HINT_FREE)
  const [hintBusy, setHintBusy] = useState(false)
  const [bottom, setBottom] = useState(390)
  const [expr, setExpr] = useState<PetExpr>('idle')
  const [petHappy, setPetHappy] = useState(false)
  const [reasonPromptOpen, setReasonPromptOpen] = useState(false)
  const [reasonAutoDismissed, setReasonAutoDismissed] = useState<string | null>(null)
  const idleTimer = useRef<number | undefined>(undefined)
  const happyTimer = useRef<number | undefined>(undefined)
  const drag = useRef<{ y: number; from: number; moved: boolean; timer: number; active: boolean } | null>(null)
  const openedAt = useRef(0)
  const suppressClick = useRef(false)

  useEffect(() => {
    preloadPetArt()
  }, [])

  // 案件切换或完成时，清掉上一案的“等一下”状态
  useEffect(() => {
    setReasonPromptOpen(false)
    setReasonAutoDismissed(null)
  }, [activeReasonId])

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
  const tipQueue: {
    key: string
    text: string
    go?: () => void
    goLabel?: string
    reply?: string
    doneKey?: string
  }[] = []
  // 日后谈结束：必须由玩家点「知道了」才进自由探索
  if (flags['after.done'] === true && flags['pet.said.after'] !== true) {
    tipQueue.push({
      key: 'pet.said.after',
      text: `${__GAME_WORD__}到此结束，感谢游玩~接下来是自由探索时间~`,
      reply: '知道了',
      doneKey: 'pet.said.after',
    })
  }
  if (flags['sms.permit'] === true && flags['sms.thanks'] !== true) {
    tipQueue.push({
      key: 'pet.said.permit',
      text: '主人，我翻了下莉娜手机，他们公司员工可以给访客申请权限的~我已经帮你搞定啦~ 主人是不是应该对我说声谢谢？',
      reply: '谢谢。那我们出发吧',
      doneKey: 'sms.thanks',
    })
  }
  // 访问许可过期：让玩家自己去找兔兔，不在短信里塞“知道了”
  if (flags['sms.expired'] === true && flags['oa.hypno.available'] !== true) {
    tipQueue.push({
      key: 'pet.said.expired',
      text: '主人，访问许可过期了。先去通讯里找兔兔商量一下吧',
    })
  }
  // 标准强度没压住：等莉娜那句“看着有点晕”出来一秒后，大肥鱼再弹
  if (flags['meme.weak.failed'] === true && flags['oa.hypno.strong.available'] !== true) {
    tipQueue.push({
      key: 'pet.said.meme.weak',
      text: '这个强度不够，她只是觉得头晕。去问问兔兔怎么办',
    })
  }
  if (flags['meme.strong.sleep'] === true && flags['meme.destroy'] !== true) {
    tipQueue.push({ key: 'pet.said.meme.sleep', text: '看来这次足够了' })
  }
  if (flags['meme.destroy'] === true && cursor < NIGHT_MAP_AT) {
    tipQueue.push({ key: 'pet.said.meme.destroy', text: '接下来销毁模因图！' })
  }
  // 第二天：莉娜那边先稳住，指引玩家去 SCP-Link 找兔兔
  if (flags['ch05.ask.sylvia'] === true && viewThread !== 'sylvia') {
    tipQueue.push({
      key: 'pet.said.ch05.sylvia',
      text: '主人，去问问兔兔怎么办吧',
      go: () => useGame.getState().setOpenReq('sylvia'),
    })
  }
  // 推理做完后爬虫会抓到新邮件：先提醒去看
  if (flags['reason.mail.done'] === true && flags['mail.pro.read'] !== true) {
    tipQueue.push({
      key: 'pet.said.newmail',
      text: '主人，爬虫刚抓到一封新邮件，就在任务简报里。',
    })
  }
  // 看完那封新邮件：认出伪装公司 → 催去汇报，按钮直接跳兔兔会话
  if (flags['mail.pro.read'] === true && flags['mail.report'] !== true) {
    tipQueue.push({
      key: 'pet.said.pro',
      text: '斯丹康普企业咨询……不就是基金会的伪装公司吗？',
      goLabel: '赶紧给 Sylvia 汇报情况',
      go: () => useGame.getState().setOpenReq('sylvia'),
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
  if (flags['read.lina.ding_main'] === true && flags['meme.destroy'] !== true) {
    tipQueue.push({
      key: 'pet.said.tufu',
      text: '这个屠夫……看来是司马的推行者呢。要不要点一下他的头像，看看详细资料？',
    })
  }
  if (flags['read.lina.wx_group'] === true && flags['meme.destroy'] !== true) {
    tipQueue.push({ key: 'pet.said.group', text: '莉娜的同事们突然都变得好可怕……' })
  }
  // 只有读到周五那篇（察觉到不对），才提醒莉娜状态不对
  if (flags['read.lina.diary.fri'] === true && flags['meme.destroy'] !== true) {
    tipQueue.push({ key: 'pet.said.diary', text: '莉娜好像状态不太好呢……她能支撑多久？' })
  }
  // 带 doneKey 的是剧情必须回复的提示：只要 doneKey 没完成就一直留着，
  // 不再被 pet.said.* 的“知道了”标记挡住（老存档也能重新弹出来）。
  const mandatory = tipQueue.find((q) => q.doneKey && flags[q.doneKey] !== true) ?? null
  // 推理阶段只让推理气泡和必答提示出现，普通提示等案件结束后再说
  const tip = mandatory ?? (activeReason ? null : open ? null : (tipQueue.find((q) => flags[q.key] !== true) ?? null))
  const tipKey = tip?.key ?? null
  const reasonPrompt =
    !!activeReason &&
    !mandatory &&
    !open &&
    (reasonPromptOpen || (!uiOpenTask && reasonAutoDismissed !== activeReason.id))

  const clearIdle = () => {
    if (idleTimer.current) {
      window.clearTimeout(idleTimer.current)
      idleTimer.current = undefined
    }
  }

  const armIdle = () => {
    clearIdle()
    idleTimer.current = window.setTimeout(() => {
      idleTimer.current = undefined
      setExpr('sleep')
    }, IDLE_SLEEP_MS)
  }

  const petReact = () => {
    setPetHappy(true)
    setExpr('idle')
    armIdle()
    if (happyTimer.current) window.clearTimeout(happyTimer.current)
    happyTimer.current = window.setTimeout(() => {
      happyTimer.current = undefined
      setPetHappy(false)
    }, 900)
  }

  useEffect(() => {
    // 表情切换时不要出现空白帧：先把桌面立绘和小球头像都拿一遍
    for (const src of new Set([...Object.values(PET_ART), ...Object.values(BALL_ART)])) {
      const img = new Image()
      img.src = src
    }
    armIdle()
    return () => {
      clearIdle()
      if (happyTimer.current) window.clearTimeout(happyTimer.current)
    }
  }, [])

  useEffect(() => {
    if (open || tipKey || reasonPrompt) {
      clearIdle()
      setExpr('idle')
    } else {
      armIdle()
    }
  }, [open, tipKey, reasonPrompt])

  const shownExpr: PetExpr = petHappy
    ? 'happy'
    : reasonPrompt || tip
      ? 'alert'
      : open
        ? mode === 'terms'
          ? 'think'
          : 'talk'
        : expr

  const emotes = (
    <>
      {shownExpr === 'think' ? <span className="pet-emote pet-emote--think">?</span> : null}
      {shownExpr === 'sleep' ? <span className="pet-emote pet-emote--sleep">zZ</span> : null}
      {shownExpr === 'alert' ? <span className="pet-emote pet-emote--alert">!</span> : null}
      {petHappy ? <span className="pet-emote pet-emote--heart">♥</span> : null}
    </>
  )

  const dismissTip = () => {
    if (tip) useGame.getState().setFlag(tip.key, true)
  }

  // 主动提示不再因为点屏幕任何地方就消失，只由气泡里的按钮收起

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
    // 爱奇艺版：提示全部看完后不再扣次数，避免空扣
    if (IS_IQIYI && level < tips.length) consumeQuota(HINT_QUOTA_KEY, HINT_FREE)
    setText(tips[i])
    setLevel(i + 1)
    setMode('menu')
  }

  const watchHintAd = async () => {
    if (hintBusy) return
    setHintBusy(true)
    const result = await rewardAd.show()
    setHintBusy(false)
    if (result !== 'granted') {
      setText('未获得激励，请重试')
      setMode('menu')
      return
    }
    grantQuota(HINT_QUOTA_KEY, HINT_GRANT, HINT_FREE)
    playSe('open')
    setText(`获得 ${HINT_GRANT} 次提示`)
    setMode('menu')
  }

  const ask = (a: string) => {
    playSe('click')
    setText(a)
    setMode('answer')
  }

  const goReason = () => {
    if (!activeReason) return
    playSe('open')
    setReasonAutoDismissed(activeReason.id)
    setReasonPromptOpen(false)
    setOpen(false)
    useGame.getState().setReasonOpen(activeReason.id)
  }

  const waitReason = () => {
    if (!activeReason) return
    playSe('click')
    setReasonAutoDismissed(activeReason.id)
    setReasonPromptOpen(false)
    setOpen(false)
  }

  const askOther = () => {
    if (!activeReason) return
    playSe('click')
    setReasonAutoDismissed(activeReason.id)
    setReasonPromptOpen(false)
    setText('主人，有事叫我～')
    setMode('menu')
    setOpen(true)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!ball) return
    armIdle()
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

  /** 点球：必须回复的提示不能被吞掉，只把回复框留在原地 */
  const toggle = () => {
    playSe('open')
    // 推理案件未完成时，点大肥鱼优先把推理提醒叫回来
    if (activeReason && !mandatory) {
      setOpen(false)
      setReasonPromptOpen(true)
      setReasonAutoDismissed(activeReason.id)
      openedAt.current = performance.now()
      return
    }
    if (tip) {
      if (tip.doneKey) {
        setOpen(false)
        openedAt.current = performance.now()
        return
      }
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
    petReact()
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
            petReact()
            toggle()
          }}
          aria-label="大肥鱼"
        >
          <img
            src={BALL_ART[shownExpr]}
            alt=""
            draggable={false}
            className={`pball__img is-${shownExpr}`}
          />
          {emotes}
        </button>
      ) : (
        <button
          className="pet"
          data-test="pet-ball"
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            petReact()
            toggle()
          }}
          aria-label="大肥鱼"
        >
          <img src={PET_ART[shownExpr]} alt="" className={`pet__img is-${shownExpr}`} />
          {emotes}
        </button>
      )}

      {/* 手动打开的气泡才加遮罩；主动提示不加，避免吃掉玩家下一次点击 */}
      {open && !tip && !reasonPrompt ? (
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

      {open || tip || reasonPrompt ? (
        <div className={ball ? 'pet-bubble is-ball' : 'pet-bubble'} style={ball ? { bottom: bottom + 36 } : undefined}>
          {reasonPrompt ? (
            <>
              <p className="pet-bubble__title">大肥鱼</p>
              <p className="pet-bubble__text">主人，当前任务调查得差不多了，要开始推理吗？</p>
              <div className="pet-bubble__acts">
                <button
                  type="button"
                  className="pet-act is-primary"
                  data-test="pet-reason-go"
                  onClick={goReason}
                >
                  去推理
                </button>
                <button type="button" className="pet-act" data-test="pet-reason-wait" onClick={waitReason}>
                  等一下
                </button>
                <button
                  type="button"
                  className="pet-act is-ghost"
                  data-test="pet-reason-other"
                  onClick={askOther}
                >
                  先问别的
                </button>
              </div>
            </>
          ) : tip ? (
            <>
              <p className="pet-bubble__title">大肥鱼</p>
              <p className="pet-bubble__text">{tip.text}</p>
              <div className="pet-bubble__acts">
                {tip.reply ? (
                  <button
                    type="button"
                    className="pet-act is-primary"
                    data-test="pet-send"
                    onClick={() => {
                      playSe('open')
                      if (tip.doneKey) useGame.getState().setFlag(tip.doneKey, true)
                      dismissTip()
                      setOpen(false)
                    }}
                  >
                    {tip.reply}
                  </button>
                ) : tip.go ? (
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
                    {tip.goLabel ?? '带我去'}
                  </button>
                ) : null}
                {tip.doneKey ? null : (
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
                )}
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
                ) : IS_IQIYI && hintLeft <= 0 ? (
                  <button
                    type="button"
                    className="pet-act is-primary"
                    disabled={hintBusy}
                    onClick={() => void watchHintAd()}
                  >
                    {hintBusy ? '广告播放中…' : `看广告获得 ${HINT_GRANT} 次提示`}
                  </button>
                ) : (
                  <button type="button" className="pet-act is-primary" onClick={next}>
                    下一步做什么{IS_IQIYI ? ` · 剩 ${hintLeft} 次` : ''}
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
          {ball ? (
            <svg className="pet-bubble__tail" viewBox="0 0 24 30" aria-hidden="true">
              <path d="M0 0 L22 15 L0 30 Z" fill="#0a1016" />
              <path
                d="M0 0 L22 15 L0 30"
                fill="none"
                stroke="rgba(127,208,232,0.45)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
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
