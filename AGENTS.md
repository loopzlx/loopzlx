# AGENTS.md —— 给 AI 助手 / 自动化改代码的人看的注意事项

> 本站 = 纯静态站（无后端、无打包器运行时）。改之前先读完这一页，能少踩 90% 的坑。
> 版本号与更新记录只认 `version.json`（`changelog` 数组由 `tools/release.mjs` 写入，保留最近 25 条；更早的自动归档到 `version-archive.json`，更新日志页合并展示）；`CHANGELOG.txt` 已删除。
> **发版硬性约定**：任何用户可见改动完成后，必须跑 `npm run release -- --patch --note "中文说明" --noteEn "English note"`——同时升级版本号并写中英文更新日志；修 bug 用 `--patch`，新功能用 `--minor`，大改版用 `--major`；纯内部维护加 `--internal`。

## 1. 目录地图

| 路径 | 作用 |
|---|---|
| `load.html` / `index.html` / `404.html` | 壳页面。`load.html` 取 `html/home/home.html` 片段注入；`index.html` 是入口跳转 |
| `html/<模块>/` | 各模块 HTML 片段：`home` 主页 + Tools 覆盖层结构、`gamehub`、`osu`、`celeste`、`tools/*`（三个独立 iframe 小工具）、`wiki/`（中英文独立整页） |
| `js/app/` | 主站逻辑：`main.js`（主页/命令面板/主题/`UI_TEXT` 字典）、`effects.js`（滚动、播放器显隐、低功耗）、`achievements.js`、`audio-player.js`（歌单在文件顶部 `playlists`）、`savecode.js`（存档码 `LZXTool`）、`qr.js`、`adaptive.js`（自适应层，见 §14） |
| `js/tools/tool-i18n.js` | 工具页双语层（见 §15）：按文件名选字典 + `TP()` / `TP.set()` |
| `js/loaders/` | 四个懒加载器 `osu.js / gamehub.js / celeste.js / tools.js`：首次点击入口才加载对应 css/js/html |
| `js/osu/` `js/celeste/` `js/gamehub/` | 各模块自己的脚本，按文件名前缀分工，**加载顺序写在对应 loader 里** |
| `js/vendor/` | 第三方（JSZip，已本地化，勿回退 CDN） |
| `css/` | `style.css` 主站 + 全部主题；`gamehub.css` `tools.css` `osu.css` `celeste.css` 各模块；`fonts.css` 本地字体；`icons.css` / `tailwind.local.css` **是生成物** |
| `assets/` `img/` | `assets/fonts` 本地 woff2；`img/osu`、`img/projects` 图片 |
| `tools/` | 构建脚本：`build.mjs`（给资源加 `?v=` + 生成 `sw.js`）、`build-icons.mjs`、`build-tailwind.mjs`、`sw.template.js`、`icons/src/*.svg` |
| `blog/` `content/blog/` `js/blog/` `css/blog.css` | **Blog 模块**（见 §12 与 `blog/README.md`）：独立页面，不碰主页 |
| `tests/` | `run.sh` 总入口；`01-*.py` … `31-*.py` 为 playwright 浏览器测试（按功能域编 01–31 连号，新增用例接在 31 后面）；`unit/*.js` 为 node vm 单测（与浏览器用例分开，避免和源码同名混淆） |

## 2. 绝对不要手改的文件（改源头，再生成）
- `sw.js` ← `tools/sw.template.js` + `node tools/build.mjs`
- `css/icons.css` ← `tools/icons/src/*.svg` + `node tools/build-icons.mjs`（新增图标：放一个 24/448/512 viewBox 的单路径 svg，类名即 `fa-<文件名>`）
- `css/tailwind.local.css` ← `node tools/build-tailwind.mjs`（HTML/JS 里新增 Tailwind 类后必须重跑）
- 各 html/css/js 里的 `?v=7.x.x` ← `build.mjs` 统一替换。改了任何静态资源 → `npm run build`，否则 Service Worker 会给用户旧缓存。

