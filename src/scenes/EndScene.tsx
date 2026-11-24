import { useGame } from '../core/store'

export function EndScene() {
  const ending = useGame((s) => s.ending)
  const restart = useGame((s) => s.restart)
  const flags = useGame((s) => s.flags)
  const bad = ending?.bad === true

  // 坏结局退回「定性那一刻」；位置从剧本里找，不依赖玩家当时怎么走到那一步
  const retry = () => {
    const at = useGame.getState().markOf('verdict')
    // 合并模式：保住审讯记录，只重答定性之后的判断
    if (at >= 0) useGame.getState().jump(at, flags, 'merge')
    else restart()
  }

  if (bad) {
    return (
      <div className="end end--bad">
        <div className="end__wipe">
          <p className="end__mono">记忆清除程序 · 已启动</p>
          <p className="end__sub">{(ending?.lines ?? []).join(' ')}</p>
        </div>
        <button className="end__btn end__btn--bad" type="button" onClick={retry}>
          回到定性那一刻
        </button>
      </div>
    )
  }

  return (
    <div className="end">
      <h1 className="end__title">{ending?.title ?? '演示结束'}</h1>
      <div className="end__lines">
        {(ending?.lines ?? []).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <button className="end__btn" type="button" onClick={restart}>
        重新开始
      </button>
    </div>
  )
}
