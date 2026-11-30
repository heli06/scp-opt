import { useEffect, useRef, useState } from 'react'
import { scale } from '../core/speed'
import { playSe } from '../core/audio'
import { lmaMe, lmaScene } from '../lumimaker-audio'
import { useGame } from '../core/store'

const GLYPHS = '▓▒░█▌▐╳〓◇◆※＃'

/** 逐字变成乱码 */
function garble(text: string, p: number): string {
  if (p <= 0) return text
  if (p >= 1) return text.replace(/[^\s]/g, (_, i) => GLYPHS[i % GLYPHS.length])
  const n = Math.floor(text.length * p)
  return text
    .split('')
    .map((ch, i) => (i < n && ch.trim() ? GLYPHS[(i * 7) % GLYPHS.length] : ch))
    .join('')
}

/** 用通讯里真实的会话记录，首帧和上一幕完全对齐 */
function useChat(): { me: boolean; text: string; fail?: boolean }[] {
  const logs = useGame((s) => s.logs)
  const raw = logs['sylvia'] ?? []
  return raw.slice(-20).map((l) => ({ me: l.who === 'me', text: l.text, fail: l.fail }))
}

const LOG = ['你很聪明', '但是太迟了', '我们给你发了邮件邀请函', '注意查收']

const TABS = ['通讯', '任务', '通知', 'OA', '我的']

/** 「我的」页和后端 PROFILE 一致，新人手册不搬 */
const ME_ROWS = [
  { k: '姓名', v: '李原' },
  { k: '工号', v: 'HZ-0417' },
  { k: '安全许可', v: '2 级（受限）' },
  { k: '人员编级', v: 'C 级' },
  { k: '所属单位', v: '杭州分站 · 外勤 3 组' },
  { k: '直属上级', v: 'Sylvia（外勤 3 组组长）' },
]

/**
 * 夺权：从「消息发不出去」开始，到站点权限被收回。
 * 全程只在 SCP-Link 应用内部，不碰手机系统。
 */
