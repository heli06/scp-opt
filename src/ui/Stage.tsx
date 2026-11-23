import { useEffect, useState, type ReactNode } from 'react'

export const STAGE_W = 750
export const STAGE_H = 1334

/**
 * 固定 9:16 逻辑舞台，等比缩放居中。
 * 所有场景都在这个坐标系里排版，点击坐标换算才有唯一基准。
 */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(0)

  useEffect(() => {
    const fit = () => {
      const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H)
      setScale(s > 0 ? s : 1)
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
    }
  }, [])

  return (
    <div className="stage-viewport">
      <div
        className="stage"
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `scale(${scale})`,
          visibility: scale ? 'visible' : 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  )
}
