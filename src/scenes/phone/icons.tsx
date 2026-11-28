const base = {
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function MailIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="12" width="34" height="24" rx="4" />
      <path d="M9 15l15 11 15-11" />
    </svg>
  )
}

/** 基金会三箭头标志的近似画法：中心圆 + 三条外向箭头 */
export function LinkIcon() {
  const arrows = [0, 120, 240].map((deg) => (
    <g key={deg} transform={`rotate(${deg} 24 24)`}>
      <path d="M24 17.5V8.5" />
      <path d="M20.4 12L24 8.4 27.6 12" />
    </g>
  ))
  return (
    <svg {...base} strokeWidth="2.9">
      <circle cx="24" cy="24" r="5.2" />
      {arrows}
    </svg>
  )
}

export function ChatIcon() {
  return (
    <svg {...base}>
      <path d="M9 20a8 8 0 018-8h14a8 8 0 018 8v6a8 8 0 01-8 8H20l-8 7v-7H17a8 8 0 01-8-8z" />
      <path d="M18 22h12M18 28h7" />
    </svg>
  )
}

/** 微信：绿色双气泡 + 两组眼睛 */
export function WeChatIcon() {
  return (
    <svg {...base} strokeWidth="2.2">
      <path d="M8 19a7 7 0 017-7h8a7 7 0 017 7v3a7 7 0 01-7 7h-2.4l-6 5v-5.5A7 7 0 018 22z" />
      <circle cx="16.2" cy="20" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="23.2" cy="20" r="1.1" fill="currentColor" stroke="none" />
      <path d="M27.5 14.5h3a6.5 6.5 0 016.5 6.5v2.5a6.5 6.5 0 01-6.5 6.5h-.9v4l-4.6-4" />
      <circle cx="33.2" cy="21.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="38.2" cy="21.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** 短信：琥珀色信封；和绿色微信、蓝色邮件都拉开 */
export function SmsIcon() {
  return (
    <svg {...base} strokeWidth="2.2">
      <rect x="7" y="11" width="34" height="26" rx="5" />
      <path d="M9 14.5 24 26l15-11.5" />
      <path d="M14 32h9" />
      <circle cx="33" cy="32" r="2.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** 莉娜的手机：紫色手机 + 屏幕里的头像，和 dock 的「电话」区分 */
export function LinaPhoneIcon() {
  return (
    <svg {...base} strokeWidth="2.2">
      <rect x="13" y="5" width="22" height="38" rx="5" />
      <path d="M19 9h10" />
      <circle cx="24" cy="21" r="4.2" />
      <path d="M16.6 33.5c1.2-4.2 4-6.4 7.4-6.4s6.2 2.2 7.4 6.4" />
    </svg>
  )
}

export function WaveIcon() {
  return (
    <svg {...base}>
      <path d="M11 22v6M18 16v18M25 12v26M32 18v14M39 23v4" />
    </svg>
  )
}

export function PlayIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="7" width="34" height="34" rx="9" />
      <path d="M20 17l11 7-11 7z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function PhotoIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="10" width="34" height="28" rx="5" />
      <circle cx="17" cy="19" r="3" />
      <path d="M9 33l9-9 7 7 5-5 8 8" />
    </svg>
  )
}

export function GlobeIcon() {
  return (
    <svg {...base}>
      <circle cx="24" cy="24" r="16" />
      <ellipse cx="24" cy="24" rx="7" ry="16" />
      <path d="M9 24h30" />
    </svg>
  )
}

export function GearIcon() {
  return (
    <svg {...base}>
      <circle cx="24" cy="24" r="6" />
      <path d="M24 8v5M24 35v5M8 24h5M35 24h5M12.7 12.7l3.5 3.5M31.8 31.8l3.5 3.5M35.3 12.7l-3.5 3.5M16.2 31.8l-3.5 3.5" />
    </svg>
  )
}

export function AnimeIcon() {
  return (
    <svg {...base}>
      <rect x="6" y="9" width="36" height="26" rx="4" />
      <path d="M20 17l9 5.5-9 5.5z" fill="currentColor" stroke="none" />
      <path d="M15 41h18" />
    </svg>
  )
}

export function GachaIcon() {
  return (
    <svg {...base}>
      <path d="M24 7l4.6 9.6 10.4 1.5-7.6 7.3 1.8 10.5L24 31.4 14.8 36l1.8-10.5-7.6-7.3 10.4-1.5z" />
    </svg>
  )
}

export function FoodIcon() {
  return (
    <svg {...base}>
      <path d="M8 25h32a16 16 0 0 1-32 0z" />
      <path d="M6 38h36" />
      <path d="M30 8l-3 11M36 10l-4 9" />
    </svg>
  )
}

export function MapIcon() {
  return (
    <svg {...base}>
      <path d="M24 42s12-12 12-21a12 12 0 1 0-24 0c0 9 12 21 12 21z" />
      <circle cx="24" cy="21" r="4.5" />
    </svg>
  )
}

export function StoreIcon() {
  return (
    <svg {...base}>
      <path d="M12 16h24l-2 22H14z" />
      <path d="M19 16v-4a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

export function CalendarIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="11" width="34" height="30" rx="5" />
      <path d="M7 20h34M16 7v7M32 7v7" />
      <path d="M14 27h5M23 27h5M32 27h2M14 34h5M23 34h5" />
    </svg>
  )
}

export function FileIcon() {
  return (
    <svg {...base}>
      <path d="M13 6h14l10 10v26a2 2 0 01-2 2H13a2 2 0 01-2-2V8a2 2 0 012-2z" />
      <path d="M27 6v10h10" />
    </svg>
  )
}

export function PhoneIcon() {
  return (
    <svg {...base}>
      <path d="M16 7h16a3 3 0 013 3v28a3 3 0 01-3 3H16a3 3 0 01-3-3V10a3 3 0 013-3z" />
      <path d="M21 12h6M22 36h4" />
    </svg>
  )
}

export function CameraIcon() {
  return (
    <svg {...base}>
      <path d="M7 17h8l3-5h12l3 5h8v22a2 2 0 01-2 2H9a2 2 0 01-2-2z" />
      <circle cx="24" cy="27" r="7" />
    </svg>
  )
}
