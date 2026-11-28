/**
 * canvas 里不能直接用 CSS 的 var()，这里统一从 --fs-* 读一次，缓存起来。
 * 所有画布字号都必须走这里，不能写死 Npx。
 */
export type FontToken = 'time' | 'note' | 'sub' | 'body' | 'title' | 'display' | 'hero' | 'mega'

const VAR: Record<FontToken, string> = {
  time: '--fs-time',
  note: '--fs-note',
  sub: '--fs-sub',
  body: '--fs-body',
  title: '--fs-title',
  display: '--fs-display',
  hero: '--fs-hero',
  mega: '--fs-mega',
}

const FALLBACK: Record<FontToken, string> = {
  time: '14px',
  note: '15px',
  sub: '18px',
  body: '22px',
  title: '24px',
  display: '30px',
  hero: '40px',
  mega: '64px',
}

const cache = new Map<FontToken, string>()

export function fontOf(token: FontToken): string {
  const hit = cache.get(token)
  if (hit) return hit
  let px = FALLBACK[token]
  if (typeof document !== 'undefined') {
    const v = getComputedStyle(document.documentElement).getPropertyValue(VAR[token]).trim()
    if (v) px = v
  }
  cache.set(token, px)
  return px
}
