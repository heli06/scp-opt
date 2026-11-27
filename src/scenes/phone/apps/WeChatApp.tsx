import { useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'
import { BOARD_GROUP, LINA_CHAT, LINA_MOMENTS, ZHOU_CHAT, type WxLine } from '../../../data/wechat'

type View = 'list' | 'lina' | 'zhou' | 'group' | 'moments'

/** 李原自己的微信 */
export function WeChatApp({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const clipboard = useGame((s) => s.clipboard)
  const [view, setView] = useState<View>('list')

  const sent = flags['phish.sent'] === true
  const wrong = flags['phish.wrong'] === true
  const ok = flags['phish.sent.ok'] === true

  const paste = () => {
    playSe('click')
    const st = useGame.getState()
    const type = String(st.flags['phish.type'] ?? '')
    const fit = type.startsWith('二次元')
    st.setFlag('phish.sent', true)
    st.setFlag('phish.wrong', !fit)
    st.setFlag('phish.sent.ok', fit)
    st.setClipboard(null)
  }

  if (view === 'moments') {
    return (
      <div className="wx">
        <Bar title="朋友圈" onBack={() => setView('list')} onClose={onBack} />
        <div className="wx__body">
          {LINA_MOMENTS.map((m, i) => (
            <div key={i} className="wx__moment">
              <span className="wx__avatar">娜</span>
              <div className="wx__moment-main">
                <p className="wx__moment-name">莉娜</p>
                <p className="wx__moment-text">{m.text}</p>
                {m.imgs ? (
                  <div className="wx__moment-imgs">
                    {m.imgs.map((k, j) => (
                      <span key={j} className="wx__moment-img">
                        {k}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="wx__moment-time">{m.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (view === 'lina') {
    return (
      <div className="wx">
        <Bar title="莉娜" onBack={() => setView('list')} onClose={onBack} />
        <div className="wx__body">
          <Chat lines={LINA_CHAT} />
          {sent ? (
            <div className="wx__card">
              <div className="wx__card-thumb" />
              <div className="wx__card-main">
                <p className="wx__card-title">
                  {String(flags['phish.link'] ?? '好物推荐，点开看看')}
                </p>
                <p className="wx__card-meta">网页链接 · {String(flags['phish.code'] ?? 'YL-000000')}</p>
              </div>
            </div>
          ) : null}
          {wrong ? <div className="wx__msg is-other">这是什么玩意儿？我没兴趣。</div> : null}
          {ok ? <div className="wx__msg is-other">行，我看看。</div> : null}
        </div>
        {!sent && clipboard ? (
          <div className="wx__bar">
            <span className="wx__clip">{clipboard}</span>
            <button className="wx__paste" type="button" onClick={paste}>
              粘贴
            </button>
          </div>
        ) : null}
      </div>
    )
  }

  if (view === 'zhou' || view === 'group') {
    const lines = view === 'zhou' ? ZHOU_CHAT : BOARD_GROUP
    return (
      <div className="wx">
        <Bar
          title={view === 'zhou' ? '老周' : '我们桌游群'}
          onBack={() => setView('list')}
          onClose={onBack}
        />
        <div className="wx__body">
          <Chat lines={lines} />
        </div>
      </div>
    )
  }

  return (
    <div className="wx">
      <Bar title="微信" onBack={onBack} onClose={onBack} />
      <div className="wx__body">
        <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('lina') }}>
          <span className="wx__avatar">娜</span>
          <span className="wx__row-main">
            <span className="wx__row-name">莉娜</span>
            <span className="wx__row-last">周末那局还开吗？</span>
          </span>
        </button>
        <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('group') }}>
          <span className="wx__avatar is-group">群</span>
          <span className="wx__row-main">
            <span className="wx__row-name">我们桌游群</span>
            <span className="wx__row-last">莉娜：又是你开局就疯</span>
          </span>
        </button>
        <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('zhou') }}>
          <span className="wx__avatar">周</span>
          <span className="wx__row-main">
            <span className="wx__row-name">老周</span>
            <span className="wx__row-last">你那边的活儿什么时候结？</span>
          </span>
        </button>
        <button
          className="wx__row"
          type="button"
          onClick={() => {
            playSe('open')
            setView('moments')
            if (useGame.getState().flags['read.lina.moments'] !== true) {
              useGame.getState().setFlag('read.lina.moments', true)
            }
          }}
        >
          <span className="wx__avatar is-moment">圈</span>
          <span className="wx__row-main">
            <span className="wx__row-name">朋友圈</span>
            <span className="wx__row-last">莉娜：新到的，终于凑齐一套</span>
          </span>
        </button>
      </div>
    </div>
  )
}

function Bar({ title, onBack, onClose }: { title: string; onBack: () => void; onClose: () => void }) {
  return (
    <div className="appwin__bar">
      <button className="appwin__back" type="button" onClick={onBack} aria-label="返回">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <span className="appwin__title">{title}</span>
      <button className="wx__close" type="button" onClick={onClose}>
        关闭
      </button>
    </div>
  )
}

function Chat({ lines }: { lines: WxLine[] }) {
  return (
    <>
      {lines.map((l, i) =>
        l.who === 'sys' ? (
          <p key={i} className="wx__sys">
            {l.text}
          </p>
        ) : (
          <div key={i} className={l.who === 'me' ? 'wx__msg is-me' : 'wx__msg is-other'}>
            {l.text}
          </div>
        ),
      )}
    </>
  )
}
