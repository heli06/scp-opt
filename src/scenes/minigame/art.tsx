/**
 * 无人机段和终局共用的人物棋子。
 * 两关在同一层楼、同一夜里，造型必须是一套，这里统一出口。
 */

export type GuardTone = 'amber' | 'cold'

const TONE: Record<GuardTone, { rim: string; rim2: string; arm: string; torch: string }> = {
  amber: {
    rim: 'rgba(240,196,120,0.8)',
    rim2: 'rgba(240,196,120,0.85)',
    arm: '#f0c27a',
    torch: '#ffe0a0',
  },
  cold: {
    rim: 'rgba(150,226,255,0.72)',
    rim2: 'rgba(150,226,255,0.78)',
    arm: 'rgba(150,226,255,0.9)',
    torch: 'rgba(196,240,255,0.85)',
  },
}

/** 保安 / 被控员工：宽肩、警棍朝前、腿。tone=cold 时换成冷青（被控制） */
export function GuardArt({ state, tone = 'amber' }: { state?: string; tone?: GuardTone }) {
  const c = TONE[tone]
  return (
    <svg className="mg-guard-art" viewBox="-24 -24 48 48" aria-hidden="true">
      <ellipse cx="-2" cy="0" rx="9.5" ry="11.5" fill="#26333f" stroke={c.rim} strokeWidth="1.3" />
      <circle cx="7" cy="0" r="5.4" fill="#2d3c49" stroke={c.rim2} strokeWidth="1.2" />
      <path d="M3.5 -6 Q13 -9 15 -2" fill="none" stroke={c.arm} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="10" y="3.6" width="6.5" height="3.4" rx="1.6" fill={c.torch} />
      <path d="M-5 8 L-9 15" stroke="#1a2530" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M1 8 L4 15" stroke="#1a2530" strokeWidth="3.8" strokeLinecap="round" />
      {state === 'alert' || state === 'chase' ? (
        <circle cx="7" cy="0" r="7.6" fill="none" stroke={c.arm} strokeWidth="1.6" />
      ) : null}
    </svg>
  )
}

export type OpTone = 'blue' | 'pink' | 'black'

const OP: Record<OpTone, { body: string; head: string; chest: string; rim: string; line: string }> = {
  blue: { body: '#356f9f', head: '#2c5b82', chest: '#244a6b', rim: '#8cc4ef', line: '#a9d8f7' },
  pink: { body: '#a85078', head: '#8c4062', chest: '#7a3555', rim: '#ffc2dc', line: '#ffd9e8' },
  black: { body: '#05070a', head: '#03050a', chest: '#000000', rim: '#eef5fb', line: '#f4f9ff' },
}

/** 队员 / 李原：头盔、肩、胸甲、天线（天线指向前方）。tone=pink 给兔兔 */
export function OperatorArt({ tone = 'blue' }: { tone?: OpTone } = {}) {
  const c = OP[tone]
  const w = tone === 'black' ? 1.6 : 1
  return (
    <svg className="mg-op-art" viewBox="-15 -16 30 32" aria-hidden="true">
      <ellipse cx="0" cy="-5" rx="4.4" ry="4.2" fill={c.head} stroke={c.rim} strokeWidth={w} />
      <ellipse cx="0" cy="4" rx="8.2" ry="10" fill={c.body} stroke={c.rim} strokeWidth={w} />
      <rect x="-6" y="6" width="12" height="5" rx="2.4" fill={c.chest} />
      <path d="M0 -9 L0 -18" stroke={c.line} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * 持盾的救援队员：人 + 身前的弧形盾 + 手臂，做成一张图，
 * 这样盾永远贴在身前、不会和身体脱开。朝向前方 = 上（和队员一致，再整体旋转）。
 */
export function ShieldArt({ lit = false }: { lit?: boolean }) {
  return (
    <svg className="mg-shield-art" viewBox="-16 -26 32 48" aria-hidden="true">
      {/* 盾：身前一段弧形厚板 */}
      <path
        d="M-11 -13 Q0 -21 11 -13 L11.5 -18.6 Q0 -27 -11.5 -18.6 Z"
        fill="#22323f"
        stroke="#bfe8ff"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M-7.5 -15.6 Q0 -21.6 7.5 -15.6" fill="none" stroke="rgba(190,235,255,0.5)" strokeWidth="0.9" />
      {/* 发射器 */}
      <circle cx="0" cy="-20" r="2" fill={lit ? '#bff6ff' : '#6f8fa3'} />
      {lit ? <circle cx="0" cy="-20" r="4.6" fill="none" stroke="rgba(180,240,255,0.7)" strokeWidth="1" /> : null}
      {/* 手臂 */}
      <path d="M0 -12.5 L0 -9" stroke="#2a3b4b" strokeWidth="3.2" strokeLinecap="round" />
      {/* 身体 */}
      <ellipse cx="0" cy="4" rx="8.2" ry="10" fill="#356f9f" stroke="#8cc4ef" strokeWidth="1" />
      <rect x="-6" y="6" width="12" height="5" rx="2.4" fill="#244a6b" />
      {/* 头 */}
      <ellipse cx="0" cy="-5" rx="4.4" ry="4.2" fill="#2c5b82" stroke="#8cc4ef" strokeWidth="1" />
    </svg>
  )
}
