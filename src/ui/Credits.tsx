import { TitleModal } from './TitleModal'

/** 普通构建：标题页的「版权相关」入口与弹窗 */
export function CreditsMenuItem({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="title__menu-item" type="button" data-test="title-credits" onClick={onOpen}>
      <span className="title__menu-label">版权相关</span>
      <em className="title__menu-sub">COPYRIGHT</em>
    </button>
  )
}

export function CreditsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return (
    <TitleModal kicker="COPYRIGHT" title="版权相关" onClose={onClose}>
      <div className="title__credits">
        <p>《降本增效》· SCP 基金会同人互动小说</p>
        <p>
          大肥鱼 Q 版立绘：
          <a href="https://github.com/TreapGoGo/deepseek-whale-girl" target="_blank" rel="noreferrer">
            TreapGoGo/deepseek-whale-girl
          </a>
          （MIT License, Copyright (c) 2026 TreapGoGo）
        </p>
        <p>
          扩展素材：
          <a href="https://github.com/AATINF/deepseek-whale-girl-assets" target="_blank" rel="noreferrer">
            AATINF/deepseek-whale-girl-assets
          </a>
          （AI 生成），已做抠图与裁切。
        </p>
        <p>引擎：React + Vite + TypeScript · 播放平台：幻光文游</p>
        <p>License: {__APP_LICENSE__}</p>
      </div>
      <div className="title__card-actions">
        <button className="title__btn is-primary" type="button" onClick={onClose}>
          关闭
        </button>
      </div>
    </TitleModal>
  )
}
