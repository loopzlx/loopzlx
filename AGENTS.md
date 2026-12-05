# AGENTS.md —— 给 AI 助手 / 自动化改代码的人看的注意事项

> 本站 = 纯静态站（无后端、无打包器运行时）。改之前先读完这一页，能少踩 90% 的坑。
> 版本号只认 `version.json`；改完要在 `CHANGELOG.txt` 记一条。

## 1. 目录地图

| 路径 | 作用 |
|---|---|
| `load.html` / `index.html` / `404.html` | 壳页面。`load.html` 取 `html/home/home.html` 片段注入；`index.html` 是入口跳转 |
| `html/<模块>/` | 各模块 HTML 片段：`home` 主页 + Tools 覆盖层结构、`gamehub`、`osu`、`celeste`、`tools/*`（三个独立 iframe 小工具）、`wiki/`（中英文独立整页） |
| `js/app/` | 主站逻辑：`main.js`（主页/命令面板/主题）、`effects.js`（滚动、播放器显隐、低功耗）、`achievements.js`、`audio-player.js`、`savecode.js`（存档码 `LZXTool`）、`qr.js` |
| `js/loaders/` | 四个懒加载器 `osu.js / gamehub.js / celeste.js / tools.js`：首次点击入口才加载对应 css/js/html |
| `js/osu/` `js/celeste/` `js/gamehub/` | 各模块自己的脚本，按文件名前缀分工，**加载顺序写在对应 loader 里** |
| `js/vendor/` | 第三方（JSZip，已本地化，勿回退 CDN） |
| `css/` | `style.css` 主站 + 全部主题；`gamehub.css` `tools.css` `osu.css` `celeste.css` 各模块；`fonts.css` 本地字体；`icons.css` / `tailwind.local.css` **是生成物** |
| `assets/` `img/` | `assets/fonts` 本地 woff2；`img/osu`、`img/projects` 图片 |
| `tools/` | 构建脚本：`build.mjs`（给资源加 `?v=` + 生成 `sw.js`）、`build-icons.mjs`、`build-tailwind.mjs`、`sw.template.js`、`icons/src/*.svg` |
| `blog/` `content/blog/` `js/blog/` `css/blog.css` | **Blog 模块**（见 §12 与 `blog/README.md`）：独立页面，不碰主页 |
| `tests/` | `run.sh` 总入口；`NN-*.py` 为 playwright 浏览器测试，`*.js` 为 node vm 单测 |

## 2. 绝对不要手改的文件（改源头，再生成）
- `sw.js` ← `tools/sw.template.js` + `node tools/build.mjs`
- `css/icons.css` ← `tools/icons/src/*.svg` + `node tools/build-icons.mjs`（新增图标：放一个 24/448/512 viewBox 的单路径 svg，类名即 `fa-<文件名>`）
- `css/tailwind.local.css` ← `node tools/build-tailwind.mjs`（HTML/JS 里新增 Tailwind 类后必须重跑）
- 各 html/css/js 里的 `?v=7.x.x` ← `build.mjs` 统一替换。改了任何静态资源 → `npm run build`，否则 Service Worker 会给用户旧缓存。

## 3. 新增 / 改名 / 删除 JS 文件的清单
1. 改对应 loader 的脚本列表（`js/loaders/*.js`），主页脚本改 `load.html`。
2. `tools/sw.template.js` 的预缓存列表（若该文件要离线可用）。
3. `tests/run.sh` 里的 node 单测列表、`README.txt` 文件表、本文件目录地图。
4. `grep -rn "旧文件名"` 清掉所有残留引用，再 `npm run build`。

## 4. 主题系统
- `<html>` 上的类：`theme-cyber|hacker|sweet-pink|sunset|ocean|synthwave|sneaker|paper`。**`theme-paper` 就是「瑞士 Swiss」主题**（内部 id 没改，是为了不破坏用户已存偏好；界面文案、`/theme swiss` 都叫 Swiss）。
- 颜色一律用 CSS 变量：`--primary --secondary --bg-base --text-main --text-muted --glass-bg --glass-border --grid-color`。**不要在模块 CSS 里写死颜色**，新模块先 `var(--x, 兜底值)`。
- Swiss 的结构性覆盖（零圆角、无阴影、Inter、黑细线）在 `style.css` 末尾 `html.theme-paper …` 段。新增组件若出现圆角/阴影，到那里补一行，而不是改组件本身。
- iframe 小工具通过 `postMessage('lzx-vpn-site-palette' …)` 取主站调色板；wiki 有自己的风格切换（`data-style`，`lzxwiki.style`），首次默认跟随主站主题。

