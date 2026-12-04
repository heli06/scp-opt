/**
 * 存档传输层的统一契约。
 *
 * 幻光构建走 @66rpg/lumimaker-sdk（见 backends/lumimaker.ts），
 * 爱奇艺构建走端内 Storage 桥接（见 backends/iqiyi.ts）。
 * 两边由 vite alias `@save-transport` 在构建期切换，业务侧只认这个接口。
 */
export interface SaveTransport {
  /** 这个平台的存档现在能不能用；false 时游戏照常玩，但不保存 */
  ready(): Promise<boolean>
  /** 读原始存档字符串；null / 空串表示还没有存档 */
  read(): Promise<string | null>
  /** 写原始存档字符串；失败由实现内部兜底，不抛给业务 */
  write(text: string): Promise<void>
}
