import { useState } from 'react'
import { isBgmEnabled, isSeEnabled, playSe, setBgmEnabled, setSeEnabled } from '../../../core/audio'

/** 手机设置：BGM / 音效开关，存在本机 */
export function SettingsApp({ onBack }: { onBack: () => void }) {
  const [bgm, setBgm] = useState<boolean>(() => isBgmEnabled())
  const [se, setSe] = useState<boolean>(() => isSeEnabled())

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
      </div>

      <p className="set__note">设置会保存在本机。</p>
    </div>
  )
}
