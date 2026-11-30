import { useEffect } from 'react'
import { useGame } from '../core/store'
import { lmaMe, lmaScene } from '../lumimaker-audio'

export function EndScene() {
  const ending = useGame((s) => s.ending)
  const backToTitle = useGame((s) => s.backToTitle)
  const retryBadEnd = useGame((s) => s.retryBadEnd)
  const badendFrom = useGame((s) => s.flags['badend.from'])
  const canRetry = ending?.bad === true && typeof badendFrom === 'number'

  useEffect(() => {
    lmaScene('ending')
    if (ending?.bad) lmaMe('me-badend')
  }, [ending?.bad])

  return (
    <div className={ending?.bad ? 'end end--bad' : 'end'}>
      <h1 className="end__title">{ending?.title ?? '演示结束'}</h1>
      <div className="end__lines">
        {(ending?.lines ?? []).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <div className="end__acts">
        {canRetry ? (
          <button
            className="end__btn end__btn--bad"
            type="button"
            onClick={() => {
              if (!retryBadEnd()) backToTitle()
            }}
          >
            回到上一个选择
          </button>
        ) : null}
        <button className={canRetry ? 'end__btn end__btn--ghost' : 'end__btn'} type="button" onClick={backToTitle}>
          回到标题
        </button>
      </div>
    </div>
  )
}
