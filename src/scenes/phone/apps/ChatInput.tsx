/**
 * 聊天页底部的输入栏：纯装饰，不接输入法。
 * 真 App 里聊天窗口不会直接顶到屏幕底，这里补上这一条。
 */
export function ChatInput({ cls }: { cls: string }) {
  return (
    <div className={cls} aria-hidden="true">
      <span className={`${cls}-ico`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0014 0M12 18v3" />
        </svg>
      </span>
      <span className={`${cls}-field`}>发送消息…</span>
      <span className={`${cls}-ico`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5h.01M15 9.5h.01" />
        </svg>
      </span>
      <span className={`${cls}-plus`}>＋</span>
    </div>
  )
}
