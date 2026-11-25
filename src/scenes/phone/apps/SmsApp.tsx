import { useGame } from '../../../core/store'

/** 短信：只有一条来自音浪科技的访客许可 */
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
              李原先生您好，您的临时访客申请已通过。生效时间 今日 13:00–18:00，凭本短信与身份证件于前台换取访客卡。
              {expired ? '【已过期】' : ''}
            </p>
          </div>
        ) : (
          <p className="link-empty">暂无短信</p>
        )}
      </div>
    </div>
  )
}
