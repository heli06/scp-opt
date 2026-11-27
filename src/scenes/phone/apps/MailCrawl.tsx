import { useEffect, useState } from 'react'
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
          <p className="mailcrawl__subj">{open.subject}</p>
          <p className="mailcrawl__meta">
            {open.from} → {open.to}
            <span>{open.time}</span>
          </p>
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
      ) : (
        <div className="mailcrawl__list">
          {mails.map((m) => (
            <button
              key={m.id}
              type="button"
              data-test={`mail-${m.id}`}
              className={flags[`read.mail.${m.id}`] === true ? 'mailcrawl__row is-read' : 'mailcrawl__row'}
              onClick={() => openMail(m.id)}
            >
              <span className="mailcrawl__row-top">
                <span className="mailcrawl__from">{m.from}</span>
                <span className="mailcrawl__time">{m.time}</span>
              </span>
              <span className="mailcrawl__row-subj">{m.subject}</span>
            </button>
          ))}
        </div>
      )}

      {flags['mail.pro.read'] === true ? (
        <div className="mailcrawl__alarm">
          <p>斯丹康普企业咨询有限公司……不就是基金会的伪装公司吗？</p>
          <p>这个异常渗透进基金会了吗？</p>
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
