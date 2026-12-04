import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useGame } from '../core/store'
import { CHAPTERS, SCRIPT } from '../core/script'
import { useSceneAudio } from '../core/useSceneAudio'
import { isBgmEnabled, isSeEnabled, playSe, setBgmEnabled, setSeEnabled } from '../core/audio'
import { getTextSpeed, setTextSpeed, type TextSpeed } from '../core/speed'
import { lmaScene } from '../lumimaker-audio'
import { ContactContent, hasContact } from '@contact'
import { ContentAdvisory, NewGameAdvisory } from '@advisory'
import { CreditsMenuItem, CreditsModal } from '@credits'
import { TitleModal } from '../ui/TitleModal'
import { TitleEmblem } from '@emblem'

const CHAPTER_TITLES: Record<string, string> = {
  ch01: '报到',
  ch02: '茶水间',
  ch03: '摇一摇',
  ch04: '夜探',
  ch05: '数据中心',
  ch06: '稳定锚',
  ch07: '日后谈',
}

function chapterInfo(cursor: number) {
  let index = 0
  CHAPTERS.forEach((c, i) => {
    if (cursor >= c.start) index = i
  })
  const c = CHAPTERS[index]
  return { index, title: CHAPTER_TITLES[c.id] ?? c.label }
}

type Modal = 'new' | 'settings' | 'help' | 'credits' | 'content' | 'contact' | null

