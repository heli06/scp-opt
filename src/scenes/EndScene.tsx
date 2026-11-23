import { useGame } from '../core/store'

export function EndScene() {
  const ending = useGame((s) => s.ending)

  return (
    <div className="end">
      <h1 className="end__title">{ending?.title ?? '演示结束'}</h1>
      <div className="end__lines">
        {(ending?.lines ?? []).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
    </div>
  )
}
