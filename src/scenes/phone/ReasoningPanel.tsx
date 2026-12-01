import { useState } from 'react'
import { playSe } from '../../core/audio'
import { useGame } from '../../core/store'
import { slotsOf, isDone } from '../../core/reason'
import { blankCount, caseOf, piecesOf } from '../../data/reasoning'

/**
 * 推理卷宗：完形填空。
 * 填满 → 提交 → 错的只说「有几处不对」→ 大肥鱼可以帮修一处。
 */
export function ReasoningPanel({ caseId, onClose }: { caseId: string; onClose: () => void }) {
  const flags = useGame((s) => s.flags)
  const c = caseOf(caseId)
  const slots = c ? slotsOf(flags, caseId) : []
  const done = c ? isDone(flags, caseId) : false
  const initialWrong = c ? slots.reduce((n, v, i) => (v !== null && v !== c.answers[i] ? n + 1 : n), 0) : 0
  const [active, setActive] = useState<number | null>(null)
  const [wrong, setWrong] = useState<number | null>(initialWrong > 0 ? initialWrong : null)
  const [offer, setOffer] = useState(initialWrong > 0)
  const [fixed, setFixed] = useState<number | null>(null)

  if (!c) return null
  const total = blankCount(c)
  const full = slots.every((v) => v !== null)

  const putWord = (word: string) => {
    playSe('click')
    const at = active !== null ? active : slots.findIndex((v) => v === null)
    if (at < 0) return
    useGame.getState().setReasonSlot(caseId, at, word)
    // 自动跳到下一个空
    const next = slots.findIndex((v, i) => v === null && i !== at)
    setActive(next >= 0 ? next : null)
    setWrong(null)
  }

  const clearAt = (i: number) => {
    playSe('click')
    useGame.getState().setReasonSlot(caseId, i, null)
    setActive(i)
    setWrong(null)
  }

  const submit = () => {
    playSe('click')
    const n = useGame.getState().submitReason(caseId)
    setWrong(n)
    setOffer(n > 0)
  }

  const help = () => {
    playSe('click')
    const st = useGame.getState()
    const fixedAt = st.helpReason(caseId)
    if (fixedAt >= 0) {
      setFixed(fixedAt)
      window.setTimeout(() => setFixed(null), 1600)
    }
    // 修完再数一遍
    const after = caseId
    window.setTimeout(() => {
      const g = useGame.getState()
      const left = g.flags[`reason.${after}.done`] === true ? 0 : countWrong(g.flags)
      setWrong(left)
      setOffer(left > 0)
    }, 30)
  }

  /** 本组件内数错处：和 core/reason 同一套规则 */
  const countWrong = (f: typeof flags) => {
    const s = slotsOf(f, caseId)
    let n = 0
    for (let i = 0; i < s.length; i++) if (s[i] !== null && s[i] !== c.answers[i]) n += 1
    return n
  }

  return (
    <div className="reason">
      <div className="reason__scrim" onClick={done ? onClose : undefined} />
      <div className="reason__sheet">
        <div className="reason__bar">
          <button className="appwin__back" type="button" onClick={onClose} aria-label="返回">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="reason__title">{c.title}</span>
          <span className="reason__count">
            {slots.filter((v) => v !== null).length}/{total}
          </span>
        </div>

        <div className="reason__body">
          {c.sentences.map((line, li) => (
            <p key={li} className="reason__line">
              {piecesOf(line).map((p, pi) =>
                'text' in p ? (
                  <span key={pi}>{p.text}</span>
                ) : (
                  <button
                    key={pi}
                    type="button"
                    data-slot={p.blank}
                    className={
                      'reason__blank' +
                      (done
                        ? ' is-done'
                        : fixed === p.blank
                          ? ' is-fixed'
                          : active === p.blank
                            ? ' is-on'
                            : slots[p.blank]
                              ? ' is-filled'
                              : '')
                    }
                    onClick={() => (done ? undefined : slots[p.blank] ? clearAt(p.blank) : setActive(p.blank))}
                  >
                    {slots[p.blank] ?? '　　'}
                  </button>
                ),
              )}
            </p>
          ))}

          {done ? (
            <div className="reason__done">
              <p className="reason__done-title">结论已归档</p>
              <p className="reason__done-text">{c.conclusion}</p>
            </div>
          ) : null}
        </div>

        {!done ? (
          <>
            <div className="reason__bank">
              {c.bank.map((w, i) => (
                <button key={`${w}-${i}`} type="button" data-test="reason-word" className="reason__word" onClick={() => putWord(w)}>
                  {w}
                </button>
              ))}
            </div>

            <div className="reason__foot">
              {wrong !== null && wrong > 0 ? (
                <p className="reason__wrong">有 {wrong} 处对不上</p>
              ) : full ? (
                <p className="reason__hint">点「提交推理」看看对不对</p>
              ) : (
                <p className="reason__hint">选一个空，再从下面挑词</p>
              )}
              <button
                type="button"
                data-test="reason-submit" className={full ? 'reason__submit' : 'reason__submit is-off'}
                disabled={!full}
                onClick={submit}
              >
                提交推理
              </button>
            </div>

            {offer ? (
              <div className="reason__pet">
                <span className="reason__pet-name">大肥鱼</span>
                <p className="reason__pet-text">
                  {fixed !== null ? `第 ${fixed + 1} 空我改好了` : '主人要我帮忙吗？'}
                </p>
                <div className="reason__pet-acts">
                  <button type="button" className="reason__pet-btn" onClick={help}>
                    帮我修正一个错误
                  </button>
                  <button type="button" className="reason__pet-btn is-ghost" onClick={() => setOffer(false)}>
                    让我自己来
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="reason__foot">
            <button type="button" data-test="reason-close" className="reason__submit" onClick={onClose}>
              收起卷宗
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
