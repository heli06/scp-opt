import { useState } from 'react'
import { playSe } from '../core/audio'
import qrImg from '../assets/赞赏码.jpg'

/** Netlify / Vercel 构建时才会用到这一份，赞赏码也只在这里 import */
export const hasContact = true

const QQ_GROUP = '1109840140'

export function ContactContent() {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    playSe('click')
    try {
      await navigator.clipboard.writeText(QQ_GROUP)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <p className="title__card-text">遇到问题、想交流，欢迎加入 QQ 群；如果喜欢本作，也可以扫码支持作者。</p>
      <div className="title__contact">
        <div className="title__contact-group">
          <p className="title__contact-label">QQ 交流群</p>
          <p className="title__contact-number">{QQ_GROUP}</p>
          <button type="button" className="title__copy" onClick={copy}>
            {copied ? '已复制' : '复制群号'}
          </button>
        </div>
        <figure className="title__contact-qr">
          <img src={qrImg} alt="赞赏码" />
          <figcaption>扫码赞赏</figcaption>
        </figure>
      </div>
    </>
  )
}
