import { useEffect, useState, type ReactNode } from 'react'

export const STAGE_W = 750
export const STAGE_H = 1334

/** Netlify 默认域名右下角会注入徽标，底部留出安全区 */
const NETLIFY_SAFE_BOTTOM = 80

function netlifySafeBottom(): number {
  if (typeof window === 'undefined') return 0
  const host = window.location.hostname.toLowerCase()
  return host === 'netlify.app' || host.endsWith('.netlify.app') ? NETLIFY_SAFE_BOTTOM : 0
}

/**
 * 固定 9:16 逻辑舞台，等比缩放居中。
 * 所有场景都在这个坐标系里排版，点击坐标换算才有唯一基准。
 */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(0)
  const safeBottom = netlifySafeBottom()

  useEffect(() => {
    const fit = () => {
      // Netlify 下底部要让出徽标高度，舞台在缩短后的视口里继续居中
      const availableH = Math.max(1, window.innerHeight - safeBottom)
      const s = Math.min(window.innerWidth / STAGE_W, availableH / STAGE_H)
      setScale(s > 0 ? s : 1)
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
    }
  }, [safeBottom])

  return (
    <div
      className={safeBottom ? 'stage-viewport is-netlify' : 'stage-viewport'}
      style={safeBottom ? { bottom: safeBottom } : undefined}
    >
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