## 3. 新增 / 改名 / 删除 JS 文件的清单
1. 改对应 loader 的脚本列表（`js/loaders/*.js`），主页脚本改 `load.html`。
2. `tools/sw.template.js` 的预缓存列表（若该文件要离线可用）。
3. `tests/run.sh` 里的 node 单测列表（`tests/unit/*.js`，路径变了要改这里）、`README.txt` 文件表、本文件目录地图。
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
- 主站只有两条写法，别再造第三种：
  1. **静态文案**：元素写 `data-i18n="key"`，字典是 `js/app/main.js` 顶部的 `UI_TEXT`（`key: [中文, 英文]`）。占位符用 `data-i18n-ph="key"`。
  2. **JS 拼出来的文案**（列表、卡片、状态行）：调 `biText(el, 中文, 英文)`，内部用 WeakMap 记住中英对，`setLang` 时统一回刷。模板字符串里临时写 `data-bi-zh` / `data-bi-en`，插入 DOM 后调 `hydrateBi(root)` 转成 `biText` 并清掉属性。
- 切换时**只换文本节点**，保留元素里的图标 `<i>` 等子元素（`setNodeText` 已处理）；`UI_TEXT` 的英文值里不要带 HTML。
- 旧的 `data-en` / `data-zh` 属性机制已在 7.38.1 删除，全仓 `grep -rn "data-en"` 应为 0（`tests/26-home-i18n.py` 会断言）。
- GameHub / osu 各有自己的字典（`gamehub-i18n.js` / `osu-i18n.js`，`data-i18n="key"`）。
- Tools 独立工具页走统一双语层 `js/tools/tool-i18n.js`（`DICTS` + `TP()` / `TP.set()`，见 §15）；`toolkit` 自带 `T{en,zh}`，LAN Share / VPN 自带 `.lang-switch` / `#lang-zh`。
- 语言存 `localStorage['lzx.lang']`，**缺省英文**（只有等于 `'zh'` 才是中文）。页面内切换后要写回这个键并发 `lzx-tools-request-lang`，别自己造私有键。
- 主站切语言时 `main.js` 在 **window** 上派发 `lzx-language-change`（detail.lang）；监听要挂在 window，挂 document 收不到（`site-nav.js` 踩过）。导航菜单靠这个事件回写文案。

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

**构建 / 发版**
- 改了任何 `html/css/js` 都要 `npm run build`：它给全站资源换 `?v=`、重写 `sw.js`，否则 Service Worker 继续发旧缓存，你会在本地看到「改了没生效」。
- 只改 `content/blog/*.md` 时 `npm run build` 就够；动了 Tailwind 类或图标要 `npm run build:all`。
- `tools/check.mjs` 会校验 `siteUrl` 必须是 `https://loopzlx.vercel.app`，写错直接停构建——换域名只能走 `node tools/set-domain.mjs`。
- `version.json` 的 changelog 是**新条目在前**，每条必须有 `note` 和 `noteEn` 两个字段，缺一个首页 LATEST UPDATES 会出现空白行。
- 构建日志里的 `precache N files / KB | lazy N files / KB` 要看一眼：超过 100KB 的大件（wiki.html、lame、osu 模式图）故意走 lazy，别把它们加进预缓存，否则首屏白等。
- 推送用的是带 PAT 的远端地址（`git push https://loopzlx:<PAT>@github.com/...`）。这个 token 是明文写在会话历史里的，**一旦泄露就要立刻去 GitHub 吊销重发**。
- GitHub Pages 由 Actions 的 `deploy` 工作流构建部署（约 1–2 分钟）：`gh run list --workflow=deploy.yml` 看结果，或回读 `curl -s https://loopzlx.github.io/version.json` 核验。**Vercel 侧在本机永远 `curl` 不通（返回 `000`）**，不要据此判断发布失败。

**自适应层（§14）**
- `css/style.css` 里 `#home h1` 有带 `!important` 的旧断点（约 957 / 1149 / 1662 行），1023→1024 会从 82px 直接掉到 64px。改字号必须在 `css/adaptive.css` 里用同等级 `!important` 覆盖，否则被旧规则压掉。
- 页面里量宽度用 `visualViewport` / `--vh`，不要用 `100vh`：手机地址栏收起时 `100vh` 会跳。
- 网格列数靠 `--card-min`（`clamp(vw*0.22, 260, 320)`）驱动 `auto-fit`；写死列数会在 1280 出现 5 列、1920 反而 3 列。
- 超宽屏不是无限拉伸：hero / 首屏内容封顶 1560px，`#projects` `#transmission` 到 1680px（见 `adaptive.css` 的 1440+ / 1920+ 两段）。再加宽只会让排版变散。
- 横屏手机（`html.is-short`，如 844×390）首屏会被底部播放器压住，靠 `padding-bottom: clamp(72px,20vh,120px)` 让位，别再单独给某张卡片加 margin。

