<div align="center">

# LOOPZLX

**赛博终端风个人主页 —— 一台跑在浏览器里的机器**

纯静态 · 无后端 · 数据存 `localStorage` · PWA 可离线

[![站点](https://img.shields.io/badge/%E4%B8%BB%E7%AB%99-loopzlx.vercel.app-00d4ff?style=flat-square)](https://loopzlx.vercel.app)
[![镜像](https://img.shields.io/badge/%E9%95%9C%E5%83%8F-GitHub%20Pages-8a2be2?style=flat-square)](https://loopzlx.github.io/)
[![版本](https://img.shields.io/badge/dynamic/json?style=flat-square&color=2ea043&label=version&url=https%3A%2F%2Floopzlx.vercel.app%2Fversion.json&query=%24.version)](version.json)
[![PWA](https://img.shields.io/badge/PWA-offline%20ready-ff69b4?style=flat-square)](#离线与低功耗)

</div>

---

## 一眼看全

| ✦ 终端 | ▶ GameHub | ⚙ Tools |
|:--|:--|:--|
| 数字雨、8 套主题、37 条命令、成就系统、音乐播放器、贡献墙贪吃蛇 | osu! 四模式 + 回放、Celeste 手感复刻 + 关卡编辑器、2048 / 贪吃蛇 / 扫雷 | VPN 节点管理器、综合工具箱、局域网分享、存档工具箱、`/diag` 自检 |

## 快速开始

```bash
# 必须走 http 服务：直接双击打开会因 fetch 被拦截而缺模块
python3 -m http.server 8770
# 然后打开 http://localhost:8770/load.html
```

入口链路：`index.html`（开机动画）→ `load.html`（外壳，按顺序懒加载各模块）。

## 目录

```text
index.html / load.html               开机动画 / 外壳
html/wiki/                           站点百科（wiki.html 中 / wiki.en.html 英）
html/tools/                          Tools 工具箱的三个独立页面
html/home/, html/osu…                主页片段与各覆盖层片段
404.html · admin.html                404 页 / 后台
css/style.css                        站点样式
css/tailwind.local.css               Tailwind 编译产物（勿手改）
js/app/ · js/loaders/                主页、终端、存档工具箱、成就、播放器与各模块 loader
js/osu/ · js/celeste/ · js/gamehub/  三个游戏模块
img/projects/                        「精选作品」封面（SVG，深/浅主题各一套）
tools/                               build.mjs / build-tailwind.mjs / build-icons.mjs
tests/                               Playwright 回归脚本 01–31（run.sh 按编号依次跑）+ tests/unit/ node 单测
version.json                         版本号与站点域名（siteUrl）—— 只在这里改
```

## 构建与发布

```bash
npm install        # 仅为 Tailwind；运行站点本身不需要 node
npm run build:all  # = build:css + build:icons + build（版本号 / sw.js / robots / sitemap）
```

> **三条铁律**
>
> 1. 改版本号：只改 `version.json`，再跑 `npm run build`。
> 2. 改域名：只改 `version.json` 的 `siteUrl`，og / canonical / sitemap 自动同步。
> 3. 动了 html/js 里的 Tailwind 类名，必须重跑 `build:css`。

提交时把生成物（`sw.js`、`load.html` 里的 `?v=`、`css/tailwind.local.css` 等）一并带上，CI 会检查。

## 测试

```bash
bash tests/run.sh                                        # 默认端口 8770
PORT=8771 CHROMIUM=/path/to/chrome OUT_DIR=./out bash tests/run.sh
```

依赖 `python3` + `playwright`（`pip install playwright && playwright install chromium`），CI 见 `.github/workflows/test.yml`。

<details>
<summary><b>离线与低功耗</b></summary>

- Service Worker 预缓存全站静态文件：代码走网络优先、断网回落缓存，图片走缓存优先。
- 低功耗模式（外观面板）：停掉数字雨 / 贡献墙蛇 / 频谱，关毛玻璃与 CSS 动画。

</details>

<details>
<summary><b>外部依赖</b></summary>

| 用途 | 来源 | 不可用时 |
|:--|:--|:--|
| 音乐 | `js/app/ui/audio-player.js` 歌单配置，音频托管在 `loopzlx-music` | 播放器不可用，其余正常 |
| 图标 | Font Awesome（cdnjs） | 图标缺失，布局不变形 |

除上述之外站点自给自足，功能降级不影响其他部分。

</details>

<details>
<summary><b>安全约定（改代码前必读）</b></summary>

- 任何来自存档码、分享链接、导入文件（`.osz` 等）或外部接口的字符串，写入 `innerHTML` 前必须转义（各文件内的 `esc()`）；能用 `textContent` 就用 `textContent`。
- 存档码导入只接受白名单 key；分享链接只预填、不自动写入。

</details>

## 更多

- 更新记录：站内 `/changelog`（数据来自 `version.json` 的 `changelog` 数组，旧的 txt 流水已删除）
- 开发约定：`AGENTS.md`（原 CONTRIBUTING.txt 已并入并删除）
- **给 AI 助手 / 自动化改代码的人：请先读 [`AGENTS.md`](AGENTS.md)。**
