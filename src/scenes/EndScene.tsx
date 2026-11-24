import { useGame } from '../core/store'

export function EndScene() {
  const ending = useGame((s) => s.ending)
  const restart = useGame((s) => s.restart)
  const flags = useGame((s) => s.flags)
  const bad = ending?.bad === true

  // 坏结局退回「定性那一刻」；没有记录就退回本章开头
  const retry = () => {
    const at = Number(flags['mark.verdict'])
    // 合并模式：保住玩家前面选过的记录
    if (Number.isFinite(at) && at > 0) useGame.getState().jump(at, flags, 'merge')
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
          回到那一刻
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
