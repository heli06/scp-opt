# 降本增效

SCP 基金会题材的互动小说。玩家通过手机界面、聊天记录、任务卷宗和两个实时关卡推进剧情，共七幕。

## 技术栈

React + Vite + TypeScript。存档在浏览器本地，开发模式下可以跳转检查点。

## 常用命令

```bash
npm run dev          # 开发服务器，默认 http://localhost:5173
npm run build        # tsc --noEmit + vite build
npm run validate     # 剧本结构校验（标签、等待标记、会话、区域）
npm run test:play    # 真实浏览器从 reset 玩到自由探索，验收标准
npm run test:probe   # 串行跑全部分片测试
```

`test:play` 和 `test:probe` 需要先开着 `npm run dev`，并使用本机 Edge（`scripts/lib/harness.mjs` 里的路径可改）。

## 七幕

1. 进入基金会、装 SCP-Link 和大肥鱼
2. 茶水间烫伤：审讯、推理、OA
3. 音浪摇一摇广告：疫苗、钓鱼、莉娜的手机
4. 夜探音浪：地图潜入、窃听器
5. 数据中心：三人小组、无人机引诱、闪光弹
6. 终局：邮件分析、夺权、劝降、稳定锚防守
7. 日后谈：醒来、站点通报、SCP-9527、莉娜与兔兔的微信

## 目录

```
src/
  content/      七章剧本 JSON（ch01-ch07）
  core/         状态机（store/script）、存档、时间解析、音频
  data/         任务、推理、邮件、聊天记录等纯数据
  scenes/       手机、地图、过场、小游戏、夺权演出
  styles/       按应用拆分的样式（base/phone/map/link/apps/stage/reason/chat/overrides）
scripts/
  play.mjs      全流程验收
  lib/harness.mjs  浏览器基座（启动、点击、截图、导航）
  probe-*.mjs   分片回归
  run-probes.mjs 串行 runner
  validate.mjs  剧本结构校验
docs/           文案审阅稿
```

## 调试

- `?debug=1` 打开右上角检查点菜单，共 28 个。
- `?cp=22` 按序号跳转，`?cp=cp.ch06.anchor` 按标记跳转。
- `?reset=1` 清空本地存档，回到标题页。
- `?skipTitle=1` 开发模式跳过标题页直接开始；`?cp=` / `?step=` 也会自动跳过标题页。

## 测试约定

- UI 改动必须跑 `npm run test:play`，只点 DOM 的 `.click()` 会绕过遮挡和层级问题。
- 关键交互统一带 `data-test`，脚本不依赖样式类名。
- 分片测试失败时会在 `prototype/probe/` 留截图。

## 素材署名

- 大肥鱼 Q 版立绘基于 [TreapGoGo/deepseek-whale-girl](https://github.com/TreapGoGo/deepseek-whale-girl)（MIT License, Copyright (c) 2026 TreapGoGo）的角色设定；扩展素材来自 [AATINF/deepseek-whale-girl-assets](https://github.com/AATINF/deepseek-whale-girl-assets)（AI 生成），已做抠图与裁切。
