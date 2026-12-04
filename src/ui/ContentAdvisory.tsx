function WarningList() {
  return (
    <ul className="title__warning-list">
      <li>异常与恐怖描写</li>
      <li>角色死亡</li>
      <li>模因污染与心理暗示</li>
      <li>光敏性癫痫警惕：包含闪烁画面，对闪烁敏感的玩家请谨慎游玩</li>
    </ul>
  )
}

/** 普通构建：标题页「内容提示」的原版内容 */
export function ContentAdvisory() {
  return (
    <>
      <p className="title__card-text">本作包含：</p>
      <WarningList />
      <p className="title__card-note">可在设置中关闭 BGM / 音效；如果感到不适，请停止游玩。</p>
    </>
  )
}

/** 普通构建：新建确认弹窗里的警告摘要 */
export function NewGameAdvisory() {
  return (
    <>
      <p className="title__card-text">本作包含：</p>
      <WarningList />
      <p className="title__card-note">可随时在设置中关闭 BGM / 音效。</p>
    </>
  )
}
