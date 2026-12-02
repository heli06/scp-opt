import { useEffect, useRef, useState } from 'react'
import { isBgmEnabled, isSeEnabled, playSe, setBgmEnabled, setSeEnabled } from '../../../core/audio'
import { getTextSpeed, setTextSpeed, type TextSpeed } from '../../../core/speed'
import { useGame } from '../../../core/store'

/** 手机设置：BGM / 音效开关与文字速度；文字速度随存档保存 */
export function SettingsApp({ onBack }: { onBack: () => void }) {
  const [bgm, setBgm] = useState<boolean>(() => isBgmEnabled())
  const [se, setSe] = useState<boolean>(() => isSeEnabled())
  const [textSpeed, setTextSpeedState] = useState<TextSpeed>(() => getTextSpeed())
  const [confirmBack, setConfirmBack] = useState(false)
  const backTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      if (backTimer.current) window.clearTimeout(backTimer.current)
    }
  }, [])

  return (
    <div className="set">
      <div className="appwin__bar">
        <button className="appwin__back" type="button" onClick={onBack} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="appwin__title">设置</span>
        <span className="appwin__spacer" />
      </div>

      <div className="set__body">
        <div className="set__row">
          <span className="set__main">
            <span className="set__name">背景音乐</span>
            <span className="set__desc">BGM 与环境音</span>
          </span>
          <button
            type="button"
            data-test="audio-bgm"
            aria-label="背景音乐"
            className={bgm ? 'set__switch is-on' : 'set__switch'}
            aria-pressed={bgm}
            onClick={() => {
              const next = !bgm
              playSe('click')
              setBgm(next)
              setBgmEnabled(next)
            }}
          >
            <span />
          </button>
        </div>

        <div className="set__row">
          <span className="set__main">
            <span className="set__name">音效</span>
            <span className="set__desc">点击、提示与短音效</span>
          </span>
          <button
            type="button"
            data-test="audio-se"
            aria-label="音效"
            className={se ? 'set__switch is-on' : 'set__switch'}
            aria-pressed={se}
            onClick={() => {
              const next = !se
              setSe(next)
              setSeEnabled(next)
              if (next) playSe('click')
            }}
          >
            <span />
          </button>
        </div>

        <div className="set__row set__row--stack">
          <span className="set__main">
            <span className="set__name">文字速度</span>
            <span className="set__desc">过场字幕和聊天停顿的显示节奏</span>
          </span>
          <div className="set__speed" role="group" aria-label="文字速度">
            {(
              [
                ['slow', '慢'],
                ['normal', '标准'],
                ['fast', '快'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                data-test={`set-speed-${value}`}
                className={textSpeed === value ? 'set__speed-btn is-on' : 'set__speed-btn'}
                aria-pressed={textSpeed === value}
                onClick={() => {
                  playSe('click')
                  setTextSpeed(value)
                  setTextSpeedState(value)
                  useGame.getState().persistTextSpeed()
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          data-test="back-title"
          className={confirmBack ? 'set__row set__row--action is-confirm' : 'set__row set__row--action'}
          onClick={() => {
            if (!confirmBack) {
              playSe('click')
              setConfirmBack(true)
              if (backTimer.current) window.clearTimeout(backTimer.current)
              backTimer.current = window.setTimeout(() => setConfirmBack(false), 2500)
              return
            }
            playSe('open')
            useGame.getState().backToTitle()
          }}
        >
          <span className="set__main">
            <span className="set__name">{confirmBack ? '确认回到标题？' : '回到标题'}</span>
            <span className="set__desc">{confirmBack ? '再点一次，进度会自动保存' : '返回标题页'}</span>
          </span>
          <span className="set__chev">›</span>
        </button>
      </div>

      <p className="set__note">音频设置只在本次打开期间有效；文字速度会随存档保存。</p>
    </div>
  )
}
