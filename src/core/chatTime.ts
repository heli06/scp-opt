/**
 * 聊天时间：数据里仍然按人话写（"今天 08:47"、"11月16日 周一 09:15"），
 * 这里统一压成可比较的键，渲染层只负责比较和显示。
 */
export interface Stamp {
  /** 11月16日 → 1116；只有"今天/昨天"这类相对写法时为 null */
  dayKey: number | null
  /** 当天第几分钟 */
  minute: number
  raw: string
}

export function minuteOf(raw: string): number {
  const m = raw.match(/(\d{1,2}):(\d{2})/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0
}

export function dayKeyOf(raw: string): number | null {
  const m = raw.match(/(\d{1,2})月(\d{1,2})日/)
  if (m) return Number(m[1]) * 100 + Number(m[2])
  const m2 = raw.match(/(\d{1,2})-(\d{1,2})/)
  if (m2) return Number(m2[1]) * 100 + Number(m2[2])
  return null
}

export function stampOf(raw: string): Stamp {
  return { dayKey: dayKeyOf(raw), minute: minuteOf(raw), raw }
}

/** 跨天插日期条，间隔够久插时间条，其余不插 */
export function gapOf(prev: Stamp, cur: Stamp, minutes = 5): 'day' | 'time' | null {
  if (prev.dayKey !== null && cur.dayKey !== null && prev.dayKey !== cur.dayKey) return 'day'
  const delta = cur.minute - prev.minute
  if (delta >= minutes || delta < 0) return 'time'
  return null
}
