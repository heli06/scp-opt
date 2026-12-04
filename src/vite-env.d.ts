/// <reference types="vite/client" />

/** 由 vite.config.ts 的 define 注入，只带版本号和许可证，避免整份 package.json 进包 */
declare const __APP_VERSION__: string
declare const __APP_LICENSE__: string
/** 爱奇艺构建为「互动」，其它构建为「游戏」 */
declare const __GAME_WORD__: string