**工具页双语（§15）**
- 静态文本靠「中文 → 英文」精确字典，**模板串（带变量的）永远匹配不到**，必须用 `TP()` 或 `TP.set(el, zh, en)` 包起来，否则切到英文后进度/帧数/下载按钮仍是中文。
- 字典键会做「空白合并」再比对，所以源码里的全角空格（`经典　@#*+=-:.`）和 HTML 换行缩进都能对上；新增条目照抄页面里看到的文本即可，不用手写 `\u3000`。
- 遍历时跳过 `SCRIPT/STYLE/CODE`，**不要连 `PRE` 一起跳过**——ascii 的提示语就在 `<pre>` 里。
- 页面自带语言开关的（LAN Share `.lang-switch`、VPN `#lang-en`）会被 `tool-i18n.js` 直接早退让路；给它们再加一套按钮会出现「点中文又被翻回英文」的打架现象。
- iframe 里的工具页语言靠父页 `postMessage({type:'lzx-vpn-lang',lang})` 下发，工具页自己切语言则发 `lzx-tools-request-lang` 回父页；两边协议名不要改。
- 站点语言缺省是 **英文**（`localStorage['lzx.lang'] === 'zh'` 才算中文），新模块按这个来，别默认中文。

**游戏模块**
- osu 选曲的播放按钮是 `#osu-btn-play`，`.osu-btn-play` 这个选择器不存在（测试里踩过）。
- 歌曲卡上 `.song-fav`（收藏）和 `.song-del`（删除）是并排两个按钮，删除有二次确认（第一次点变 `SURE?`）；点击判定里 `.song-del` 的分支必须在 `.song-fav` 之前 return，否则删除永远点不到。
- osu 导入必须走 `OsuBeatmap.readOsz`（JSZip 晚加载时会回调），导入阶段**不要解码音频**，选中后再空闲解码。
- Celeste 竖屏靠 `.cl-frame[data-portrait]` + `celeste-boot.js` 的 `resize`；改虚拟按键手感时同时看触屏 `touchstart/move/end` 与 `pointercancel`，断触多半是 `touchmove` 里没 `preventDefault` 被滚动抢走。
- `requestIdleCallback(fn, 1500)` 第二个参数应是 `{timeout}`；写成数字会抛错，且曾导致 osu 打开即关闭。

**测试 / 截图**
- 静态服务器在会话之间会被回收，跑测试前先 `curl -s -o /dev/null -w "%{http_code}" http://localhost:8770/load.html`，不是 200 就 `nohup python3 -m http.server 8770 &`。
- 必须带 `CHROMIUM=/usr/local/bin/chromium` 运行，默认路径找不到浏览器。
- 测试脚本前缀不统一：`tests/12-wiki.py` 打 `PASS`，`55/87/88` 打 `ok`，用 `grep -c "^ok"` 统计 77 会得到 0，别误判为失败。
- 截图前先 `document.querySelectorAll('#preloader,#lzx-boot').forEach(e=>e.remove())` 再等 400ms，否则拍到启动屏。
- 手机上下文用 `viewport={390,844}, is_mobile=True, has_touch=True, device_scale_factor=2`；判横向溢出用 `scrollWidth - clientWidth`。
- Playwright `evaluate("function…")` 字符串会把函数当结果返回，写成 `()=>{…}`。
- 一次性跑太多套 playwright 会撞 143（进程被杀），分套跑、单套 `timeout 200~280`。

**其它**
- 文本节点 i18n：`UI_TEXT` 的英文值里不能含 HTML；子元素（图标）靠 `setNodeText` 保留，不要整块 `innerHTML`。
- iframe 内多段 IIFE 之间不共享变量（vpn 工具曾因此 `apply is not defined`）；跨段通信挂 `window.__xxx`。
- 404 页保持现在的极简版（描边 404 + 一行链接 + 中英切换），**不要重新设计**；只需要保证链接按 BASE 正确拼接。
- 首页不要加装饰性网格 / 光晕 / 圆环 / 超大字母间距，用户明确否决过；控制台输出要紧凑（`/help` 已改成网格，别再退回一行一条）。
- 只给方案不给动作是不被接受的：说明之后必须真的改文件、跑构建、跑测试。

