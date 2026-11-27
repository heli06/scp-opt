import { useEffect, useRef, useState } from 'react'
import { scale } from '../core/speed'
import { playSe } from '../core/audio'

const GLYPHS = '▓▒░█▌▐╳〓◇◆※＃'
const TASK = {
  code: 'T-20261127-01',
  title: '屠明远邮件分析',
  from: 'Sylvia',
  priority: '高',
  status: '进行中',
  summary: '爬虫实时抓取屠明远邮件往来，梳理 MCD 与司马系统的关系。',
}

function garble(text: string, p: number): string {
  if (p <= 0) return text
  if (p >= 1) return text.replace(/[^\s]/g, (_, i) => GLYPHS[i % GLYPHS.length])
  const n = Math.floor(text.length * p)
  return text
    .split('')
    .map((ch, i) => (i < n && ch.trim() ? GLYPHS[(i * 7) % GLYPHS.length] : ch))
    .join('')
}

const TABS = ['通讯', '任务', 'OA', '通知', '我的']

export function TakeoverScene({ onDone }: { onDone: () => void }) {
  const [elapsed, setElapsed] = useState(0)
  const [view, setView] = useState<'task' | 'me'>('task')
  const [dead, setDead] = useState(0)
  const [modal, setModal] = useState(false)
  const start = useRef(performance.now())

  useEffect(() => {
    let raf = 0
    const loop = (now: number) => {
      const t = now - start.current
      setElapsed(t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const marks: [number, () => void][] = [
      [scale(1500), () => playSe('click')],
      [scale(3000), () => playSe('click')],
      [scale(7000), () => playSe('open')],
      [scale(9000), () => setView('me')],
      [scale(11500), () => setModal(true)],
    ]
    const timers = marks.map(([at, fn]) => window.setTimeout(fn, at))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  // 页签逐个失效
  useEffect(() => {
    const timers: number[] = []
    for (let i = 1; i <= 4; i++) {
      timers.push(window.setTimeout(() => setDead(i), scale(8500 + i * 260)))
    }
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  const t = elapsed
  const g = Math.max(0, Math.min(1, (t - scale(3000)) / scale(4000)))
  const gone = t > scale(7300)
  const alarm = t >= scale(7000)
  const know = t >= scale(7800)

  return (
    <div className="tk">
      <div className="tk__phone">
        <div className="tk__bar">
          <span className="tk__back">‹</span>
          <span className="tk__barname">任务</span>
          <span className="tk__close">关闭</span>
        </div>

        {t > scale(400) ? (
          <div className="tk__banner">4 号稳定锚检修中 · 现实稳定度下调至最低保障水平</div>
        ) : null}

        <div className="tk__body">
          {view === 'task' ? (
            <div className={gone ? 'tk__card is-gone' : 'tk__card'}>
              <div className="tk__row">
                <span className="tk__code">{garble(TASK.code, g)}</span>
                <span className="tk__status">{garble(TASK.status, g)}</span>
              </div>
              <h2 className="tk__title">{garble(TASK.title, g)}</h2>
              <dl className="tk__meta">
                <dt>发件人</dt>
                <dd>{garble(TASK.from, g)}</dd>
                <dt>优先级</dt>
                <dd>{garble(TASK.priority, g)}</dd>
                <dt>状态</dt>
                <dd>{garble(TASK.status, g)}</dd>
              </dl>
              <p className="tk__summary">{garble(TASK.summary, g)}</p>
              <div className="tk__lines">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={t > scale(5000 + i * 260) ? 'tk__line is-off' : 'tk__line'} />
                ))}
              </div>
            </div>
          ) : (
            <div className="tk__me">
              <div className="tk__avatar">{t > scale(10200) ? '' : '原'}</div>
              <p className="tk__name">{t > scale(10300) ? 'EMPLOYEE-0417' : '李原'}</p>
              <p className="tk__id">HZ-0417</p>
              <p className={t > scale(10700) ? 'tk__perm is-dead' : 'tk__perm'}>
                安全许可等级：{t > scale(10700) ? '已冻结' : '2 级'}
              </p>
            </div>
          )}
        </div>

        {t > scale(1500) && t < scale(3400) ? (
          <div className="tk__notices">
            <p>你在看什么？</p>
            <p>你在看什么？</p>
            <p>你在看什么？</p>
          </div>
        ) : null}

        {alarm ? (
          <div className="tk__alarm">
            <p className="tk__alarm-title">{know ? '你知道得太多了' : '检测到未知模因异常入侵'}</p>
            <p className="tk__alarm-sub">SCP-LINK · 安全模块</p>
          </div>
        ) : null}

        <div className="tk__tabs">
          {TABS.map((name, i) => (
            <span key={name} className={dead > 4 - i || (i === 4 && view === 'me') ? 'tk__tab is-dead' : 'tk__tab'}>
              {name}
              {i === 3 && t > scale(1500) && t < scale(3400) ? <em className="tk__badge">99+</em> : null}
            </span>
          ))}
        </div>
      </div>

      {modal ? (
        <div className="tk__modal">
          <p>您已被取消所有权限</p>
          <button
            type="button"
            data-test="takeover-ok"
            onClick={() => {
              playSe('click')
              onDone()
            }}
          >
            确定
          </button>
        </div>
      ) : null}
    </div>
  )
}
