import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { chatPause } from '../../../core/speed'
import { SCRIPT } from '../../../core/script'
import { useGame, type ChatLine } from '../../../core/store'
import { seenKey, seenOf } from '../../../core/unread'
import { ChatInput } from './ChatInput'
import { MemeCanvas } from './MemeCanvas'
import { GROUP_NAME, LINA_CHAT, TEAM_SEED, TUTU_CHAT, WX_NAMES, groupView, isWechatThread, type WxLine } from '../../../data/wechat'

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

/** 剧本里的会话记录转成微信气泡：自己说的话靠右，其余靠左 */
function scriptLines(list: ChatLine[] | undefined): WxLine[] {
  return (list ?? []).map((l) => {
    const meme = /^［模因图 #([12])］$/.exec(l.text)
    const phish = l.text === '［钓鱼链接］'
    return {
      who: l.who === 'me' ? 'me' : l.who === 'sys' ? 'sys' : l.who === 'recall' ? 'recall' : 'other',
      name: WX_NAMES[l.who] || l.who,
      text: meme || phish ? '' : l.file ? '' : l.text,
      time: l.at,
      meme: meme ? Number(meme[1]) : undefined,
      phish,
      file: l.file,
      fail: l.fail,
    }
  })
}

function avatarOf(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return { text: name.slice(-1), background: `hsl(${h} 38% 34%)` }
}

/** 群聊行预览：最后一条，自己发的不带名字 */
function previewOf(lines: WxLine[]): string {
  const last = lines[lines.length - 1]
  if (!last) return ''
  if (last.sticker) return last.who === 'me' ? '你：[表情]' : `${last.name ?? ''}：[表情]`
  if (last.who === 'me') return last.text
  return last.name ? `${last.name}：${last.text}` : last.text
}

