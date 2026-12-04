import { useEffect, useState } from 'react'
import { useGame } from '../core/store'
import { IS_IQIYI } from '../core/platform'
import { rewardAd } from '@reward-ad'
import { lmaMe, lmaScene } from '../lumimaker-audio'

export function EndScene() {
  const ending = useGame((s) => s.ending)
  const backToTitle = useGame((s) => s.backToTitle)
  const retryBadEnd = useGame((s) => s.retryBadEnd)
  const badendFrom = useGame((s) => s.flags['badend.from'])
  const canRetry = ending?.bad === true && typeof badendFrom === 'number'
  const [adBusy, setAdBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const retry = async () => {
    if (adBusy) return
    // 爱奇艺版复活必须看完激励广告；其它版本保留原来的免费回退
    if (IS_IQIYI) {
      setAdBusy(true)
      const result = await rewardAd.show()
      setAdBusy(false)
      if (result !== 'granted') {
        setNotice('未获得激励，请重试')
        return
      }
    }
    setNotice('')
    if (!retryBadEnd()) backToTitle()
  }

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
            disabled={adBusy}
            onClick={() => void retry()}
          >
            {IS_IQIYI ? (adBusy ? '广告播放中…' : '看广告回到上一个选择') : '回到上一个选择'}
          </button>
        ) : null}
        <button className={canRetry ? 'end__btn end__btn--ghost' : 'end__btn'} type="button" onClick={backToTitle}>
          回到标题
        </button>
      </div>
      {notice ? <p className="end__ad-note">{notice}</p> : null}
    </div>
  )
}
