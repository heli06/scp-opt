import { useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'
import { BOARD_GROUP, LINA_CHAT, LINA_MOMENTS, ZHOU_CHAT, type WxLine } from '../../../data/wechat'

type Tab = 'chat' | 'contacts' | 'find' | 'me'

/** 把 "昨天 21:04" / "10-02 20:11" 拆成 日 + 分钟，用来决定要不要插时间条 */
function splitTime(t?: string): { day: string; min: number } | null {
  if (!t) return null
  const m = t.match(/(\d{1,2}):(\d{2})/)
  if (!m) return null
  const day = t.replace(/\s*\d{1,2}:\d{2}\s*$/, '').trim() || '今天'
  return { day, min: Number(m[1]) * 60 + Number(m[2]) }
}

/** 相邻消息间隔超过 5 分钟、或跨天，才插一条时间 */
function needDivider(prev: WxLine | undefined, cur: WxLine): boolean {
  const a = splitTime(prev?.time)
  const b = splitTime(cur.time)
  if (!b) return false
  if (!a) return true
  if (a.day !== b.day) return true
  return b.min - a.min >= 5 || b.min < a.min
}

function avatarOf(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return { text: name.slice(-1), background: `hsl(${h} 38% 34%)` }
}

/** 李原自己的微信 */
export function WeChatApp({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const clipboard = useGame((s) => s.clipboard)
  const [tab, setTab] = useState<Tab>('chat')
  const [view, setView] = useState<'list' | 'lina' | 'zhou' | 'group' | 'moments'>('list')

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

  const header = (title: string, back: () => void) => (
    <div className="appwin__bar">
      <button className="appwin__back" type="button" onClick={back} aria-label="返回">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <span className="appwin__title">{title}</span>
      <button className="wx__close" type="button" onClick={onBack}>
        关闭
      </button>
    </div>
  )

  if (view === 'moments') {
    return (
      <div className="wx">
        {header('朋友圈', () => setView('list'))}
        <div className="wx__body">
          <div className="wx__cover" />
          {LINA_MOMENTS.map((m, i) => (
            <div key={i} className="wx__moment">
              <span className="link-thread__avatar" style={avatarOf('莉娜') as never}>
                {avatarOf('莉娜').text}
              </span>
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
        {header('莉娜', () => setView('list'))}
        <div className="wx__body">
          <Chat lines={LINA_CHAT} self="me" />
          {sent ? (
            <div className="wx__card">
              <div className="wx__card-thumb" />
              <div className="wx__card-main">
                <p className="wx__card-title">{String(flags['phish.link'] ?? '好物推荐，点开看看')}</p>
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
    return (
      <div className="wx">
        {header(view === 'zhou' ? '老周' : '我们桌游群', () => setView('list'))}
        <div className="wx__body">
          <Chat lines={view === 'zhou' ? ZHOU_CHAT : BOARD_GROUP} self="me" />
        </div>
      </div>
    )
  }

  return (
    <div className="wx">
      {header(tab === 'chat' ? '微信' : tab === 'contacts' ? '通讯录' : tab === 'find' ? '发现' : '我', onBack)}

      {tab === 'chat' ? (
        <div className="wx__body">
          <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('lina') }}>
            <span className="link-thread__avatar" style={avatarOf('莉娜') as never}>
              {avatarOf('莉娜').text}
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">莉娜</span>
              <span className="wx__row-last">周末那局还开吗？</span>
            </span>
          </button>
          <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('group') }}>
            <span className="link-thread__avatar" style={{ background: '#3a3040' }}>
              群
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">我们桌游群</span>
              <span className="wx__row-last">莉娜：又是你开局就疯</span>
            </span>
          </button>
          <button className="wx__row" type="button" onClick={() => { playSe('open'); setView('zhou') }}>
            <span className="link-thread__avatar" style={avatarOf('老周') as never}>
              {avatarOf('老周').text}
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">老周</span>
              <span className="wx__row-last">你那边的活儿什么时候结？</span>
            </span>
          </button>
        </div>
      ) : null}

      {tab === 'contacts' ? (
        <div className="wx__body">
          <p className="wx__group">我的好友</p>
          {[
            { n: '莉娜', d: '大学同学 · 音浪科技前端' },
            { n: '老周', d: '桌游搭子' },
            { n: '阿泽', d: '桌游群群主' },
          ].map((f) => (
            <div key={f.n} className="wx__row is-static">
              <span className="link-thread__avatar" style={avatarOf(f.n) as never}>
                {avatarOf(f.n).text}
              </span>
              <span className="wx__row-main">
                <span className="wx__row-name">{f.n}</span>
                <span className="wx__row-last">{f.d}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'find' ? (
        <div className="wx__body">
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
            <span className="link-thread__avatar" style={{ background: '#2f3a2a' }}>
              圈
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">朋友圈</span>
              <span className="wx__row-last">莉娜：新到的，终于凑齐一套</span>
            </span>
          </button>
          <div className="wx__row is-static">
            <span className="link-thread__avatar" style={{ background: '#2c3540' }}>
              扫
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">扫一扫</span>
            </span>
          </div>
        </div>
      ) : null}

      {tab === 'me' ? (
        <div className="wx__body">
          <div className="wx__me">
            <span className="link-thread__avatar" style={avatarOf('李原') as never}>
              原
            </span>
            <div className="wx__me-main">
              <p className="wx__me-name">李原</p>
              <p className="wx__me-id">微信号：liyuan_hz</p>
            </div>
          </div>
          {['服务', '收藏', '朋友圈', '设置'].map((x) => (
            <div key={x} className="wx__row is-static">
              <span className="wx__row-name">{x}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="wx__tabs">
        {(
          [
            ['chat', '微信'],
            ['contacts', '通讯录'],
            ['find', '发现'],
            ['me', '我'],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            className={tab === k ? 'wx__tab is-on' : 'wx__tab'}
            type="button"
            onClick={() => {
              playSe('click')
              setTab(k)
              setView('list')
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Chat({ lines, self }: { lines: WxLine[]; self: 'me' }) {
  return (
    <>
      {lines.map((l, i) => (
        <div key={i}>
          {needDivider(lines[i - 1], l) ? <p className="wx__time">{splitTime(l.time)?.day} {l.time?.match(/\d{1,2}:\d{2}/)?.[0] ?? ''}</p> : null}
          {l.who === 'sys' ? (
            <p className="wx__sys">{l.text}</p>
          ) : (
            <div className={l.who === self ? 'wx__line is-me' : 'wx__line'}>
              {l.who !== self && l.name ? (
                <span className="link-thread__avatar wx__line-avatar" style={avatarOf(l.name) as never}>
                  {avatarOf(l.name).text}
                </span>
              ) : null}
              <div className="wx__msg-col">
                {l.who !== self && l.name ? <span className="wx__line-name">{l.name}</span> : null}
                <div className={l.who === self ? 'wx__msg is-me' : 'wx__msg is-other'}>{l.text}</div>
              </div>
            </div>
          )}
        </div>
      ))}
    </>
  )
}