export function TitleScene() {
  useSceneAudio({ bgm: 'title' })
  useEffect(() => {
    lmaScene('title')
  }, [])
  const cursor = useGame((s) => s.cursor)
  const hasSave = useGame((s) => s.hasSave)
  const saveable = useGame((s) => s.saveable)
  const startNew = useGame((s) => s.startNew)
  const startContinue = useGame((s) => s.startContinue)

  const [modal, setModal] = useState<Modal>(null)
  const [bgm, setBgm] = useState<boolean>(() => isBgmEnabled())
  const [se, setSe] = useState<boolean>(() => isSeEnabled())
  const [textSpeed, setTextSpeedState] = useState<TextSpeed>(() => getTextSpeed())
  const [full, setFull] = useState<boolean>(() => typeof document !== 'undefined' && !!document.fullscreenElement)
  const menuRef = useRef<HTMLElement | null>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  const chapter = chapterInfo(cursor)
  const progress = SCRIPT.length > 1 ? Math.min(100, Math.max(0, (cursor / (SCRIPT.length - 1)) * 100)) : 0

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const closeModal = useCallback(() => {
    setModal(null)
    const el = lastFocus.current
    lastFocus.current = null
    if (el?.isConnected) el.focus()
  }, [])

  useEffect(() => {
    if (!modal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, closeModal])

  // 有存档时把焦点放在「继续游戏」上，键盘玩家直接回车就能续玩
  useEffect(() => {
    const btn = menuRef.current?.querySelector<HTMLButtonElement>(
      hasSave ? '[data-test="title-continue"]' : '[data-test="title-new"]',
    )
    btn?.focus()
  }, [hasSave])

  const onMenuKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>('.title__menu-item:not(:disabled)') ?? []),
    ]
    if (!items.length) return
    const at = items.findIndex((b) => b === document.activeElement)
    let next = -1
    if (e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % items.length
    else if (e.key === 'ArrowUp') next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = items.length - 1
    if (next < 0) return
    e.preventDefault()
    items[next].focus()
  }

  const openModal = (m: Exclude<Modal, null>) => {
    lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    playSe('click')
    setModal(m)
  }

  const toggleBgm = () => {
    const next = !bgm
    playSe('click')
    setBgm(next)
    setBgmEnabled(next)
  }

  const toggleSe = () => {
    const next = !se
    setSe(next)
    setSeEnabled(next)
    if (next) playSe('click')
  }

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* 浏览器不支持或被拒绝 */
    }
  }

  const confirmNew = () => {
    playSe('open')
    startNew()
  }

  const continueGame = () => {
    playSe('open')
    startContinue()
  }

  return (
    <div className="title">
      <div className="title__bg" />
      <div className="title__scrim" />
      <div className="title__scan" />

      <header className="title__top">
        <span className="title__mark" aria-hidden>
          <TitleEmblem />
        </span>
        <span className="title__org">SCP FOUNDATION</span>
        <span className="title__site">杭州分站 · 外勤 3 组</span>
        <span className="title__clear">LEVEL 2 / HZ-0417</span>
      </header>

      <main className="title__main">
        <p className="title__kicker">SCP-CN-████ / ██████████</p>
        <h1 className="title__h1" data-text="降本增效">
          降本增效
        </h1>
        <p className="title__sub">COST REDUCTION / EFFICIENCY ENHANCEMENT</p>
        <p className="title__redact">档案编号 ██████ · 调查员 李原</p>
      </main>

      <nav className="title__menu" aria-label="主菜单" ref={menuRef} onKeyDown={onMenuKey}>
        <button
          className={hasSave ? 'title__menu-item' : 'title__menu-item is-primary'}
          type="button"
          data-test="title-new"
          onClick={() => openModal('new')}
        >
          <span className="title__menu-label">
            {hasSave ? `新开始${__GAME_WORD__}` : `开始${__GAME_WORD__}`}
          </span>
          <em className="title__menu-sub">NEW GAME</em>
        </button>
        <button
          className={hasSave ? 'title__menu-item is-primary' : 'title__menu-item is-off'}
          type="button"
          data-test="title-continue"
          disabled={!hasSave}
          onClick={continueGame}
        >
          <span className="title__menu-label">继续{__GAME_WORD__}</span>
          <em className="title__menu-sub">{hasSave ? chapter.title : '暂无存档'}</em>
        </button>
        <button className="title__menu-item" type="button" data-test="title-settings" onClick={() => openModal('settings')}>
          <span className="title__menu-label">设置</span>
          <em className="title__menu-sub">SETTINGS</em>
        </button>
        <button className="title__menu-item" type="button" data-test="title-help" onClick={() => openModal('help')}>
          <span className="title__menu-label">操作说明</span>
          <em className="title__menu-sub">HOW TO PLAY</em>
        </button>
        <CreditsMenuItem onOpen={() => openModal('credits')} />
        {hasContact ? (
          <button
            className="title__menu-item"
            type="button"
            data-test="title-contact"
            onClick={() => openModal('contact')}
          >
            <span className="title__menu-label">联系作者</span>
            <em className="title__menu-sub">CONTACT</em>
          </button>
        ) : null}
      </nav>

      <aside className="title__save">
        <p className="title__save-label">档案状态</p>
        <p className="title__save-chapter">{hasSave ? chapter.title : '暂无存档'}</p>
        <p className="title__save-meta">{hasSave ? '自动保存' : '等待新调查员'}</p>
        <div className="title__progress" aria-hidden>
          <span style={{ width: `${progress}%` }} />
        </div>
        {!saveable ? <p className="title__warn">本局进度不会保存</p> : null}
        <p className="title__save-id">HZ-0417 / SCP-CN-████</p>
      </aside>

      <footer className="title__footer">
        <button
          className={bgm ? 'title__foot-btn is-on' : 'title__foot-btn'}
          type="button"
          data-test="title-bgm"
          aria-pressed={bgm}
          onClick={toggleBgm}
        >
          BGM {bgm ? '开' : '关'}
        </button>
        <button
          className={se ? 'title__foot-btn is-on' : 'title__foot-btn'}
          type="button"
          data-test="title-se"
          aria-pressed={se}
          onClick={toggleSe}
        >
          音效 {se ? '开' : '关'}
        </button>
        <button
          className="title__foot-btn"
          type="button"
          data-test="title-fullscreen"
          aria-pressed={full}
          onClick={toggleFull}
        >
          {full ? '退出全屏' : '全屏'}
        </button>
        <span className="title__ver">v{__APP_VERSION__}</span>
        <button className="title__link" type="button" data-test="title-content" onClick={() => openModal('content')}>
          内容提示
        </button>
      </footer>

      {modal === 'new' ? (
        <TitleModal
          kicker="NEW INVESTIGATION"
          title={hasSave ? '覆盖当前进度？' : '开始新的调查'}
          danger
          onClose={closeModal}
        >
          {hasSave ? (
            <p className="title__card-text">
              当前进度：{chapter.title}
              <br />
              开始新{__GAME_WORD__}会覆盖这份自动存档。
            </p>
          ) : null}
          <NewGameAdvisory />
          <div className="title__card-actions">
            <button className="title__btn is-primary" type="button" data-test="title-confirm" onClick={confirmNew}>
              {hasSave ? '覆盖并开始' : `开始${__GAME_WORD__}`}
            </button>
            <button className="title__btn" type="button" onClick={closeModal}>
              取消
            </button>
          </div>
        </TitleModal>
      ) : null}

      {modal === 'content' ? (
        <TitleModal kicker="CONTENT ADVISORY" title="内容提示" danger onClose={closeModal}>
          <ContentAdvisory />
          <div className="title__card-actions">
            <button className="title__btn is-primary" type="button" onClick={closeModal}>
              知道了
            </button>
          </div>
        </TitleModal>
      ) : null}

      {modal === 'contact' && hasContact ? (
        <TitleModal kicker="CONTACT / SUPPORT" title="联系作者" wide onClose={closeModal}>
          <ContactContent />
          <div className="title__card-actions">
            <button className="title__btn is-primary" type="button" onClick={closeModal}>
              关闭
            </button>
          </div>
        </TitleModal>
      ) : null}

      {modal === 'settings' ? (
        <TitleModal kicker="SETTINGS" title="设置" onClose={closeModal}>
          <div className="title__setting">
            <span>背景音乐</span>
            <button
              className={bgm ? 'title__switch is-on' : 'title__switch'}
              type="button"
              data-test="title-settings-bgm"
              aria-label="背景音乐"
              aria-pressed={bgm}
              onClick={toggleBgm}
            >
              <span />
            </button>
          </div>
          <div className="title__setting">
            <span>音效</span>
            <button
              className={se ? 'title__switch is-on' : 'title__switch'}
              type="button"
              data-test="title-settings-se"
              aria-label="音效"
              aria-pressed={se}
              onClick={toggleSe}
            >
              <span />
            </button>
          </div>
          <div className="title__setting">
            <span>文字速度</span>
            <div className="title__speed" role="group" aria-label="文字速度">
              {(
                [
                  ['slow', '慢'],
                  ['normal', '标准'],
                  ['fast', '快'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  className={textSpeed === value ? 'title__speed-btn is-on' : 'title__speed-btn'}
                  type="button"
                  data-test={`title-speed-${value}`}
                  aria-pressed={textSpeed === value}
                  onClick={() => {
                    playSe('click')
                    setTextSpeed(value)
                    setTextSpeedState(value)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button className="title__setting-row" type="button" onClick={toggleFull}>
            <span>全屏</span>
            <em>{full ? '开' : '关'}</em>
          </button>
          <div className="title__card-actions">
            <button className="title__btn" type="button" onClick={closeModal}>
              关闭
            </button>
          </div>
        </TitleModal>
      ) : null}

      {modal === 'help' ? (
        <TitleModal kicker="BRIEFING" title="操作说明" onClose={closeModal}>
          <ul className="title__help-list">
            <li>标题页可用 ↑ ↓ 选择菜单，回车确认，Esc 关闭弹窗。</li>
            <li>点击屏幕或对话区域推进剧情。</li>
            <li>手机里的应用、通知、任务和推理面板是主要玩法。</li>
            <li>进度会自动保存；下次从标题页点「继续{__GAME_WORD__}」。</li>
            <li>设置里可以关闭 BGM / 音效，或调整文字速度。</li>
            <li>卡关时点桌面上的大肥鱼，或查看任务与推理面板。</li>
          </ul>
          <div className="title__card-actions">
            <button className="title__btn is-primary" type="button" onClick={closeModal}>
              知道了
            </button>
          </div>
        </TitleModal>
      ) : null}

      <CreditsModal open={modal === 'credits'} onClose={closeModal} />
    </div>
  )
}