## 5. 字体
- 全部本地：`css/fonts.css` → `assets/fonts/*.woff2`（latin 子集，OFL）。**不要再加 Google Fonts / CDN 链接**。
- 中文不打包：`'Noto Sans SC'` 在 fonts.css 里映射到系统中文字体（`local()`），所以原有 `font-family` 写法保持有效。

## 6. 多语言
- 静态文本：元素带 `data-en` / `data-zh`，切换时**只换文本节点**——元素内的图标 `<i>` 要保留，别把 `innerHTML` 整个塞进 `data-*`。
- GameHub / osu 各有自己的字典（`gamehub-i18n.js` / `osu-i18n.js`，`data-i18n="key"`）。
- 语言存 `localStorage['lzx.lang']`。

## 7. 覆盖层（overlay）规则
- Tools / GameHub / osu / Celeste 都是 `body` 上的覆盖层：`tools-open / gamehub-open / osu-open` 类。**一次只开一个**；打开另一个前先 close 当前（GameHub 里点 osu / Celeste 卡片会先收起自己）。
- osu 入口在 **GameHub 顶部置顶卡片**（`data-osu-open`），由 `js/loaders/osu.js` 在 document 上委托打开；主页菜单里只有「GameHub · osu!」。命令面板 `/osu` 仍可用。
- 关闭状态的样式必须写在 `style.css`（懒加载 CSS 没到之前，覆盖层不能裸露在页面底部）。

## 8. 存档码（`js/app/savecode.js`，`window.LZXTool`）
- 白名单：`KEYS`、`PREFIX_KEYS`、`HEAVY`。**新增 localStorage 键想进存档，必须加到白名单**，并在 `mergeValue` 里给合并规则（取大 / 取小 / 并集 / 覆盖）。
- 格式：`LZX1G-<b64url gzip>-<fnv8>`；无 CompressionStream 时 `LZX1R`；口令加密 `LZX1E-<b64url(salt|iv|AES-GCM)>-<fnv8>`（内部仍是前两种）。**改格式必须保持旧格式可读**。
- 导入前自动写 `lzx.backup.v1` 快照，`LZXTool.undoImport()` 恢复；分享链接 `#lzx=<code>`。
- 已删除：Celeste 影子回放（`celeste.ghost.v1`）。旧存档里带这个键会被白名单忽略，启动时也会清掉。

## 9. 移动端约定
- 断点：≤ 980（平板精简）、≤ 640（手机）、≤ 400（小屏）。覆盖层在手机上用整屏 + 单列卡片；触控目标 ≥ 40px。
- Celeste 竖屏：画面贴顶全宽，虚拟按键占下半屏（`.cl-frame[data-portrait]`，逻辑在 `celeste-boot.js` 的 `resize`）。
- 提交前用 390×844（`is_mobile=True`）检查：无横向滚动、无被遮挡按钮。

## 10. 踩过的坑
- `requestIdleCallback(fn, 1500)` 第二个参数应是 `{timeout}`；写成数字会抛错，且曾导致 osu 打开即关闭。
- 文本节点 i18n：`data-en` 里不能含 HTML。
- iframe 内多段 IIFE 之间不共享变量（vpn 工具曾因此 `apply is not defined`）；跨段通信挂 `window.__xxx`。
- Playwright `evaluate("function…")` 字符串会把函数当结果返回，写成 `()=>{…}`。
- 静态服务器在会话间会被回收，测试前确认 `localhost:8770` 活着。
- osu 导入必须走 `OsuBeatmap.readOsz`（JSZip 晚加载时会回调），导入阶段**不要解码音频**，选中后再空闲解码。

## 11. 提交前自检
```bash
npm run build:all     # tailwind + icons + 版本号/sw
bash tests/run.sh     # 全部应为绿色（依赖外网的检查离线会自动跳过）
```

