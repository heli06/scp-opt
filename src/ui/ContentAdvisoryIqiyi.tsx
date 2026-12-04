/** 爱奇艺构建：只保留中性提示，不打包原版警告文案 */
export function ContentAdvisory() {
  return (
    <>
      <p className="title__card-text">本作包含悬疑解谜、轻度紧张情节与闪烁效果。</p>
      <p className="title__card-note">如感到不适，请停止体验。</p>
    </>
  )
}

/** 爱奇艺构建：新建确认弹窗里的中性提示 */
export function NewGameAdvisory() {
  return <p className="title__card-text">本作包含悬疑解谜、轻度紧张情节与闪烁效果。</p>
}