## 11. 提交前自检
```bash
npm run build:all     # tailwind + icons + 版本号/sw
bash tests/run.sh     # 全部应为绿色（依赖外网的检查离线会自动跳过；CI 里 TEST_JOBS=3 并发跑）
```

## 11b. 验收清单（改完必须逐条过）
1. `npm run build:all`（含 `tools/check.mjs` 一致性校验，失败即停）；只改文章时 `npm run build` 即可。
2. `bash tests/run.sh` 全绿；新增功能必须带测试（放 `tests/NN-*.py`，端口读 `PORT`；编号取当前最大值 +1，别再出现跳号/重号）。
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
- 约束：手机端 Tools 图标保持隐藏（`css/tool-shared.css` 手机段），不要恢复。
- 测试：`tests/19-blog.py` 用 playwright 拦截 `api.github.com` 模拟评论读写/限流/断网，改评论逻辑后必跑。
- 分享链接用 `blog/p/<slug>.html`（带 OG 标签后跳转，哈希路由对爬虫不可见）；分享图 `blog/og/<slug>.png` 由 `tools/build-og.mjs`（Playwright）生成，不要手改。
- 评论每月备份：`.github/workflows/comments-backup.yml` → `backup` 分支；`tools/backup-comments.mjs`。
- 阅读进度键 `lzx.blog.read` / `lzx.blog.pos` 属于存档码；后台 Token 备用登录只存 sessionStorage。
- **换域名**：`node tools/set-domain.mjs https://新域名/`（改 `siteUrl` → 重建分享页/分享图/sitemap/配置 → 校验），并按它打印的站外清单处理 OAuth / 托管平台 / `assets/og*.png` 文字。
- 第 2 批新增：归档 `#/archive`、图片灯箱、博客快捷键（s 搜索，j/k 下一篇/上一篇）、打印样式、404 相近文章推荐、终端 `/errors` `/remind` `/projects`；页面 `html/projects/projects.html`（手写）、`html/licenses/licenses.html`（`tools/build-licenses.mjs` 生成，别手改）。
- 歌单巡检 `tools/check-music.mjs` + `.github/workflows/music-check.yml`（每周，失效自动开 Issue）。
- 本地键：`lzx.errlog`（最近 20 条错误）、`lzx.backup.last` / `lzx.backup.remind`（导出提醒）——**设备本地，不进存档码**。

## 13. 一次发版的完整动作

```bash
# 1. 升版本 + 写中英文更新日志（自动把第 26 条以后归档到 version-archive.json）
npm run release -- --patch --note "中文说明" --noteEn "English note"   # 新功能用 --minor，大改版用 --major
# 2. release.mjs 内部会跑 npm run build（改 sw.js、load.html/index.html、各 loader 的 ?v=、package.json、sitemap、search-index）
# 3. 起本地服务并跑测试（见 §11b）
# 4. 提交 + 推送（PAT 见 §10）
# 5. 等 GitHub Actions 的 deploy 工作流完成（Pages 由 Actions 部署），再回读线上 version.json
```

- 版本号从 8.0.0 起按 semver 走：修复 `--patch`、功能 `--minor`、大改版 `--major`；不要再连打几十个 patch。
- `version.json` 只留最近 25 条，更早的自动进 `version-archive.json`；更新日志页（`js/changelog/changelog.js`）两份都读。
- GitHub Pages 由 `.github/workflows/deploy.yml` 现场构建并部署（`content/blog/` 等源文件推送后自动重建），不再有 bot 自动提交生成物到 `main`。
- 每次发版至少跑：`tests/26-home-i18n.py`（主页双语）、`tests/24-tools-i18n.py`（工具页）、`tests/22-tools-gamehub.py`（覆盖层）、`tests/05-play.py`（celeste + osu 冒烟），改了 wiki 再跑 `tests/12-wiki.py`。
- 发布后回读 `curl -s https://loopzlx.github.io/version.json | head -2` 确认线上版本号真的变了，不要只看 push 成功。
## 14. 历史变更与实现细节（按需查阅）

各版本（v7.39 起）的模块实现细节、踩坑与验收记录已移到 [docs/AGENTS-history.md](docs/AGENTS-history.md)。
日常改代码只需要读上面 §1–§13；要翻某个模块的历史实现或旧坑时，再按标题搜索那份文件，不要把整份历史读进上下文。