/** 李原自己的微信 */
export function WeChatApp({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const clipboard = useGame((s) => s.clipboard)
  const logs = useGame((s) => s.logs)
  const cursor = useGame((s) => s.cursor)
  const choice = useGame((s) => s.choice)
  const bodyRef = useRef<HTMLDivElement>(null)
  const wantChoice = SCRIPT[cursor]?.t === 'choice' ? choice : null
  const [tab, setTab] = useState<Tab>('chat')
  const [view, setView] = useState<'list' | 'lina' | 'group' | 'team' | 'tutu'>(() => {
    // 点横幅进来直接进会话；剧本指了会话也直接进去；否则停在通讯列表
    const st = useGame.getState()
    if (isWechatThread(st.openReq)) return st.openReq
    const step = SCRIPT[st.cursor]
    if (step?.t === 'phone' && isWechatThread(step.thread)) return step.thread
    return 'list'
  })
  const [reveal, setReveal] = useState<{ batchId: string; count: number } | null>(null)

  // 剧本落到某个微信会话（日后谈最后的自由探索）：只在切到那一步时领一次，
  // 之后玩家自己点别的会话不会被强行拉回来
  const storyStep = SCRIPT[cursor]
  const phoneThread = storyStep?.t === 'phone' && isWechatThread(storyStep.thread) ? storyStep.thread : null
  const forcedPhoneThread = useRef<string | null>(null)
  useEffect(() => {
    if (!phoneThread || forcedPhoneThread.current === phoneThread) return
    forcedPhoneThread.current = phoneThread
    setTab('chat')
    setView(phoneThread)
  }, [phoneThread])

  const linaAll = [...LINA_CHAT, ...scriptLines(logs.lina)]
  const teamAll = [...TEAM_SEED, ...scriptLines(logs.team)]
  const tutuAll = [...TUTU_CHAT, ...scriptLines(logs.tutu)]
  const hasTeam = flags['wx.team'] === true
  const lastOf = (ls: WxLine[]) => ls[ls.length - 1]?.text ?? ''

  const group = groupView(flags)
  const groupBlock = reveal ? group.blocks[reveal.batchId] : null
  // 追问还没露出来的部分先藏起来，露出来的部分照常按时间条排版
  const groupLines =
    reveal && groupBlock
      ? group.lines.filter((_, i) => i < groupBlock.start + reveal.count || i >= groupBlock.start + groupBlock.count)
      : group.lines
  const groupUnread = seenOf(flags, 'wx.group') < group.lines.length

  // 从横幅/大肥鱼进来：直接打开对应会话；从桌面点微信进来则停在通讯列表
  const openReq = useGame((s) => s.openReq)
  useEffect(() => {
    if (!isWechatThread(openReq)) return
    setTab('chat')
    setView(openReq)
    useGame.getState().setOpenReq(null)
  }, [openReq])

  // 正在看哪个微信会话：通知条不要为当前会话再弹
  useEffect(() => {
    const setViewThread = useGame.getState().setViewThread
    const id = tab === 'chat' && (view === 'lina' || view === 'team' || view === 'tutu') ? view : null
    setViewThread(id)
    return () => setViewThread(null)
  }, [tab, view])

  const step = SCRIPT[cursor]

  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logs, view, choice, groupLines.length])

  // 群聊追问逐条露出：和私聊共用 chatPause，按字数 / 文字速度 / ?fast 控制
  const revealBatch = reveal?.batchId ?? null
  const revealCount = reveal?.count ?? 0
  const revealBlock = reveal ? group.blocks[reveal.batchId] : null
  const revealTotal = revealBlock?.count ?? 0
  // 第一条按即将出现的那条字数等，之后按刚显示的那条字数等
  const revealLine = revealBlock
    ? group.lines[revealBlock.start + Math.max(0, revealCount - 1)]
    : null
  const revealWaitText = revealLine?.text ?? ''
  useEffect(() => {
    if (!revealBatch || revealCount >= revealTotal) return
    const t = window.setTimeout(() => {
      setReveal((r) =>
        r && r.batchId === revealBatch ? { ...r, count: Math.min(r.count + 1, revealTotal) } : r,
      )
    }, chatPause(revealWaitText))
    return () => window.clearTimeout(t)
  }, [revealBatch, revealCount, revealTotal, revealWaitText])

  useEffect(() => {
    if (view !== 'group') setReveal(null)
  }, [view])

  // 打开群聊时把当前已经露出的行记为已读；中途离开时剩下的追问会重新显示红点
  useEffect(() => {
    if (view !== 'group') return
    if (seenOf(flags, 'wx.group') >= groupLines.length) return
    useGame.getState().setFlag(seenKey('wx.group'), groupLines.length)
  }, [view, groupLines.length, flags])

  // 莉娜 / 兔兔 / 临时行动组：打开会话就把当前历史记为已读
  useEffect(() => {
    if (view !== 'lina' && view !== 'team' && view !== 'tutu') return
    const total =
      view === 'lina'
        ? LINA_CHAT.length + (logs.lina?.length ?? 0)
        : view === 'team'
          ? TEAM_SEED.length + (logs.team?.length ?? 0)
          : TUTU_CHAT.length + (logs.tutu?.length ?? 0)
    if (seenOf(flags, `wx.${view}`) >= total) return
    useGame.getState().setFlag(seenKey(`wx.${view}`), total)
  }, [view, logs, flags])

  const sent = flags['phish.sent'] === true
  const wrong = flags['phish.wrong'] === true
  // 钓鱼卡片发过以后，粘贴栏仍然要能给模因图用
  const canPaste = clipboard !== null && (clipboard.startsWith('MEME-') || !sent)

  const opts = wantChoice && step?.t === 'choice' && step.thread === view ? wantChoice : null
  const choiceBar = opts ? (
    <div className="link-choice">
      <div className="link-choice__row">
        {opts.options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            data-test="choice"
            className="link-choice__btn"
            onClick={() => {
              playSe('click')
              useGame.getState().choose(i)
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  ) : null

  const paste = () => {
    playSe('click')
    const st = useGame.getState()
    const clip = String(st.clipboard ?? '')
    if (clip.startsWith('MEME-')) {
      const which = clip === 'MEME-1' ? 'weak' : 'strong'
      st.setFlag(`meme.${which}.sent.ok`, true)
      st.setClipboard(null)
      return
    }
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

  if (view === 'lina') {
    return (
      <div className="wx">
        {header('莉娜', () => setView('list'))}
        <div className="wx__body" ref={bodyRef}>
          <Chat lines={linaAll} self="me" />
          {wrong ? <div className="wx__msg is-other">这是什么玩意儿？我没兴趣。</div> : null}
        </div>
        {opts?.prompt ? <p className="wx__aside">{opts.prompt}</p> : null}
        {canPaste ? (
          <div className="wx__bar">
            <span className="wx__clip">{clipboard?.startsWith('MEME-') ? '模因图' : clipboard}</span>
            <button className="wx__paste" type="button" onClick={paste}>
              粘贴
            </button>
          </div>
        ) : null}
        {choiceBar}
        <ChatInput cls="wx__input" />
      </div>
    )
  }

  if (view === 'group' || view === 'team' || view === 'tutu') {
    const isGroup = view === 'group'
    const title = isGroup ? GROUP_NAME : view === 'team' ? '临时行动组' : '兔兔'
    const lines = isGroup ? groupLines : view === 'team' ? teamAll : tutuAll
    const groupReply = isGroup ? group.canReply : null
    return (
      <div className="wx">
        {header(title, () => setView('list'))}
        <div className="wx__body" ref={bodyRef}>
          <Chat lines={lines} self="me" />
        </div>
        {opts?.prompt ? <p className="wx__aside">{opts.prompt}</p> : null}
        {groupReply ? (
          <div className="link-choice">
            <div className="link-choice__row">
              <button
                type="button"
                data-test="group-reply"
                className="link-choice__btn"
                onClick={() => {
                  playSe('click')
                  const batchId = groupReply.batchId
                  setReveal({ batchId, count: 0 })
                  useGame.getState().setFlag(`group.pick.${batchId}`, 0)
                }}
              >
                {groupReply.reply.label}
              </button>
            </div>
          </div>
        ) : null}
        {choiceBar}
        <ChatInput cls="wx__input" />
      </div>
    )
  }

  return (
    <div className="wx">
      {header(tab === 'chat' ? '微信' : tab === 'contacts' ? '通讯录' : tab === 'find' ? '发现' : '我', onBack)}

      {tab === 'chat' ? (
        <div className="wx__body">
          {[
            { id: 'lina', name: '莉娜', last: lastOf(linaAll), group: false },
            { id: 'tutu', name: '兔兔', last: lastOf(tutuAll), group: false },
            ...(hasTeam ? [{ id: 'team', name: '临时行动组', last: lastOf(teamAll), group: true }] : []),
            { id: 'group', name: GROUP_NAME, last: previewOf(group.lines), group: true },
          ].map((r) => (
            <button
              key={r.id}
              className="wx__row"
              type="button"
              onClick={() => {
                playSe('open')
                setView(r.id as 'lina' | 'team' | 'group' | 'tutu')
              }}
            >
              <span className="link-thread__avatar" style={r.group ? { background: '#3a3040' } : (avatarOf(r.name) as never)}>
                {r.group ? '群' : avatarOf(r.name).text}
              </span>
              <span className="wx__row-main">
                <span className="wx__row-name">{r.name}</span>
                <span className="wx__row-last">{r.last}</span>
              </span>
              {r.id === 'group' && groupUnread ? <span className="wx__row-dot" title="未读" /> : null}
            </button>
          ))}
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
          <div className="wx__row is-static">
            <span className="link-thread__avatar" style={{ background: '#2f3a2a' }}>
              圈
            </span>
            <span className="wx__row-main">
              <span className="wx__row-name">朋友圈</span>
              <span className="wx__row-last">暂无更新</span>
            </span>
          </div>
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
  const flags = useGame((s) => s.flags)
  const cursor = useGame((s) => s.cursor)
  const step = SCRIPT[cursor]
  // 文件卡片后面紧跟技能安装时，一次点击就装：不再先「查看」再「安装」
  const installNext = (() => {
    if (step?.t !== 'file') return false
    for (let i = cursor + 1; i < SCRIPT.length; i++) {
      const s = SCRIPT[i]
      if (!s) return false
      if (s.t === 'setFlag' || s.t === 'mark' || s.t === 'jump' || s.t === 'label' || s.t === 'openWall' || s.t === 'recall') continue
      return s.t === 'install' && (s.kind ?? 'pet') === 'skill' && flags['skill.installed'] !== true
    }
    return false
  })()
  // 技能包：卡片上直接给「安装」，由玩家自己点
  const canInstall =
    installNext ||
    (step?.t === 'install' && (step.kind ?? 'pet') === 'skill' && flags['skill.installed'] !== true)
  const runInstall = () => {
    const st = useGame.getState()
    if (installNext) st.advance()
    st.startInstall()
  }
  // 文件消息本身也要点一下才继续（和 SCP-Link 的文件卡片一致）
  const isFileStep = step?.t === 'file'
  return (
    <>
      {lines.map((l, i) => (
        <div key={i}>
          {needDivider(lines[i - 1], l) ? <p className="wx__time">{splitTime(l.time)?.day} {l.time?.match(/\d{1,2}:\d{2}/)?.[0] ?? ''}</p> : null}
          {l.phish ? (
            <div className="wx__line is-me">
              <div className="wx__card">
                <div className="wx__card-thumb" />
                <div className="wx__card-main">
                  <p className="wx__card-title">{String(flags['phish.link'] ?? '好物推荐，点开看看')}</p>
                  <p className="wx__card-meta">网页链接 · {String(flags['phish.code'] ?? 'YL-000000')}</p>
                </div>
              </div>
            </div>
          ) : l.meme ? (
            <div className="wx__line is-me">
              <MemeCanvas variant={l.meme === 1 ? 'weak' : 'strong'} />
            </div>
          ) : l.file ? (
            <div className="wx__line">
              {l.name ? (
                <span className="link-thread__avatar wx__line-avatar" style={avatarOf(l.name) as never}>
                  {avatarOf(l.name).text}
                </span>
              ) : null}
              <div className="wx__msg-col">
                {l.name ? <span className="wx__line-name">{l.name}</span> : null}
                <div
                  className={isFileStep ? 'wx__file is-tap' : 'wx__file'}
                  data-test="wx-file"
                  onClick={
                    isFileStep
                      ? () => {
                          playSe(installNext ? 'open' : 'click')
                          if (installNext) runInstall()
                          else useGame.getState().advance()
                        }
                      : undefined
                  }
                >
                  <span className="wx__file-ico">PKG</span>
                  <span className="wx__file-main">
                    <b>{l.file.name}</b>
                    <i>
                      {l.file.size}
                      {l.file.tag ? ` · ${l.file.tag}` : ''}
                    </i>
                  </span>
                  {canInstall ? (
                    <button
                      type="button"
                      className="wx__file-btn"
                      data-test="skill-install"
                      onClick={(e) => {
                        e.stopPropagation()
                        playSe('open')
                        runInstall()
                      }}
                    >
                      安装
                    </button>
                  ) : isFileStep ? (
                    <span className="wx__file-go">查看</span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : l.sticker ? (
            <div className={l.who === self ? 'wx__line is-me' : 'wx__line'}>
              {l.who !== self && l.name ? (
                <span className="link-thread__avatar wx__line-avatar" style={avatarOf(l.name) as never}>
                  {avatarOf(l.name).text}
                </span>
              ) : null}
              <div className="wx__msg-col">
                {l.who !== self && l.name ? <span className="wx__line-name">{l.name}</span> : null}
                <div className="wx__sticker">{l.text}</div>
              </div>
            </div>
          ) : l.who === 'sys' ? (
            <p className="wx__sys">{l.text}</p>
          ) : l.who === 'recall' ? (
            <p className="wx__recall">{l.text}</p>
          ) : (
            <div className={l.who === self ? 'wx__line is-me' : 'wx__line'}>
              {l.who !== self && l.name ? (
                <span className="link-thread__avatar wx__line-avatar" style={avatarOf(l.name) as never}>
                  {avatarOf(l.name).text}
                </span>
              ) : null}
              <div className="wx__msg-col">
                {l.who !== self && l.name ? <span className="wx__line-name">{l.name}</span> : null}
                <div className="wx__sendrow">
                  {l.fail ? <span className="wx__fail-dot">!</span> : null}
                  <div className={l.who === self ? 'wx__msg is-me' : 'wx__msg is-other'}>{l.text}</div>
                </div>
                {l.fail ? <span className="wx__fail">发送失败</span> : null}
              </div>
            </div>
          )}
        </div>
      ))}
    </>
  )
}
