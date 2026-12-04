import { GuardEmblem } from './GuardEmblem'

/** 爱奇艺构建：四个位置统一用中性守护徽记 */
export const BootEmblem = GuardEmblem
export const TitleEmblem = GuardEmblem
export const LinkEmblem = GuardEmblem

export function TerminalEmblem({ className }: { className?: string }) {
  return <GuardEmblem className={className ?? 'term__mark'} />
}
