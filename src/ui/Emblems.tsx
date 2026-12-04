/** 普通构建：原始的三箭头组织徽记（启动页 / 标题页 / 安装动画 / 应用图标） */

function FoundationMark() {
  return (
    <>
      <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" strokeWidth="4" />
      {[0, 120, 240].map((deg) => (
        <path
          key={deg}
          d="M50 6 L58 30 L42 30 Z"
          fill="currentColor"
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
    </>
  )
}

export function BootEmblem() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <FoundationMark />
    </svg>
  )
}

export function TitleEmblem() {
  return (
    <svg viewBox="0 0 100 100">
      <FoundationMark />
    </svg>
  )
}

export function TerminalEmblem() {
  return (
    <svg className="term__mark" viewBox="0 0 100 100" aria-hidden>
      <FoundationMark />
    </svg>
  )
}

export function LinkEmblem() {
  const arrows = [0, 120, 240].map((deg) => (
    <g key={deg} transform={`rotate(${deg} 24 24)`}>
      <path d="M24 17.5V8.5" />
      <path d="M20.4 12L24 8.4 27.6 12" />
    </g>
  ))
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="24" cy="24" r="5.2" />
      {arrows}
    </svg>
  )
}