## 11b. 验收清单（改完必须逐条过）
1. `npm run build:all`（含 `tools/check.mjs` 一致性校验，失败即停）；只改文章时 `npm run build` 即可。
2. `bash tests/run.sh` 全绿；新增功能必须带测试（放 `tests/NN-*.py`，端口读 `PORT`）。
3. 手机宽度 390px 打开 主页 / blog / admin / wiki / tools / gamehub，确认**无横向滚动**。
4. 切换 Swiss 主题与 Cyber 主题各看一遍受影响页面。
5. 域名只改 `version.json` 的 `siteUrl`，然后 `node tools/build.mjs`；**不要**在 html/js 里手写域名（`assets/og*.png` 里的文字除外，需手动重画）。
6. 新增文章：只改 `content/blog/*.md`，其余（posts.json / feed / p/*.html / og/*.png / sw.js / 搜索索引）由构建生成，CI 会自动补。
7. 存档码新增键：加进 `savecode.js` 的 KEYS 并确认合并策略；Token 类键（`lzx.blog.gh`、`lzx.write.token`）**永不入存档码**。

## 12. Blog 模块（blog/）
- 独立页面 `blog/index.html`（哈希路由），样式 `css/blog.css`（`.bl-*` 命名空间，**只用主题变量**），脚本 `js/blog/*`，第三方 `js/vendor/{marked,purify,highlight}.min.js`。主页只在「更多」菜单和手机菜单各加了一个 Blog 链接，**不要改主页布局**。
- 内容源：`content/blog/*.md` → `node tools/build-blog.mjs`（frontmatter 校验）→ `blog/data/posts.json` + `blog/posts/*.md` + `blog/feed.xml`。这三个是**生成物**，别手改；`npm run build` 已包含。
- 评论 = GitHub Issues：`blog/data/config.json` 的 `comments.repo`；每篇文章一个 `[blog] <slug>` Issue。读匿名、写需访客 Token / 可选 OAuth Worker（`blog/worker/oauth-worker.js`）。**Client Secret 永远只放 Worker 环境变量**；Token 只进 sessionStorage/localStorage 的 `lzx.blog.gh`，**不得加入存档码白名单**。
- 安全：Markdown 与评论 HTML 都过 DOMPurify；页面带严格 CSP（`connect-src` 只允许 `api.github.com`）。新增外部域名要同步改 CSP。
- 主题 / 语言：沿用 `localStorage['theme']` 与 `['lzx.lang']`；文案在 `js/blog/blog-i18n.js`，中英文都要补。Swiss 的特殊覆盖在 `css/blog.css` 末尾 + `style.css` 的 `html.theme-paper` 段。
- 约束：手机端 Tools 图标保持隐藏（`css/tools.css` 手机段），不要恢复。
- 测试：`tests/84-blog.py` 用 playwright 拦截 `api.github.com` 模拟评论读写/限流/断网，改评论逻辑后必跑。
- 分享链接用 `blog/p/<slug>.html`（带 OG 标签后跳转，哈希路由对爬虫不可见）；分享图 `blog/og/<slug>.png` 由 `tools/build-og.mjs`（Playwright）生成，不要手改。
- 评论每月备份：`.github/workflows/comments-backup.yml` → `backup` 分支；`tools/backup-comments.mjs`。
- 阅读进度键 `lzx.blog.read` / `lzx.blog.pos` 属于存档码；后台 Token 备用登录只存 sessionStorage。
- **换域名**：`node tools/set-domain.mjs https://新域名/`（改 `siteUrl` → 重建分享页/分享图/sitemap/配置 → 校验），并按它打印的站外清单处理 OAuth / 托管平台 / `assets/og*.png` 文字。
- 第 2 批新增：归档 `#/archive`、图片灯箱、博客快捷键（s 搜索，j/k 下一篇/上一篇）、打印样式、404 相近文章推荐、终端 `/errors` `/remind` `/projects`；页面 `html/projects/projects.html`（手写）、`html/licenses/licenses.html`（`tools/build-licenses.mjs` 生成，别手改）。
- 歌单巡检 `tools/check-music.mjs` + `.github/workflows/music-check.yml`（每周，失效自动开 Issue）。
- 本地键：`lzx.errlog`（最近 20 条错误）、`lzx.backup.last` / `lzx.backup.remind`（导出提醒）——**设备本地，不进存档码**。
