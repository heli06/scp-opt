import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, unlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const pkg = JSON.parse(readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf8'))

const IQIYI_SDK = 'https://static-d.iqiyi.com/webplatform/jssdk/iqiyi.js'

/** 端内 WebView 的细节修正：禁掉下拉刷新/回弹和长按菜单，其余样式沿用 base.css */
const IQIYI_STYLE = `
html, body { overscroll-behavior: none; }
img { -webkit-user-drag: none; }
`

/**
 * 爱奇艺版显示文案替换表。只作用于 ts/tsx/json 源码，内部 id、组件名、CSS 类名不动；
 * 普通构建完全不加载这个插件。顺序很重要：长词 / 复合词在前。
 */
const IQIYI_TERMS: [string, string][] = [
  ['正在连接 SCP-LINK', '正在连接局务通'],
  ['SCP 基金会同人互动小说', '原创异常题材互动小说'],
  ['SCP基金会同人互动小说', '原创异常题材互动小说'],
  ['遭到多名被感染员工的围攻，受重伤昏迷', '遭到多名受影响员工阻拦，短暂失去意识'],
  ['在工位上猝死了。活活累死的', '在工位上晕倒了，听说是累的'],
  ['周哥死了', '周哥出事了'],
  ['只是毛细血管罢了', '只是个小角色罢了'],
  ['二级烫伤事故', '热水泼洒事件'],
  ['二级烫伤', '热水泼洒'],
  ['基金会前台公司', '管理局前台企业'],
  ['斯克兰顿现实稳定锚', '稳定锚'],
  ['SCP FOUNDATION', 'ANOMALY BUREAU'],
  ['SCP-CN-████', 'ACN-████'],
  ['SCP-CN-9527', '异常项目 CN-9527'],
  ['SCP-LINK', '局务通'],
  ['SCP-Link', '局务通'],
  ['SCP 基金会', '异常事务管理局'],
  ['SCP基金会', '异常事务管理局'],
  ['SCP文档', '项目档案'],
  ['SCP 文档', '项目档案'],
  ['SCP 内部分发', '内部资料'],
  ['SCP 项目', '异常项目'],
  ['SCP项目', '异常项目'],
  ['基金会', '管理局'],
  ['D 级人员', '外包调查员'],
  ['D级人员', '外包调查员'],
  ['逆模因制剂', '认知防护剂'],
  ['被模因感染', '受到认知干扰'],
  ['模因污染', '认知异常'],
  ['模因疫苗', '认知防护剂'],
  ['模因筛查', '认知状态筛查'],
  ['模因影响', '认知干扰影响'],
  ['模因感染', '认知异常'],
  ['模因', '认知干扰'],
  ['感染过程', '影响过程'],
  ['感染控制', '异常影响控制'],
  ['发生感染', '受到影响'],
  ['感染宿主', '影响宿主'],
  ['被感染员工', '受影响员工'],
  ['感染员工', '受影响员工'],
  ['感染者', '受影响人员'],
  ['收容', '管控'],
  ['特遣队', '应急处置队'],
  ['电击枪', '眩晕器'],
  ['扑倒', '拦住'],
  ['按倒', '拦住'],
  ['击倒', '制住'],
  ['围攻', '阻拦'],
  ['受重伤昏迷', '短暂失去意识'],
  ['重伤', '伤情'],
  ['猝死', '晕倒'],
  ['恐怖', '悬疑'],
  ['死亡', '出事'],
  ['癫痫', '闪烁'],
]

function iqiyiTerms(): Plugin {
  return {
    name: 'iqiyi-terms',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('node_modules')) return null
      const path = id.split('?')[0]
      // 普通版专用组件的样式也不留在爱奇艺包里
      if (/\.css$/.test(path)) {
        return code.replace(/\.title__(?:credits|warning-list)[^{]*\{[^}]*\}/g, '')
      }
      if (!/\.(ts|tsx|json)$/.test(path)) return null
      let out = code
      for (const [from, to] of IQIYI_TERMS) {
        if (out.includes(from)) out = out.split(from).join(to)
      }
      return out
    },
  }
}