export function TakeoverScene({ onDone }: { onDone: () => void }) {
  const CHAT = useChat()
  const [elapsed, setElapsed] = useState(0)
  const start = useRef(performance.now())
  const doneRef = useRef(onDone)
  const msgsRef = useRef<HTMLDivElement | null>(null)
  doneRef.current = onDone

  useEffect(() => {
    lmaScene('takeover')
    lmaMe('me-takeover')
  }, [])

  useEffect(() => {
    let raf = 0
    const loop = (now: number) => {
      setElapsed(now - start.current)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const marks: [number, () => void][] = [
      [800, () => playSe('deny')],
      [3500, () => playSe('notice')],
      [6300, () => playSe('deny')],
      [12000, () => playSe('glitch')],
      [16400, () => playSe('open')],
    ]
    const timers = marks.map(([at, fn]) => window.setTimeout(fn, scale(at)))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  const T = (ms: number) => scale(ms)
  const t = elapsed

  const banner1 = t > T(3500) && t < T(6300)
  const banner2 = t > T(6300) && t < T(10900)
  const redactDone = t > T(10600)
  const alarmGarble = Math.max(0, Math.min(1, (t - T(7200)) / T(2000)))
  const breaking = t > T(9200)
  const logOn = t > T(12000)
  const mePage = t > T(16400)
  const ending = t > T(21000)
  const black = t > T(24600)

  const msgGarble = (idx: number, total: number) =>
    Math.max(0, Math.min(1, (t - T(9500 + (total - 1 - idx) * 110)) / T(360)))

  const meDt = t - T(16400)
  const permitFrozen = meDt > T(1200)
  const nameWiped = meDt > T(2000)
  const wipeRow = (i: number) => Math.max(0, Math.min(1, (meDt - T(2600 + i * 400)) / T(600)))

  const deadTabs = breaking
    ? Math.max(0, Math.min(TABS.length, Math.floor((t - T(9400)) / T(260)) + 1))
    : 0

  // 和真实聊天一样：进来看最新的一条
  useEffect(() => {
    const el = msgsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [CHAT.length])

  useEffect(() => {
    if (!black) return undefined
    const id = window.setTimeout(() => doneRef.current(), scale(600))
    return () => window.clearTimeout(id)
  }, [black])

  return (
    <div className={ending ? 'tk tk--ending' : 'tk'}>
      <div className="phone">
        <div className="phone__scrim" />
        <div className="phone__vignette" />
        <div className="link">
        <div className="link-chat__head">
          <span className="link-chat__back">‹ 通讯</span>
          <span className="link-chat__who">{mePage ? '我的' : breaking ? '—' : 'Sylvia'}</span>
          <span className={breaking ? 'link-chat__online is-dead' : 'link-chat__online'}>
            {breaking ? '离线' : '在线'}
          </span>
        </div>

        {banner1 ? (
          <div className="notice">
            <span className="notice__icon is-station">
              <i className="tk__seal" />
            </span>
            <span className="notice__text">
              <span className="notice__from">站点 · 站点通知</span>
              <span className="notice__subject">4 号斯克兰顿现实稳定锚开始检修</span>
            </span>
          </div>
        ) : null}
        {banner2 ? (
          <div className={redactDone ? 'notice is-alarm is-out' : 'notice is-alarm'}>
            <span className="notice__icon is-station">
              <i className="tk__seal" />
            </span>
            <span className="notice__text">
              <span className="notice__from">站点 · 全站警报</span>
              <span className="notice__subject">
                {garble('检测到不明数字模因异常正在入侵', alarmGarble)}
              </span>
            </span>
            <span className="tk__redact">
              {[0, 1, 2].map((i) => (
                <i
                  key={i}
                  style={{
                    width: `${
                      Math.max(0, Math.min(1, (t - T(10000 + i * 120)) / T(240))) * 33.4
                    }%`,
                  }}
                />
              ))}
            </span>
          </div>
        ) : null}

        <div className="link-chat__msgs tk__msgs" ref={msgsRef}>
          {mePage ? (
            <div className="link-pane">
              <div className="link-card">
                {ME_ROWS.map((row, i) => {
                  const wipe =
                    row.k === '姓名'
                      ? 0
                      : row.k === '工号'
                        ? 0
                        : row.k === '安全许可'
                          ? 0
                          : wipeRow(i - 3)
                  const value =
                    row.k === '姓名' && nameWiped
                      ? 'EMPLOYEE-0417'
                      : row.k === '安全许可' && permitFrozen
                        ? '已冻结'
                        : garble(row.v, wipe)
                  return (
                    <div key={row.k} className="link-row">
                      <span className="link-row__k">{row.k}</span>
                      <span
                        className={
                          'link-row__v' +
                          (row.k === '安全许可' && permitFrozen ? ' is-dead' : '')
                        }
                      >
                        {value}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : logOn ? (
            <div className="link-pane">
              {LOG.map((line, i) =>
                t < T(12000 + i * 900) ? null : (
                  <div key={i} className="syscard is-warn tk__logcard">
                    <div className="syscard__row">
                      <span className="syscard__from">站点</span>
                      <span className="syscard__time">刚刚</span>
                    </div>
                    <p className="syscard__body">{line}</p>
                  </div>
                ),
              )}
            </div>
          ) : (
            <div className="tk__chat">
              {CHAT.map((m, i) => (
                <div key={i} className={m.me ? 'link-msg is-me' : 'link-msg'}>
                    {m.fail ? <b className="tk__faildot">!</b> : null}
                    {garble(m.text, msgGarble(i, CHAT.length))}
                  {m.fail ? (
                    <span className="tk__fail">
                      <i>!</i>
                      {breaking ? ' ' : '发送失败'}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {!mePage && !logOn ? (
          <div className={breaking ? 'tk__input is-off' : 'tk__input'}>
            <span>{breaking ? '链路不可用' : '发送消息…'}</span>
          </div>
        ) : null}

        <div className="link__tabs">
          {TABS.map((label, i) => (
            <button
              key={label}
              type="button"
              className={i < deadTabs ? 'link-tab is-dead' : i === 0 ? 'link-tab is-on' : 'link-tab'}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      </div>

      {black ? <div className="tk__black" /> : null}
    </div>
  )
}
