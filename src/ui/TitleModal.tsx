import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'

export function TitleModal({
  kicker,
  title,
  danger,
  wide,
  onClose,
  children,
}: {
  kicker: string
  title: string
  danger?: boolean
  wide?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const cardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const first = card.querySelector<HTMLElement>('.title__btn.is-primary') ?? card.querySelector<HTMLElement>('button')
    first?.focus()
  }, [])

  // Tab 只在弹窗里转，别跑到后面的菜单上
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return
    const nodes = [...(cardRef.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? [])].filter(
      (n) => !n.hasAttribute('disabled'),
    )
    if (!nodes.length) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      className="title__modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="title-modal-title"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        className={(danger ? 'title__card is-danger' : 'title__card') + (wide ? ' is-wide' : '')}
        onKeyDown={onKeyDown}
      >
        <p className="title__card-kicker">{kicker}</p>
        <h2 className="title__card-h" id="title-modal-title">
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}
