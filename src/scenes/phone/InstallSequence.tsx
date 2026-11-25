import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../core/audio'
import { SPEED } from '../../core/speed'

/** 安装序列的完整时长，单位毫秒 */
const LINE_DELAY = 480
const LINE_START = 500
const LINES = [
  '> 正在建立加密信道 ...',
  '> 校验设备指纹 ... OK',
  '> 正在注入安全许可等级：2级（受限）...',
  '> 正在注入人员编级：C级 ...',
  '> 写入行为监控模块 ... OK',
  '> 注册不可卸载服务 ... OK',
]

const NOISE = ['0x7f3a  e9 4b 2c  d1 00', 'AUTH  0x2F-C   C级', 'MEM  0x0012ac00', 'SIG  9c:41:7f:03']

const LINES_END = LINE_START + LINES.length * LINE_DELAY
const LOGO_AT = LINES_END + 1300
const LINE1 = 'SCP-Link 安装成功。'
const LINE2 = '欢迎加入我们，李原。'
const TYPE_MS = 50
const LINE1_AT = LOGO_AT + 350
const LINE2_AT = LINE1_AT + LINE1.length * TYPE_MS + 300
const TOTAL = LINE2_AT + LINE2.length * TYPE_MS + 900

export function InstallSequence({ onDone }: { onDone: () => void }) {
  const [elapsed, setElapsed] = useState(0)
  const fired = useRef(false)

  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => setElapsed((performance.now() - start) / SPEED), 40)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (elapsed >= TOTAL && !fired.current) {
      fired.current = true
      onDone()
    }
  }, [elapsed, onDone])

  const lineCount = Math.max(0, Math.min(LINES.length, Math.floor((elapsed - LINE_START) / LINE_DELAY) + 1))
  const showLogo = elapsed >= LOGO_AT

  const prevLines = useRef(0)
  useEffect(() => {
    if (lineCount > prevLines.current) {
      prevLines.current = lineCount
      playSe('type')
    }
  }, [lineCount])

  useEffect(() => {
    if (showLogo) playSe('notice')
  }, [showLogo])
  const typed1 = LINE1.slice(0, Math.max(0, Math.floor((elapsed - LINE1_AT) / TYPE_MS)))
  const typed2 = LINE2.slice(0, Math.max(0, Math.floor((elapsed - LINE2_AT) / TYPE_MS)))
  const flash = elapsed > LINES_END + 340 && elapsed < LINES_END + 620

  return (
    <div className={flash ? 'term is-flash' : 'term'}>
      <div className="term__head">
        <span>SCP FOUNDATION</span>
        <span className="term__head-r">SECURE INSTALL</span>
      </div>

      <div className="term__body">
        {!showLogo ? (
          <>
            {LINES.slice(0, lineCount).map((line, i) => (
              <div key={i} className="term__line">
                {line}
              </div>
            ))}
            {NOISE.slice(0, Math.min(NOISE.length, Math.max(0, lineCount - 2))).map((n, i) => (
              <div key={'n' + i} className="term__noise">
                {n}
              </div>
            ))}
            <div className="term__caret" />
          </>
        ) : (
          <div className="term__done">
            <svg className="term__mark" viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" strokeWidth="4" />
              {[0, 120, 240].map((deg) => (
                <path
                  key={deg}
                  d="M50 6 L58 30 L42 30 Z"
                  fill="currentColor"
                  transform={`rotate(${deg} 50 50)`}
                />
              ))}
            </svg>
            <p className="term__typed">
              {typed1}
              {typed1.length < LINE1.length ? <span className="term__bar" /> : null}
            </p>
            {typed1.length >= LINE1.length ? (
              <p className="term__typed term__typed--dim">
                {typed2}
                {typed2.length < LINE2.length ? <span className="term__bar" /> : null}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className="term__scan" />
    </div>
  )
}
