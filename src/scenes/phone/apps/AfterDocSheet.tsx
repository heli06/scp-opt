import type { AfterDoc, DocBlock } from '../../../data/after'

/** 把 ██ 涂黑段渲染成档案条；其余文字保持原样 */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(█+)/g)
  return (
    <>
      {parts.map((part, i) =>
        part && /^█+$/.test(part) ? (
          <span key={i} className="doc-redact">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

function Block({ block }: { block: DocBlock }) {
  switch (block.t) {
    case 'meta':
      return (
        <div className="doc-meta">
          {block.rows.map((row) => (
            <div className="doc-meta__row" key={row.k}>
              <span className="doc-meta__k">{row.k}</span>
              <span className="doc-meta__v">{row.v}</span>
            </div>
          ))}
        </div>
      )
    case 'p':
      return (
        <p className="doc-p">
          <Rich text={block.text} />
        </p>
      )
    case 'section':
      return (
        <section className={block.appendix ? 'doc-sec is-app' : 'doc-sec'}>
          <div className="doc-sec__head">
            {block.tag ? <span className="doc-sec__tag">{block.tag}</span> : null}
            <h3 className="doc-sec__title">{block.title}</h3>
          </div>
          {block.en ? <p className="doc-sec__en">{block.en}</p> : null}
          {block.paragraphs.map((paragraph, i) => (
            <p className="doc-p" key={i}>
              <Rich text={paragraph} />
            </p>
          ))}
        </section>
      )
    case 'quote':
      return (
        <blockquote className="doc-quote">
          {block.paragraphs.map((paragraph, i) => (
            <p key={i}>
              <Rich text={paragraph} />
            </p>
          ))}
          {block.by ? (
            <cite>
              <Rich text={block.by} />
            </cite>
          ) : null}
        </blockquote>
      )
    case 'sign':
      return (
        <div className="doc-sign">
          {block.lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )
    case 'rule':
      return <hr className="doc-rule" />
    default:
      return null
  }
}

export function AfterDocSheet({ doc, onClose }: { doc: AfterDoc; onClose: () => void }) {
  const isScp = doc.kind === 'scp'

  return (
    <div className="doc-modal" onClick={onClose}>
      <div className="doc-card" onClick={(e) => e.stopPropagation()}>
        <div className="doc-bar">
          <span className="doc-bar__brand">SCP FOUNDATION</span>
          <span className="doc-bar__tag">{isScp ? '档案' : '站点通报'}</span>
          <span className="doc-bar__lv">LEVEL 2</span>
          <button className="doc-bar__x" type="button" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        <div className="doc-scroll">
          <header className={isScp ? 'doc-head' : 'doc-head doc-head--notice'}>
            <div className="doc-head__top">
              <span className="doc-head__label">
                {isScp ? '项目编号 / ITEM #' : `${doc.from} · 全员通报`}
              </span>
              {isScp && doc.objectClass ? <span className="doc-head__class">{doc.objectClass}</span> : null}
            </div>
            <h2 className={isScp ? 'doc-head__item' : 'doc-head__item doc-head__item--notice'}>{doc.term}</h2>
            <p className="doc-head__meta">{isScp ? `${doc.from} · ${doc.time}` : doc.time}</p>
          </header>

          {doc.blocks.map((block, i) => (
            <Block block={block} key={i} />
          ))}

          <div className="doc-foot">{isScp ? '— 档案结束 —' : '— 通报结束 —'}</div>
        </div>
      </div>
    </div>
  )
}
