import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'

const TASK_OPTIONS = ['T-20261124-01 茶水间烫伤事故', 'T-20261125-02 音浪摇一摇广告异常调查']
const DURATIONS = ['30 分钟', '1 小时', '2 小时']
const REASONS = ['需要验证模因载体', '例行排查', '组长指派']

/** OA 表单：全部是选择，不打字 */
export function OAPanel({ form }: { form: string }) {
  if (form === 'vaccine') return <VaccineForm />
  return <DTestForm />
}

function DTestForm() {
  const done = useGame((s) => s.flags['oa.dtest.done'] === true)
  const [task, setTask] = useState<string | null>(null)
  const [dur, setDur] = useState<string | null>(null)
  const [reason, setReason] = useState<string | null>(null)
  const [stage, setStage] = useState<'form' | 'waiting' | 'rejected'>('form')

  useEffect(() => {
    if (stage !== 'waiting') return
    const t = window.setTimeout(() => setStage('rejected'), 2200)
    return () => window.clearTimeout(t)
  }, [stage])

  const canSubmit = task !== null && dur !== null && reason !== null

  return (
    <div className="oa">
      <h3 className="oa__title">D 级人员测试申请</h3>
      <p className="oa__hint">申请人：李原 · HZ-0417 · 外勤 3 组</p>

      <div className="oa__field">
        <span className="oa__label">关联任务</span>
        <div className="oa__chips">
          {TASK_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              className={task === t ? 'oa__chip is-on' : 'oa__chip'}
              onClick={() => {
                playSe('click')
                setTask(t)
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="oa__field">
        <span className="oa__label">使用时长</span>
        <div className="oa__chips">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={dur === d ? 'oa__chip is-on' : 'oa__chip'}
              onClick={() => {
                playSe('click')
                setDur(d)
              }}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="oa__field">
        <span className="oa__label">申请理由</span>
        <div className="oa__chips">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              className={reason === r ? 'oa__chip is-on' : 'oa__chip'}
              onClick={() => {
                playSe('click')
                setReason(r)
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {stage === 'form' ? (
        <button
          className={canSubmit ? 'oa__submit' : 'oa__submit is-off'}
          type="button"
          disabled={!canSubmit}
          onClick={() => {
            playSe('open')
            setStage('waiting')
          }}
        >
          {canSubmit ? '提交申请' : '请先填写完整'}
        </button>
      ) : null}

      {stage === 'waiting' ? (
        <div className="oa__waiting">
          <span className="oa__spin" />
          审批中 · 已提交至站点管理组
        </div>
      ) : null}

      {stage === 'rejected' ? (
        <div className="oa__reject">
          <p className="oa__rejectfrom">自动审批系统 · 司南</p>
          <p className="oa__rejectbody">
            降本增效期间，D 级人员配额不足，暂无法提供测试人员。
            <br />
            申请编号 OA-20261125-0087 已关闭。
          </p>
          <button
            className="oa__rejectbtn"
            type="button"
            onClick={() => {
              playSe('close')
              if (!done) useGame.getState().setFlag('oa.dtest.done', true)
            }}
          >
            关闭
          </button>
        </div>
      ) : null}
    </div>
  )
}

function VaccineForm() {
  const done = useGame((s) => s.flags['oa.vax.done'] === true)
  const [stage, setStage] = useState<'intro' | 'meme' | 'done'>('intro')

  return (
    <div className="oa">
      <h3 className="oa__title">广谱模因疫苗</h3>
      <p className="oa__hint">接种方式：观看载体图像一次，全程约 3 秒</p>

      {stage === 'intro' ? (
        <>
          <div className="oa__warn">
            <p>载体图像会对认知产生短暂影响，属正常反应。</p>
            <p>接种后 24 小时内请勿驾驶或操作收容设备。</p>
          </div>
          <button
            className="oa__submit"
            type="button"
            onClick={() => {
              playSe('open')
              setStage('meme')
            }}
          >
            查看载体
          </button>
        </>
      ) : null}

      {stage === 'meme' ? (
        <MemeView
          onDone={() => {
            setStage('done')
          }}
        />
      ) : null}

      {stage === 'done' ? (
        <>
          <div className="oa__ok">
            <p>接种完成。</p>
            <p className="oa__oksub">李原 · HZ-0417 · 状态：已接种</p>
          </div>
          <button
            className="oa__submit"
            type="button"
            onClick={() => {
              playSe('click')
              if (!done) useGame.getState().setFlag('oa.vax.done', true)
            }}
          >
            完成
          </button>
        </>
      ) : null}
    </div>
  )
}

/** 模因载体：纯代码绘制的闪烁几何图形 */
function MemeView({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = 620
    const h = 620
    canvas.width = w * dpr
    canvas.height = h * dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    let raf = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = (now - start) / 1000
      ctx.fillStyle = '#05060a'
      ctx.fillRect(0, 0, w, h)
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.rotate(Math.sin(t * 0.6) * 0.12)
      // 同心正方形环
      for (let i = 12; i >= 0; i--) {
        const s = 26 + i * 22
        const flip = (i + Math.floor(t * 7)) % 2 === 0
        ctx.strokeStyle = flip ? 'rgba(240,246,255,0.92)' : 'rgba(6,8,12,0.92)'
        ctx.lineWidth = flip ? 5 : 3
        ctx.strokeRect(-s / 2, -s / 2, s, s)
      }
      // 中心点
      ctx.beginPath()
      ctx.arc(0, 0, 9 + Math.sin(t * 9) * 2, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(224,82,82,0.95)'
      ctx.fill()
      ctx.restore()

      if (now - start < 2600) raf = requestAnimationFrame(draw)
      else onDone()
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  return (
    <div className="meme">
      <canvas ref={ref} className="meme__cv" />
      <p className="meme__note">请保持注视 3 秒</p>
    </div>
  )
}
