import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'
import { CRAWL_MAILS } from '../../../data/mails-mcd'

export const MAIL_TASK_CODE = 'T-20261127-01'

/** 任务详情里嵌的只读邮件区：爬虫抓取，读完全部才开推理 */
export function MailCrawl() {
  const flags = useGame((s) => s.flags)
  const [openId, setOpenId] = useState<string | null>(null)

  const mails = CRAWL_MAILS.filter((m) => !m.after || flags[m.after] === true)
  const base = CRAWL_MAILS.filter((m) => !m.after)
  const readBase = base.filter((m) => flags[`read.mail.${m.id}`] === true).length
  const open = mails.find((m) => m.id === openId) ?? null

  useEffect(() => {
    if (readBase === base.length && flags['read.mail.all'] !== true) {
      useGame.getState().setFlag('read.mail.all', true)
    }
  }, [readBase, base.length, flags])

  // 推理完会多一封「PRO 版邀请」：冒出来时要让人注意到，不能静悄悄插进列表
  const [fresh, setFresh] = useState<string | null>(null)
  const prevCount = useRef(mails.length)
  useEffect(() => {
    if (mails.length > prevCount.current) {
      setFresh(mails[mails.length - 1].id)
      playSe('notice')
      const t = window.setTimeout(() => setFresh(null), 6000)
      prevCount.current = mails.length
      return () => window.clearTimeout(t)
    }
    prevCount.current = mails.length
    return undefined
  }, [mails.length])

  const openMail = (id: string) => {
    playSe('open')
    setOpenId(id)
    const st = useGame.getState()
    st.setFlag(`read.mail.${id}`, true)
    if (id === 'pro') st.setFlag('mail.pro.read', true)
  }

  return (
    <section className="report__sec mailcrawl">
      <h4>
        邮件记录 · 爬虫抓取
        <span className="mailcrawl__count">已读 {readBase}/{base.length}</span>
      </h4>

      {open ? (
        <div className="mailcrawl__detail">
          <button type="button" className="mailcrawl__back" onClick={() => setOpenId(null)}>
            ‹ 返回列表
          </button>
          <div className="mailcrawl__mail">
            <p className="mailcrawl__subj">{open.subject}</p>
            <div className="mailcrawl__heads">
              <p>
                <span>发件人</span>
                {open.from}
              </p>
              <p>
                <span>收件人</span>
                {open.to}
              </p>
              <p>
                <span>时间</span>
                {open.time}
              </p>
            </div>
            <div className="mailcrawl__content">
              {open.body.map((p, i) => (
                <p key={i} className="mailcrawl__body">
                  {open.mark && p.includes(open.mark) ? (
                    <>
                      {p.slice(0, p.indexOf(open.mark))}
                      <mark className="mailcrawl__mark">{open.mark}</mark>
                      {p.slice(p.indexOf(open.mark) + open.mark.length)}
                    </>
                  ) : (
                    p
                  )}
                </p>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mailcrawl__list">
          {fresh ? <p className="mailcrawl__flash">爬虫刚抓到一封新邮件</p> : null}
          {mails.map((m) => (
            <button
              key={m.id}
              type="button"
              data-test={`mail-${m.id}`}
              className={
                (flags[`read.mail.${m.id}`] === true ? 'mailcrawl__row is-read' : 'mailcrawl__row') +
                (m.id === fresh ? ' is-fresh' : '')
              }
              onClick={() => openMail(m.id)}
            >
              <span className="mailcrawl__row-top">
                <span className="mailcrawl__from">{m.from}</span>
                <span className="mailcrawl__row-right">
                  {m.id === fresh ? <span className="mailcrawl__new">新</span> : null}
                  <span className="mailcrawl__time">{m.time}</span>
                </span>
              </span>
              <span className="mailcrawl__row-subj">{m.subject}</span>
            </button>
          ))}
        </div>
      )}

      {flags['mail.pro.read'] === true ? (
        <div className="mailcrawl__alarm">
          <button
            type="button"
            data-test="mail-report"
            className="mailcrawl__report"
            disabled={flags['mail.report'] === true}
            onClick={() => {
              playSe('open')
              useGame.getState().setFlag('mail.report', true)
            }}
          >
            {flags['mail.report'] === true ? '已汇报' : '赶紧汇报给兔兔'}
          </button>
        </div>
      ) : null}
    </section>
  )
}
