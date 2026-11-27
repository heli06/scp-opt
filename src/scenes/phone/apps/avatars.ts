/** 莉娜手机里的联系人头像：首字 + 固定配色，不随机，保证每次出现一致 */
export interface AvatarStyle {
  text: string
  bg: string
  fg: string
}

const STYLE: Record<string, AvatarStyle> = {
  屠夫: { text: '屠', bg: '#8a6a24', fg: '#fff4d6' },
  余斌: { text: '斌', bg: '#3f5878', fg: '#e6f0fa' },
  阿凯: { text: '凯', bg: '#a05a2c', fg: '#ffeee0' },
  大刘: { text: '刘', bg: '#2f6b64', fg: '#e2f5f2' },
  小王: { text: '王', bg: '#6a4a86', fg: '#f0e6fa' },
  莉娜: { text: '娜', bg: '#a8506e', fg: '#ffe8ef' },
  老周: { text: '周', bg: '#3f5a3a', fg: '#e8f2e4' },
  群聊: { text: '群', bg: '#3a4350', fg: '#e6eef7' },
}

/** 群聊里的名字带部门前缀（前端-阿凯），取最后一段再查配色 */
export function avatarOf(name: string): AvatarStyle {
  const key = name.includes('-') ? name.slice(name.lastIndexOf('-') + 1) : name
  const hit = STYLE[key]
  if (hit) return hit
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360
  return { text: key.slice(-1), bg: `hsl(${h} 38% 34%)`, fg: '#f2f7fb' }
}
