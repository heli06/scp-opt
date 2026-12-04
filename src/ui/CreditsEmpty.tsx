/** 爱奇艺构建：不展示版权入口，也不把版权文案打进产物 */
export function CreditsMenuItem({ onOpen: _onOpen }: { onOpen: () => void }) {
  void _onOpen
  return null
}

export function CreditsModal({ open: _open, onClose: _onClose }: { open: boolean; onClose: () => void }) {
  void _open
  void _onClose
  return null
}
