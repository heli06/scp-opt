import { useGame } from '../../../core/store'

/** 短信：访客许可、过期提醒 */
export function SmsApp({ onBack }: { onBack: () => void }) {
  const flags = useGame((s) => s.flags)
  const has = flags['sms.permit'] === true
  const expired = flags['sms.expired'] === true

  return (
    <div className="sms">
      <div className="appwin__bar">
        <button className="appwin__back" type="button" onClick={onBack} aria-label="关闭">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="appwin__title">短信</span>
        <span className="appwin__spacer" />
      </div>
      <div className="wx__body">
        {has ? (
          <div className="wx__msg is-other sms__msg">
            <p className="sms__from">音浪科技 · 访客中心</p>
            <p>
              李原先生您好，您的临时访问许可已生效。有效期至今日 18:00，凭本短信与证件从南门进入。
              {expired ? '【已过期】' : ''}
            </p>
          </div>
        ) : null}
        {expired ? (
          <div className="wx__msg is-other sms__msg">
            <p className="sms__from">音浪科技 · 访客中心</p>
            <p>【音浪科技】李原先生，您的临时访问许可已于今日 18:00 到期，门禁权限已关闭。今日不可再次提交申请</p>
          </div>
        ) : null}
        {!has && !expired ? <p className="link-empty">暂无短信</p> : null}
      </div>
    </div>
  )
}
