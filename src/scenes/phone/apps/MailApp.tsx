import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { scale } from '../../../core/speed'
import { INBOX, type Mail } from '../../../data/mails'
import { MCD_MAIL } from '../../../data/mails-mcd'
import { useGame } from '../../../core/store'
import { SCRIPT } from '../../../core/script'

interface MailAppProps {
  onBack: () => void
  /** 附件下载完成，进入安装流程 */
  onDownload: () => void
  /** 正文正在被擦除 */
  wiping: boolean
  /** 已销毁，再次打开只剩空壳 */
  destroyed: boolean
}

export function MailApp({ onBack, onDownload, wiping, destroyed }: MailAppProps) {
  const flags = useGame((s) => s.flags)
  const choice = useGame((s) => s.choice)
  const cursor = useGame((s) => s.cursor)
  const base = destroyed ? INBOX.filter((m) => m.id !== 'assignment') : INBOX
  const inbox = flags['mail.mcd'] === true ? [MCD_MAIL, ...base] : base
  const step = SCRIPT[cursor]
  const opts = step?.t === 'choice' ? choice : null
  // 只有「邮件里的选项」（没有 thread）才贴在邮件下面；通讯里的选项不该串到这里
  const mailChoice = step?.t === 'choice' && !step.thread ? opts : null
  const [openId, setOpenId] = useState<string | null>(() => {
    if (!import.meta.env.DEV) return null
    const id = new URLSearchParams(window.location.search).get('mail')
    return id && inbox.some((m) => m.id === id) ? id : null
  })
  const open = openId ? inbox.find((m) => m.id === openId) : undefined
  const unread = inbox.filter((m) => m.unread).length

  return (
    <div className="mailapp">
      <div className="appwin__bar">
        <button className="appwin__back" type="button" onClick={open ? () => setOpenId(null) : onBack} aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="appwin__title">{open ? '邮件' : '收件箱'}</span>
        <span className="appwin__spacer" />
        {!open && unread > 0 ? <span className="mailapp__count">{unread} 封未读</span> : null}
      </div>

      {open ? (
        <>
          <MailDetail mail={open} wiping={wiping} destroyed={destroyed} onDownload={onDownload} />
          {open.id === 'mcd' && mailChoice ? (
            <div className="link-choice">
              <div className="link-choice__row">
                {mailChoice.options.map((o, i) => (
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
          ) : null}
        </>
      ) : (
        <div className="mailapp__list">
          {inbox.map((mail) => (
            <button
              key={mail.id}
              className="mailitem"
              type="button"
              onClick={() => {
                playSe('click')
                setOpenId(mail.id)
                if (mail.id === 'mcd') useGame.getState().setFlag('mail.read.mcd', true)
              }}
            >
              <span className={mail.unread ? 'mailitem__dot is-on' : 'mailitem__dot'} />
              <span className="mailitem__main">
                <span className="mailitem__row">
                  <span className="mailitem__from">{mail.from}</span>
                  <span className="mailitem__time">{mail.time}</span>
                </span>
                <span className="mailitem__subject">{mail.subject}</span>
                <span className="mailitem__preview">{mail.preview}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function MailDetail({
  mail,
  wiping,
  destroyed,
  onDownload,
}: {
  mail: Mail
  wiping: boolean
  destroyed: boolean
  onDownload: () => void
}) {
  // 只有作业邮件会经历擦除/销毁；别把这条状态套到收件箱里其它邮件上
  const gone = mail.id === 'assignment' && (destroyed || wiping)
  const [progress, setProgress] = useState<number | null>(null)

  // 擦除动画只是视觉，真正的移除由计时器保证
  const [cleared, setCleared] = useState(false)
  useEffect(() => {
    if (!wiping) return
    const t = window.setTimeout(() => setCleared(true), scale(950))
    return () => window.clearTimeout(t)
  }, [wiping])

  // 下载进度：走到 100% 后只触发一次安装，重渲染不再重复触发
  const fired = useRef(false)
  useEffect(() => {
    if (progress === null || fired.current) return
    if (progress >= 100) {
      fired.current = true
      onDownload()
      return
    }
    const t = window.setTimeout(() => {
      setProgress((p) => Math.min(100, (p ?? 0) + 3 + Math.random() * 8))
    }, scale(80))
    return () => window.clearTimeout(t)
  }, [progress, onDownload])

  return (
    <div className="maildetail">
      <div className="maildetail__scroll">
        <h2 className="maildetail__subject">{mail.subject}</h2>

        <div className="maildetail__from">
          <span className="maildetail__avatar">{(mail.from[0] ?? '?').trim()}</span>
          <span className="maildetail__meta">
            <span className="maildetail__name">{mail.from}</span>
            <span className="maildetail__addr">{mail.address}</span>
          </span>
          <span className="maildetail__time">{mail.time}</span>
        </div>

        {wiping && !cleared && mail.id === 'assignment' ? (
          <div className="maildetail__body is-wiping">
            {(mail.body ?? []).map((p, i) => (
              <p key={i} style={{ animationDelay: `${i * 70}ms` }}>
                {p}
              </p>
            ))}
          </div>
        ) : null}

        {!gone ? (
        <>
        <div className="maildetail__body">
          {(mail.body ?? []).map((p, i) => (
            <p key={i} className={mail.bold?.includes(i) ? 'is-bold' : undefined}>{p}</p>
          ))}
            </div>

            {mail.attachments?.length ? (
              <div className="attach">
                <span className="attach__icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M12 16V4m0 12l-4-4m4 4l4-4M4 18v2h16v-2" />
                  </svg>
                </span>
                <span className="attach__meta">
                  <span className="attach__name">{mail.attachments[0].name}</span>
                  <span className="attach__size">
                    {progress === null ? mail.attachments[0].size : '正在下载'}
                  </span>
                </span>
                {progress === null ? (
                  <button className="attach__btn" type="button" onClick={() => setProgress(0)}>
                    下载
                  </button>
                ) : (
                  <span className="attach__pct">{Math.round(progress)}%</span>
                )}
                {progress !== null ? (
                  <span className="attach__fill" style={{ width: `${progress}%` }} />
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
