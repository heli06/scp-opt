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

/** 电击枪：兔兔工位桌面上的那把，侧视、枪口朝右。尺寸和棋子同量级，只留轮廓 */
export function TaserArt() {
  return (
    <svg className="mg-taser-art" viewBox="0 0 30 18" aria-hidden="true">
      <ellipse cx="15" cy="16.2" rx="10.5" ry="1.4" fill="rgba(0,0,0,0.4)" />
      <g transform="rotate(-8 15 9)">
        {/* 握把 */}
        <path
          d="M13.6 9.6 L18.4 9.6 L19.8 15.2 Q17 16.3 14.6 15.2 Z"
          fill="#141f28"
          stroke="#41586a"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        {/* 枪身 */}
        <rect x="2.4" y="3.8" width="17.2" height="6.2" rx="2" fill="#26343f" stroke="#6d8798" strokeWidth="0.9" />
        <rect x="3.6" y="4.4" width="15" height="1.4" rx="0.7" fill="#c9a24e" opacity="0.9" />
        <path d="M3.4 8.8 H18.6" stroke="rgba(150,200,225,0.16)" strokeWidth="0.6" />
        {/* 枪口与电极 */}
        <rect x="19.2" y="4.6" width="2.2" height="4.6" rx="0.8" fill="#101a22" stroke="#5a7386" strokeWidth="0.7" />
        <path d="M21.4 5.2 L28 4.2" stroke="#c8d8e4" strokeWidth="1" strokeLinecap="round" />
        <path d="M21.4 8.8 L28 9.8" stroke="#c8d8e4" strokeWidth="1" strokeLinecap="round" />
        <circle cx="28" cy="4.2" r="0.8" fill="#9ff0ff" />
        <circle cx="28" cy="9.8" r="0.8" fill="#9ff0ff" />
        {/* 电极之间的电弧 */}
        <path d="M24.4 6 L25.6 6.9 L24.8 7.5 L25.8 8.4" fill="none" stroke="#bff3ff" strokeWidth="0.55" opacity="0.9" />
        {/* 电量灯 */}
        <circle cx="5.2" cy="7.4" r="0.7" fill="#9ff0ff" />
      </g>
    </svg>
  )
}

/** 稳定锚控制台上的读卡器：外壳 + 卡槽 + 状态灯，挂在锚体朝北的一侧 */
export function CardReaderArt() {
  return (
    <svg className="mg-reader-art" viewBox="0 0 44 20" aria-hidden="true">
      <rect x="0.5" y="0.5" width="43" height="19" rx="4" fill="#17232d" stroke="rgba(150,215,245,0.55)" strokeWidth="1" />
      <rect x="3" y="2.4" width="38" height="3.4" rx="1.7" fill="rgba(150,215,245,0.1)" />
      {/* 卡槽 */}
      <rect x="6" y="7.4" width="32" height="4" rx="2" fill="#070d12" stroke="rgba(120,180,210,0.35)" strokeWidth="0.8" />
      <rect x="7.5" y="8.8" width="29" height="1.4" rx="0.7" fill="#7fd0e8" opacity="0.85" />
      {/* 按键与状态灯 */}
      <circle cx="8" cy="15.2" r="0.9" fill="rgba(190,220,240,0.35)" />
      <circle cx="12" cy="15.2" r="0.9" fill="rgba(190,220,240,0.35)" />
      <circle cx="36.4" cy="15.2" r="1.7" fill="#d9a441" />
      <circle cx="36.4" cy="15.2" r="3" fill="none" stroke="rgba(217,164,65,0.35)" strokeWidth="0.7" />
    </svg>
  )
}

/** 4 号稳定锚本体：八边形基座 + 警示条 + 线圈盘 + 中央核心 */
export function AnchorArt() {
  return (
    <svg className="mg-anchor-art" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <pattern id="fn-hazard" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="3" height="6" fill="#c9a24e" opacity="0.5" />
        </pattern>
      </defs>

      {/* 基座 */}
      <path
        d="M14 2 H106 L118 14 V106 L106 118 H14 L2 106 V14 Z"
        fill="#131e27"
        stroke="rgba(150,215,245,0.5)"
        strokeWidth="1.2"
      />
      <path
        d="M16 8 H104 L112 16 V104 L104 112 H16 L8 104 V16 Z"
        fill="#0d161e"
        stroke="rgba(120,175,205,0.22)"
        strokeWidth="1"
      />

      {/* 两侧警示条 */}
      <rect x="4" y="20" width="6" height="80" fill="url(#fn-hazard)" />
      <rect x="110" y="20" width="6" height="80" fill="url(#fn-hazard)" />

      {/* 四角螺栓 */}
      <circle cx="16" cy="16" r="2.4" fill="#2b3b48" stroke="rgba(170,210,235,0.35)" strokeWidth="0.8" />
      <circle cx="104" cy="16" r="2.4" fill="#2b3b48" stroke="rgba(170,210,235,0.35)" strokeWidth="0.8" />
      <circle cx="16" cy="104" r="2.4" fill="#2b3b48" stroke="rgba(170,210,235,0.35)" strokeWidth="0.8" />
      <circle cx="104" cy="104" r="2.4" fill="#2b3b48" stroke="rgba(170,210,235,0.35)" strokeWidth="0.8" />

      {/* 外圈与刻度 */}
      <circle cx="60" cy="60" r="42" fill="none" stroke="rgba(150,215,245,0.35)" strokeWidth="2" />
      <circle cx="60" cy="60" r="35" fill="none" stroke="rgba(150,215,245,0.22)" strokeWidth="1" strokeDasharray="4 7" />
      <g stroke="rgba(190,225,245,0.35)" strokeWidth="1.4" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line key={deg} x1="60" y1="12" x2="60" y2="18" transform={`rotate(${deg} 60 60)`} />
        ))}
      </g>

      {/* 四个夹持臂 */}
      <g fill="#1b2a35" stroke="rgba(150,215,245,0.32)" strokeWidth="1">
        {[0, 90, 180, 270].map((deg) => (
          <rect key={deg} x="54" y="14" width="12" height="14" rx="3" transform={`rotate(${deg} 60 60)`} />
        ))}
      </g>

      {/* 线圈盘 */}
      <circle cx="60" cy="60" r="27" fill="#1a2b37" stroke="rgba(127,208,232,0.55)" strokeWidth="1.4" />
      <circle cx="60" cy="60" r="21" fill="none" stroke="rgba(127,208,232,0.28)" strokeWidth="1" strokeDasharray="2 5" />
      <circle cx="60" cy="60" r="15" fill="#24404f" stroke="rgba(150,225,250,0.5)" strokeWidth="1.2" />

      {/* 核心 */}
      <circle className="fn__anchor-core" cx="60" cy="60" r="8" fill="#6fd0ff" />
      <circle cx="60" cy="60" r="3.6" fill="#e6fdff" />

      {/* 铭牌 */}
      <rect x="40" y="96" width="40" height="14" rx="2" fill="rgba(6,10,14,0.85)" stroke="rgba(150,215,245,0.28)" strokeWidth="0.8" />
      <text
        x="60"
        y="106.6"
        textAnchor="middle"
        fontSize="10"
        fontFamily="ui-monospace, Consolas, monospace"
        fill="#c9dcea"
        letterSpacing="2"
      >
        04
      </text>

      {/* 底部线槽 */}
      <path d="M46 114 V120 M74 114 V120" stroke="#3a4d5c" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
