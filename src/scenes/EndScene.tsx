import { useGame } from '../core/store'

export function EndScene() {
  const ending = useGame((s) => s.ending)
  const backToTitle = useGame((s) => s.backToTitle)

  return (
    <div className={ending?.bad ? 'end end--bad' : 'end'}>
      <h1 className="end__title">{ending?.title ?? '演示结束'}</h1>
      <div className="end__lines">
        {(ending?.lines ?? []).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <button className="end__btn" type="button" onClick={backToTitle}>
        回到标题
      </button>
    </div>
  )
}
