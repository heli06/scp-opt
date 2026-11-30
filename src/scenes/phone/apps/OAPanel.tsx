import { useEffect, useRef, useState } from 'react'
import { playSe } from '../../../core/audio'
import { useGame } from '../../../core/store'
import { MemeCanvas } from './MemeCanvas'

const DURATIONS = ['30 分钟', '1 小时', '2 小时']
const REASONS = ['需要验证模因载体', '例行排查', '组长指派']

/** 下拉选择：点开是列表，选完收起 */
function Select({
  value,
  options,
  placeholder,
  onChange,
}: {
  value: string | null
  options: string[]
  placeholder: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="oa__sel">
      <button
        className={value ? 'oa__selbtn is-on' : 'oa__selbtn'}
        type="button"
        onClick={() => {
          playSe('click')
          setOpen((o) => !o)
        }}
      >
        <span className="oa__selval">{value ?? placeholder}</span>
        <span className="oa__selarrow">{open ? '▴' : '▾'}</span>
      </button>
      {open ? (
        <div className="oa__opts">
          {options.map((o) => (
            <button
              key={o}
              className={o === value ? 'oa__opt is-on' : 'oa__opt'}
              type="button"
              onClick={() => {
                playSe('click')
                onChange(o)
                setOpen(false)
              }}
            >
              {o}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function OAPanel({
  form,
  tasks,
  onClose,
}: {
  form: string
  /** 可关联的任务，形如「T-20261125-02 音浪摇一摇广告异常调查」 */
  tasks: string[]
  onClose: () => void
}) {
  if (form === 'vaccine') return <VaccineForm onClose={onClose} />
  if (form === 'phish') return <PhishForm onClose={onClose} />
  if (form === 'team') return <TeamForm onClose={onClose} />
  if (form === 'hypno') return <HypnoForm onClose={onClose} />
  return <DTestForm tasks={tasks} onClose={onClose} />
}

/** 远程精神催眠 + 同步模因：批准，但要强模因才压得住 */
function HypnoForm({ onClose }: { onClose: () => void }) {
  const flags = useGame((s) => s.flags)
  const [strength, setStrength] = useState<'weak' | 'strong'>('weak')
  const [made, setMade] = useState<'weak' | 'strong' | null>(() => {
    const m = flags['meme.made']
    // 只有强模因批准后入口才会关；刷新回来要能重新打开已生成的图
    if (flags['oa.hypno.done'] === true && (m === 'weak' || m === 'strong')) return m
    return null
  })
  const [copied, setCopied] = useState(false)
  const strongOpen = flags['oa.hypno.strong.available'] === true

  const submit = () => {
    if (strength === 'strong' && !strongOpen) return
    playSe('open')
    const st = useGame.getState()
    st.setFlag('meme.made', strength)
    if (strength === 'weak') {
      st.setFlag('hypno.weak.done', true)
      st.setFlag('meme.kind', 'weak')
    } else {
      st.setFlag('oa.hypno.done', true)
      st.setFlag('meme.kind', 'strong')
    }
    setCopied(false)
    setMade(strength)
  }

  if (made) {
    const no = made === 'weak' ? 1 : 2
    return (
      <div className="oa">
        <h3 className="oa__title">远程精神催眠 / 同步模因 · 已生成</h3>
        <p className="oa__hint">大肥鱼：模因图已生成，复制后去微信发给莉娜。</p>
        <MemeCanvas variant={made} className="oa__meme" />
        <p className="oa__meme-cap">{made === 'weak' ? `标准模因图 #${no}` : `强模因图 #${no}`}</p>
        <p className="oa__hint">心理暗示载体 · 仅限本次行动</p>
        <button
          className={copied ? 'oa__copy is-on' : 'oa__copy'}
          type="button"
          onClick={() => {
            playSe('click')
            useGame.getState().setClipboard(made === 'weak' ? 'MEME-1' : 'MEME-2')
            setCopied(true)
          }}
        >
          {copied ? '已复制' : '复制'}
        </button>
        <p className="oa__hint">复制后到微信里发送，对方看图即完成催眠。</p>
        <button
          className={copied ? 'oa__submit' : 'oa__submit is-off'}
          type="button"
          disabled={!copied}
          onClick={onClose}
        >
          关闭
        </button>
      </div>
    )
  }

  return (
    <div className="oa">
      <h3 className="oa__title">远程精神催眠 / 同步模因</h3>
      <p className="oa__hint">申请人：李原 · HZ-0417 · 外勤 3 组</p>
      <div className="oa__warn">
        <p>用途：对目标实施短时精神催眠，同步感官画面。</p>
        <p>注意：目标精神抗性未知，必要时提升模因强度。</p>
      </div>

      <div className="oa__field">
        <span className="oa__label">模因强度</span>
        <div className="oa__pills">
          <button
            type="button"
            className={strength === 'weak' ? 'oa__pill is-on' : 'oa__pill'}
            onClick={() => setStrength('weak')}
          >
            标准
          </button>
          <button
            type="button"
            className={
              strongOpen
                ? strength === 'strong'
                  ? 'oa__pill is-on'
                  : 'oa__pill'
                : 'oa__pill is-off'
            }
            disabled={!strongOpen}
            onClick={() => setStrength('strong')}
          >
            强模因
          </button>
        </div>
        <p className="oa__hint">
          {strongOpen ? '强模因已解锁。' : ''}
        </p>
      </div>

      <p className="oa__hint">提交后 SCP-Link 会生成模因图，复制后去微信发给目标。</p>
      <button
        className={strength === 'strong' && !strongOpen ? 'oa__submit is-off' : 'oa__submit'}
        type="button"
        disabled={strength === 'strong' && !strongOpen}
        onClick={submit}
      >
        提交申请
      </button>
    </div>
  )
}

/** 机动特遣队支援申请：这次会被系统打回 */
function TeamForm({ onClose }: { onClose: () => void }) {
  return (
    <div className="oa">
      <h3 className="oa__title">机动特遣队支援申请</h3>
      <p className="oa__hint">申请人：李原 · HZ-0417 · 外勤 3 组</p>
      <div className="oa__warn">
        <p>申请理由：音浪科技存在模因载体，建议派遣机动特遣队介入。</p>
        <p>优先级：中</p>
      </div>
      <button
        className="oa__submit"
        type="button"
        onClick={() => {
          playSe('open')
          useGame.getState().setFlag('oa.team.submitted', true)
          onClose()
        }}
      >
        提交申请
      </button>
    </div>
  )
}

/** 钓鱼攻击工具：选伪造的信息类型，系统生成对应的诱饵链接 */
const PHISH_TYPES = ['会议通知', '版本更新', '外卖红包', '公司福利', '二次元周边', '健身器材', '理财讲座']

function PhishForm({ onClose }: { onClose: () => void }) {
  const flags = useGame((s) => s.flags)
  const [type, setType] = useState<string | null>(null)
  // 已生成就恢复到复制页；发错类型后回到选择页，允许重新生成
  const [made, setMade] = useState(flags['phish.link'] !== undefined && flags['phish.wrong'] !== true)
  const [copied, setCopied] = useState(false)

  const link = String(flags['phish.link'] ?? '')
  const code = String(flags['phish.code'] ?? '')
  const tip = String(flags['phish.tip'] ?? '')

  const submit = () => {
    if (!type) return
    playSe('open')
    const st = useGame.getState()
    const bait =
      type === '二次元周边'
        ? '【限时】原神新手办发售！点开看看 →'
        : type === '健身器材'
          ? '【限时】家用划船机五折，点开看看 →'
          : type === '会议通知'
            ? '【重要】Q4 全员会议议程更新，请点开确认 →'
            : type === '版本更新'
              ? '【紧急】办公套件安全更新，请立即点开安装 →'
              : type === '外卖红包'
                ? '【限时】午餐红包已到账，点开领取 →'
                : type === '公司福利'
                  ? '【福利】年度体检预约通道已开放，点开选时间 →'
                  : '【讲座】个人理财公开课报名，点开查看 →'
    st.setFlag('phish.type', type)
    st.setFlag('phish.link', bait)
    // 给一个“看起来像链接”的短码，但不含协议、也不是 a 标签，避免被判外链
    st.setFlag('phish.code', 'YL-' + Math.random().toString(36).slice(2, 8).toUpperCase())
    st.setFlag('phish.tip', `伪装说明：以「${type}」为诱饵，目标点开即注入远程控制程序。`)
    st.setFlag('oa.phish.done', true)
    st.setFlag('phish.sent', false)
    st.setFlag('phish.wrong', false)
    st.setFlag('phish.sent.ok', false)
    setMade(true)
  }

  if (made) {
    return (
      <div className="oa">
        <h3 className="oa__title">钓鱼攻击工具 · 已生成</h3>
        <p className="oa__hint">{tip}</p>
        <div className="oa__link">
          <div className="oa__linkmain">
            <p className="oa__linktext">{link}</p>
            <p className="oa__linkcode">网页链接 · {code}</p>
          </div>
          <button
            className="oa__copy"
            type="button"
            onClick={() => {
              playSe('click')
              useGame.getState().setClipboard(link)
              setCopied(true)
            }}
          >
            复制
          </button>
        </div>
        <p className="oa__hint">复制后到微信里发给目标，对方点开即完成注入。</p>
        <button
          className={copied ? 'oa__submit' : 'oa__submit is-off'}
          type="button"
          disabled={!copied}
          onClick={onClose}
        >
          关闭
        </button>
      </div>
    )
  }

  return (
    <div className="oa">
      <h3 className="oa__title">钓鱼攻击工具</h3>
      <p className="oa__hint">申请人：李原 · HZ-0417 · 外勤 3 组</p>

      <div className="oa__field">
        <span className="oa__label">伪造信息类型</span>
        <Select
          value={type}
          options={PHISH_TYPES}
          placeholder="请选择诱饵类型"
          onChange={setType}
        />
      </div>

      <p className="oa__hint">工具会按所选类型生成一条带注入载荷的链接。</p>

      <button
        className={type ? 'oa__submit' : 'oa__submit is-off'}
        type="button"
        disabled={!type}
        onClick={submit}
      >
        {type ? '提交申请' : '请先选择类型'}
      </button>
    </div>
  )
}

function DTestForm({ tasks, onClose }: { tasks: string[]; onClose: () => void }) {
  const [task, setTask] = useState<string | null>(null)
  const [dur, setDur] = useState<string | null>(null)
  const [reason, setReason] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const ready = task !== null && dur !== null && reason !== null
  // 这次要申请的是音浪那条任务；选错了会被打回
  const right = tasks.find((t) => t.includes('音浪'))

  const submit = () => {
    if (!ready) return
    if (!right || task !== right) {
      playSe('deny')
      setErr('关联任务与本次申请类型不匹配，请重新选择。')
      return
    }
    playSe('open')
    const st = useGame.getState()
    st.setFlag('oa.dtest.submitted', true)
    onClose()
  }

  return (
    <div className="oa">
      <h3 className="oa__title">D 级人员测试申请</h3>
      <p className="oa__hint">申请人：李原 · HZ-0417 · 外勤 3 组</p>

      <div className="oa__field">
        <span className="oa__label">关联任务</span>
        <Select
          value={task}
          options={tasks}
          placeholder="请选择要关联的任务"
          onChange={(v) => {
            setTask(v)
            setErr(null)
          }}
        />
      </div>

      <div className="oa__field">
        <span className="oa__label">实验时长</span>
        <Select value={dur} options={DURATIONS} placeholder="请选择时长" onChange={setDur} />
      </div>

      <div className="oa__field">
        <span className="oa__label">申请理由</span>
        <Select value={reason} options={REASONS} placeholder="请选择理由" onChange={setReason} />
      </div>

      {err ? <p className="oa__err">{err}</p> : null}

      <button className={ready ? 'oa__submit' : 'oa__submit is-off'} type="button" disabled={!ready} onClick={submit}>
        {ready ? '提交申请' : '请先填写完整'}
      </button>
    </div>
  )
}

function VaccineForm({ onClose }: { onClose: () => void }) {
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

      {stage === 'meme' ? <MemeView onDone={() => setStage('done')} /> : null}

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
              useGame.getState().setFlag('oa.vax.done', true)
              onClose()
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
      for (let i = 12; i >= 0; i--) {
        const s = 26 + i * 22
        const flip = (i + Math.floor(t * 7)) % 2 === 0
        ctx.strokeStyle = flip ? 'rgba(240,246,255,0.92)' : 'rgba(6,8,12,0.92)'
        ctx.lineWidth = flip ? 5 : 3
        ctx.strokeRect(-s / 2, -s / 2, s, s)
      }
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
