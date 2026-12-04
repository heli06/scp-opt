/** 爱奇艺版中性守护徽记：圆环 + 盾形 + 守护标记，不使用任何现实组织标志 */
export function GuardEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" stroke="currentColor">
      <g opacity="0.35" strokeWidth="8">
        <circle cx="50" cy="50" r="39" />
        <path d="M50 18 L76 28 L73 58 Q68 78 50 88 Q32 78 27 58 L24 28 Z" strokeLinejoin="round" />
      </g>
      <circle cx="50" cy="50" r="39" strokeWidth="2.2" />
      <circle cx="50" cy="50" r="33" strokeWidth="1.2" strokeDasharray="3 6" opacity="0.6" />
      <path d="M50 18 L76 28 L73 58 Q68 78 50 88 Q32 78 27 58 L24 28 Z" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M36 50 Q50 36 64 50 M50 40 L50 68" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  )
}