/** 清掉 public/ 里被复制过来的原版 favicon，避免原徽记留在爱奇艺包里 */
function iqiyiCleanFavicon(): Plugin {
  return {
    name: 'iqiyi-clean-favicon',
    apply: 'build',
    closeBundle() {
      try {
        unlinkSync(fileURLToPath(new URL('./dist-iqiyi/favicon.svg', import.meta.url)))
      } catch {
        /* 本来就不存在 */
      }
    },
  }
}

/** 只有爱奇艺构建才注入 JSSDK 和端内样式，普通构建的 index.html 保持原样 */
function iqiyiPage(): Plugin {
  return {
    name: 'iqiyi-page',
    transformIndexHtml(html) {
      return {
        html: html.replace('./favicon.svg', './favicon-iqiyi.svg'),
        tags: [
          { tag: 'script', attrs: { src: IQIYI_SDK }, injectTo: 'head-prepend' },
          { tag: 'style', children: IQIYI_STYLE, injectTo: 'head' },
        ],
      }
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const iqiyi = mode === 'iqiyi'

  // 本地开发、Netlify、Vercel 都展示「联系作者」；正式打包在其它环境默认不带
  // 爱奇艺版本一律不带 QQ 群和赞赏码
  const contactHost =
    !iqiyi &&
    (command === 'serve' ||
      Boolean(process.env.NETLIFY) ||
      process.env.VERCEL === '1' ||
      process.env.CONTACT_PREVIEW === '1')

  return {
    base: './',
    // 只把用到的字段注入页面，避免整份 package.json 被打进产物
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_LICENSE__: JSON.stringify(pkg.license),
      // 爱奇艺版不允许出现「游戏」字样，文案统一换成「互动」；普通版仍是「游戏」
      __GAME_WORD__: JSON.stringify(iqiyi ? '互动' : '游戏'),
    },
    resolve: {
      alias: {
        '@contact': fileURLToPath(
          new URL(contactHost ? './src/ui/ContactPanel.tsx' : './src/ui/ContactPanelEmpty.tsx', import.meta.url),
        ),
        // 内容提示：爱奇艺版用独立组件，原版警告模块不进包
        '@advisory': fileURLToPath(
          new URL(
            iqiyi ? './src/ui/ContentAdvisoryIqiyi.tsx' : './src/ui/ContentAdvisory.tsx',
            import.meta.url,
          ),
        ),
        // 版权相关：爱奇艺版整体换成空组件，版权文案与外链不进包
        '@credits': fileURLToPath(
          new URL(iqiyi ? './src/ui/CreditsEmpty.tsx' : './src/ui/Credits.tsx', import.meta.url),
        ),
        // 组织徽记：爱奇艺版换成中性守护徽记，原三箭头 SVG 不进包
        '@emblem': fileURLToPath(
          new URL(iqiyi ? './src/ui/EmblemsIqiyi.tsx' : './src/ui/Emblems.tsx', import.meta.url),
        ),
        // 存档后端：幻光 SDK / 爱奇艺端内 Storage
        '@save-transport': fileURLToPath(
          new URL(
            iqiyi ? './src/core/backends/iqiyi.ts' : './src/core/backends/lumimaker.ts',
            import.meta.url,
          ),
        ),
        // 激励广告：只有爱奇艺版拉起，其它构建是空实现
        '@reward-ad': fileURLToPath(
          new URL(iqiyi ? './src/core/ads/iqiyi.ts' : './src/core/ads/noop.ts', import.meta.url),
        ),
      },
    },
    plugins: [
      react(),
      ...(iqiyi ? [iqiyiTerms()] : []),
      ...(iqiyi && command === 'build' ? [iqiyiPage(), iqiyiCleanFavicon()] : []),
    ],
    server: {
      host: true,
      port: 5173,
    },
    build: {
      outDir: iqiyi ? 'dist-iqiyi' : 'dist',
      assetsDir: 'assets',
      // 端内 WebView 版本参差，爱奇艺版把语法降一档，避免老 WebView 不认识 ?. 之类
      target: iqiyi ? 'es2018' : 'es2020',
      emptyOutDir: true,
    },
  }
})
