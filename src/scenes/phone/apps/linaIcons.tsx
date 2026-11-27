const base = {
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** 钉钉的翅膀logo，简化成两片羽翼 */
export function DingIcon() {
  return (
    <svg {...base} fill="currentColor" stroke="none">
      <path d="M10.5 14.2c8.6 1.6 15.6 6.4 19.6 14.4-5.9.9-11.6-1.3-15.5-5.6 2.1 4.7 5.7 8.4 10.2 10.6-6.2 3.9-13.6 4.1-19.8.6.8-7.3 2.6-14.3 5.5-20z" />
      <path d="M27.2 11.4c6.2 2.9 11.1 8.2 13.6 14.6-4.5.1-8.8-1.7-11.8-4.9 1.5 3.4 4.1 6.2 7.4 8-4.9 3.9-11.2 5.3-17.1 3.9 2.7-7.2 5.4-14.4 7.9-21.6z" opacity=".8" />
    </svg>
  )
}

/** 微信的两个气泡 */
export function WxIcon() {
  return (
    <svg {...base}>
      <path d="M20 9.5c-7.2 0-13 4.7-13 10.5 0 3.3 1.9 6.3 4.9 8.2l-1.2 4.3 4.9-2.4c1.4.4 2.9.6 4.4.6" />
      <path d="M28.2 18.8c-6.2 0-11.2 4.1-11.2 9.1 0 2.8 1.6 5.4 4.2 7l-1 3.7 4.2-2.1c1.2.3 2.5.5 3.8.5 6.2 0 11.2-4.1 11.2-9.1s-5-9.1-11.2-9.1z" />
    </svg>
  )
}

/** 日记本 */
export function DiaryIcon() {
  return (
    <svg {...base}>
      <path d="M13 8h19a3 3 0 013 3v26a3 3 0 01-3 3H13z" />
      <path d="M13 8a3 3 0 00-3 3v26a3 3 0 003 3" />
      <path d="M20 18h9M20 25h9M20 32h5" />
    </svg>
  )
}

export function AlbumIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="10" width="34" height="28" rx="4" />
      <circle cx="17" cy="19" r="3" />
      <path d="M9 33l9-8 6 5 5-4 10 7" />
    </svg>
  )
}

export function CalendarIcon() {
  return (
    <svg {...base}>
      <rect x="7" y="11" width="34" height="30" rx="4" />
      <path d="M7 20h34M16 7v7M32 7v7" />
      <path d="M14 27h5M23 27h5M32 27h3M14 34h5M23 34h5" />
    </svg>
  )
}

export function SettingsIcon() {
  return (
    <svg {...base}>
      <circle cx="24" cy="24" r="6" />
      <path d="M24 7v5M24 36v5M7 24h5M36 24h5M12 12l3.5 3.5M32.5 32.5L36 36M36 12l-3.5 3.5M15.5 32.5L12 36" />
    </svg>
  )
}

/* ---------- 底部页签小图标 ---------- */
const tab = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function TabChatIcon() {
  return (
    <svg {...tab}>
      <path d="M4 6.5h16v9.5H12l-4.5 4v-4H4z" />
      <path d="M8 10.5h8M8 13h5" />
    </svg>
  )
}

export function TabDocIcon() {
  return (
    <svg {...tab}>
      <path d="M6 3.5h8l4 4v13H6z" />
      <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
    </svg>
  )
}

export function TabPeopleIcon() {
  return (
    <svg {...tab}>
      <circle cx="9" cy="9" r="3" />
      <circle cx="16.5" cy="10.5" r="2.4" />
      <path d="M3.5 19c.6-3 2.7-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15 14.8c2.6-.4 4.7.9 5.5 3.4" />
    </svg>
  )
}

export function TabMeIcon() {
  return (
    <svg {...tab}>
      <circle cx="12" cy="8.5" r="3.4" />
      <path d="M5 20c.7-3.6 3.3-5.5 7-5.5s6.3 1.9 7 5.5" />
    </svg>
  )
}
