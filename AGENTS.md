# AGENTS.md —— 给 AI 助手 / 自动化改代码的人看的注意事项

> 本站 = 纯静态站（无后端、无打包器运行时）。改之前先读完这一页，能少踩 90% 的坑。
> 版本号与更新记录只认 `version.json`（`changelog` 数组由 `tools/release.mjs` 写入）；`CHANGELOG.txt` 已删除。
> **发版硬性约定**：任何用户可见改动完成后，必须跑 `npm run release -- --patch --note "中文说明" --noteEn "English note"`——同时升级版本号并写中英文更新日志；纯内部维护加 `--internal`。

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
- GitHub Pages 构建约 40–85 秒，用 `curl -s https://loopzlx.github.io/version.json` 或 `api.github.com/repos/loopzlx/loopzlx.github.io/pages/builds/latest`（`status=built`）核验。**Vercel 侧在本机永远 `curl` 不通（返回 `000`）**，不要据此判断发布失败。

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
# 1. 升版本：version.json 的 version + changelog 首条（note / noteEn 都要有）
# 2. 构建（会改 sw.js、load.html、各 loader 的 ?v=、package.json、sitemap、search-index）
npm run build
# 3. 起本地服务并跑测试（见 §11b）
# 4. 提交 + 推送（PAT 见 §10）
# 5. 等 GitHub Pages：status=built 且 version.json 已更新
```

- 版本号与更新记录只认 `version.json`；`node tools/release.mjs` 会自动写一条，不要再手工维护 txt 流水。
- 每次发版至少跑：`tests/26-home-i18n.py`（主页双语）、`tests/24-tools-i18n.py`（工具页）、`tests/22-tools-gamehub.py`（覆盖层）、`tests/05-play.py`（celeste + osu 冒烟），改了 wiki 再跑 `tests/12-wiki.py`。
- 发布后回读 `curl -s https://loopzlx.github.io/version.json | head -2` 确认线上版本号真的变了，不要只看 push 成功。

## 14. 自适应层（`js/app/adaptive.js` + `css/adaptive.css`）

- `adaptive.js` 测量视口后往 `<html>` 写 CSS 变量：`--vw --vh --vh1 --dpr --ui --gutter --container --section-y --card-min --edge-top`，同时打状态类 `bp-xxs…bp-3xl / is-short / is-landscape / is-portrait / is-touch / is-zoom`；需要重算时监听 `lzx:resize`，或 `window.LZXAdapt.subscribe(fn)`；另有 `LZXAdapt.info()` / `px(n)` / `refresh()`。
- `adaptive.css` 只放「跨模块的系统性规则」（根字号、容器、栅格、覆盖层高度、超宽屏、矮屏），**具体组件的样式仍写在各自模块 CSS 里**，别把这里当地毯。
- 根字号是 `clamp(15px, 0.35vw + 10.9px, 18.5px)`，Tailwind 的 `rem` 工具类因此能连续缩放；想改整体密度调这一行，不要逐条改 `text-*`。
- 覆盖层高度用 `--vh`，不要 `100vh`。
- 已知的旧断点冲突见 §10「自适应层」，改字号务必检查是否被 `style.css` 的 `!important` 压掉。
- 自检分辨率清单：320×568、360×740、390×844、414×896、768×1024、1024×768、1280×800、1440×900、1920×1080、2560×1440、3440×1440、844×390（横屏）、390×390（正方）。要求全部 `scrollWidth - clientWidth === 0`。

## 15. 工具页双语层（`js/tools/tool-i18n.js`）

- 覆盖范围：`desk / speed / songid / ascii / unicode / media` 走本层；`lan-share`、`vpn-node-manager` 有自己的开关（本层检测到即早退）；`toolkit` 用 `data-i` + 自己的一套 `T` 字典。
- 新接一页的做法：① 在 `tool-i18n.js` 的 `DICTS` 里加一张「中文 → 英文」表并登记到 `DICTS`；② 页面在 `tool-shared.js` 之后引入 `tool-i18n.js`；③ 页面 JS 里所有**动态**文案改成 `TP('中文','English')` 或 `TP.set(el,'中文','English')`；④ 把页面加进 `tests/24-tools-i18n.py` 的 `PAGES`。
- `TP.set` 会记住每个元素的中英对，切换语言时自动重刷，适合状态栏、进度、按钮文案；纯函数式的地方用 `TP()`。
- 不要给中文按钮/选项加英文键之外的「语言名」翻译（`中文` / `EN` 这类保持原样）。
- 切语言时本层会 `postMessage('lzx-tools-request-lang')` 给父页，覆盖层再把 `lzx-vpn-lang` 广播回所有 iframe——改协议要三处一起改（`tool-i18n.js`、`js/loaders/tools.js`、页面自带开关）。

## 16. 音乐仓库（`loopzlx-music`，与本站分离）

- **首页「GitHub 仓库」卡片**：数据优先 `data/repos.json`（`npm run build:repos` 用 token 抓的快照，秒开），随后 `js/app/main.js` 的 `fetchLiveRepos()` 静默拉一次 `api.github.com/users/loopzlx/repos` 换实时 star 数（localStorage `lzx.repos.live` 缓存 6 小时，失败就用快照，不改 DOM 不会闪）。排序规则在 `buildTop()`：`PINNED_REPOS` 数组里的仓库永远排最前（按数组顺序），其余 star 多的在前，同 star 按最近推送。想让某个仓库上首页，把名字加进 `PINNED_REPOS` 即可。
  - 站点仓库只放歌单元数据（`js/app/ui/audio-player.js` 顶部 `playlists`），音频文件在另一个仓库 `https://github.com/loopzlx/loopzlx-music`，通过 `https://loopzlx.github.io/loopzlx-music/audio/<slug>.m4a` 直链引用。
- 加歌流程：`ffmpeg -i in.mp3 -c:a aac -b:a 192k -movflags +faststart audio/<slug>.m4a` → 把七个左右的条目插到 `FOLDER1` 末尾 → 音乐仓库先 push（Pages 构建约 1 分钟）→ 用 `curl -o /dev/null -w "%{http_code}"` 逐个确认 200 → 再提站点仓库。
- `curl` 返回 `000` 多半是瞬时网络问题，隔几秒重试；持续 404 才是构建没完成或路径写错。
- slug 用「标题小写 + 连字符」，去掉 `(Slowed + Reverb)` 里的 `+`；同名冲突先查 `ls audio | grep`。
- `duration` 写 `mm:ss`，取自 `ffprobe -show_entries format=duration`；写错只会显示错，不影响播放。
- 首页 `PLAYLIST // N TRACKS` 的 `#track-count` 是运行时按 `tracks.length` 算的，不用手改数字。

## 17. WASM 加载器（GameHub 内，7.39.0）

- 入口：`html/gamehub/gamehub.html` 的卡片 `data-game="wasm"` → 视图 `#gh-wasm`；逻辑在 `js/gamehub/games/game-wasm.js`（`GH.Wasm`）。视图名要在 `gamehub-core.js` 的 `GH.views` 里登记，脚本要在 `js/loaders/gamehub.js` 的 `SCRIPTS` 里加。
- 两种玩法：
  1. **预设 / 任意 URL**：直接 iframe 对方的游戏页（`PRESETS` 里只是页面地址，不镜像任何资源）。PvZ 用 PvZ-Portable，引擎不含游戏数据，必须用户自备正版 `main.pak` + `properties/`，在那页里导入。
  2. **本地 zip**：`html/gamehub/wasm/host.html` 收父页 `postMessage` 的文件表 → 同目录 `sw.js` 起虚拟文件服务 → 内层 iframe 指向 `./files/<entry>`。
- `html/gamehub/wasm/sw.js` 的 scope 就是 `html/gamehub/wasm/`，和站点根 `sw.js` 按 scope 分工，**不会被根 SW 覆盖**；它只拦 `<scope>/files/**`，响应带 `cache-control: no-store`（别去掉，否则重开旧包）。新增冷门后缀要补 `MIME` 表，缺了会按 `application/octet-stream` 回，`WebAssembly.instantiateStreaming` 会因此失败。
- zip 会去掉公共顶层目录（`game/index.html` → `index.html`），entry 优先 `index.html`；文件表在 host 未就绪时排队，就绪后再推。
- 最近玩过存 IndexedDB 库 `lzx-wasm`（只留 5 个），**不上传、不进存档码**；同源运行意味着包里的脚本能读本站 localStorage，UI 里已写明「只加载你信任的包」。
- 测试：`tests/27-wasm-loader.py` 会现场造一个 zip，断言内层页面取到 `.wasm`、`content-type: application/wasm`、两个 SW scope 并存、手机无横向滚动。改这块必跑。

## 18. 站内阅读窗口（wiki / 工具页，7.41.1）

- Wiki 从主页打开时走 `js/app/main.js` 的 `openWiki()`，构建 `.lzx-wiki > .lzx-wiki-box > .lzx-wiki-bar + iframe.lzx-wiki-frame`，`href="html/wiki/wiki.html"` 的链接会被拦下来，Ctrl/⌘ 点击才走新标签页。
- 覆盖层是**整屏**：`.lzx-wiki{padding:0}`、`.lzx-wiki-box` 无圆角无描边无投影；顶栏 43px 只留品牌字 + `New tab` + `✕`，`padding-top` 叠 `env(safe-area-inset-top)`。想要回「悬浮窗」就把这两条改回去，别再动 keyframes（已简化成纯淡入）。
- iframe 地址带 `?embed=1&t=light|dark&lang=zh|en`，`t` 跟主题走、`lang` 跟站点语言走；改其中一个都要同步改这三段 query。
- `body.wiki-open` 锁滚动，同时把音频播放器 / 频谱 / 日志窗 / 成就堆叠隐藏掉（`body.wiki-open .audio-player-wrapper` 那一串）。
- 顶栏 `✕` 有 `:focus` 去掉 outline、只留 `:focus-visible` 的 `outline-offset:-3px`，否则程序 focus 会在整屏右边缘留下被裁掉的焦点环。

## 19. 主题（7.42.0 起 5 个，此前 8 个）

- 可选主题只有 5 个：`theme-cyber`（默认）、`theme-sweet-pink`、`theme-sunset`、`theme-ocean`、`theme-paper`（界面名 SWISS）。`hacker / sneaker / synthwave` 已从所有选择器撤下：`hacker` 与 cyber 同色系、`synthwave` 与 sweet-pink 撞色（色相 330° vs 340°）、`sneaker` 与 paper 都是浅色且只写了 29 条规则。
- 三者的 CSS 变量块**故意保留**：`css/osu.css`（19 处）、`css/gamehub.css`、`css/tool-shared.css` 的浅色/深色判断都在用 `theme-sneaker` 这个类名，删变量块会连带打断 osu 与 GameHub 的浅色分支。要真想删，先把那些判断改成 `theme-paper` 再动。
- 选择器分布在 10 个地方，加/删主题要同步改完：`js/app/ui/effects.js` 的 `THEMES`、`js/app/main.js` 的 `themes` 数组与 `/theme` 命令名单、`js/app/savecode.js`、`js/loaders/tools.js` 与 `js/tools/tool-shared.js` 的 `THEMES`、`html/home/home.html` 的 `[data-site-palette]` 按钮、`html/about/about.html` 与 `blog/index.html` 的 `<option>`、`html/tools/{toolkit,lan-share,vpn-node-manager}.html` 的内联数组、`css/tool-shared.css` 的色板小方块、`css/style.css` 的 `.lzx-pk-prev[data-t]` 预览。
- 启动期必须归一：`load.html` 头部、`index.html` 的 `MAP`、`js/blog/blog-theme-init.js`、`js/app/main.js` 都会先读 `localStorage.theme`，四处都用 5 个白名单过滤，旧存档里的 hacker/sneaker/synthwave 一律回落 cyber。少改一处就会出现「整站是 cyber，但某个页面记得旧主题」。
- `theme-paper` 是瑞士风：`--glass-border:#0a0a0a` 是黑发丝线（故意的），`h2` 顶部那道横线 2px 也是风格的一部分，别再当 bug 拉粗或去掉。
- wiki **不跟主题**：`html/wiki` 只用 `?t=dark|light` 与自己的 `html.light` 规则，是独立皮肤。改主题不用管 wiki，改 wiki 也不要指望它跟站内调色板联动。

## 20. 站务工具链（7.43.0）

发版不再靠手敲一串命令，四条固定入口：

```
npm run build        # 构建 + 全套体检（下面三条自动跑在末尾）
npm run check:links  # 内链体检：空 href / 死链 / 失效锚点
npm run check:i18n   # 双语体检：工具页漏翻、空翻译、重复键
npm run check:all    # 只跑三条 check，不构建
npm run release -- --patch --note "中文" --noteEn "English" [--push]
```

- **内链体检**（`tools/check-links.mjs`）：扫 29 个页面里的 `href`/`src`。三条容易误报的规则已经处理：`?v=` 缓存戳先剥掉；`#/post/xxx` 是博客 SPA 路由不算锚点；`html/` 下的片段页被注入到根页，相对路径按站点根再解析一次。目标页的 `id` / `name` / `data-sec` / `data-tab` 都算合法锚点（后台的 `#write` 就是 hash 路由）。任意一条平台报错就退出码 1，`npm run build` 会停下。
- **双语体检**（`tools/check-i18n.mjs`）：从 `js/tools/tool-i18n.js` 抽出 9 张字典（408 条），再扫每个工具页正文与 `placeholder/title/aria-label`，找出「页面上有中文但字典里没有」的漏翻。白名单只有语言开关按钮名和示例文本（`中文`/`英文`/`Hello 世界 123`）。新增中文文案后忘记进字典，这里会先炸，不用等英文界面截图才发现。
- **⌘K 命令面板**（`js/app/ui/cmdk.js` + `tools/build-cmdk.mjs` → `data/cmdk.json`）：索引 26 个 wiki 章节 + 9 个工具 + 文章 + 核心页面。触发方式为 `⌘K` / `Ctrl+K` / `/`（非输入态）/ 导航栏搜索键 / 手机菜单首项。动作分四类：`wiki` 走 `window.LZXWiki.open(secId)`（`openWiki` 现在接受章节 id，拼成 `?embed=1&…#sec-x`，wiki 侧监听 `hashchange` 落位）、`tool` 走 `ToolsWarp.openTool(view)`、`game`/`blog` 点现有的 `[data-gamehub-open]`/`[data-blog-open]`、其余跳链接。索引里 `t/tz` 是英文/中文标题，`d/de` 是各自副标题，`k` 决定分组标签。
- **主题矩阵测试**（`tests/31-theme-matrix.py`）：5 个主题 × 主页 / 工具覆盖层 / 博客，按截图平均像素差判定「切了确实变了」；再验 wiki 不跟随站内主题。工具覆盖层必须在 `load.html` 里用 `ToolsWarp.openTool('suite')` 打开，直接开 `html/tools/toolkit.html` 拿不到父页面注入的主题类，会误判成死主题。
- **一键发版**（`tools/release.mjs`）：升版本 → 写 changelog（首条在前，含 `note`/`noteEn`）→ `npm run build` → `git commit`。构建失败直接停，不提交。`--push` 需要 `GITHUB_TOKEN` 环境变量，脚本不存 token。
- **Service Worker 分缓存**（`tools/sw.template.js`）：`lzx-v<版本>` 只放 HTML/JS/CSS/JSON（网络优先，activate 清旧版），`lzx-assets` 放图片字体（跨版本保留），`lzx-media` 放音频/WASM（跨版本保留，60 条封顶、先进先出）。改模板后必须 `npm run build` 重新生成 `sw.js`，不要直接改生成物。
- 首页信息型小字已经从 8–9px 提到 9.5–10.5px（时钟、`PORTFOLIO 2026`、`OPEN FOR WORK`、更新列表版本号与日期、成就面板正文）。装饰性小字（`//`、`SCROLL`、序号）保持原样，别再一起放大。

## 21. 无障碍与瘦身（7.44.0）

- **无障碍审计**（`tools/a11y-audit.py`）：用 Chromium 真跑 home / toolkit / ascii / wiki / blog / changelog / 404 七页，把 `getComputedStyle` 拿到的颜色（含 `oklab()/oklch()`）用 canvas 取像素换成 sRGB，逐层合成祖先背景算 WCAG 对比度（大字号阈值 24px，粗体 18.66px），顺带查可访问名缺失、`img` 无 alt、`aria-hidden` 里可聚焦元素、重复 id。命令：
  ```
  CHROMIUM=/usr/local/bin/chromium python3 tools/a11y-audit.py                  # 七页 default 主题
  … --theme theme-ocean          # 换主题复核，报告键会带 @theme 后缀
  … --page html/tools/toolkit    # 单页调试
  ```
  明细写 `/tmp/a11y-report.json`。**发版前至少跑一遍默认主题，改过配色就跑全五个**。
- **主色当文字色的坑**：`--primary`（cyber 是 `#8a2be2`）在深底上只有 3.5:1。凡是≤12px 的紫字统一换成 `var(--primary-ink)`（`css/style.css` 末尾定义 = 主色 62% 混正文色，深色主题自动提亮、浅色主题自动压深）。图形、光晕、边框**不动**。
- **主色填充按钮的坑**：黑字压紫底 3.5:1、白字压 sweet/ocean 只有 4.0:1。工具页填充按钮统一用 `--btn-fill`（按主题把主色压深一档，见 `css/tools/page.css`），文字恒白；`html.theme-paper` 的红色另给一套。
- **日志与状态色**：`#log-mode` 的绿在浅色皮肤下只有 1.7:1，走 `--log-ok`（paper 主题覆盖成 `#15803d`）；`js/app/main.js` 里 SUCCESS 类日志写 `var(--primary-ink)`，别再写 `var(--primary)`。
- **字体子集**（`tools/build-fonts.py`，`npm run build:fonts`）：把 html/css/js/json 里出现过的字符 + 基础 ASCII/标点白名单交给 `pyftsubset` 裁字形，`assets/fonts` 从 145KB 降到 96KB。拉丁字体本来没有中文字形，中文走系统字体，不受影响。**改了文案要重跑一次；写完记得 `--dry-run` 看体积。**
- **首屏只拉 3 条更新**：`tools/build.mjs` 生成 `data/latest.json`（`{version, items[3]}`，约 3.6KB），`js/app/main.js` 的 `initHeroLaunch` 读它而不再 `no-store` 拉整份 33KB 的 `version.json`。想看全部更新去 `/html/changelog/changelog.html`。
- **更新日志页**（`html/changelog/changelog.html` + `css/changelog.css` + `js/changelog/changelog.js`）：读根目录 `version.json` 渲染时间轴，按关键词自动打 theme/tools/wiki/game/site 标签，支持筛选、搜索、中英切换、主题下拉。首页 `FULL LOG ↗` 指向这里，不再跳 GitHub commits。

## 22. 首屏打包 / 分享图 / 离线（7.46.0）

- **首屏脚本只有两个请求**（`tools/build-bundles.mjs`，`npm run build:bundles`，已挂进 `npm run build`）：
  `js/bundles/core.js` = achievements → site-nav → oauth → leaderboard → audio-player → main → cmdk（181KB，首屏必读）；
  `js/bundles/deferred.js` = effects → savecode（108KB，`requestIdleCallback` 后追加，只影响频谱 / 主题菜单 / 离线小标 / 存档码）；
  `js/bundles/loaders.js` = osu → gamehub → celeste → tools → blog。**顺序有依赖，别随手调**（audio-player 先于 main，blog 最后，它负责触发 `window.__lzxBoot.chain()`）。
  源码仍在 `js/app`、`js/loaders`，**只改源码，产物由构建重拼**；`load.html` 里只保留「core → loaders」两级追加。
  `tools/build.mjs` 的预缓存扫描会把被打包的 13 个源文件（`BUNDLED` 正则）排除掉 —— 运行时不请求它们，别再加回去。
- **分享图**：`tools/build-og.mjs` 除了文章 `blog/og/<slug>.png`，还生成站内页面 `assets/og/<slug>.png`（白底瑞士风，1200×630）。
  页面清单写死在脚本里的 `PAGES` 表；加页面时两处一起改（`build-og.mjs` 的 `PAGES` + `build.mjs` 的 `SEO_PAGES`）。
- **canonical / og / twitter 由构建写入**：`tools/build.mjs` 的 `SEO_PAGES` + `seoHead()` 会把旧的同名标签先剥掉再插一份，
  所以**不要在 HTML 里手写这几行**（手写过也会被覆盖）。`404.html`（noindex）与 `html/wiki/wiki.html`（独立皮肤自己带）不在表里。
- **sitemap**：`tools/build.mjs` 的 `PAGES` 表（15 条，带 `lastmod`）。覆盖层片段页（`home.html`、`celeste`、`osu`、`gamehub`、`admin`、`blog/write`）故意不收。
- **404 页带站内搜索**：`404.html` 里输入框懒加载 `data/cmdk.json`，按标题/别名/描述打分；`a.type` 决定跳转
  （`wiki` → `#<v>`，注意 cmdk 里的锚点已经带 `sec-` 前缀；`tool` → 视图名经 `TOOL` 映射成文件名；`url/post` → `a.v`）。
  视觉仍是原来那套裸 HTML，只多了一条下划线输入框。
- **歌单搜索**（`js/app/ui/audio-player.js` 的 `initPlaylistSearch`）：不重建列表、不动播放索引，只在 DOM 上打 `.pl-hide`；
  命中时强制展开所属 group / folder，清空时按快照还原三类 `open` 状态（group 标题、folder 标题、`ul.playlist-tracks`）——少还原一样就会出现「清空后整本摊开」。
- **睡眠定时**（`initSleepTimer`）：15/30/45/60 分钟 + 关闭，按钮 `#sleep-btn`、弹层 `#sleep-pop`，标题实时显示剩余；
  最后 20 秒线性淡出到 0，到点走播放按钮（`wantPlay`）而不是直接 `audio.pause()`，否则图标与自动连播状态会对不上。
- **离线提示**：`effects.js` 的 `initOfflineBadge()`，`offline` 事件挂一枚右下角小标（`#lzx-offline`），恢复网络即摘掉。
- **百科离线包**：`tools/build.mjs` 生成 `data/precache-wiki.json`（wiki 的 html/css/js，3 个文件约 0.6MB）；
  控制台「数据」面板里点「保存百科离线包」→ 向 SW 发 `wiki-cache` 消息 → 存进 `lzx-wiki` 缓存（**跨版本保留**，`wiki-clear` 删除）。
  SW 侧代码走网络优先、断网回落 `caches.match`，所以 wiki 存进独立缓存也能离线打开。

## 23. 静态博客页 / 通栏进度 / 断网兜底 / WASM 续玩 / wiki 搜索（v7.47.0）

- **博客静态全文页**：`tools/build-blog.mjs` 用站点自己的 `js/vendor/marked.min.js`（`createRequire` 加载）在构建期渲染
  `blog/p/<slug>.html`，带 canonical、og、`BlogPosting` JSON-LD、`h2/h3 id` 目录、代码块 COPY 按钮、上下篇。
  正文与 md 源同源（`content/blog/*.md`），**不要手改 `blog/p/*.html`**（每次构建先清空再写）。阅读器 `blog/#/post/<slug>` 仍是评论入口。
- **sitemap 收博客**：`tools/build.mjs` 在固定 `PAGES` 之后追加 `blog/p/<slug>.html`，`lastmod` 取文章自己的 `updated`。
- **首屏三包**：`core / deferred / loaders`；`deferred` 由 `load.html` 在 loaders 之后用 idle 回调追加。
  往 `effects.js` / `savecode.js` 里加东西不会再顶首屏，但**别让 core 里的代码在首帧就依赖它们**（现存调用都有 `if (!window.LZXTool)` 兜底）。
- **贴底通栏进度**：`#lzx-rail` / `#lzx-rail-fill`，`audio-player.js` 在 `timeupdate`、拖拽 `paint()`、切歌归零时同步。
  `home.html` 会被塞进带 transform 的容器，fixed 会变成相对容器定位，所以 `initRail()` 里把它 **hoist 到 `document.body`**——别删这一步。
- **睡眠定时持久化**：`lzx.sleep.until` / `lzx.sleep.min` / `lzx.sleep.vol` 三个 key；恢复时直接用存下的结束时刻（不会「刷新续命」），
  剩余时间挂 `#sleep-btn[data-left]` 由 CSS `::after` 显示（`top:-8px; right:-12px`，再加 2px 描边让它在胶囊上边沿也看得清）。
  tick 逻辑抽成 `run()`，`set()` 与刷新恢复共用，`arguments.callee` 在严格模式下会炸。
- **断网兜底页**：根目录 `offline.html`（自包含样式，无外链、无脚本依赖，不进 sitemap）。`tools/sw.template.js` 里
  `req.mode === 'navigate'` 才回落它，其它资源仍回 `load.html` 骨架，避免图片/字体请求拿到一整页 HTML。
- **WASM 续玩**：zip 本来就存 IndexedDB（`lzx-wasm/packs`），`lzx.wasm.last` 只记 id；`renderLast()` 把上次的包摆成面板第一行，
  点一下 `playFile`，`×` 只清「上次」不删包。
- **wiki 页内搜索**：`filter()` 同时扫卡片、`tbody tr` 和**非卡片的正文**（`_proseHit`，跳过 `.card` 内的节点，否则整段命中）；
  `#qhit` 显示命中数 / 「没有结果」，`Enter` 跳到第一条可见章节，`Esc` 清空，`/` 聚焦搜索框（输入框里让路）。

## 24. 快捷键面板 / 拼音搜索 / 主题 auto / 歌单三档 / wiki 进度（v7.48.0）

- **`?` 速查表重构**：旧的 `initHotkeys()` 里那张 SHORTCUTS 表已删除，改成 `buildKeyPanel()` 生成的分组面板
  （PLAYER / SEARCH / TERMINAL / PAGES）。**外层 class 必须是 `.lzx-kp`**：`.lzx-keys` 已被旧的 palette 规则占用
  （`position:fixed;z-index:9998;display:none`），复用会被 `display:none` 吃掉、量出来是 0×0。
  播放器那组由 `audio-player.js` 注册 `window.LZX_KEYS_PLAYER`，改键位只需改注册处；面板 z-index 10002 以盖住游戏覆盖层。
- **拼音搜索**：`tools/build-cmdk.mjs` 给每条索引写 `py`（首字母）与 `pyf`（全拼），先去掉标题前的章节号再转，
  结果只留 `[a-z]`（保留数字会让 `2.3 …` 变成 `23…`、`gd` 永远前缀不中）。`cmdk.js` 与 `404.html` 的 `score()` 都读这两个字段。
- **主题 auto**：`localStorage.theme = 'auto'`，`main.js` 的 `resolveTheme()` 按 `prefers-color-scheme` 落到 paper/cyber，
  `themeMode` 记用户原始选择，系统换深浅时只有 auto 会跟着换。首屏内联脚本（`load.html` 第 26 行、`blog-theme-init.js`、`index.html` 的 MAP）
  都要自己解析一次 auto，否则会闪。工具页 `js/loaders/tools.js` 的 `setTheme()` 对 auto 单独放行。
- **歌单三档**：`lzx.recent`（最多 12）/ `lzx.fav` 都存 `src` 不存索引；`#playlist-tabs` 切 tab 时只在 all 档还原 `playlistHTML` 快照，
  收藏按 ♥ 在面板头部 `#fav-btn`，fav 列表里的 ♥ 用 `.pl-unfav` + `stopPropagation` 取消。最近播放只在 `autoPlay` 时记。
- **wiki 章节进度**：`aside a:not(.subnav)` 才是章节（h3 生成的 `.subnav` 也带 `#sec-` 前缀，别一起算），
  每章 `.nvp` 是「槽 + 3px 填充 + n/total」，外层 `::before` 画槽；`celeste.last` 记最后滚到的 section，
  `#cont-btn` 读它，没有就退回第一个未掌握完的章节。`toggleLang()` 里加了 `window._refreshNav()` 让按钮文案跟着语言走。
- **博客静态页 ← →**：选择器要用 `nav.bl-pn a:is-next` 限定，`相关文章` 也复用 `.bl-pn`，不限定会切到相关文章。

## 25. 404 子路径 / 首屏 teaser / osu HUD 与结算（v7.49.0）

- **404 的 BASE**：GitHub Pages 对任意不存在的路径都吐 404，`location.pathname` 可能是 `/loopzlx/a/b`，
  所以别再按「两段路径」正则猜仓库名，直接取 `/.github.io/` 主机下 pathname 的第一段；
  `#home-link` 指向 `abs('load.html')` 而不是裸 `BASE`（裸 BASE 在 Pages 上会落到目录索引）。
- **首页 `NEXT // ABOUT` 被切**：`@media (min-width:1024px)` 里 `.hero-grid` 原来是 `margin-block:auto`，
  视口一矮（1280×710）就会把 teaser 顶出屏幕。改成 `margin:0` + `#home` 的 `padding-top: clamp(10px,2.4vh,30px)`，
  teaser `margin-top:8px`，并给 `#home` 加 `overflow-y:auto` 兜底（<690 高时至少能滚），不再有半行被裁。
- **osu HUD 改 stable 皮肤布局**：左上 `score / ACCURACY / 准度条`，右上 `pp(+Δ) / combo`，底部血条 + 进度条不变。
  角标 `top: calc(48px + safe-area)` 让开 `✕ / 模式 / ❚❚` 那一行；`hudCache` 每次 `start()` 都要重置（含 `pp:-1`），
  否则上一局的 pp 会算出巨大的 Δ。实时 pp 直接调 `OSU.pp(S.chart)`（内部读当前 acc/combo/mods）。
- **结算页溢出**：`#osu-result` 改成 `justify-content:flex-start + overflow-y:auto`，首/末子元素 `margin:auto 0` 做「装得下居中、装不下从头滚」；
  动作条 `position:sticky; bottom:0` + 胶囊底，别用负 `bottom`（会连按钮一起被裁）。
- **DOWNLOAD 丰富**：卡片右下 `⤓` 直接 `UI.saveSet()` 存到磁盘（不进曲库）；详情弹窗四个动作
  `IMPORT FULL SET / IMPORT SELECTED / SAVE .OSZ / VIEW ON OSU!`，新词条在 `osu-i18n.js` 的 `dl.*`。

## 26. v7.50 · osu 皮肤化 HUD + TYPE & CSS 工具（2026-12-13）

- **实时 pp 不能用 `OSU.pp()`**：0 个音符时 `acc()` 默认 100%，combo 权重已有 60%，一进图就是满 pp。游玩中统一用 `OSU.livePp(chart)`＝`pp * judged/total`，开局 0、随已打音符线性长。结算仍用 `OSU.pp`。
- **HUD 让开顶栏**：`hud-tl/hud-tr` 的 `top` 必须是 `calc(50px + safe-area)`，否则分数面板钻到 ✕/❚❚ 下面。
- **开局不要显示空数据**：`S.judged === 0` 时给 `.hud-rank` / `.hud-hits` 加 `.is-off`（`visibility:hidden`），避免一进图就 SS + 全 0 判定。
- **combo 只画一处**：`osu-mode-standard.js` 里跟随光标、`osu-mode-taiko.js` 里画面中央的 combo 都删了，统一交给 HUD 左下角；否则演示谱光标不动时中央会挂一个静止的「64x」。
- **底部三行别打架**：连击 `bottom:52px`、血条 `bottom:36px`（手机 `width:min(26%,120px)`）、判定行 `bottom:20px` 居中；390 宽时血条再短一点才不会穿过判定文字。
- **工具页必须有 `.panel{display:none} / .panel.on{display:block}`**：这条在 `desk.css` 里，`page.css` 不带；新工具页自己抄一份，否则两个 tab 会上下堆着同时显示。
- **工具页基础骨架也要抄**：`header/nav/main/.card/.row/button.act/.hint` 的尺寸都在各工具自己的 css 里（desk.css 最全），只引 `page.css` 会得到一页无内边距的裸内容。
- **字典里禁止写 HTML 实体**：`data-i18n` 走 `textContent`，写 `TYPE &amp; CSS` 会原样显示成 `&amp;`；中文原文含 `&amp;` 的句子直接换措辞（如「字体与渐变」）。
- **og 图**：新工具页要补 `assets/og/<name>.png`（1200×630），可以用 playwright 打开页面裁一张；`type.html` 引用了就别忘了生成。

## 27. v7.51 · 手机 osu 横屏（2026-12-13）

- **全屏元素在 top layer**：`MobileLandscape.apply()` 会把 `#osu-layer` 全屏，之后任何挂在 `body` 下的浮层（哪怕 `z-index: 9998`）都画不出来，`elementsFromPoint` 也点不到。横屏提示层必须 `appendChild` 到 `document.fullscreenElement || document.body`，并在 `fullscreenchange` 后重新挂一次（`placeHint()`）。
- **横屏媒体查询要写文件末尾**：`.osu-hud .hud-score b` 这类基础规则在中间，横屏压缩块如果写在前面会被同优先级覆盖。
- **`#osu-result` 的 sticky 动作条**：给容器加 `padding-bottom` 会把 sticky 往上顶，滚动余量要加在 `.osu-result-extra` 的 padding 上。
- 顶栏新增 `#osu-land-btn`（⛶，`@media (max-width:1024px)` 才显示），点它走 `MobileLandscape.toggle()`，不叠加 depth。

## 28. v7.52 · osu 横屏补全 + 谱面深链 + TYPE 本地字体（2026-12-13）

- **横屏选曲别整块藏详情**：`.osu-detail{display:none}` 在 `@media(max-width:860px)` 里，844×390 也会命中；横屏块要在文件末尾改回 `display:flex`（232px 右栏），封面 / 预览 / 排行榜 / MODE 格全部隐藏，`overflow-y:auto` 兜底。
- **横屏下载页的状态 tabs 被藏**：`.osu-web-tabs{display:none}`（约 934 行）。横屏块改成 `display:flex; overflow-x:auto`，否则 Ranked/Loved/Pending 全没了。
- **结算改 grid 必须挂 `.is-on`**：`.osu-view` 默认 `display:none`，写 `#osu-result{display:grid}` 会让结算视图一直占着布局（选曲页会被挤成一条），必须写 `#osu-result.is-on`。
- **结算横屏排布**：`grid-template-areas:"head stats" "actions extra"`，左列评级 + 竖排按钮（RETRY/SCORE CARD/MENU 首屏可见），右列分数/判定/历史；判定格 4 列、ppline 左对齐。
- **深链 `?osu=<id>&mode=&mods=[&play=1]`**：主页 `main.js` 的 deepLink 会 `history.replaceState` 清掉 query，所以它先把 `location.search` 存进 `sessionStorage.osu_deeplink`；`osu-ui.js` 的 `qp()` 读不到 query 时回退到这份快照，`UI.applyDeepLink()` 在 `UI.loadLibrary()` resolve 后执行，用完删掉。分享按钮 `#osu-btn-share` 复制 `UI.shareUrl()`，窄屏只显示 `⧉`。
- **切后台自动暂停**：`osu-game.js` 监听 `visibilitychange`，`document.hidden && S.running && !S.paused` 时 `G.pause(true)`；回到前台停在 PAUSED，点继续仍走 3-2-1。
- **HUD 尺寸档**：`SET` 新键 `hudScale`（0 紧凑 / 1 标准 / 2 大号，数字才能过 `load()` 的 number 过滤），`SET.apply()` 给 `#osu-hud` 加 `hud-size-compact|large` 类；设置项在 GAMEPLAY 页。
- **校准**：面板打开先回显当前 `hitOffset`，敲击时显示平均值 + 标准差，少于 3 下不给应用（`calib.need`）。
- **TYPE 本地字体**：`#tfFont` 读成 ArrayBuffer → `new FontFace('LZXUserFontN', buf)` → `await face.load()` → `document.fonts.add()`，再 push 进 `FONTS` 当普通字体参与 tabs/样张/glyph/阶梯/代码；只在当前页有效，不落盘。
- **测试坑**：竖屏打开 osu 会弹「把手机横过来玩」提示层，`#ml-hint` 会吃掉 CDP 的 touchStart，`tests/07-osu-touch.py` 已改为先移除提示层并 `MobileLandscape.setEnabled(false)`。

## 29. v7.53.x · osu 谱面分享卡 + 可落地深链（2026-12-13）

- **静态站做不了「每人不同」的 OG 预览**：`load.html?osu=` 的 meta 是固定文件，爬虫不跑 JS，所以分享改成「卡片图 + 链接」：`UI.openShare()` 画 1200×630 谱面卡（封面、曲名、难度、星级、模式/物件/时长、链接），可存图 / 系统分享，群里直接看见曲名难度。
- **链接要真的打得开**：导入时把来源谱面集 ID 记进 `item.setId`（`UI.handleFiles(files,{setId})` → `addChart(...,setId)` → IndexedDB `rec.setId`），`UI.shareUrl()` 优先用它；对方打开 `?osu=<数字>` 时 `applyDeepLink` 走 `UI.fetchSet(id)` 自动下载再选中，不认识的字符串 ID 才回退成本机 `item.id`。
- **不要用模块级 `pendingSetId` 传来源 ID**：后台「入门经典曲目」也在并发导入，会互相覆盖，导致 ID 记到别的谱面上。必须走参数。
- **深链要每次 open 都查**：`loadLibrary()` 只在首次 init resolve，用户中途关掉再开时不会重跑；`osu-boot.js` 的 `onOpen` 里再调一次 `applyDeepLink()`。
- **演示谱深链**：`?osu=demo-<mode>` 没有曲库条目，直接切模式、渲染选曲页并点第一张卡；`UI.sharePortable()` 判断链接是否跨设备可用，本机导入的谱面在分享面板里改提示「发图更靠谱」。
- **弹层在横屏要两栏**：1200×630 的图缩到 95vw 后有 300+ 高，竖排按钮会溢出屏幕；横屏块用 `grid-template-areas:"cv head" "cv link" "cv actions" "cv hint"`，右侧 178px 放按钮。

## 30. v7.54.0 · osu 结算误差分布 + 指针拖尾（2026-12-13）

- 结算页在判定条下方加了 25 档误差分布（±160ms，绿=贴准、黄=偏、红=抢/拖），数据来自 `S.hitErrors`；为了样本够用把环形缓冲从 60 提到 240。
- 设置 → GAMEPLAY 新增「指针拖尾」，std / catch 光标后面拖 16 个渐隐残影；暂停/关闭/切模式立刻清空，避免留下一串旧点。
- 复核：`wake`（Screen Wake Lock）/ `haptic`（`navigator.vibrate`，45ms 节流）早已接入 `osu-game.js` / `osu-core.js`，`DEF` 里也有默认值，设置能持久化——上一条建议把它们当成缺口是错的，改代码前先 grep 实现。

## 31. v7.55.0 · 练习模式 + osu 全量双语（2026-12-13）

- 练习模式：`osu-btn-practice` → `#osu-practice` 弹层（0.5×–1.5×、NO FAIL），`OSU.game.start(chart, mode, {practice})`；`S.practiceMode` 时结算不写 PB / 本地榜 / 历史 / 远程榜，标题显示 PRACTICE。
- A-B 循环：暂停面板里「设 A / 设 B」，`G.loopTo(t)` 重建音符、清计数、从 t 重新起播（`songStartAt = now + 0.02 - t / speed`），循环段每遍重新计分，只服务练习。重试要把 `S.practice` 透传，否则变速和循环会丢。
- 暂停层 `z-index:7`：HUD 是 6，同层会被后插入的 HUD 盖住，进度条横穿暂停卡。
- 双语：设置面板走「中文原文查表」（EN 表），新增行必须同时补表；其余走 `OSU.i18n` 的 key。占位符要 `data-o` + `data-o-ph` 两个都写，`apply()` 只遍历 `[data-o]`。经典曲目面板的层级名是数据里的 `name/en`，按语言取，否则英文界面还是「入门/普通」。
- 验收脚本：`/tmp/i18n_audit.py`（遍历 menu/select/download/settings 六页 + classics，收集英文模式下可见中文）、`/tmp/qa755b.py`（练习循环、结算标题）、`/tmp/qa755c.py`（暂停 A/B 截图）。

## 32. v7.56.0 · 校准向导 + 歌单模式 + 小屏重叠修复（2026-12-13）

- 校准面板照 osu! offset wizard 重做：`#osu-calib-bpm`（60–240，步进 5，存 `calibBpm`）+ 轨道 `#osu-calib-lane`（`.calib-zone` 中心线、`#osu-calib-sweep` rAF 扫线、`#osu-calib-marks` 敲击刻度）。开面板不自动打拍，第一次敲击=开节拍器 + 计这一下；`calibTap` 取 `((now-t0)%I + I)%I` 折到 ±I/2 转 ms，`calibPaint` 去掉最高最低各 10% 再算均值/标准差，apply 钳 ±150ms 写 `hitOffset`（`OSU.util.judge` 已做 `diffMs -= hitOffset`）。
- 校准卡必须用实底 `#0d0814`：`var(--glass-bg)` 半透明会让背后菜单字透出来。
- 歌单：`PL_KEY='osu_playlist_v1'`，`pl={ids,run,idx,timer}`。加入口三处——详情面板 `#osu-detail-pl`、选曲工具栏 `#osu-pl-btn`（角标数量）、**每张卡左上角 `.song-pl`**（窄屏 `#osu-detail` 是 `display:none`，没有卡角标手机上根本加不进去）。
- 歌单抽屉挂在 `.osu-shell` 上而不是 `#osu-select`：`position:fixed` 在有 transform 的祖先里会以该元素为包含块，实测抽屉 bottom 比视口多出顶栏高度、PLAY ALL 被裁；挂到 `.osu-shell`（高度=100%）后用 `position:absolute;inset:0`，四个尺寸都正好贴底。
- 结算 NEXT：`#osu-btn-next` 存在即 5 秒倒计时自动 `plStart(next)`，`showResult` 末尾调 `UI.plOnResult()`；点「开始」和回菜单都要 `plStop()`。
- 小屏布局硬伤：`.osu-top` 锁死 `height:54px` 但 `flex-wrap:wrap`，英文按钮更宽会换行压到视图上——`@media(max-width:760px)` 改 `height:auto;min-height:54px`。
- `.osu-local-search{flex:1}`（700px 断点）把宽度压成 0% 基准，搜索框塌成 23px；改 `flex:1 1 150px`。
- 矮横屏（≤480 高）选曲：详情 `max-height:none` + 两列 `minmax(0,300px)`，`.osu-detail-main` 改 flex 后把「加入歌单」`order:1` 提到属性格之前，否则 121px 高的面板里永远滚不到。
- `#osu-result` 横向溢出 8px：`.osu-result-stats{width:min(620px,92vw)}` 不认父级 padding，改 `100%`。
- 重叠审计脚本按容器分别量（`#osu-menu/#osu-select/#osu-download/#osu-settings/#osu-calib/#osu-classics/#osu-play/#osu-pause/#osu-result`），classics 那批 GET 告警是入场动画期间的瞬时位移，等 1.5s 后行高 52 / 按钮 40，不重叠。

## 33. v7.57.0 · 判定闭环：双 offset / OD / 跳前奏 / 备份（2026-12-13）

- 偏移拆成两项：`hitOffset`（音频/视觉，校准面板写入）+ `inputOffset`（触屏/键盘延迟，设置里单独调），`U.judge` 里相加后一次扣；实测 inputOffset=20 能把 30ms 的 GREAT 拉回 PERFECT。
- `odOverride`（默认 -1）在 `U.win` 里优先于 `S.od`：OD0→GREAT 63.5ms、OD10→33.5ms（mania），EZ/HR 仍在其后生效。
- 跳前奏：`G.canSkipIntro()`（第一颗音符前 0.4s 之外且未暂停/回放/练习）+ `G.seek(t)` 重锚音频与时钟；Space 在 boot 的 keydown 里先判跳过，否则才落到 lane 0，不会误判成打击。
- 尾奏自动收：`S.lastEnd + 0.6` 直接 `finish`，不再干等 `songEnd` 的 2.2s 余量；练习 A-B 不受影响。
- 低血心跳：HP<30 且非 NF/练习时每 0.9s 一声（`S.heartAt` 计时，开局重置 -9），连击 50/100/… 走 `audio.milestone(n)` 递进音高。
- 数据备份：维护页 EXPORT/IMPORT 扫 `localStorage` 里 `^(osu[._]|lzx\.osu)` 的键（设置、键位、歌单、收藏、历史、回放），导出 `{app,v,at,data}` JSON，导入校验前缀后写回并 reload；实测 35/7 两个值往返成功。

## §34 v7.58.0 触屏与观感（第二波）
- 镜像布局：`osu-boot.js` 的 `mlane(lane)` 按 `impl.cols` 翻转（mania 4 / catch 2 / std 1），键盘与触屏同路；视觉靠 `#osu-app.is-mirror` 的 `direction:rtl`。
- 键位条：CSS 变量 `--pad-h/--pad-op` 由 settings.apply 写入；注意 `--osu-pads-h` 只在 resize/HUD 时测量，游玩中改高度需重进生效。
- 色盲配色：替换 `OSUS.C.JUDGE[].color`，原色存 `C._cbBase` 供还原；HUD/结算读同一常量，自动跟随。
- 震动分档：`haptic` 由布尔扩为 0/1/2，`OSU.buzz` 按档乘系数；旧值 1 兼容。
- 歌单模式：`osu_pl_mode` 存 `{shuffle,repeat}`，repeat 三态；`plNextIndex` 统一处理随机/回卷/单曲，`plOnResult` 单曲时原地重开。
- 结算差值：`showResult` 在 PB 卡片后插入 `.osu-res-delta`（分数差 + 准确率差），负值 `.down` 变粉。

## §35 v7.59.0 内容与传播（第三波）
- 播放速度阶梯：选曲页 `.osu-rate` 五档 0.8–1.2 直接写 settings.rate，与设置页同一份数据；判定窗口不变，与 DT/HT 相乘。
- .osk 导入：设置→图形「导入 .osk 皮肤」，JSZip 读 skin.ini 的 [Colours] Combo1–4（支持 `r,g,b` 与 hex）与 [General] CursorSize，写入 `osu.skin_custom` 并生成 `SKINS.custom`；只取配色/光标，不替换谱面元素。
- 已有能力（本轮验收，不再重做）：挑战链接 `?c=` + 挑战条 + 结算 CLEARED、按 PB 推荐难度（REC 筛选 + AIM ★）、acc 曲线、UR/误差直方图、本地榜与最近 10 局、PWA 预缓存（sw.js 已列全 osu 资源）。

## §36 v7.60.0 简化谱面编辑器（MVP）
- 新增 `js/osu/osu-editor.js`：mania 4K/5K/7K 步进网格，64 行 = 16 小节 × 1/4 拍；点格放/删，草稿存 `osu_editor_draft_v1`。
- 试玩：把网格转成 demo chart（`demo:true`）直接走 `OSU.game.start`，伴奏用合成节拍；`osu-audio.js` 的 `demoSynth` 改用 `S.bpm`，不同 BPM 也能对上。
- 导出：标准 `.osu`（Mode 3 / CircleSize=键数 / TimingPoints 按 BPM），可直接被本站 .osu 导入或 osu! 客户端读取。
- 坑：`#osu-editor` 的网格是 `26px + repeat(var(--ed-cols))`，表头必须补一个 `.ed-corner` 占位，否则整行右移一列、和轨道错位。
- 新增文件要同时改三处：`js/loaders/osu.js` 的 SCRIPTS、`sw.js` 预缓存、`tools/build-bundles.mjs` 后重新生成 bundles。

## §37 v7.61.0 编辑器 std / 撤销 / 日语
- 编辑器双模式：`S.mode='mania'|'std'`；std 用 512×384 canvas，时间游标 range 决定落点，同时间 ±120ms 且距离 <28 视为删除。
- 撤销：`hist` 存 notes JSON 快照（上限 80），`push()` 在每次编辑/切模式后调用；Ctrl+Z / Shift+Ctrl+Z 与 ↶↷ 共用。
- 旧草稿兼容：v7.60 的 `notes` 字段读入 `S.mania`；新结构 `{mania:{},std:[]}`。
- 日语：`D.ja` + `t()` 回退链 ja→en→zh；语言按钮三档 EN/ZH/JA；设置面板在 ja 下走英文 `EN` 词表（`lang()!=='zh'`）。
- 坑：`data-o-ph` 节点没有 `data-o`，i18n.apply 取键要 `getAttribute('data-o')||getAttribute('data-o-ph')`，否则 placeholder 会被写成字符串 "null"。

## §38 v7.62.0 删日语 / 歌单串场修复 / 真·.osk 皮肤贴图
- 删日语：`D.ja` 整块、`t()` 的 ja 分支、`set/load/toggle` 的三语判断、顶栏 `#osu-lang-ja` 与分隔符、编辑器 `ja()` 与 `T(zh,en,ja)` 第三参全部回退；语言只剩 EN/ZH，设置面板判断回到 `lang()==='en'`。
- 歌单串场：`showView()` 离开 `play|result` 就 `plStop()`；`pl` 记 `runChart`（`plStart` 传入的谱面对象），`plOnResult()` 只有 `S.chart === pl.runChart` 才给 NEXT，划到别的歌就清 run；NEXT 点击先判 `pl.run`。踩过的坑：先试过用 `mode|title|version` 字符串比对，但库里的 chart 有时没有 `mode` 字段，`plStart` 里 `S.mode` 还是上一首的，结果歌单自己的 NEXT 反而不出现；改成对象恒等最稳。
- .osk 贴图：新增 `js/osu/osu-skin.js`（`OSU.skinpack`），JSZip 解包取 cursor / cursortrail / hitcircle / hitcircleoverlay / approachcircle / sliderb / followpoint / default-0..3 / mania-note1/2 / mania-hit300 / taikohitcircle / fruit-*，`@2x` 优先、根目录优先，跳过 >2.5MB 的图。
- 存储：**独立库** `loopzlx-osu-skin`（v1，store `skin`，keyPath `key`）。不能升 `loopzlx-osu` 的版本号——谱面库的 v1 连接会把 upgrade 事务卡到 `onblocked`，表现是整个 load 永不 resolve。
- 染色：`skinpack.tinted(key,color,w,h)` 用离屏 canvas `source-in` 上 combo 色并缓存，hitcircle 先染色再叠 overlay；`clear()` 会清 tint 缓存。
- 渲染接入：std 的 circle / approachcircle 有贴图就 `drawImage`，没贴图回落原来的 arc；mania 音符有 `mania-note1` 就按轨道宽铺图；`osu-game.js` 光标有 `cursor.png` 就画图并按 `l.h*0.14*cursorSize` 缩放。
- 设置行：`.osk` 行改双语（EN 词表补「导入 .osk 皮肤 / 选择 .osk / 清除」），加「清除」按钮与状态行；状态行放进 `.osu-set-info` 里，窄屏才不会被按钮挤成一行。

## §39 v7.63.0 皮肤贴图全覆盖（滑条 / 太鼓 / 接水果）+ 清屏修残影
- 滑条：有 `sliderb` 就用 `tileAlong()` 沿 `n.path.points` 按弧长铺图（步长 0.45×直径，覆盖首尾接缝），轨道宽 = 圆直径；`sliderfollowcircle` 套在球外，球本身用 sliderb；头圈走 `skinnedDisc()`，接近环走 `approachRing()`——三者都是"有图用图、无图回原 arc"的双路，不装皮观感不变。
- 太鼓：`taikohitcircle` 按 don 红 / kat 蓝染色后叠 `taikohitcircleoverlay`，大音符 scale 1.18；没有贴图仍走原来的圆 + 内圈。
- 接水果：水果按类型取 `fruit-apple/orange/grapes/pear`（`n.ci % 4`）、水滴 `fruit-drop`、香蕉 `fruit-banana`，尺寸 3.4×判定半径；接盘用 `fruit-catcher-idle`（hyperdash 时 `fruit-catcher-kiai`），高度按 `l.h*0.15` 封顶、底边贴判定带，缺图回落原来的碗形 `platePath`。
- 残影根因：`bgCanvas` 是**半透明**渐变，每帧 `drawImage` 叠加在旧帧上，不清画布就会留一串旧帧（皮肤贴图下最明显：接近环像回声、水果拖尾巴）。`G.render()` 开头补 `ctx.clearRect(0,0,l.w,l.h)`，无皮模式同样受益。
- `skinpack.MAP` 新增：`sliderb0–9`→sliderb、`fruit-drop`、`fruit-banana`、`fruit-catcher-idle/kiai`（catcher/catcherKiai）、`fruit-ryuuta`→apple。

### §40 皮肤第三轮：mania 舞台 / 判定图 / 命中光斑（7.64.0）

- **mania stage**：`osu-mode-mania.js` 的 `draw` 在分隔线之后接 `mania-stage-left/right/bottom/light`。左右立柱按图片宽高比缩到 `min(lw*1.2, l.h*ratio*0.5)` 宽、满高；底部舞台按判定线宽度 `l.w` 铺、最高 `l.h*0.22`；按键光柱用 `S.held[c]` 满亮、松开后按 `M.litAt[c]` 180ms 淡出，`stageLight0..9` 缺失时回退通用 `stageLight`，按列宽横向拉伸到判定线高度。
- **长条**：`mania-note1h/2h` 有图就纵向拉伸成 hold 身体（断条 alpha .5），没有才回退原来的渐变圆角条。
- **判定图**：`osu-game.js` 判定弹窗块里 `GREAT/PERFECT→hit300`、`OK/GOOD→hit100`、`MEH→hit50`、`MISS/BREAK→hit0`，mania 优先 `mania-hit*`；有图就画图（高度 `l.h*0.12`、随 age 上浮淡出），没图才回退原文字。`judgeText` 开关同时管两者。
- **hitlighting**：`osu-core.js` 新增 `flashes` 队列 + `OSU.flash/fxFlashes`，`addHit` 里入队（受 `hitLight` 开关约束，无坐标不入队）；`G.render` 在弹窗前画，尺寸 `min(l.w,l.h)*(0.34+0.22*age)`、520ms 淡出。设置项说明同步改成"粒子、扩散环与皮肤光斑 hitlighting"（中英都改了，`applyLang` 是精确文本查表，别只改中文）。
- **调试经验**：headless 截图（dpr2 全屏）耗时 300–700ms，620ms 生命周期的弹窗/光斑经常被拍到尾巴只剩 5% alpha，看起来像"没画出来"。要验证外观就 monckey-patch `OSU.fxPopups/fxFlashes` 返回 `t: performance.now()` 的假数据再截图；`ctx.getImageData` 读数能直接确认是否画上。

### §41 皮肤第四轮：采样音效 + 滑条球动画帧（7.65.0）

- **音效入库**：`osu-skin.js` 新增 `AUDIO_MAP`（`hitnormal`/`normal-hitnormal`/`soft-hitnormal` → `snd:hitnormal`，`drum-hitnormal`/`taiko-normal-*` → `snd:drumHit`、`snd:taikoClap`，`hitclap/hitfinish/hitwhistle`、`sliderslide`、`sliderwhistle`），`load()` 里按"目录层数最少优先"取一份，上限 6MB，行 key 带 `snd:` 前缀与图片同库；`restore()` 遇到 `snd:` 行直接 `OSU.audio.decode(blob)` 解成 AudioBuffer 塞进 `pack.snd`（图片解码那条路径要跳过，否则 `bytesToImg` 会吃掉音频 blob）。
- **播放入口**：`osu-audio.js` 新增 `A.playSnd(key, vol, rate)`（缓存 buffer → BufferSource → gain × `mix.sfx` → master）；`A.hitSfx` 开头 `if (A.playSnd('snd:hitnormal', .75)) return;`——有采样就不叠合成音；`A.don/kat` 同理走 `snd:drumHit`/`snd:taikoClap`。
- **滑条滑动音**：`A.slideOn(on)` 用 `loop=true` 的 BufferSource + 30ms `setTargetAtTime` 淡出 + 120ms 后 stop/disconnect；`osu-mode-standard.js` 的 `draw` 里维护 `slideLive`（`n.holding && t 在 [n.time, n.endTime]` 之间），帧末 `A.slideOn(slideLive)`；`G.quit` 里强制 `slideOn(false)`，防止退出后还在响。
- **滑条球动画**：`MAP` 里 `sliderb0..9` 不再折叠成一张 `sliderb`，改为各自的 key；`osu-mode-standard.js` 新增 `ballKey(t)`，有 `sliderb0` 时按 8fps 轮播现有帧，否则回退单张 `sliderb`；滑条体铺图仍只用 `sliderb`。
- **状态行**：设置里皮肤状态追加 `+ N 个音效`（EN `+ N sounds`），源数据 `Object.keys(pack.snd).length`。
- 回归：`tests/07-osu-touch.py`、`tests/16-osz-import.py` 全 PASS（音频导入测试断言的是谱面音频，不受皮肤音效影响）。

### §42 皮肤第五轮：combo 数字图 + spinner 皮肤 + 转盘绘制窗口修复（7.66.0）

- **修了一个映射错误**：`osu-skin.js` 之前把 `default-0..3` 映射成 `hit300/hit100/hit50/hit0`——其实 `default-N` 是 combo 数字（几乎每个皮肤都有），判定图是独立的 `hit300.png/hit100.png/...`。旧映射会让"有 default 图、没 hit300 图"的皮肤把数字当成判定图弹出来。现改为 `default-0..9 → combo0..combo9`，判定图只认 `hit300/hit100/hit50/hit0`。
- **combo 数字走图**：`osu-mode-standard.js` 的 `comboNumber()` 先找 `combo0..9`，有就按数字逐位排（高 `rad*1.02`、字距 `-rad*0.04`），没有才回退原有等宽字体。
- **spinner 皮肤**：新 key `spinnerBg / spinnerCircle / spinnerMetre / spinnerApproach / spinnerSpin`；`draw` 的 spinner 分支先铺 `spinnerBg`（`min(w,h)*1.02`）、再铺 `spinnerCircle`（68% 大小），`spinnerSpin` 随 `n.rotation` 旋转；有 spinnerCircle 时不再画原来的虚线外圈。
- **真 bug 修复**：`from = bisect(notes, t-0.45)` 会把"已经开始超过 0.45s 的转盘"排除在绘制窗口外——表现为转盘转半秒就整块消失。现加 `while (from > 0 && notes[from-1].type === 'spinner' && t <= notes[from-1].endTime) from--;`。
- 验收：测试皮肤（default-0..9 + hit300 + spinner 三件套）下，圆圈上显示皮肤数字、命中弹的是 hit300 图而不是数字；注入 spinner 后背景/圈/旋转图正常显示，SPIN 计数照常。

### §43 皮肤收尾：kiai lighting / spinner-metre / mania hint / taiko 高光（7.67.0）

- **kiai 解析**：`osu-beatmap.js` 原来把 timing point 的 `p[7]` 当成 uninherited，其实它是 effects 位（bit0 = kiai）；现在 uninherited 改按 `beatLength > 0` 判定（这是官方规则，也顺带修正了继承点的 sv 判定），并给 chart 增加 `kiai: [{time, kiai}]`。`osu-game.js` 在 `G.start` 里存 `S.kiai`，`kiaiAt(t)` 扫一遍取当前状态。
- **lighting**：`G.render` 在背景 dim 之后、`impl.draw` 之前，若当前在 kiai 段且皮肤有 `lighting`，用 `globalCompositeOperation='lighter'`、alpha `.26+.08*sin(t*7.5)` 满屏叠一层脉动（加色混合才有原版那种"发亮"的观感，source-over 会变脏灰）。
- **spinner-metre**：std spinner 分支按进度画右侧竖条——底轨 alpha .20，进度用 `ctx.rect` 裁剪后 alpha .95，从下往上填（`spinProg = spins / requiredSpins`）。
- **mania stage-hint**：判定线中央细条，宽度 `min(l.w*0.42, lw*2.2)`；**必须画在 stageBottom 之后**，否则被不透明的底部舞台图盖掉。
- **taiko 高光**：音符 `judged && fadeOut != null` 且 0.12s 内，把 `taikohitcircleoverlay` 放大到 `1+1.5*age` 并淡出，模拟原版打击爆开。
- 验收：测试皮肤（24 张图）下 spinner 竖条按 6/15 填充、kiai 满屏暖光、mania 判定线中央出现白色 hint 条、taiko 命中后 overlay 环放大淡出。

## §44 7.69.0 真实皮肤保真（unko-2017-08-10.osk 验收）

- `osu-skin.js`：新增 `sliderendcircle→sliderEnd`、`followpoint-0..3→follow0..3`、`scorebar-bg/scorebar-colour`、`default-comma/dot/percent/x`、`score-0..9`（子目录 `old numbers/` 也能认）、`score-comma/dot/percent/x`；`pack.url(k)` 把贴图转 dataURL 给 DOM 用。
- **1×1 贴图 = 原版的"隐藏这个元素"**：`pack.img/has` 一律当不存在，`pack.declared(k)` 才能看"作者主动声明了"（followpoint、sliderendcircle 常用这招把元素藏掉）。
- **滑条体只认 `sliderb`**：`sliderb0..9` 是滑条球帧，常是空心圆环，铺条会变成"一串圆圈"（本轮踩过）。皮肤没有 `sliderb` 时依旧走原版胶囊轨道（osu 自己也是这条回退）。
- 尾圈：有 `sliderEnd` 用图（直径 = 圆直径）；只有 1×1 占位符就**什么都不画**；没声明才画默认小圆头。
- 引导点：滑条尾 → 下一物件的点链，间距 `rad*1.55`，起点 `rad*1.35`，`follow0..3` 8fps 轮播，未 holding 时按 approach 进度淡入。
- 光标：`cursor` + `cursormiddle`（半尺寸叠正中，缺图回退白点）。
- HUD：分数/连击改成皮肤数字图 `<img>`（`scoreN` 优先、否则 `comboN`，缺图逐字回退文本；CSS 必须 `white-space: nowrap`，否则窄容器里一字一行）；HP 条换 `scorebar-bg`（父元素）+ `scorebar-colour`（填充），按 `skinpack.name` 变更重算一次。
- 默认接近环加粗到 `rad*0.11` 白环，贴近 osu 无 approachcircle 皮肤时的观感。

## §45 7.70.0 皮肤 UI 组件 + 各模式排版避让

- 皮肤映射新增：`scorebar-ki / kidanger / kidanger2`、`pause-continue/retry/replay/back/overlay/button`、`ranking-panel/perfect/graph`、`mania-stage-light`、`lightingN/L`、`fruit-catcher-fail`。
- **scorebar-ki**：`.hud-hp` 里插一层 `.hud-ki`，掉血时保留旧宽度再每秒 0.9% 退回，宽度见底就淡出（CSS `control: position absolute + z-index`，血条本体 z-index 1 压在上面）。
- **暂停/结果页**：`pack.applyUi()` 在皮肤载入后与开局各调一次。**暂停按钮贴图不铺**——这类图多是"深色底 + 白字"，铺到深色卡片上按钮直接消失（本轮踩过，已撤回，只留 `pause-overlay` 做整屏底图）。结果页 `ranking-panel` 只做 `::before` 14% 淡底纹（直接当背景会变成一块黑板），全 300 时插 `ranking-perfect` 印章 `.skin-perfect`。
- **mania-stage-light**：每列一根 `lighter` 混合光柱，按住 `.55`、未按 `.16`。
- **排版避让**：`G.start` 给 `body[data-osu-mode]` 打模式标记，CSS 按模式把 `.hud-hits` 抬起来（mania 104px、taiko 96px、catch 78px），不再压在底部按键/接盘上。
- catch 接盘 `chh` 提到 `min(l.h*0.18, 62)`。

## §46 7.71.0 HUD/暂停/结算的 osu 化

- **精度走皮肤数字**：`updateHud` 里精度从 `textContent` 改成 `skinDigits('xx.xx%')`（score-N + dot + percent），缺图逐字回退；CSS `.hud-acc-row b img{height:.96em}`。
- **暂停菜单**：去掉本站卡片外壳（`background/border/box-shadow` 全透明），整屏 `rgba(8,6,10,.82) + blur(3px)`，按钮变 340px 宽的半透明横条、字距 .16em，RESUME 粉边、QUIT 红字；`PAUSED` 只留 .42em 字距的小标题。**注意**：暂停按钮不铺皮肤 `pause-retry` 贴图（深底白字会吃掉按钮）。
- **结算页裸数字排版**：`.osu-res-grid > div` 去掉药丸底，数字 21px、标签 8.5px/字距 .18em；分数与 BEST 都走 `OSU.skinDigits`（`rollScore` 改成 `setNumText` 每帧重拼 img）；`.osu-res-dist-legend` 隐藏（数字已在上面列过，留彩条即可）。
- 新增 `OSU.skinDigits` 导出给 UI 层复用。

## §47 7.72.0 读全 skin.ini（皮肤自带排版/配色）

- **重写 `parseIni`**：以前只抓 Combo1-4 + CursorSize，且 **文件里还留着第二份旧 parseIni 把我的新版覆盖掉**（表现为 `r.colors undefined` → ini 解析整段被 catch 吞掉，皮肤名退回文件名）。现在保留 `sections` 数组（`[Mania]` 会有好几段，按 Keys 区分），输出 `colors / fonts / mania / cursorSize / cursorExpand / cursorCentre / name`。
- `pack.applyIni(ini)` 挂到 pack 上；`__meta` 行把 ini 摘要 JSON 一起存库，`restore()` 里还原（换页/刷新不用重导皮肤）。
- **滑条配色**：`[Colours] SliderTrackOverride` → 轨道填充色（unko 是 `0,0,0` 纯黑）、`SliderBorder` → 白描边。之前一律用 combo 色，所以"加载了皮肤还是粉条"，这是本轮最直观的一处修正。
- **数字字体前缀**：`pack.digitBase(kind)` 读 `[Fonts] ScorePrefix / ComboPrefix`（`default` → comboN、`score` → scoreN），HUD 分数/精度/连击/结算分数都走它；`ScoreOverlap` 变成 `<img style="margin-right:-x px">`（unko 的 5 → -2.5px，原版那种数字紧贴）。
- **光标**：`CursorSize` 现在乘进 `csz`（以前只认站点设置里的光标大小）。
- `pack.maniaFor(keys)` 已能按谱面键数取到对应 `[Mania]` 段（ColumnWidth/ColumnStart/ColumnSpacing/UpsideDown 都解析好了），**还没接到 mania 的列布局**，留作下一步。
- 验收：导入 unko 后 `colors={sliderTrack:#000000, sliderBorder:#ffffff}`、`fonts={scorePrefix:default, scoreOverlap:5}`、`mania=[4,1,2,7,8,5]`；std 滑条变黑轨白边、HUD/结算数字走 default 字体。

## §48 7.73.0 skin.ini 剩下的三个字段落地

- **圆圈数字层级**：`[General] HitCircleOverlayAboveNumber`（默认 true）现在真的决定绘制顺序——`skinnedDisc(ctx,x,y,r,color,alpha,noOverlay)` 不再固定叠 overlay，新增 `skinnedOverlay()` 与 `overlayAboveNumber()`，std 圆圈和滑条头都按值决定"数字在 overlay 上/下"。1×1 占位图依旧什么都不画。
- **mania 列布局**：`M.layout(l)` 读 `[Mania]` 的 `ColumnWidth / ColumnStart / ColumnSpacing`（512 宽基准换算成 CSS px），超宽自动等比压缩；`M.laneBox(l,c)` 带 `M._layout/_layoutFor` 缓存，`hitPoint`、draw 里 9 处 `c*lw` 全换成 laneBox，`lw` 只留作 hint 宽度等比例用途。`[Mania]` 段数量对不上键数时整个回退等分，所以无 ini 的皮肤行为不变。
- **HUD 去底板**：`.hud-scorewrap` 删掉斜切渐变底 + `border-left` 强调条 + `clip-path`，只留 padding；`.hud-acc-row` margin 9px→2px，精度数字紧贴分数正下方。现在分数就是一串皮肤数字压左上，跟原版一致。
- 坑：`tests/07-osu-touch.py` 的 std 两指断言偶发 `n=0`（CDP touch 时序），重跑即过，不是代码回归。
- 验收：导入 unko 后 `overlayAboveNumber=true`、mania `laneBox(0)={x:0,w:66.83}`（267 宽等分 4 列）；线上 `version.json=7.73.0`，三个改动文件线上可 grep 到。

## §49 7.74.0 四模式皮肤补完 + 暂停/结算 osu 化

- **taiko 轨道**：接 `taiko-bar-left`（判定圈下的底板，按半径 3.1 倍铺）与 `taiko-bar-right`（从判定圈往右平铺的轨道，高 ≈ 1.55r，按图比例换宽后逐段铺到画布右边）。画在判定圈之前，免得盖住命中反馈。
- **drumroll 皮肤**：`taiko-roll-middle` 平铺整条鼓滚、`taiko-roll-end` 当右端帽；有贴图时跳过原来的胶囊 + 白描边 + 点阵那套程序生成画法，连打计数照旧画在最上层。
- **catch**：`fruit-catcher-fail` 接到接盘上——miss 后 0.38s 内接盘换成红叉图（原来只是发光变红）。新增 hyperdash 拖尾：与下一个可接水果水平差 > 画宽 34% 时，从该水果画一条虚线到接盘落点（阈值从 11% 起调到 34%，太松会满屏虚线）。
- **mania 判定线光**：命中后 0.14s 内在该列判定线打一道光，有 `hitlighting` 贴图就用贴图，否则径向渐变；循环用 `bisect(t-1.4)` 起头，避免每帧从头扫。
- **mania 场地加宽**：`G.view` 里 mania 宽度系数 0.82 → 1.02（4K 在 844×390 下 267 → 332px），四列不再挤成细条。
- **暂停菜单**：改成 osu 的三个大圆形图标横排（▶ / ↻ / ✕，62px 圆圈 + 下方 9px 标签），整屏 `rgba(8,6,10,.82)+blur(3px)`，标题 `PAUSED` 在上。
- **结算**：`ranking-panel` 底纹从 `contain / opacity .14` 改成 `100% 100% / .5`，再压一层 `linear-gradient(rgba(6,4,10,.55)→.72)` 保证文字可读（以前纯 0.14 几乎看不见，直接当背景又是"黑板"）。
- 坑：`OSU.ui.showPause()` 不会真的进暂停（截图仍是游戏画面），要用 `OSU.game.pause()`；结算页上若刚解锁成就会弹出 `.lzx-ach-stack` 卡片盖住判定列，那是成就提示不是布局 bug。
- 验收：自造皮肤（taiko 条 / drumroll / hitlighting / catcher-fail）导入后 6 个 key 全 true，taiko 轨道与鼓滚、catch 拖尾与红叉接盘、mania 判定光均可见；触屏测试与 .osz 导入测试 PASS。

## §50 7.75.0 结算页 osu 版式 + spinner 警告

- **宽屏结算**（`@media (min-width:900px) and (min-height:560px)`）：`#osu-result` 改两列 grid——左列 `.osu-result-head`（评级 96–150px + FAILED/CLEARED 小字），右列 `#osu-result-stats`（分数 44px、ACC、六列判定），`#osu-result-extra` 与按钮跨两列居中。手机横屏继续走 `#osu-result.is-on` 那套紧凑 grid，不受影响。
- **判定列去药丸底**：`.osu-res-grid > div` 的 `background`/`border-radius` 删掉，数字 19px、标签 9px，跟 osu 结算一样是裸数字排开。
- **spinner 警告**：新增 `spinner-warning → spinnerWarn` 映射；剩余 <1.2s 且圈数没转满时，在 spinner 圈下方画 `spinner-warn`（无贴图则红色 `SPIN!`），透明度按剩余时间渐入。变量名用 `leftS`，避免和滑条段的 `left` 撞名。
- 验收：1440×900 结算页左评级右分数、六列裸判定、BEST 与 RECENT PLAYS 跨列；844×390 仍走紧凑网格；触屏测试 PASS，无 JS 报错。

## §50.1 7.76.0 skin.ini 的连击色与圆圈数字字体

- **`[Colours] Combo1..8` 真正生效**：谱面自己有 combo 色就用谱面的，没有才退回 `pack.comboColor(i)`（皮肤色按 `colorIdx` 轮换）。std 圆圈/滑条体都走 `n.color`，所以一处改动四类物件同时变。
- **`[Fonts] HitCirclePrefix / HitCircleOverlap`**：`baseName()` 现在把任何 `MAP` 没命中的 `<前缀>-<数字>.png` 收成 `num:<前缀>:<数字>`（两份 `baseName` 都改了——这文件里 historical 留了两份同名函数，后一份会覆盖前一份，只改一处会静默失效，7.72 的 `parseIni` 就是栽在这上面）。`pack.numFor/hasNumSet` 读这套图，`comboNumber()` 先看 `HitCirclePrefix` 指定的那套、再退 `default-0..9`、再退等宽字体；间距按 `HitCircleOverlap`（128px 基准）算 `gap = -(overlap/128) * rad*1.02`。
- 验收：自造皮肤（Combo1-4 四色 + `hitcircle-0..9` + `HitCircleOverlap: -14`）导入后 `comboColor` 返回 `#ff5a5a/#5ac8ff/#ffdc5a/#a0ff96`、`hasNumSet('hitcircle')=true`、圆圈按 combo 染色且数字走 hitcircle 那套图；触屏与 .osz 导入测试 PASS。
- 备注：demo 谱没有任何 New Combo 标记，所以整张图都是 combo 1 的颜色——这和 osu 一致，不是 bug。

## §50.2 7.76.1 修桌面结算页漏出 + 结算页收干净

- **严重 bug**：7.75.0 那条 `@media (min-width:900px)` 里写的是 `#osu-result { display:grid }`，直接把藏在 `.osu-view{display:none}` 后面的结算页顶了出来——桌面端一进游戏，画布下面露出半个结算页（评级 S + RETRY 按钮），画布也被压到半屏。改成 `#osu-result.is-on` 后正常。**教训：给 `#osu-xxx` 视图写 display 一定要带 `.is-on`。**
- 结算页视觉收干净：`ranking-panel` 底图不再铺满整屏，改成上下各留 22px、宽 `min(820px,100%)` 的一块居中板子（unko 的 panel 就是一张 640×680、alpha 204 的纯黑板，铺满整屏只会变成一根黑柱）。
- 判定数字按 osu 上色：300 蓝 `#6ec7ff`、100 绿 `#8fd14f`、50 黄 `#ffd24d`、OK 橙、MEH 浅橙、MISS 红 `#ff4d6d`（`.osu-res-grid > div:nth-child(n) b`）。
- `BEST` 去掉紫色药丸底，只留一条 1px 上边线；`RECENT PLAYS` 去掉虚线框；底部按钮条去掉浮起的药丸外壳，就是一排朴素按钮。
- 验收：1440×900 游玩画布 900px 满高、无结算页残留；结算页是一块居中黑板 + 彩色判定列；844×390 紧凑布局不受影响；触屏测试 PASS。

## §51 7.77.0 皮肤里的 HUD 全家桶补齐

回答"皮肤里有没有对 HUD 的改动"：有，而且这个包给了不少——`default-*` / `score-*` 两套数字、`scorebar-bg/colour/ki/kidanger/kidanger2`、`hit300/100/50/0` + `k`/`g` 变体与 `-0..` 动画帧、`spinner-*` 十张、`ranking-panel/perfect/graph`、`menu-background`。本轮把还没吃上的补掉：

- **血条填充图之前其实没生效**：`updateHud` 里 `hud.hp.style.background='transparent'` 一句话把 `skinHpBar()` 刚设好的 `scorebar-colour` 图刷掉了，等于皮肤血条只剩底板。改成只清 `backgroundColor`、保留 `backgroundImage`，并在换皮时清 `hudCache.hpFillKey`。
- **危险血量**：HP<30% 换 `scorebar-kidanger`、<10% 换 `scorebar-kidanger2` 并按 `sin(songTime*3.2)` 闪烁（0.45–1.0），回到安全区间恢复 `scorebar-colour`。
- **kiai 判定图**：kiai 段优先用 `hit300k` / `hit100k`（原版惯例），没有才退回普通版。
- **spinner 增补**：`spinner-glow` 呼吸光晕、`spinner-top` / `spinner-bottom`（0.85 不透明叠图）、`spinner-osu` 中心 logo 随转盘慢转（`t*0.8`）。新增 MAP：`spinner-glow/clear/top/bottom/middle`。
- 验收：unko 导入后血条 `backgroundImage` 是 `scorebar-colour` 的 dataURL；注入一个 spinner 后画面出现白弧 + 旋转圆 + 光晕 + `SPIN 1.5 / 7.0`；触屏与 .osz 导入测试 PASS。
- 仍没做的皮肤 HUD 件：`hit300-0..` 这类命中动画帧（现在只用单帧）、`ranking-graph`、`menu-button-background` / `menu-background`（站点菜单是自己的一套，不打算让皮肤接管）、`star2.png`。

## §52 7.78.0 皮肤件扫尾（命中帧 / 菜单 / 结算）

- **命中动画帧**：`hit300-0` / `hit100-0` 这类按 `num:<key>:<n>` 收集（`baseName` 的通用数字规则顺手把这批也收了），判定图按 `age` 顺序播帧，只有一帧就照旧单张。unko 只有 `-0`，所以视觉上不变，但换有 `-0..-2` 的皮肤就会动。
- **滑条球动画**：`ballKey()` 早就是 `sliderb0..9` 8fps 轮播，本轮确认无遗漏。
- **主菜单**：`menu-background` 当 `#osu-menu` 底图（上压 `linear-gradient(rgba(8,5,14,.72)→.86)` 保证文字可读）；`welcome_text` 作为 `<img class="skin-welcome">` 追加到 `.osu-menu-hero` 末尾；`menu-button-background` 铺到菜单按钮（`--skin-btnbg`）。**坑：flex 项上写 `margin: 8px auto 0` 会自动吸收剩余空间，导致 `flex-basis:100%` 不换行**，必须 `margin: 8px 0 0`。
- **结算**：`ranking-graph` 铺在判定分布条（`.osu-res-dist`）当底板；`star2` 走 `--skin-star` 当星级图标——unko 的 `star2.png` 是 1×1 占位，`blankIm` 判定为"隐藏"，所以看不到图标，符合皮肤作者意图。
- **不接的**：`selection-random` / `selection-random-over`（站点选曲页没有 RANDOM 按钮）、`menu-background-old`、`noapproach.png`（非 osu 标准键）。
- 验收：unko 导入后菜单出现底图 + 红色 welcome 字 + 按钮灰底；`num:hit300:0` 等帧全部入库；触屏与 .osz 导入测试 PASS。

## §53 7.79.0 评级字母 / 暂停按钮贴图 / inputoverlay

- **评级字母**：`ranking-S`、`ranking-SS`、`ranking-A..D`、`ranking-F`（外加 `SH`/`XH`）入 MAP → `rankingS` 等；`pack.applyRank(rank)` 贴到 `#osu-result-rank`，`.has-skin-rank` 把文字转透明、`background-size:contain`。`UI.showResult` 设完文字/颜色后立刻调它。皮肤没有就退回文字评级。
- **暂停三键贴图**：`pause-continue / pause-retry / pause-back` 分别铺到 `#osu-pause-resume/retry/menu` 的 `::before`（`--skin-pbtn-*` 变量 + `#osu-pause.skin-p-*` 类）。**必须三颗齐全才启用**——只换一颗会出现"圆图标 + 裸字图"错位（unko 只带 `pause-retry.png`，所以它仍走圆图标）。启用时按钮 `font-size:0` 藏文字，贴图自带字。
- **inputoverlay**：`inputoverlay-key` 存在才出现 `#osu-inputov`（原版也是皮肤件）；`inputoverlay-background` 当外框。格子按模式生成——mania 用 `S.keys`、taiko 固定 Z/X/C/V、catch ←/→、std Z/X。`pack.layoutInput()` 在 `applyUi` 与 `G.start` 的 `impl.reset()` **之后**各调一次（reset 才定下 `S.keys/S.held`，早调会按上一个模式的键位排）；`pack.updateInput(S.held)` 挂在 `G.updateHud` 开头，只翻 `is-down` 类。
  - 位置：贴底居中（`left:50%`），并在 `updateInput` 里量 `#osu-pads` 高度往上抬 10px 躲开触屏键条（放左下会和分数/COMBO/HP 打架）。
- 测试皮肤 `/tmp/skin-pause.osk`（自造：三颗暂停图 + ranking 字母 + inputoverlay），生成脚本 `/tmp/mkskin3.py`；截图 `/tmp/a11y/t92-pause.png`（三颗贴图暂停）、`t93-input.png`（mania 4K 键位浮层，D 亮）、`t93-result.png`（金色 SS 贴图）。

## §54 7.80.0 音效分套 + 三片按钮 + 评级贴图收口

- **音效三套采样**：`AUDIO_MAP` 不再把 `normal-hitnormal / soft-hitnormal` 全拍平成一个 key，改成 `snd:<set>:<hitxxx>`；表里没写的 `<set>-hitfinish|hitwhistle` 由 `soundKey()` 正则补。表里两份 AUDIO_MAP 依旧各存一份、内容必须一致（历史遗留）。
- **采样集选择**：`osu-beatmap.js` 的 timing point 解析补 `sampleSet = parseInt(p[3])`；物件解析补 `hitSample`（circle=q[5]、slider=q[10]、spinner=q[6]，格式 `normalSet:additionSet:index:volume:file`）→ `obj.sampleSet/addSet/volume`。`OSU.sampleAt(ms)` 用 timing point 定 set、用最近物件（二分 + 两侧各看一格，阈值 ±60ms）定 addition 位与音量。
- **打击音分层**：`A.hitSfx` 先 `snd:<set>:hitnormal` → `snd:hitnormal` 兜底；`hitSound & 2/4/8` 分别叠 `hitwhistle / hitfinish / hitclap`（同样 set 优先、无前缀兜底）；全都没采样才退回程序化 blip。
- **combobreak**：`OSU.addMiss` 里 `S.combo >= 10` 且非 slider break 时 `A.comboBreak()`（`snd:combobreak`，无采样用双 sawtooth 兜底）。
- **spinnertick**：std 转盘每转满一圈（`floor(spinsDone)` 增长）播一次 `snd:spinnertick`。
- **三片式菜单按钮**：`button-left/middle/right` → `btnLeft/btnMiddle/btnRight`；`#osu-menu.has-skin-btn9` 下按钮 `::before/::after` 贴左右端帽、本体 `repeat-x` 平铺中间片，`--btn9-side` 由端帽宽高比 × 34 算出（限 8–60px）。三片齐全才启用，优先于 `menu-button-background`。
- **评级贴图收口**：`#osu-result-rank.has-skin-rank` 改成 `width:100%; height:1.06em`，用 `text-indent:-9999px` 藏文字（**不能用 font-size:0**，那样 `em` 高度全变 0），保证贴图永不超过左栏宽度；各断点原本给 `#osu-result-rank` 调过的字号会自动带着它缩放。
- 测试皮肤 `/tmp/skin-snd.osk`（soft/normal 采样 + combobreak + spinnertick）、`/tmp/skin-pause.osk` 追加三片按钮；生成脚本 `/tmp/mksnd.py`、`/tmp/mkskin3.py`。断言：`sampleAt` 返回 `{set:'soft',add:8,vol:70}`，`snd:soft:hitnormal`/`snd:soft:hitfinish`/`snd:combobreak` 均可播。

## §55 7.81.0 mania 判定六档 / 光标 expand+centre / spinnerbonus

- **mania 判定图六档**：mania 不再借用 `hit300/hit100/hit50/hit0`，改走 `mania-hit300g → PERFECT`、`mania-hit300 → GREAT`、`mania-hit200 → GOOD`、`mania-hit100 → OK`、`mania-hit50 → MEH`、`mania-hit0 → MISS`（老的 mania 320/MAX 判定就是 `mania-hit300g`）。`js/osu/osu-game.js` 的判定绘制拆成 `jm`（其他模式）与 `jmMania` 两张表，mania 只认自己那套，没有再往 `mania-` 前缀上兜。**注意**：mania 判定只有最近 3 条同屏，验收时逐条 popup 看不全，改成断言 `P.has('mania-hit300g')` 这类键是否存在 + 单张截图。
- **CursorExpand**：`[General] CursorExpand:1` 且按住时，光标整体 ×1.18。原来只解析不用。
- **CursorCentre**：**缺省必须当 1（居中）**，`parseIni` 原来写 `=== '1'`，没写这个字段的皮肤会被当成左上角锚点、光标整体偏半个身位。改成 `!== '0'`，并把解析结果透传到 `pack.cursorCentre`，绘制时 `false` 才把 `-cs/2` 去掉。
- **spinnerbonus**：转盘结束 `bonusRotations >= 1` 时播 `snd:spinnerbonus`（无采样用 1480Hz blip 兜底）。
- 断言：测试皮肤 `/tmp/skin-pause.osk` 里六档 mania 判定图 `P.has` 全 true；unko 光标居中（`pack.cursorCentre === true`）、`CursorExpand` 默认 false。截图 `/tmp/a11y/t98-maniajudge.png`（mania-hit0 的 MISS 图）、`t100-cursor.png`（unko 皮肤光标居中）。

## §56 7.82.0 HUD 按 osu!stable 重排 + scorebar-marker

- **版式**：分数/准度从左上挪到**右上**（`hud-tl` 改成 `right:18px; align-items:flex-end`，`hud-tr` 放 pp 压在最上面），连击 + 血条在左下，判定统计搬右下，评级从右上小字挪到右下（HTML 里把 `.hud-rank` 从 `.hud-tr` 移到 `#osu-hud` 直接子级，否则绝对定位会以角标盒为参照）。
- **标签**：`ACCURACY` / `COMBO` 两个小标签 `display:none`——原版 HUD 只有数字和 `x`。准度条 `.hud-accbar` 也整根隐藏（stable 只有百分比，没有条）。
- **血条高度不再写死 9px**：`scorebar-bg` 的宽高比就是原版那根条的比例（unko 695×44），改成 `aspect-ratio + height:auto`，宽度由 CSS 给 `min(42vw,380px)`；无皮肤时仍 12px 纯色条。
- **scorebar-marker**：入 MAP，血条里追加 `<img class="hud-mark">`，`left = 血量%`，`height:150%` 居中压在填充右边缘。
- 手机断点单独收过：分数 7vw、连击 6vw、血条 `min(56vw,300px)`。
- 截图：`/tmp/a11y/t100-cursor.png`（桌面 900×560）、`t101-phone.png`（844×390 手机）、`t101-maniahud.png`。

## §57 7.83.0 彻底原版化 + 血条等比

- **藏掉非 stable 元素**：`.osu-hud .hud-rank` 与 `.osu-hud .hud-pp` 均 `display:none`。结算页评级用的是 `#osu-result-rank`，另一个节点，不受影响；`hud.pp` 的更新逻辑留着无害。
- **血条为什么之前像一块砖**：`scorebar-colour` 是**细带**（unko 645×10），却按 `background-size:auto 100%` 拉成整条高度，于是 10px 的绿条被拉成 24px 实心砖。原版是按 `scorebar-bg` 的缩放比等比放、再垂直居中。现在 `fillH = colour.height / bg.height * 100`，`background-size: auto <fillH>%; background-position: left center`；`scorebar-ki` 同样尺寸、`top:50% translateY(-50%)` 居中。
- **ki 的层级**：`ki` 在 DOM 里插在填充 `<i>` 之前，填充 `z-index:1`，所以重叠部分被填充盖住，只在掉血时露出"刚掉掉的那一截"——这才是原版行为。血条底色里那条浅灰横线是 `scorebar-bg` 自带的轨道（填充没覆盖到的部分），不是 bug。
- 截图：`/tmp/a11y/t100-cursor.png`（900×560）、`t101-phone.png`（844×390）。

## §58 7.84.0 修血条两处 bug（7.83.0 线上是坏的）

7.83.0 上线后血条"还是老样子"，根因是**两个 bug 叠在一起**，不是皮肤的问题：

1. **`cIm` 未定义（ReferenceError）**：改"按比例缩放"那段时把 `var cIm = P.img('scorebarColour')` 的声明删掉、却保留了 `if (cIm)` 的使用。`skinHpBar()` 一进去就在这抛错 → 皮肤血条整段不执行 → 退回 `.hud-hp i` 的 `hsl()` 纯色渐变，也就是那条"绿砖"。而且异常发生在 `bar._skinBar = P.name` 之前，所以每次 updateHud 都重抛（`_skinBar` 永远是 null），血条永远绿。**教训：改这种长函数时用 `grep -n "var cIm"` 自检一遍变量声明还在不在。**
2. **`ki` 继承了填充的绿底**：`ki` 和填充都是 `.hud-hp i`，命中了 `.osu-hud .hud-hp i { background: hsl(...) ; width:0 }`，于是 ki 带着一块不透明绿、高度 100%，看起来就是"绿砖右半截"。补 `.osu-hud .hud-hp i.hud-ki { background-color: transparent }`。

**皮肤事实（复测）**：unko 的 `scorebar-bg.png` 695×44 **alpha 全为 0**（完全空图，皮肤作者没给底框）；`scorebar-colour.png` 645×10 白色渐变；`scorebar-ki.png` 2500×44 青色渐变（45,185,204）。所以这个皮肤在 osu 里的血条本来就是"白色一条 + 青色掉血残影、没有外框"，不是粗色块。

**渲染规则**：osu 的 ScoreBar 把 colour / ki 都按 bg 的缩放比铺满整条高度再横向裁切 → `background-size: auto 100%`、`background-position: left center`、`repeat-x`；ki 在 DOM 里先插、`z-index:0`，填充 `z-index:1`，重叠部分被盖住，只在掉血时露出。

## §59 7.84.0 兼容第二套皮肤（Tom94 / Firstus）+ 血条几何改成原版算法

用户给了第二套 .osk（`Firstus 10-08-17.osk`，skin.ini 里 Name 是 "Tom94's skin"），一导入就暴露出三个通用问题，全部是**加载器的命名规则太窄**，不是皮肤的问题：

1. **动画帧命名 `xxx-0/-1/-2` 不认识**：osu 的皮肤大量用 `<键>-<帧号>.png` 表示动画或分帧（`scorebar-colour-0`、`hitcircleoverlay-0..2`、`taikohitcircleoverlay-0..1`、`lighting-0..13`）。之前 `baseName` 只认 MAP 里的精确名，这些文件全被丢掉 → 这套皮肤的 `scorebarColour` 直接缺失，血条又退回绿色渐变（跟 §58 的绿砖长得一样，但原因完全不同）。
   修法：`baseName` 里在"数字字体"分支**之前**加一条 `^(.+)-(\d+)$` → 若前缀是已知键就归到该键并记 `frame`；`realZipName` 的打分改成"无编号原图 > 帧 0 > 帧 n"（`- (frame+1)`，hd 仍 +10）。
2. **mania 键列的文件名带连字符**：`mania-key1.png` / `mania-key1D.png` / `mania-keyS.png`，MAP 里只有 `maniakey1`，于是整个键列贴图全丢。补 `mania-key1..2/S` 与 `D` 态（按下态），并把 `maniakey1/2` 拆成不同的键（原来两个都指向 `maniakey`，没法做奇偶列交替）。
3. **顺带补齐一批原版有、我们没认的键**：`menu-back`、`reversearrow`、`sliderstartcircle`、`taikobigcircle(overlay)`、`taiko-barline/drum-inner/drum-outer/glow/slider(-fail)/flower-group`、`count1..3/go/ready`、`ranking-accuracy/title/maxcombo/back/retry/replay`、`fruit-plate`、`mania-note1L/2L/SL`、`mania-noteS(SH/SL)`。

**血条几何按 osu 的 ScoreBar 原算法重写**（上一版 `auto 100%` 是把图拉满整条高度，条会偏粗）：
- 填充高度 = `scorebar-colour高 ÷ scorebar-bg高`，宽度 = `colour宽 ÷ bg宽`，垂直居中，横向按血量裁切；
- ki 同一套几何，垫在填充下面；
- 实测两套皮肤算出来：unko 645×10 / 695×44 → 高 23%、宽 93%；firstus 650×30 / 757×72 → 高 42%、宽 86%。这解释了为什么 unko 那条看起来"只有一根细白线"——它本来就长这样（bg 还是全透明的）。
- 比例缓存在 `bar._fillW/_fillH` 上，因为 `G.start` 会把整个 `hudCache` 重新赋值（老坑，见 §56）。

**mania 皮肤化**：
- 键列：`mania-key1/key2` 奇偶交替铺满整列，8K 两侧用 `mania-keyS`，按住换 `xxxD`；**铺了皮肤键图就不再铺自家底色**（两层叠一起会发灰）。
- 长条：优先用 `mania-note1L/2L/SL` 按自身比例**纵向平铺**（原版就是平铺，不是拉伸），没有本体图才退回 `note1h` 拉伸；8K 特殊列整列走 `noteS` 一套。
- 判定/音效：这套皮肤没有 `mania-hit0`，MISS 走默认样式，正常。

**仍未接的**（都有图、键已加载但界面没有对应元素，等用户点名再做）：`count1..3/go`（开局 3-2-1 倒计时）、`pippidon*`（taiko 那只吉祥物，连键都没认）、`section-pass/fail`（需要"段落判定"概念）、`menu-back`（站内返回按钮是自家 UI）、`ranking-title/accuracy/maxcombo/replay/retry`（结算页目前只用 panel + 评级字母）。

## §60 7.84.1 mania 舞台几何对齐原版

用户贴 mania 截图问"但是？"，对着原版比对后改了两处**跟皮肤无关的自家几何**：

1. **判定线/ stage-hint 原来横跨整个 playfield**（`fillRect(0, jy-2, l.w, 4)`），而原版的判定线只横跨键列。改成先由 `laneBox(0)` 和 `laneBox(cols-1)` 算出列区跨度 `spanX / spanW`，判定线、`mania-stage-hint`（宽度 = `spanW * 1.04`）、列区底色全部以它为准。
2. **列分隔线无视 skin.ini 的 `ColumnLineWidth`**：Tom94 这套 4K 段是 `ColumnLine:0,0,0,0,0`（明确不要分隔线），我们却无条件画 3 条 `pal.primary .25` 的细线，粉色键列被切得像格子。现在 `parseIni` 读 `columnLineWidth`（兼容 `ColumnLine` 写法），`layout()` 输出 `lineW[]`，全 0 就一条都不画；皮肤没配这段才回退默认细线。

**给用户的解释材料**：这套皮肤的 mania-key1 是 50×107 的粉色胶囊、mania-note1 是 256×82 银灰圆角条、mania-stage-hint 是 210×178 暗红块带底线。原版把 key 图纵向拉满整列当轨道底，note 按列宽等比缩 → 4K 列宽只有 28/24/24/28（该皮肤 ini 自己写的），所以画出来就是"画面正中一条窄粉色竖带 + 细银条音符"，不是我们缩错了。

## §61 7.85.0 游玩画面铺满 + 谱面背景图

用户贴 2560×1600 截图：「排版很奇怪，背景全部覆盖，还有完善显示游戏背景功能」。三条对应三处改：

1. **画布不再限宽**：`G.resize` 里原来给 mania 加了一条 `w = Math.min(boxW, h * 1.02)`（为了别把四列拉成柱子），结果整块 playfield 缩成中间一个方块，四周露出页面底色——这就是"排版很奇怪"。改成所有模式 `w = boxW, h = boxH` 铺满。
2. **mania 轨道宽改由"舞台宽"决定**：`layout()` 里 `total = Math.min(l.w, l.h * 1.34)`（原版 mania 舞台是 4:3 区里 512 宽那一段），`x0` 再补 `(l.w - stageW) / 2` 居中。这样铺满之后四列不会被超宽屏拉成四根柱子。
3. **补齐"游戏背景"**：新增 `G.setPlayBg(url)`，`G.start` 里取 `chart.bgUrl || 'img/osu/mode-<mode>.jpg'`；背景图在背景缓存 canvas 里按 cover 绘制（跟渐变、网格画在同一张离屏图上，设置里的模糊 `bgBlur` 会一起糊到），有图时渐变改成半透明压暗，最后再叠用户设置的 `bgDim`。
   - 谱面背景来自 `.osz` 的 bg（已在库里的 `bgUrl` blob），demo 谱没有 bg 就退回 `img/osu/mode-*.jpg`，选曲页封面用的也是这套图，观感一致。
   - `bgImg.onload → bgKey = ''` 让缓存失效重画，避免图还没 decode 就定格成纯渐变。

**顺带确认**：catch 之前"水果只在左上角 + 一条虚线"其实是 demo 谱本身的样子，铺满 + 背景图之后水果（strawberry / orange / lime）和接盘都正常了，不是 bug。
**留着的疑点**：taiko 鼓条右端在这套皮肤里是 60×124 的纯白块（`taiko-roll-end`），mid 是 1×124 的白线，画出来像"悬空白框"，属于皮肤素材本身，暂不动。

## §62 7.85.1 对齐原版：Break 段、Flashlight、转盘奖励分

用户要求「检查有无和原版 osu 不一样的地方、功能和判定」。逐条比对 `osu-core.js` 的判定/计分/血量后，本轮补掉四个**确实是缺的**行为（判定窗口本身是对的，见下）：

1. **Break 段没实现**：`.osu` 的 `[Events]` 里 `2,start,end`（毫秒）从没解析过，所以 break 期间血条照样掉。现在 `osu-beatmap.js` 解析出 `chart.breaks`，`osu-core.js` 加 `OSU.inBreak(sec)`，`G.loop` 的 drain 分支加 `!OSU.inBreak(S.songTime)`。
2. **Flashlight 是个空模组**：`FL` 在 mod 列表和乘区里都有（1.12），但画面什么都不做，等于白送倍率。现在在物件画完之后叠一层遮罩：光标处 `max(64, min(w,h)*0.2)` 半径的径向渐变，边缘压到 `rgba(0,0,0,.95)`。光标、拖尾画在遮罩之上（原版也看得见光标）。
3. **转盘多余旋转不给分**：原来只在 `bonusRotations>=1` 时播个音效。现在按原版每多一圈 +1000 分，走新加的 `OSU.addBonusScore()`（不参与 acc，`scoreNow()` 里在 catch bonus 之后直接加）。
4. **额外分统一入口**：`S.scoreBonus`，与 `S.scoreCatchBonus` 分开存（香蕉雨那种是 catch 专属）。`addBonusScore` 内部乘 `modMult()`，和原版 V1/V2 的加成顺序一致。

**比对结论（写进给用户的表）**：判定窗口 `U.win()` 走官方 `difficultyRange(od, min, mid, max)` + `floor(-0.5)`，std 80/50/20、taiko 50/35/20 与 120/80/50、mania 64/49/34 · 97/82/67 · 127/112/97 · 151/136/121 + 320 固定 16ms，与 lazer `difficultyRanges.ts` 一致；acc 权重 std/catch/taiko 用 300 基准、mania 用 320 基准；血量走官方 `ComputeDrainRate` 二分拟合。**仍不一致的**：成绩系统默认 ScoreV2（stable 是 V1）、星级与 pp 是估算（界面标 EST）、V1 的滑条 tick/尾部奖励分没建模、没有开局 3-2-1 倒计时（只有暂停恢复时才有）、taiko 吉祥物、storyboard/背景视频、结算页的 title/accuracy/maxcombo 图。

## §63 7.86.0 结算页重排 + 原版补齐（V1 滑条分 / 开局 3-2-1 / pippidon / 分数补零）

用户回「全部」，即把 §62 末尾列的六项差异补齐，并加一条「结算界面 ui / hud 很奇怪，适配一下」。

### 1. 结算页（"很奇怪"的根因是面板被当整屏背景）
7.82 起 `ranking-panel.png` 是用 `#osu-result.has-skin-panel::before` 摊在整页当底板的，内容按 flex 流自己排，结果：分数条压到像素顶被裁、`A` 与 `RESULT` 挤在左栏中部、`93.65% ACC` 被夹在分数和判定格之间、面板内部那条白色分隔线被拉伸后正好横穿分数。改法：
- HTML 加一层 `.osu-res-card` 包住 `head + stats`，皮肤的 `ranking-panel` 挂这张卡片（`background: var(--skin-panel) center/100% 100%`），卡片 `display:grid`：`minmax(120px,190px) | 1fr`，左评级右数据，内边距 26/30。
- 面板内部有白线，压一层 `linear-gradient(rgba(8,5,14,.90), .92)` 暗幕（.8 还看得见那道线）。
- 删掉 `#osu-result.is-on` 的宽屏 grid 与 `margin-top:auto` 居中 hack，改 `justify-content:center`；`<=760px` 卡片单列、评级横放。
- 判定格 `repeat(auto-fit, minmax(52px,1fr))`（`is-std` 用 64px），手机端 6 项不再折成两行。
- 用上皮肤件：`ranking-title.png` 顶替 "RESULT" 文字（`.osu-result-title.has-skin-title` + `--skin-title`）、`ranking-accuracy.png` 顶替 "ACC" 小字。**`ranking-maxcombo.png` 不铺**：Tom94 这张是深色字，压在我们的深底上等于消失（试了，直接看不见）。
- 「max combo」那行的 `SCORE V2` 现在读 `OSU.scoreMode()`，切到 V1 会显示 `SCORE V1`。

### 2. 滑条 tick / 折返 / 尾：不再当 GREAT
原来是 `OSU.addHit('GREAT', ...)`——每个 tick 都记一次 GREAT、进 acc、回血。滑条一多就凭空刷出一堆 GREAT，判定表和 accuracy 全歪（demo 谱 4 条滑条就能多出十几条 GREAT）。改成新的 `OSU.addSliderPart(kind)`：`combo+1`、按原版 10 分底 × combo 加成 × `modMult()` 记进 `scoreV1`，**不进判定统计 / 不进 acc / 不回血 / 不弹判定字**。`endSlider` 也改成二值：尾判接住 → `addSliderPart('tail')`，接不住 → `addMiss(...,true)`（原来还会多给一次 GREAT/GOOD）。

### 3. 开局 3-2-1-GO
`G.start` 记 `S.cdFirst = notes[0].time`，新增 `tickCountdown()`（在 `updateHud` 里跑）：`firstT-songTime` 落在 (0,3.05] 显示 `ceil(d)`，跨过 0 后 0.75s 内显示 GO。`UI.showCountdown(n, label)` 加第二个参数：传 `''` 表示开局（不显示 RESUME 小字、不压暗画面），`count1..3`/`go` 有皮肤图就 `<img class="cd-img">`，没有回退文字。GO 单独 `max-height: min(18vh,120px)`，别比数字还大。

### 4. taiko 吉祥物 pippidon
皮肤加载器原来**每张图只留一份**，动画帧被丢掉。`realZipName` 现在把同 key 的各 `frame` 一起收集进 `frames`，`load` 时额外存成 `key#帧号`；新增 `pack.frame(key,i)` / `pack.frameCount(key)`。`baseName` 补 `^(pippidon(idle|kiai|clear|fail))(\d+)$`（这套皮肤的帧名没有连字符）。`OSU.modes.taiko.drawPippi()` 按状态选帧：failed→fail(0-1)、打完→clear(0-6)、kiai→kiai(0-3)、否则 idle(0-5)，8/10fps 轮播，高 `min(h*0.15,132)`，位置 `x=w*0.245`（左下角被 combo + 血条占满，原版那个角本站没空位）。
> 注意：旧存档里的皮肤没有 `key#帧号` 行，pippidon 只会停在 frame 0，重新导入 .osk 才有动画。

### 5. HUD 分数定宽补零
ScoreV1 是 `00012345`（8 位补零、无千分位），V2 才用 `1,234,567`。`updateHud` 按 `OSU.scoreMode()` 选文本，并给 `[data-hud=score] b` 挂 `.is-v1`（字号 clamp(24,3.9vw,40)，手机 5vw/26），否则 8 位数会顶出右边界。

### 仍不一致（说清楚，不装）
星级 / pp 还是 `OSU.starRating` 的密度近似、`OSU.pp` 的经验式（界面标 EST），没上真 strain；storyboard / 背景视频没做；`ranking-retry / replay` 按钮图没用（我们的结算按钮是站点自己的四颗）。

## §64 7.87.0 真 strain 星级 + ppv2 + reset 不数倒计时

### 1. reset / retry 不再数 3-2-1
用户：「reset 不需要倒计时」。`G.start` 认 `opts.skipCountdown`，为真时 `S.cdFirst = 0`（`tickCountdown()` 直接 return）。暂停层 RETRY 与结算页 RETRY 统一走 `retryOpts()`（`{skipCountdown:true, practice?}`），只有从选曲/练习进入谱面才数。

### 2. 星级：std 换成 aim / speed 双 strain 曲线
`osu-core.js` 新增 `spacingWeight()`（距离分档 125/110/90/70/45/25 → 2.5/2.4/2.2/2.0/1.8/1.4/1.0）与 `strainCurve(objs, decay, rate)`：
- 逐物件取坐标（滑条折返偶数次取 `endX/endY`，奇数次回起点；转盘跳过），`dt = (t - t_prev)/rate`，`strain = decay^(dt/1000) * strain + spacingWeight(dist)`；
- 每 400ms 分一段取峰值，峰值降序按 `w *= 0.9` 加权求和；
- aim 用 `decay = 0.15`、speed 用 `0.3`；总星级 `aim + speed + |aim-speed| * 0.5`。
**标定**：osu! 的 `star_scaling_factor` 是 `0.0675 × sqrt(峰值和)`，那套峰值定义没法逐位复刻，改用线性标定 `STRAIN_K = 0.018`（让内置 EASY demo = 1.58★，与旧密度模型同量级）。合成谱面校验：1.5nps/60px→1.35★、3nps/90px→2.52★、5nps/130px→3.87★、7nps/160px→5.22★，同一谱 DT(rate1.5)→5.56★（原 3.87）。taiko/catch/mania 仍是密度模型。

### 3. pp：std 换 ppv2 结构
`OSU.pp` 分模式：std 走 `aimValue = (5*max(1,aim/0.0675)-4)^3/1e5`、同一套 speedValue、lengthBonus、`missPenalty = 0.97^miss`、`comboScaling = (combo/total)^0.8`、AR/OD bonus、`accuracyValue = 1.52163^OD * acc^24 * 2.83 * min(1.15,(total/1000)^0.3)`，三块取 1.1 次幂合成 ×1.12（NF×0.9、SO×0.95）；HR/EZ 走 OD/AR 变换，DT/HT 走 `S.speed` 进 strain 的 rate。`OSU.livePp` 对 std 直接返回真 pp（0 combo 时自然≈0，不再按进度缩放）。
`OSU.hasRealStar(chart)` 决定结算页 pp 后面标不标 `EST`：std 不标，其余模式照旧标。

**仍要说的实话**：标定系数是让内置谱面落在常识区间，不是逐位复刻 stable；`wobble`、滑条路径长度、角度加成都没有，同一张图跟官网差 0.1–0.5★ 是可能的。

**7.87.1 补丁（同轮）**：7.87.0 里 `opts.skipCountdown` 只改了 `G.start`，两个 RETRY 按钮的绑定因为中间夹着 `osu-pause-menu` 那行、批量 replace 没匹配上，等于没传 → 重开还在数。现在抽了 `retryOpts()`（暂停层 RETRY / 结算页 RETRY 共用）。另外 `G.start` 在 `!S.cdFirst` 时主动 `showCountdown(0)`，把上一局残留的 3/2/1 清掉（否则重开瞬间还挂着上一次的数字）。

## §65 · 7.88.0 谱面背景视频
osu!stable 的 `[Events]` 里 `Video,offset,"file.mp4"` 是「有视频就放视频、没有才用背景图」，之前只认背景图。补全链路：
- `parseOsu` 抓 `videoName` / `videoOffset`（毫秒），挂进谱面对象；
- `readOsz` 用同一套 `pick()` 按名字精确取视频条目，`videoBlob` 一并返回；**超过 60MB 直接丢**（`videoEntry.async('blob')` 后判 `size`），否则一张图能把 IndexedDB 塞爆；
- `UI.addChart` / `finish` / `loadLibrary` / `B.storeItem` 全部透传 `videoBlob` + `videoUrl`（`URL.createObjectURL`），删谱时 revoke；`UI.videoUrlFor(chart)` 反查谱面所属谱面集的视频 URL（`G.start` 拿到的只是难度对象，没有 URL）；
- `G.setPlayVideo(url, offset)` 建一个 1px 全透明 `<video muted playsinline>` 挂进 DOM（Chrome 不挂 DOM 解码不稳），`tickVideo()` 每帧对齐：`want = songTime - offset`，偏差 >0.35s 才 seek（不停 seek 会抖），`playbackRate` 跟 `S.speed`（DT/HT 视频一起变速）。播放态 = `!S.paused && S.running`，`G.pause` / `G.resume` / `G.finish` / `G.quit` 都同步暂停；
- 绘制插在「背景缓存 `drawImage(bgCanvas)`」之后、「背景暗度」之前，`cover` 铺满、`bgDim` 照常压暗；视频关掉时（设置项 `bgVideo`）退回静图 + 渐变；
- 设置面板 graphics 页新增「背景视频 / Background video」开关（默认开），中英词条都补了。
**验证**：`/tmp/t120.py` 注入 blob 播 6s 测试片，`video.currentTime` 与 `songTime` 差 ≈0.2s（阈值内不 seek）；`/tmp/t121.py` 造带 `Video,0,"clip.mp4"` 的 osz，`readOsz` 取回 129733 字节 `videoBlob`；`/tmp/t122.py` 走完整 `handleFiles` 导入，库里 `videoUrl` 有值、IndexedDB 落盘、从库直接起谱能播；`/tmp/t124.py` 长测 + 暂停/恢复对表。

## §66 · 7.89.0 故事板 + 结算按钮贴图
**故事板（新文件 `js/osu/osu-storyboard.js`，注册在 `osu-beatmap.js` 之前）**：
- 解析：`SB.parse(text)` 扫 `[Events]`，认 `Sprite,Layer,Origin,"file",x,y` 与 `Animation,…,frameCount,frameDelay,LoopType`；`Layer` 兼容名字写法（Background 0 / Fail 1 / Pass 2 / Foreground 3 / Overlay 4）与数字；指令 `F/M/MX/MY/S/V/R/C/P`，容器 `L,start,count`、`T,cond,start,end`。行首缩进不可靠，改用首 token 匹配（`CMD_RE`），`Sample`、`0,0,"bg"`、`2,start,end` 一律跳过。
- 实例化：`instances(sp)` 把 Loop 按 `period = maxEnd - minStart` 展平成绝对时间（`count=0` 视为无限，按 10 分钟 / 最多 400 条截断），多段值按 2 个一组（`C` 按 3 个）拆成连续指令，结果按 `t0` 排序后缓存到 `sp._inst`。
- 求值：顺序扫到 `t0 > t` 为止，逐条覆盖状态（x/y/sx/sy/rot/alpha/rgb/add/flip），进度用 33 种缓动（0 linear … 32 bounceInOut）。
- 绘制：坐标是 640×480 的 osu! 像素空间，`s = l.h/480`、`ox = (l.w - 640*s)/2`；原点 0–8 走 `AX/AY` 锚点表；`P` 的 `H` 走水平翻转（`scale(-1,1)`）、`A` 走 `lighter`；`C` 染色用离屏 canvas 走 `multiply` + `destination-in`，按 (图片, 颜色) 缓存到 WeakMap。
- 时序：**游戏里 `S.songTime` 是秒，故事板时间轴是毫秒**，`SB.draw` 内部统一 `t *= 1000`（第一版忘了乘，结果 M/S 完全不生效，只有 F 生效，肉眼像「贴图不动」）。
- 取图：`SB.files()` 把 Animation 的每一帧 `foo0.png…` 都列出来（只取 `foo.png` 会一张都找不到）；`readOsz` 读全部 `.osb` 文本，`SB.merge([各难度文本, osb])` 后按名字精确取 blob（单张 >8MB 或超过 200 张就放弃），落库 `sbBlobs` / `osbText`，恢复库时重建 `sbUrls`，删谱 revoke。
- 层级：Background/Pass/Fail 画在「背景缓存之后、暗度之前」（会被 background dim 一起压暗）；Foreground/Overlay 画在物件之后，用 `globalAlpha *= 1-dim` 近似同样的压暗。
- 设置：`storyboard`（默认开）+ 图形页开关 + 中英词条。

**结算按钮贴图**：`pack.applyResult` 把 `ranking-retry / ranking-replay / ranking-back` 挂到 `#osu-btn-retry / #osu-btn-replay / #osu-btn-tomenu`（`--btn-img` + 按贴图比例算宽度、高 46），CSS `.osu-btn.has-skin-btn` 用 `background: contain` 并 `color: transparent` 藏掉文字。`SCORE CARD / COPY` 是站点自有功能，保持自己的按钮。

**顺带修的**：`osu-mode-standard.js` 的 `M.draw` 在布局还没量出来（`l.w/l.h = 0` → `SCALE = 0`）时会用 `rad - 2` 得到负半径，canvas `arc` 抛 `radius provided (-2) is negative`；现在开头 `if (!(l && l.w > 8 && l.h > 8) || !(SCALE > 0)) return;` 跳过该帧。

**验证**：`/tmp/t130.py`~`/tmp/t135.py` 用带 `Sprite(Background)+Foreground+Animation+Video` 的合成 osz 走完整导入，肉眼可见 Cyan 方块从 (200,400) 移到 (406,240) 并放大到 1.6×、黄色 Foreground 跟着 MX 右移、动画帧循环；`/tmp/t136.py` 校验 Loop 展开（period 500ms，实例 1000/1500/2000）与 Trigger 的 `cond='fail'`；`/tmp/t137.py` 导入后 `#osu-loading` 正确关闭；`/tmp/t138.py` 刷新页面后故事板仍能从 IndexedDB 恢复（`sbBlobs` 6 张、`chart.sb` 3 个 sprite）并正常绘制；`/tmp/t140.py` 复算 demo std 仍 1.58★、结算页 skin 按钮 203×46 / 190×46、卡片无溢出。

## §67 · 7.90.0 taiko / catch / mania 真星级 + 分模式 pp
7.87.0 之后只有 std 用 aim/speed 双 strain，taiko/catch/mania 的 `starRating` 还是「音符密度 ÷ 时长」的经验式，结算里三种模式永远 1–3★、pp 一律走一条 `2.4 * stars^2.2` 的假公式。这一版把三模式都换成 strain 模型 + 各自的口径 pp。

**通用 strain 机**（`osu-core.js`）：新增 `strainSections(items, decay, rate, weightFn)` —— 按 400ms 切段，段内每 50ms 采样一次、每拍按 `decay` 衰减后累加权重，取段峰值；把所有峰值降序排列，按 `*0.9` 递减系数加权求和，再乘 `1 + 0.05 * min(peaks-1, 4)`（和 std 的 `strainCurve` 同一套逻辑，只是把它抽出来给三种模式共用）。

**三模式的物件与权重**：
- taiko `taikoItems/taikoWeight`：把 `hit` 与 `roll` 拉平，`dt` 分七档（≥600ms 0.55 / 400 0.8 / 300 0.95 / 200 1.15 / 150 1.45 / 100 1.7 / 更快 2.0，`dt` 越大权重越低）；同色连打 `+0.3`，换色 `+0.4`，大音符 `+0.5`，drumroll `×0.6`；`decay 0.9`。
- catch `catchItems/catchWeight`：`weight = 1 + min(3.2, dx/dt * 2.4) + (dx > 160 ? 0.5 : 0)`（水平位移速度即难度，横向大跳再补一点），`decay 0.88`。
- mania `maniaItems/maniaWeight`：8ms 内视作同一和弦先归并；每列 `1 + min(3, 220 / max(20, 列内 dt))` 累加，和弦再补 `0.35 * (size - 1) * 2`（多键同时按是线性叠加的负担）；`decay 0.86`。

**星级公式**：`stars = 0.75 + MODE_K[mode] * (sum / dur) ^ MODE_P[mode]`。先除以时长再取幂是关键——直接把 `sum` 拿去取幂，长谱面会全部顶到 9.9 上限。`MODE_K = {taiko 0.46, catch 0.42, mania 3.03}`、`MODE_P = {taiko 0.62, catch 0.62, mania 0.664}`，跑标定测量调出来的：taiko 8nps 单色 4.68★ / 4nps 2.52★ / 8nps 换色 4.84★ / 6nps 换色 3.24★；catch 6nps 384px 5.05★ / 4nps 4.11★；mania 4K 8nps 4.06★ / 4K 4nps 2.67★ / 7K 12nps 6.42★；std demo 仍 1.58★（没被带坏）。`starRating` 现在按模式分流（std 走 `strainOf`，其余走 `modeStars`），`hasRealStar` 仍只对 std 返回 true，所以三模式结算里的 pp 后缀还是 `EST`——这是诚实的标注，不是 bug。

**分模式 pp**（`OSU.ppFor(mode, chart)`，`OSU.pp` 只在 std 时读 ppv2，其余转调它）：
- mania 照 lazer：`8 * (SR-0.15)^2.2 * max(0, 5*acc-4) * (1 + 0.1*min(1, total/1500))`，NF `×0.75`、EZ `×0.5`。
- catch 照 lazer：`((5*max(1, SR/0.0049) - 4)^2)/100000` × 长度加成（`0.95 + 0.3*min(1, comboHits/2500)` + `log10` 项）× `0.97^miss` × `min(combo^0.35 / maxCombo^0.35, 1)` × AR 因子 × HD/FL 加成 × `acc^5.5` × NF `max(0.9, 1-0.02*miss)`。
- taiko 用 ppv2 的结构：难度块 `（5*max(1, SR/0.0075)-4)^2 / 100000` × 长度 × `0.985^miss` × 连击比 × acc，准度块 `70 * acc^10 * min(1.15, (total/1500)^0.3)`，两块各取 1.1 次幂相加再开 1.1 次幂、`×1.1`，HD `×1.075`、NF `×0.9`。

**踩过的坑（重要）**：第一版准度块照记忆写成了「`pow(150/acc, 1.1) * pow(acc, 15) * 22`」——acc=1 时 `150^1.1 ≈ 250`、再乘 22 直接 5500，一张 1.51★ 的稀疏 taiko 谱算出 **675pp**。凭记忆抄老公式是错的；现在换成 `70 * acc^10 * 长度系数` 这种量级自洽的写法：4.68★/97.08% → 107pp、1.51★ 稀疏谱 → 17pp、catch 5.05★/97.67% → 230pp、mania 4.06★/93.75% → 110pp、mania 和弦谱 6.53★ → 324pp，都在常识区间。

**仍然要说清楚的**：lazer 主线的 taiko pp 已经换成「UR 估计 + 节奏惩罚 + 单色体力」，依赖 `RhythmDifficulty` / `MonoStaminaFactor` / `ConsistencyFactor` 这几个本地算不出来的属性，所以 taiko 只能沿用 ppv2 结构近似；mania/catch 是照 lazer 公式搬的，但 SR 本身是本地标定模型，和官网同一张图差 0.1–0.5★、几十 pp 都正常。完整移植 lazer 难度计算器（单 Aim 就依赖十几个类、数千行 C#）仍然判定为不划算，不做。

**验证**：`/tmp/t151.py` 标定测量、`/tmp/t152.py` 三模式 pp 场景、`/tmp/t153.py` 带 Firstus 皮肤跑 taiko/catch/mania 结算（`showView('result') + showResult(false)`，卡片无溢出、pp 与 `EST` 正常显示、无 pageerror）。

## §68 · 7.90.1 皮肤加载链路重写
用户反馈「skin 加载有很多根本不对」。拿 `Firstus 10-08-17.osk`（Tom94's skin）逐条对着 osu! 的读取规则核，确实是整条挑选逻辑都有问题，不是缺一两张图。

**根因一：挑图规则是扣分拼出来的 hack。** 旧 `realZipName` 用 `(hd ? 10 : 0) - 层数*3 - 帧号` 给每个候选打分，同 key 最高分胜出。后果：
- `@2x` 得 +10 分，永远压掉普通图，但加载时**没有按一半尺寸降采样** → `reversearrow@2x.png`（156×116）直接当 78×58 的箭头用，活生生画成两倍大；
- `- 帧号` 让「无编号原图」优先于动画帧，而 osu! 是有编号帧就用动画；
- `- 层数*3` 让根目录的 1px「隐藏占位」能压掉子目录里真正的图，同时子目录里作者塞的备份又能冒充皮肤内容。

现在按 osu! 的真实规则重写：**先定皮肤根目录**（有 `skin.ini` 的那层；没有就取最浅一层），**只在这一层里挑**，子目录（`Tom94/` 这种整包备份）一律忽略；层内同 key 优先 `@2x`，有 `#0` 帧就用第 0 帧当主图，其余帧挂成 `key#帧号`。

**根因二：`@2x` 只有优先级、没有缩放。** 新增 `halfBlob()`：`@2x` 图解码后画到一半尺寸的 canvas 再 `toBlob` 回 PNG，存的直接是逻辑尺寸，`restore` 不用再区分。顺手补了 `bytesToImg` 里 objectURL 从没 revoke 的泄漏。

**根因三：`HitCirclePrefix` / `ScorePrefix` 的数字图从来没生效。** `MAP` 把 `default-0` 映射成 `combo0`、`score-0` 映射成 `score0`，于是 `pack.numFor('default', 0)` 去找 `num:default:0` 永远找不到，`hasNumSet()` 恒为 false —— skin.ini 写了 `HitCirclePrefix: default` 也白写。现在 `baseName` 对任何 `<前缀>-<数字>` 额外产出一个 `num:<前缀>:<数字>` 别名一起入库（`default-*`、`score-*` 两套都能命中），`osu-mode-standard.js` 的 `comboNumber` 那条「优先 HitCirclePrefix 那套」的分支才真正跑起来。

**根因四：MAP 漏了整整几族元素。** 补齐：`taiko-hit300/300g/300k/100/100k/50/0`（太鼓一套判定图，之前完全没加载，只能退到 hit300）、`hit300g/hit300k/hit100k/hit50k`、`sliderstartcircleoverlay` / `sliderendcircleoverlay`、`sliderpoint10/30`、`hitcircleselect`、`taiko-bar-right-glow`、`section-pass/fail`、`star`、`play-skip`、`play-warningarrow`、以及 `ranking-x → rankingSS`、`ranking-xh → rankingXH`（老皮肤的 SS 图就叫 `ranking-X`，之前 SS 结算永远退文字）。

**顺带修的两处使用端**：
- `osu-game.js` 判定图动画帧读的是 `P.img('num:' + jk + ':' + fi)`，而帧存在 `jk + '#帧号'` 上 → **hit300-0/-1/-2 的命中动画从来没播过**。改成 `P.frameCount(jk)` + `P.frame(jk, i)`。
- 同一段里有一行 `if (S.mode !== 'mania' && P.has('mania-' + cand)) cand = 'mania-' + cand;`，会把 std/taiko/catch 的 `hit300` 换成 mania 的图，纯属错位；删掉，换成太鼓专用映射（PERFECT 且有大音符图用 `taiko-hit300g`，其余 `taiko-hit<档>`）。

**清理**：`osu-skin.js` 里 `pack.url/img/frame/frameCount/tinted/draw`、`AUDIO_MAP`、`soundKey`、`db/tx/bytesToImg/restore`、`baseName/realZipName` **各有两份完全一样的定义**（第二份覆盖第一份，改一份等于没改），这轮删掉重复段。删的时候踩了个坑：`baseName` 在文件里出现在 `parseIni` 之前，按「从 baseName 替换到 pack.unzip」切会把 `parseIni/applyIni/maniaFor/numFor/digitBase` 和 `hex3` 一起切掉，加载时直接报 `parseIni is not defined`、`hex3 is not defined` —— 所以要在共享的 `stuck-loop` 之外另记一笔：**改这个文件先 `grep -n "^  function \|^  pack\."` 看一遍定义顺序**。

**验证**：同一份 osk 加载后入库 key 从 205 → 244；`reverseArrow` 从 156×116 → 78×58（@2x 降采样生效）；`num:default:0..9`（55×61）、`num:score:0..9` 都在；`taikoHit*` 七张 256×256 齐；`rankingSS`/`rankingXH` 均有图；`fonts.hitCirclePrefix = 'default'`、`maniaSections = [4,5,6,7,8]`、`combo = ['#cc3300','#0099ff','#33ff33','#999933','#ffffff']` 都能解析出来。四模式实跑截图：std 圆圈数字用的是皮肤的 `default-5`、combo 色 `#cc3300`；taiko 红蓝鼓 + pippidon；catch 水果贴图 + 接盘；mania 按 `ColumnWidth 28,24,24,28` 的窄列 + 皮肤音符。无 pageerror。

## §69 · 7.90.2 暂停层 / 判定贴图 / 皮肤结算页
「暂停界面 hud？还有别的你好好找找看」之后的一轮，把皮肤模式下剩下的三处观感对不上原版的地方逐条改掉。

**暂停层**：旧实现把 `pause-continue/-retry/-back` 塞进 108×56 的圆形 `::before` 里，文字被压扁还和按钮正文重叠；卡片底、边框、`PAUSED` 标题也都还在。现在按原版：`has-skin-p` 时卡片去底去边去标题、三颗按钮 `column` 竖排、每颗 `width: var(--btn-w) / height: 52px / background: var(--btn-img) center contain / font-size: 0`，`--btn-w = w*52/h`（夹在 96–420）；暗幕 `rgba(4,3,6,.90)`**不带 blur**（原版暂停只压暗、不糊）。截图 `/tmp/a11y/f-pause.png`：三张文字型贴图竖排居中，画面暗下去，没有标题没有圆图标。

**判定图两处硬伤**：
1. 太鼓判定图的 key 写的是 `'taiko-' + cand`，而库里存的是 `taikoHit300` 这种驼峰 → `P.has()` 恒 false，太鼓打中永远没有判定图。改成 `'taikoHit' + cand.replace(/^hit/,'')`，PERFECT 且有大音符图时优先 `taikoHit300g`；kiai 段仍叠 `k` 版本（`taikoHit300k`）。
2. **贴图四周那圈透明边**：这皮肤的 `taiko-hit300*.png` 是 256×256，真正那个「良」只占中间约 26%。按画布贴出来就是一个小到看不见的字（截图里 80px 的框里只有一个 20px 的字）。新增 `pack.bbox(k)`：一次 alpha 扫描量出可见区域（归一化），绘制时反推整块要贴多大、并把可见框中心对齐击打点 —— 太鼓目标可见高 `l.h*0.155`、std/catch `l.h*0.125`。这条对所有「图里留白很多」的皮肤都生效，不只这张。缓存 `bboxCache` 在 `pack.load` / `pack.clear` 时清空。
3. 没有判定图时的文字回退（这皮肤把 `hit300/hit300g/count1-3/go` 都压成 1×1 隐藏了）字号从固定 20px 改成 `max(26, l.h*0.075)`，文案改成原版的数值档 `320/300/200/100/50/X`（std/catch 用 `300/100/50/X`，mania 用 `320/300/200/100/50/X`），不再出现 `GREAT` 这种自拟名。

**皮肤结算页**：以前是「站点结果页 + 面板贴图当卡片底」，页面头尾、recent plays、pp/UR/误差分布全堆在一张面板上，等级还是个 128px 的发光字母 —— 用户说「结算界面 ui hud 很奇怪」就是这个。现在 `has-skin-panel` 时 `#osu-result` 直接 `position: fixed; inset: 0; background: #050308`（原版结算就是一整屏）；面板 `min(650px,92vw) × min(698px,82vh)`、`100% 100%` 铺满卡片；等级换成 `ranking<X>` 贴图（没有 F 图就退纯白细体字母，清掉主题色和光晕）；标题用 `ranking-title` 贴图；只留分数 / accuracy（`ranking-accuracy` 标签贴图）/ 判定数 / 最大连击，`ppline`、`timing`、`hiterr`、`dist` 在皮肤结算里隐藏；三颗按钮**搬进面板右下角**（`applyResult` 里做 DOM 移动，退出皮肤模式再搬回来），有贴图的用贴图、没有的（SCORE CARD / COPY）退成原版那种白字。判定数栅格在皮肤结算里 6 列、std 4 列。

**验证**：`/tmp/t179.py` 四模式局内 + 暂停一次跑完无 pageerror；`/tmp/t176.py` 造成绩看结算（std/mana 两版）；`/tmp/t172.py` 量判定图可见像素（`taikoHit300*` 674 个不透明像素 / 150px 框）；`/tmp/t175.py` 用绿色描边框核对了 `P.draw` 的实参坐标与尺寸。临时脚本都在 `/tmp`，会被清空，重跑按本节参数重写即可。

## §70 · 7.90.3 结算滚动错位 + Break / play-skip / 太鼓鼓面
用户贴的两张图：一张是新皮肤（绿发二次元）的暂停页，一张是结算页被滚到一半——卡片顶上被切掉、判定数跑到卡片外、RETRY 那排按钮浮在 recent plays 中间。

**结算页错位**：`#osu-result` 是滚动容器，进结算时没复位 `scrollTop`，上一局滚到哪这局就从哪开始；`.osu-result-actions` 又是 `position: sticky; bottom: 0`，粘底以后直接压在 recent plays 上。改成 `UI.showResult` 进来先 `box.scrollTop = 0`，按钮回到正常流（`position: static`）。1600×1000 与 1280×800 都验过：卡片完整、按钮在最下面一行，连打两局第二局 `scrollTop` 仍是 0。皮肤结算（`has-skin-panel`）那套绝对定位不受影响。

**Break 段提示**：`OSU.breakAt(t)` 读 `chart.breaks`（谱面 `Events` 里的 `2,start,end`，毫秒），`G.render` 在 `impl.draw` 之后、光标之前画 `sectionPass` / `sectionFail`（居中、边长取画面短边 0.6、进出各 0.45s 淡入淡出，失败态用 fail 图）。这皮肤的 `section-pass 700×700`、`section-fail 650×650` 从 7.90.1 起就在库里，但一直没人画。

**开场跳过**：原版右下角就一张 `play-skip` 图，点它等于按空格。现在 `G.render` 在 `canSkipIntro()` 期间把图贴在右下角（高 `min(h*0.13,112)`），并把命中矩形存进 `S.skipRect`；`G.attach` 给画布加了一个 `pointerdown`，坐标从 CSS 像素换算回 `G.view`，落在矩形里就 `G.skipIntro()`。截图 `/tmp/a11y/t-drum.png` 右下角那张「Skip」就是皮肤图。

**太鼓鼓面**：`taiko-drum-outer`（73×125）和 `taiko-drum-inner`（55×96）以前只入库不画。现在取 `OSU.fxPopups()` 最新一条的 x，在 180ms 内画：`taiko-glow` 用 `lighter` 打底（`r*5.2`、透明度 0.35→0）、outer `r*3.0`、inner `r*2.1`，随时间放大淡出。判定图（良/可/不可）本来就在同一位置往上飘，两层叠起来就是原版的击中反馈。

**尚未接的**（这皮肤有图）：`taiko-barline`（小节线）、`taiko-flower-group`（大音符花）、`taiko-bar-right-glow`（kiai 时轨道右侧发光）、`play-warningarrow`（这皮肤没图）。taiko/catch/mania 星级仍标 `EST`。

## §71 · 7.90.4 太鼓小节线 / kiai 轨道辉光 / 大音符花
7.90.3 留下的三件太鼓皮肤件全部接上（这三张这皮肤都有图，之前只入库不画）。

**小节线 `taiko-barline`（3×175）**：按 `chart.timingPoints` 取当前生效的 `beatLength`（没有 timing point 的 demo 谱退 500ms），每 4 拍一根，`x = jx + (barMs/1000 - t) * pps`，高度 `bandH * 0.94`、透明度 0.55，只画屏幕内那几根。截图 `/tmp/a11y/t-bar.png` 里轨道上那四根细竖线就是它。

**kiai 辉光 `taiko-bar-right-glow`（845×200）**：kiai 段（`S.kiai` 里 time ≤ 当前的那条）时沿轨道从 `jx` 往右平铺，高度 `min(r*2.2, h*0.5)`、`lighter` 混合、透明度 `0.22 + 0.12*sin(t*9)` 跟着音乐脉动。第一版写成 `0.30 + 0.18`，`lighter` 叠上去整条轨道发白、把 bar-right 的木纹糊掉了，降到 0.22/0.12 才是「亮起来但还看得清」。截图 `/tmp/a11y/t-bar-kiai.png`（测试时临时把 `S.kiai` 置成 `[{time:0,kiai:true}]`，因为 demo 谱没有 kiai 段）。

**大音符花 `taiko-flower-group`（373×251）**：大音符判定成功且 `n.fadeOut` 在 0.4s 内时，落点炸一朵花，尺寸 `rad*(3.4 → 8.6)` 放大、透明度 1 → 0。只在 `n.big` 上出，普通音符不出（原版也是大音符才开花）。

**逻辑坑**：`kiai` 的判定不能在 `M.drawPippi` 里复用那个局部变量，它作用域在函数内部；轨道辉光在 `draw` 主体里，单独按 `S.kiai` 重新扫一遍。

**还未接**：`play-warningarrow`（这皮肤没这张图）、taiko / catch / mania 的星级仍 `EST`（只有 std 是实测）。

## §72 · 7.90.5 光标拖尾按皮肤走
std / catch 的拖尾以前无论有没有皮肤都画站点自己的「渐亮小光点」。原版是 `cursortrail.png` 沿光标路径一路铺；皮肤作者不想要拖尾时，惯例是丢一张 1×1 的 `cursortrail.png` 占位（Firstus 就是这样）。

现在：`P.img('cursortrail')` 有实际图就贴图（每点大小 `h*0.085 * (0.5→1)`、透明度 `0.04→0.46` 随新旧递增）；皮肤已加载且这张图缺/≤1px 时**整条拖尾不画**，不再拿光点顶替。截图 `/tmp/a11y/trail.png`：甩一圈鼠标，光标只剩皮肤那个青绿圆球，后面没有拖尾（原版观感）。

**顺带核过的**（都比较过、已经是原版行为，没有改）：HUD 分数 / 准确率 / 连击走 `ScorePrefix`（这皮肤没有 `score-*.png` 才退文本，属正常）；血条 `scorebar-ki` 在血量 <30% 换 `kidanger`、<10% 换 `kidanger2`（7.88 就有）；mania 的 `mania-stage-light-N` 只点亮按下的那一列 + `mania-stage-hint` 判定线贴图；taiko 的 `taiko-hit*` / 鼓面 / 小节线 / kiai 辉光 / 大音符花；Break 的 `section-pass/fail`；`play-skip` 可点。

**仍未接**：`play-warningarrow`（Firstus 没这张图，倒计时还是站点自绘箭头）；taiko / catch / mania 星级仍 `EST`。

## §73 · 7.90.6 设置页收敛：皮肤 BETA 标 / 只留一套配色 / 备份按钮挨着 / 选关删 speed+practice
用户四条一起提的，全部属于「别让没接完的功能看起来像做完了」。

- **「导入 .osk 皮肤」加 BETA 徽章**：皮肤解析还有死角（`play-warningarrow` 没接、taiko/catch/mania 星级还是 EST），标题后面挂一颗黄框 `BETA`（`js/osu/osu-settings.js` 的 `addOsk`；样式 `.osu-beta` 在 css 末尾）。标题文字单独包一层 `.osu-set-name-tx` 再挂徽章——整块 `textContent` 带上 `BETA` 就查不到 i18n 词典，英文界面会退回中文（`applyLang` 的 selector 已把 `.osu-set-name-tx` 加进去）。
- **选关界面删 speed / practice**：`html/osu/osu.html` 里 `#osu-rate`、`#osu-btn-practice`、`#osu-pause-practice`、整个 `#osu-practice` 弹窗全部删掉；底栏现在只剩 mods 一排 + `mult 1.00×` + `SHARE BEATMAP` + `START ▶`。`js/osu/osu-ui.js` 里 `buildRate` / `openPractice` 等函数保留（都 null-safe：`on()` 有 guard、`buildRate` 开头 `if(!box) return`、`practiceRange` 有 `if(row)`），实测无 pageerror。
- **备份按钮挨着**：`addBackup` 里 EXPORT / IMPORT 包进 `.osu-set-btnrow`（`display:flex; gap:8px`），不再被 `space-between` 拉到左右两头。
- **皮肤配色只留默认**：`OSU.SKINS` 只剩 `auto`（`custom` 仍由导入 .osk 动态挂上），`addSkin` 只出一颗 `AUTO` chip；`css/osu.css` 里 frost/ember/neon/mono 四条 `#osu-app[data-skin=...]` 规则一并删掉。CUSTOM 的强调色本来就由 `OSU.pal()` 直读 `skin.accent`，不依赖那批 CSS 变量。

截图 `/tmp/a11y/set-gfx.png`（Skin palette 只剩 AUTO、`Import .osk skin BETA`）、`/tmp/a11y/set-maint.png`（EXPORT/IMPORT 并排）、`/tmp/a11y/sel-foot.png`（底栏无 speed/practice）。

## §74 · 7.90.7 catch 不再分档 / replay 六处硬伤 / 结算一屏不滚动 / 皮肤评级贴图补高
用户三句抱怨：「catch 默认曲目简单好像 perfect 无解」「replay 功能很多 bug」「结算界面紧凑点，不要能滑动」。

**catch 判定改成原版口径**：`js/osu/osu-mode-catch.js` 的 `judgeOne` 原来把接住位置分三档——偏离中心 `≤ plateHalf*0.55`（=3.6% 画宽）才 PERFECT、`0.95` GREAT、`plateHalf+fruitRadius`（≈±9.8%）GOOD。键盘根本打不到 3.6%，所以「PERFECT 无解」。原版 osu!catch 没有分档：接到就是 300，没接到就是 MISS。现在 `d <= overlapLimit` 直接 `OSU.addHit('PERFECT')`、`d <= plateHalf` 给满档果音，否则 `addMiss` + `missAt`。注意 std/catch 走 `usesStdJudge()`，`normJudge` 会把 PERFECT 折成 GREAT（结算/弹窗显示 GREAT 就是本站的 300），所以实数里看到的是 `{GREAT:n}`、`acc=100`，这是既有映射，不是又分档了。

**replay 六处**（`js/osu/osu-replay.js` 为主，配套 `osu-core.js` / `osu-game.js` / `osu-ui.js`）：
1. 判定名被记成 PERFECT：`addHit` 用 `C.JUDGE.indexOf(j)` 记下标，但 std/catch 的判定名走的是 `C.JUDGE_STD`，indexOf 恒 -1 → 全记 0。改为归一化**之前**存 `rawRes` 并按它记录（记归一化名会在回放里再折一次，31 个全变 OK、acc 33.33%）。
2. 时间戳只有整秒：`R.record` 存的是秒还 `Math.round`，0.5s 内的连打挤在同一时刻，`markNote` 的 ±0.3s 窗口配不上。改为存毫秒；`R.tick` / `markNote` / `markMiss` 全按毫秒比；读旧记录时末条 <900 视为秒、整体 ×1000 兼容。
3. 回放没声音没背景：`slimChart` 不存音频/背景。改为带上 `demo` 与 `__itemId`（`UI.recordPlay` 里打），`R.play` 用新增的 `UI.itemById(id)` 找回库条目、接回 `chart.song.bufferRef` / `chart.bgUrl`；只有 `audioBlob` 就 `OSU.audio.decode` 异步接上。新增 `audioAt(t)` 按 `S.speed` 从当前位置起播。
4. 每次拖进度条都重数 3-2-1、设置里的 rate 会盖掉回放速度、暂停不停音：`R.play` 改 `OSU.game.start(..., {skipCountdown:true})`，start 之后再赋 `S.speed = rec.speed||1` 并 `audioAt(0)`；新增 `R.setHold(on)`（暂停停 buffer、继续 `audioAt(r.t)`），回放条 ❚❚ 和空格都走它；`R.seek` 里 tick 完再同步音频。
5. 播完直接回主菜单：`G.loop` 里超时分支从 `endCleanup(); G.quit()` 改成 `endCleanup(); G.finish(false)`，现在进结算并显示这次回放的分数。
6. 回放污染成绩、REPLAY 按钮乱亮：`showResult` 用 `S.wasReplay` 判 `isReplayRun`，屏蔽 PB、榜单上报、`board.push`、`history.unshift`，并让 `osu-btn-replay` 只在这局不是回放时才出现。
另两处配套：`markNote` 加了横向距离打分（mania 同拍多列会认错列）；新增 `markMiss(t)` 按时间收掉最早一个已过点的未判音符，**替代**原来「miss 也走 markNote」——否则漏配的音符收尾会被再补一次 miss，判定数翻倍（实测 MISS 34 ↔ 25）。`G.finish` 里补 miss 的循环保留（回放也要补，不然 acc 跟原局对不上）。
验证：14 音符真时序 AT —— 原局 `1,000,000 / 100% / {GREAT:14} / combo 14`，回放四项全等、结束停在 result、REPLAY 按钮隐藏；30 音符全 miss 局修 `markMiss` 后原局与回放四项也全等。

**结算一屏装完**（`css/osu.css` 末尾新增「v7.90.7 结算：一屏装完，不滚动」整段）：`#osu-result.is-on:not(.has-skin-panel)` 改 `display:grid`，两列 `minmax(0,410px) / minmax(0,520px)`、两行 `"card extra" / "actions actions"`、居中、`overflow:hidden`；卡内收成单列（评级横排 `clamp(38px,7vh,64px)`、分数 `clamp(22px,3.2vh,32px)`、判定栅格和 hiterr / acc 曲线都压矮），右栏 `#osu-result-extra` 两列、榜单整行铺开。`@media(max-height:700px)` 收掉 recent plays 与 acc 曲线；`@media(max-width:860px)` 单列三行居中；`@media(max-height:560px)` 再收 hiterr 和图例。皮肤整屏面板（`has-skin-panel`）显式排除，仍走原来那套。实测 1280×800 / 1440×900 / 1600×1000 / 390×844 四种视口 `scrollHeight === clientHeight`、`overflow:hidden`。

**皮肤结算评级贴图看不见**（顺带发现的老坑）：`#osu-result-rank.has-skin-rank` 用 `height: 1.06em` 跟着字号走，而皮肤面板规则把该元素 `font-size:0` → em 算成 0，`ranking-S/SS` 那张图被压成 0 高（文字藏起来了、图也没了，结算左上角空一块）。给 `#osu-result.has-skin-panel #osu-result-rank` 补 `height:auto`，交给 `aspect-ratio: 370/482` 撑（232×302），SS 金色大 S 回来了。

截图 `/tmp/a11y/res-1280.png`、`res-1440.png`、`res-1600.png`、`res-mobile.png`、`res-skin.png`（皮肤结算+S 评级）、`catch-play.png`（catch 局内）。

## §75 · 7.90.8 replay 收口：默认曲也能录 / 失败局不给 / 老记录作废 / taiko 300 计分
用户两张图：taiko 回放里一片空白（`REPLAY · SENBONZAKURA · TAIKO`、分数 0000000、只有 1 MISS），并追问「replay？还有 fail 后还有回放，全部模式都不显示？」

- **根因一：默认演示曲根本不录**。`G.start` 里写的是 `if (!chart.replay && !chart.demo) OSU.replay.begin(...)`，四个模式的默认曲（Neon Drift / Taiko Pulse / Fruit Cascade / Four Lane Rush）全是 `demo:true`，所以打完永远没有 REPLAY 按钮——这就是「全部模式都不显示」。改成只排除 `chart.replay`，演示曲现在也录（音频走 `OSU.audio.demoSynth`，回放照样有声）。
- **根因二：失败局也存回放**。一失败就只有开局一两条判定，放出来就是那片空白。`R.save` 里判 `meta.failed` 直接丢弃；`showResult` 的 `canReplay` 加 `!failed`。失败结算现在没有 REPLAY 按钮。
- **老记录一律作废**：存储键 `osu.replay.v1` → `osu.replay.v2`，`read()` 只收 `v === 2 && chart && events.length` 的记录。旧记录（整秒时间戳 / 缺谱面对象 / 失败局那一条）读出来就是空气，与其让按钮亮着放空白，不如当它不存在。
- **`R.play` 三重兜底**：事件少于 2 条 → toast「这段回放数据不完整」；`chart.objects` 空 → `recoverObjects()` 按 `itemId`、再按标题在 `OSU.library` 里把音符、timing、kiai、breaks 找回来；还找不回 → toast「回放缺少谱面数据」。不再出现"点进去是空画面"。
- **存盘前洗掉音符运行时字段**：`cleanObjects()` 删 `judged / judgeKey / fadeOut / holding / broken / hits / spins / events / eventIndex...`，既省体积也避免"回放一开局音符全是被判过的"。
- **taiko 的 300 现在真的算满分**：`weightOf` 对 taiko 用 `{GREAT:1, OK:1/3, MEH:1/6}`（跟 `accWeightOf` 同一口径）。以前 GREAT 按 300/320 算，AT / 回放里全 300 的局只有 937,500 分、命中率还显示 0.00%（因为 AT 与回放送进来的是 `PERFECT`，`counts` 里另立一门，`accWeightOf('PERFECT')` 是 0）。现在 `addHit` 在 taiko 下把 `PERFECT→GREAT`、`GOOD→OK` 归一后再计数。
- **补 miss 的顺序改了**：`G.finish` 里先补 miss 再 `replay.save`，这样补出来的 MISS 也进事件流；回放结束（`S.wasReplay`）不再补第二遍，否则判定数翻倍（taiko 演示曲实测回放多出 2~3 条 MISS、acc 96.23%）。`markNote` 另加一条：落在长条 `[time, endTime]` 里的事件记 `d=0`，并把同段同类长条一起收掉，鼓滚 / mania hold 不再挂到曲终被误判。
- 验证：四个 demo 模式都能出 REPLAY 并在回放里看到音符（截图 `/tmp/a11y/rep-demo-std|taiko|catch|mania.png`）；taiko 演示曲原局 `1,000,000 / 100% / {GREAT:51}`，回放跑完同样 `1,000,000 / 100% / {GREAT:51}` 且停在结算、REPLAY 按钮隐藏；`t208`（30 音符全 miss）与 `t211`（catch 真时序）回归仍全等；失败局 `rec=0`、按钮 `hidden=true`；v1 垃圾记录 `list().length === 0`。

## §76 · 7.90.9 mania 长键不再凭空消失 / 谱面居中 / 后台任务不再把人踢出画面 / 回放记录校验
用户四点：mania 长键长按一会儿直接消失；mania 谱面往左偏移不居中；replay 每个模式还是用不了；另外「fail 后还有回放」「全部模式都不显示」。

- **长键消失的真凶是绘制，不是判定**：`draw()` 音符循环从 `from = bisect(S.notes, t - 0.35)` 起画，而长条的头一旦被按下就永远落在 `t - 0.35` 之前 —— 于是头刚点上，整条（含还没到的尾巴）就从画面上消失，看起来就是"长按一会儿直接没了"。现在把长条绘制拆成 `drawHold(n, yHead, x0, w0)`，主循环里对 `type==='hold'` 调它，循环后再按 `holds[lane]` 把「已在按、但索引 < from」的长条补画一遍。
- **判定侧（上一轮已改，本轮保留）**：`release` 只在 `tailDiff < -U.win('MEH')`（放早）时 broken+MISS，晚放算 PERFECT；`update` 的自动收尾从 `endTime` 延到 `endTime + 0.35`，并对 `holds[lane]` 做 `indexOf` 安全 splice。
- **长条画到判定线为止**：补画用的 yHead 早在判定线下方（头被吃掉很久了），直接画会把整块画面涂成一整条。改成 `yh = min(yHead, jy)` 参与 top/bot 计算，头帽只在 `yHead < jy + nh` 时画。
- **皮肤图空值兜底**：`SPH.has(bKey)` 为真但 `SPH.img(bKey)` 为 null 时会抛 `Cannot read properties of null (reading 'drawImage')`（偶发，一次 frame 里图还没解码完）。三处皮肤分支都补上 `&& SPH.img(key)`，没图就走渐变兜底。
- **mania 居中**：`layout()` 里 `stageW = Math.min(l.w, l.h*1.34)` 但 else 分支（无 skin.ini [Mania] 配置）只写 `out.w`、`x0` 恒 0，宽窗口下四列全贴左。补 `out.x0 = (l.w - stageW)/2`；skin 分支的 clamp 改 `Math.max(off, Math.min(start, off + total - sum))`。实测（`laneBox(view,0)` / `laneBox(view,3)`）：1280×800 → 146.9 / 1133.1，1600×1000 → 172.9 / 1427.1，中心偏差均为 0。
- **"点回放被踢回选曲页"**：`UI.showView('select')` 有几个后台调用方（曲库恢复完成、经典曲目下载完成后的 `openItem`），它们不管当前在干什么都直接切页。正在打/正在放回放/刚结算时被切走，用户看到的就是"回放点进去一片空白/没反应"。`showView` 开头加：`if (name === 'select' && (S.running || S.view === 'play' || S.view === 'result')) return;`（已在选曲页则重渲染）。实测跑图途中强行 `showView('select')`，`S.view` 仍为 `play`、`#osu-play` 的 `is-on` 还在。
- **回放记录可恢复性校验**：`read()` 现在要求 `(chart.objects||[]).length || chart.itemId != null || chart.demo`。既没有音符又查不到曲库的老残留（正是那些"点进去一片空白"的记录）在读取时直接丢弃，按钮也不再亮。
- 验证（`/tmp/t229.py` 直接调 `OSU.modes.mania.press/release`，绕开合成 KeyboardEvent 的假时间戳）：hold 2.0–6.0 按下后 `holding` 持续为 true，6.6 松手得 PERFECT，7.0–9.0 同款，全程 `miss: []`，最终 `{PERFECT:4}`，截图 `/tmp/a11y/hold-live.png` 里长条本体一直在、且只画到判定线。四模式 demo 打完点 REPLAY 均 `view:play`、音符数 36/51/72/29、分数在涨、无 pageerror（`/tmp/a11y/four-std|taiko|catch|mania.png`，taiko 那张现在是真背景+真音符，不再空白）。失败局（hp1 全漏）`rec=0`、`#osu-btn-replay` 隐藏、localStorage 无键（`/tmp/t235.py`）。

## §77 · 7.91.0 删局内退出键 / 下架四首歌（含仓库音频）/ More 去图标 / 下线瞄准 / 反应力计时校准
- **局内左上 ✕ 删掉**：`html/osu/osu.html` 里 `#osu-btn-quit` 整条移除，`osu-ui.js` 的绑定加存在性判断；退出仍走暂停面板的 BACK 与顶栏返回。`#osu-play .osu-play-mode` 补 `margin-left:6px`，免得模式名贴到屏幕左边缘（原来那 10px 是靠按钮撑出来的）。
- **下架四首歌**：`js/app/ui/audio-player.js` 删掉 `BEAUTIFUL MOON FUNK` / `MONTAGEM SEM PARA (Slap House)` / `Sinos De Natal（我叫小白李 remix）` / `Sleepwalker` 四条；`loopzlx-music` 仓库 `git rm` 对应四个 m4a（`beautiful-moon-funk` / `montagem-sem-para` / `sinos-de-natal-remix` / `sleepwalker-young-god`）后推送，目录剩 72 个音频。站点侧只剩 74 条曲目（原先 78），歌单抽屉实测不再出现这四个标题。**歌名统一改短没有做**：只在回复里问了一句，等确认再动，避免把 70 多条标题批量改错。
- **More 面板去图标**：`js/app/ui/site-nav.js` 的 `desktopItem` / `mobileItem` 都不再插 `<i class="fas ...">`，桌面面板与手机汉堡菜单只留文字（`NAV` 数据里的 `icon` 字段保留，将来要恢复只改这两处）。实测 `#more-panel .more-item` 的 `<i>` 数量全为 0。
- **瞄准练习下线**：`js/gamehub/gamehub-lab.js` 删掉整段 `AIM`（约 90 行，含 `aimSpawn` / `aimFinish` / 靶场事件）；`gamehub.html` 去掉 `data-tab="aim"` 按钮与 `#p-aim` 面板；`gamehub-i18n.js` 卡片描述改「反应力 · 手速 · 序列记忆 / Reaction · click speed · sequence」；`lib/leaderboard` 去掉 `aim-20` 榜项，`savecode` 不再备份 `lz_aim_20`。实测反射区 tab 只剩 react / cps / seq / hist，`#p-aim` 不存在。
- **反应力"不准、有延迟"是计时起点错了**：`nextRound()` 原来先 `setStage('go', ...)`（内部 `innerHTML=...` 整块重建，触发一次布局 + 首帧绘制）再 `R.t0 = performance.now()`，相当于把浏览器渲染耗时算进了人的反应时间，成绩稳定偏慢。改法三件：`setStage` 不再重建节点，只切 class 与 `textContent`；到点后先上色、`void stage.offsetWidth` 强制同步布局把它排除掉、再在 `requestAnimationFrame` 里取 `t0`（≈绿色真正上屏的那一帧）；`hit()` 里 `Math.max(0, ...)` 兜住"比 t0 还早"的极端情况。实测页面内模拟 180~200ms 反应，读数 193ms（改前同类操作会到 220ms+）。
- 需要重建 bundles：`site-nav` / `audio-player` / `leaderboard` / `savecode` 都在 `js/bundles/core.js` 里。

## §77 补记（7.91.1）反应力还是 300ms+：真凶是"绿得太暗"
7.91.0 只修了计时起点，用户仍反馈「我这 300 多 ms，别处测 100~200」。页面内实测（0ms 反应派发 pointerdown）读数 5ms，计时本身没问题 —— 差在**视觉可辨度**：`.stage.wait` 是 `#2a1d1f`（暗红黑），`.stage.go` 是 `#12351f`（暗绿黑），两者亮度几乎一样，人得盯一小会儿确认"变绿了吗"才敢点，平均多出 100ms 以上；再加 `transition:background .08s` 的淡入，绿色不是一帧到位。
- 改成 `.stage.wait{background:#1e293b}`（暗蓝）→ `.stage.go{background:#22c55e}`（高饱和亮绿）+ GO! 字号 44px + 文字 `#04240f`；`transition:none`，`touch-action:manipulation`（顺带消掉移动端双击缩放对 pointer 事件的潜在延迟）。
- 复测：`getComputedStyle(stage).backgroundColor` 在 go 时为 `rgb(34,197,94)`；0ms 反应读数 5ms、模拟 200ms 反应读数 193ms。
- 口径提醒：浏览器回路本身含 1 帧 + 设备触摸/显示延迟（手机通常比电脑慢 30~60ms），所以人在手机上 250 左右属正常；要与 Human Benchmark 之类对齐，用的是同一套规则（变绿即刻点、五次平均）。

## §78 · 7.91.2 offline.html 收敛成 404 那套极简版式
- 原来那版是深色品牌页：LOOPZLX 字标 + `OFFLINE // 无网络` + 大标题 + 三条"哪些还能用"的列表 + 紫色 Retry 按钮 + `ALL SYSTEMS OFFLINE` 脚注，52 行里一半是样式。
- 现在直接沿用 `404.html` 的骨架：`<div align="center">` + 内联 SVG 单行字标（`ui-monospace` 52px 写 `OFFLINE`）+ 一句说明（`No network, this page wasn't cached.` / `网络断了，这个页面也没缓存。`）+ `回到主页 · 重试` 一行 + `<hr>` + EN / 中文 切换。样式只剩 `a` / `hr` / `button` 三条，用 `currentColor` 跟随 `color-scheme: light dark`，不再写死深色主题，不再有卡片、列表、脚注。
- 逻辑照抄 404：`BASE` 按 `location.hostname` 是否 `*.github.io` 推断 `/loopzlx/` 子路径再拼 `load.html`（写死 `/` 会在子路径下跳空），`lzx.lang` 读写语言、`data-l` 显隐、`data-set` 按钮 `aria-pressed`，Retry 用 `location.reload()`（不用 `javascript:` URL）。
- 离线场景刻意不带 `#q` 搜索：404 那两个 `fetch(data/cmdk.json / search-index.json)` 断网必失败，放上来只会白占版面。
- **SW 会缓存它**（`sw.js` 的 `CACHE` 名带版本号，`npm run release` 重新生成即失效旧缓存），所以发完版必须等 Pages 出新 `sw.js` 才看得到新版；`offline.html` 也在 `tools/build.mjs` 的 `skipFile` 之外，正常参与构建。

## §79 · 7.91.3 404 去掉站内搜索 + 谱面编辑器加长条 / 修三处底层 bug
- **404.html 只留骨架**：删掉 `#q` 搜索框、`#qr` 结果列表、`#sg`「你是不是想找」，连带 `data/cmdk.json` / `data/search-index.json` 的两次 fetch 和整套打分排序（文件从 191 行回到 77 行）。语言按钮补了 `button{border:0;background:none;font:inherit}`，不再露出 UA 默认边框；当前语言加粗。`BASE` / `data-l` / `lzx.lang` 逻辑原样保留。
- **mania 长条（HOLD）**：数据模型扩成 `S.mania["row:lane"] = 1`（tap）或 `{h:n}`（长条跨 n 行，n≥1），老草稿的 `1` 自动归一化。工具条 `TAP / HOLD`（`H` 键切换）——HOLD 下从起点按住往下拖，松手落一条长条；TAP 下拖动可以连续刷点。点在长条任意一段（任何工具）都删整条，不会叠一条新的。
- **网格可调**：`BARS` 4–64 小节（默认 16，改小会裁掉越界音符，可撤销）、`SNAP` 1/4 与 1/8 切换（切换时按倍率重排所有行号，长条长度一起缩放）、`CLEAR` 一键清空（Delete 键同效，都进撤销栈）、右上角 `LENGTH` 显示最后一个音符的时刻。
- **std 修了坐标错位（真 bug）**：原来 `#ed-std-cv` 用 `width/height:100% + object-fit:contain`，元素框是 1130×712 而画的是 512×384，contain 会在框里留黑边，但 `getBoundingClientRect` 按元素框算 —— 点击位置和圈系统性错开（点 40% 处落到了 47%）。改法：画布元素自身严格 4:3（`fitCanvas()` 量容器再按 px 写死宽高 + `ResizeObserver`/`resize`/打开后两帧各补一次），`position:absolute` 居中避免尺寸反馈死循环。实测 click 0.4 → `x=205`。
- **std 手势**：点空白加圈、按住圈拖动改位置（时间不变）、点一下不动就删、右键删最近的圈。时间轴 `max` 随内容自适应（原写死 30s，超过 30s 的音符永远够不到），加了毫秒数字输入与 ±10ms 步进。
- **两处底层 bug**：
  1. `onUp()` 先把 `drag = null` 再调 `stdEnd()`，而 `stdEnd()` 开头 `if (!drag) return` —— 松手删除逻辑永远走不到，"点圈删掉"其实是没反应。改成 std 分支先交给 `stdEnd()` 收尾。
  2. 页脚 `#ed-foot-hint` 有 `data-o="ed.hint"` 但代码在 std 模式下取 `ed.stdHint`，而字典里**根本没有这个键**，切到 STD 页脚就显示字面量 `ed.stdHint`。补了中英文案，页脚不再挂 `data-o`（改由 `layout()` / `ED.refreshLang()` 管），std 模式页脚留空、提示只放判定区右侧。
- **试玩往返**：从编辑器点 TEST 出去，`G.quit()`（暂停面板 QUIT）与结算页 `MENU` 都判断 `chart.from === 'editor'` 后回编辑器，不再被丢回主菜单。
- **其它**：移动端高度 bug —— CSS 写的是 `.osu-ed-cell`，实际类名 `.ed-cell`，小屏高度规则从未生效，改 `#ed-grid{--ed-rowh:17px}`；长条用 `margin-top:-2px; height:calc(var(--ed-rowh) + 2px)` 把 2px 行距吃掉，视觉上是一条；`max-height:560px` 的横屏手机把头部收成可横向滑动的单行、std 控制条挪到底部一行；数字输入框去掉 WebKit 上下箭头。
- **验证**：长条进游戏走 rAF 直调 `Osu.modes.mania.press/release`（合成 KeyboardEvent 时间戳为 0 会算错时刻），1.2s 长按 `holding:true`、松手 PERFECT、无 pageerror；导出 mania 长条为 `x,192,t,128,0,endT:0:0:0:0:`；四模式 demo 冒烟 36/51/72/29 notes 正常；1280×800 与 844×390 各截图看过版式。
- **补记（7.91.4）**：`UI.showView` 的闸原来只挡 `play / result / running`，编辑器不设防 —— 曲库恢复或经典曲下载完的 `openItem()` 一调 `showView('select')`，人正在编辑器里就被静默切回选曲页（线上实测 `editor → menu/select` 约 350ms 后才发生）。闸条件补 `S.view === 'editor'`。

## §80 · 7.91.5 回放不再放空场 + 回放暂停只留一个键 + 继续不再 3-2-1
- **回放为什么"什么也没有"**：三条路径都会让回放进得去、场上没东西 / 没分。
  1. 曲库谱面以前只存 `itemId`，回放时按 id 回曲库取音符；曲库还没恢复完、难度名被重导入改过、条目换了 id 都取不到，`recoverObjects()` 一失败就只剩空轨道。现在 `slimChart()` **一律把音符写进记录**（4 分钟谱 ~100KB，只留两条）；只有对象 JSON 超过 700KB 的滑条怪物才退回 itemId，且此时失败会明确 toast，不再放空气。
  2. `read()` 以前收下"事件只要 >0 条"的记录，于是**上一次失败局 / 半截局**（只有 1 条 MISS、分数 0）也能被当时那一局的 REPLAY 按钮放出来 —— 这才是"0000000 + 1 MISS + 空轨道"那种截图的来源。现在 `R.save()` 打完先 `read()` 回读核对 `at`，写不进去（配额满时 `setItem` 是静默失败）就 `stamp=0`；结算页 `canReplay` 要求 `S.replayStamp > 0`，不是这一局刚存的记录就不亮按钮。`read()` 另加一条：`noteCount ≥ 20` 而事件少于音符数 15% 的记录直接丢。
  3. `R.play()` 开局前先 `buildNotes()` 试建一遍，音符为 0 就 toast「回放缺少谱面数据」并留在结算页；`start()` 之后仍为 0 则 `G.quit()` 退出，绝不停在空场景里。
- **回放暂停重复**：回放时 `#osu-btn-pause`（HUD 暂停）由 `R.syncBar()` 隐藏，只留回放条上的 ❚❚；`G.pause()` 在 `S.replay` 时不再弹 `#osu-pause` 面板，改成 `OSU.replay.setHold(!hold)`（Esc / HUD 键 / 切后台都走这一条），暂停与继续是同一个动作。
- **继续不再数 3-2-1**：`G.resume()` 去掉 `S.countdown = 3` 与 `resumeTimer` 的 3-2-1 循环，直接 `showPause(false)` + `audio.resume()` + 重新锚定墙钟后进循环。口径统一为：**只有从选曲进谱面时数倒计时**，暂停继续 / reset / retry 都不数。
- **验证**：合成 26 音符记录（首音 20s）→ `pause()` 后 `hold:true`、`paused:false`、`#osu-pause` 无 `is-on`；`seek(21)` 后 `score 100329`；播放到 `songEnd` 进结算，`#osu-btn-pause` 恢复显示、回放条隐藏、REPLAY 不亮（回放局不给回放）。普通局 `pause()` → 面板 `is-on`，`resume()` 后 `countdown:0`、无倒数文字、时间继续走。无 pageerror。
- **补记（7.91.6）**：`R.stamp` 只在 `save()` 结束时赋值，`R.begin()` / 失败局早退分支不清零 —— 上一局的戳会残留，让"这一局明明没存成"的结算页又亮 REPLAY 去放旧记录。`R.begin()` 与 `R.save()` 开头都先 `R.stamp = 0`。另测：失败局（save 返回 null）结算页 REPLAY 隐藏；正常局 `S.replayStamp = R.stamp` 后按钮出现。
- **补记（7.91.7）**：线上 844×390 冷启动实测抓到真正的"空白"凶手 —— `G.render` 里 `ctx.drawImage(bgCanvas…)` 抛 `Cannot read properties of null (reading 'drawImage')`，**每帧都抛**（一次 3.5s 的会话记到 206 条）。`ctx` 是模块闭包里的 2D 上下文，`G.attach()` 没跑或跑在片段插入前时它就是 null，而 `G.start()` 并不检查，于是 `G.loop → G.render` 在描背景那行炸掉，**后面的音符、HUD 更新全部执行不到**：画面空、比分停在 0000000。修法三层：① `G.render()` 开头 `if (!ctx)` 先自愈 `G.attach()`，还抓不到就跳过本帧（HUD 照常更新，下帧重试）；② `G.resize()` 同样自愈，并用 `attaching` 闸防止 attach↔resize 递归；③ 循环里改调 `safeRender()`（try/catch，只打印一次 `[osu] render:`），单帧异常不再打死整块画面。顺带把 canvas 的 pointerdown 与 window resize 监听都加了 `__osuPtrBound` / `__osuResizeBound` 去重，自愈式 attach 跑多次不会重复挂。
- **补记（7.91.8）**：`osu-game.js` 原来 `var G = OSU.game = {}` **无条件新建对象**，而 `osu-replay.js` 先跑时会先建个占位 `OSU.game`；两处一覆盖就出现"两个 game 对象各持一份 ctx"——谁被 `start` 用到、谁又被 boot 的 `attach` 抓过上下文全凭加载顺序，慢网下就是整场空白。改法：① game.js 改成 `OSU.game || {}`（保留既有对象，引用不再成孤儿），② `G.start()` 开头补 `if (!ctx) G.attach()`，③ replay 里不再缓存 `G`，`quit` 走 `OSU.game.quit()`。
- **补记（7.91.9）**：回放控制条（❚❚ / 进度 / 倍速）原来插在 `#osu-board-wrap` 前面当兄弟节点，而 `#osu-play.is-on` 是 `grid-template-rows: minmax(0,1fr) auto` —— 回放条被 grid 当成第一行吃掉整块高度，实际渲染到看不见的地方。所以"回放里没有拖动条、也没有暂停键"其实不是没生成，是被布局吃掉了。改为 `position:absolute` 浮在鼓键上方一条：`bottom: calc(var(--osu-pads-h) + 2px)`、`z-index:11`、半透明底 + 模糊，`[hidden]` 仍然 `display:none`。1280×800 与 844×390 实测都能看到 ❚❚ / 粉色进度 / 0.5×–4× 倍速，暂停后按钮变 ▶ 且不弹暂停面板。
- **补记（7.91.10）**：线上冷启动实测到另一条"空白"路径 —— `play()` 之后 `#osu-play` 的 `is-on` 被摘掉（`className` 只剩 `osu-view osu-view-enter`，回放条 `getBoundingClientRect` 全是 0），游戏其实还在跑，但整个 play 视图是隐藏的。来源是 `UI.init()` 在冷启动后补的那次 `showView('menu')`，把局内视图顶掉了。`showView` 闸补一条：`name === 'menu' && S.running && S.view === 'play'` 直接 return（QUIT / 结算返回都不受影响，那时 `S.running` 已经是 false）。

## §81 · 7.91.11 std 长滑条不再中途消失 + 局内不再弹成就卡挡分数
- **std "音符/滑条中途消失"（真 bug）**：`osu-mode-standard.js` 的绘制窗口写死 `from = bisect(S.notes, t - 0.45)`，只把"头在过去 0.45s 内"的物件算进视野。转盘当初单独打了补丁（`while (...) spinner`），滑条没有 —— 一条 3 秒的滑条滑到第 0.5 秒，头已经落后 0.5s，`from` 直接越过它，**整条连同球、箭头、进度全被抽掉**；`AT` 实测 102.6s 那条 102.1–105.1 的滑条期间画布上一个像素都没有。改法两层：① `from` 回退循环改成按类型判断（`spinner` / `slider` 只要 `t <= endTime` 就继续往前取）；② 滑条分支的守卫从 `if (n.judged || dt < -0.35) continue` 改成"只要还没到 endTime 就继续画"（miss 掉头的滑条原版也会画到尾巴），已在滑的滑条不再走 `bodyAlpha` 淡入（HD 下淡出会把整条压成 0 透明）；头已经过去时不再补画 approach circle。
- **局内成就卡挡分数**：`js/app/ui/achievements.js` 的 toast 固定叠在右上角，局内正好压住分数/准度。`toast()` 加一道闸：`#osu-play.is-on` 期间每 4s 重试、最多 24 次，退出局内再弹。
- **回归测试**：新增 `tests/unit/osu-slider-visibility.js`（stub ctx 数绘制调用）—— 头过去的滑条仍在画、miss 掉头的滑条画到 endTime、过 endTime 后归零、转盘整段可见。旧代码在这条测试上必挂（已 A/B 验证）。
- **顺手核对（非 bug）**：带视频的谱面实测可用 —— 本地合成 30s mp4 挂 `item.videoUrl` 进局，`S.songTime 2.31` 时 `video.currentTime 2.39`、`readyState 4`，视频帧铺满背景且音符正常叠在上面；不带视频的谱面走 `bgCanvas` 背景图 + 暗度，四模式均正常。

## §82 · 7.91.12 去掉开局 3-2-1 + 谱面背景图用回谱面自己那张
- **开局倒计时整段删除**：`G.start` 原来把 `S.cdFirst` 设成 `S.notes[0].time`，`tickCountdown()` 就在首个物件前 3 秒数 3-2-1-GO。现在 `S.cdFirst = 0`（`skipCountdown` 选项与 retry/reset 分支都不用再管），进局内直接开打；`lead`（音频前导）从 1.6s 收到 0.9s（demo 0.8s），不再有"数完才开始"的空档。实测：进谱面后 16 次采样 `#osu-countdown` 的 class 始终只有 `osu-countdown`，从没加过 `is-on`。
- **"背景图是不是只有默认的"——确实是 bug**：`G.start` 只读 `chart.bgUrl`，但导入链路里背景图挂在**条目**上（`UI.addChart` 存的是 `item.bgUrl/bgBlob`，`chart` 上没有 `bgUrl`），于是每张谱都落到 `img/osu/mode-<mode>.jpg` 那张站点默认底图，用户看到的永远是同一张。改成 `chart.bgUrl || item.bgUrl || modeBg`，并在 `setPlayBg(url, fallback)` 里加回落：谱面图加载失败（blob 过期 / 图坏了）自动换模式底图，不再留一块纯渐变。实测同一张谱集：DISCO★PRINCE 出的是它的彩虹奶牛图、Senbonzakura 出的是它的樱花立绘，两张完全不同。
- **顺带**：进局内时 `window.LZXAch.hideAll()` 把已经挂在右上角的成就提示条收掉（`toast()` 的延后闸只挡新弹的，进局前已经在的那张会压住分数）。

## §83 · 7.91.13 工具新增「格式转换」：ICO / SVG / GIF
- **页面**：`html/tools/convert.html` + `js/tools/convert.js` + `css/tools/convert.css`，走工具页通用套路（`body.tp` + `page.css` + `tool-shared.js` + `tool-i18n.js`），入口是首页工具面板的 `data-tool="convert"` 卡片和 `#convert-frame` 视图。
- **图片 → ICO**：canvas 逐尺寸重绘（两步降采样，避免 16px 糊成块；圆角用 `destination-in` 裁；留白/铺满/拉伸/底色可选），PGN 写进手搓 ICO 容器（`0x00010000` 头 + 每层 16 字节目录项，`size>=256` 记 0）。实测 400×300 PNG 出 16/32/48/256 四层 10KB，`PIL.Image` 能开、每层 PNG 头正确。
- **图片 → SVG** 三档：① 色块矢量化（中位切分量化到 N 色，按行合并同名色块成 `<rect>`，`shape-rendering="crispEdges"`，块大小默认按 `max(w,h)/250` 自动取，避免大图一上来就 1MB+）；② 原图嵌入（canvas → PNG/JPEG/WebP base64 塞 `<image>`）；③ SVG 直通（补 `viewBox`、去掉 XML 声明）。位图输入自动切 ①，`.svg` 输入自动切 ③。
- **视频 → GIF**：逐帧 `currentTime` 精确取帧（不是录屏），自写 GIF89a：中位切分调色板（每帧自适应 / 全局两种）+ 可选 Bayer 4×4 有序抖动 + LZW。单次上限 30 秒 / 900 帧，可取消，完成后给出体积、帧数、耗时与预览。
- **顺手修的线上 bug**：媒体页和这里的 GIF 都漏了应用扩展前缀 —— 循环块只写了 `NETSCAPE2.0` 而没写 `0x21 0xFF 0x0B`，解码器当它是垃圾块，`PIL` 读出来 `loop=None`，**导出的动图只播一遍**。两处都补上前缀，现在 `loop=0`（无限循环）。
- **验证**：本地 8770 与线上 7.91.13 各跑一遍：ICO 10KB/4 层、SVG 400×300 出 495 段矩形 10KB、embed 7KB、1.2–2s mp4 出 15–24 帧 GIF 且 `loop=0`；1000×1000 色块转换 0.6s；`check-links` / `check-i18n` 全绿（新增 65 条英文字典）。

## 预缓存与首屏策略（v7.93.89 起）
- `tools/build.mjs` 的 `SKIP_REL` 决定「不进预缓存、交给 SW 运行时缓存」的范围：`assets/og|uploads`、`img/photos|osu|projects`、`js/{vendor,osu,celeste,gamehub,blog,tools,pages}`、`css/{osu.css,tools,wiki,gamehub}`、`html/{tools,gamehub,wiki}`。结果是预缓存 **77 文件 / 1.06MB**（原来 199 / 3.54MB）。
- SW 对代码类请求是「网络优先 + 回写缓存」，所以移出预缓存不影响已访问页面的离线可用性；`allRel` 是独立收集的，控制台「预加载」分组不受影响。
- `blog/index.html` 首屏只加载 `blog-theme-init` / `blog-i18n` / `blog-app`；`marked`/`purify`/`highlight` 与 `oauth`、`blog-comments` 由 `blog-app.js` 的 `ensureVendor()` / `ensureComments()` 在打开文章时才按需加载（省 276KB，博客 LCP 桌面 1.79s → 0.23s）。

## 登录凭据与统计（v7.93.89 起）
- 控制台「账号」面板有「仅本会话保存登录」开关（`lzx.gh.onlySession=1`）：勾上后 token 只写 `sessionStorage`，关标签页即失效。公用电脑/借人演示时打开。
- 访问量走「真实累计 + 本地兜底」：`js/app/stats.js` 默认打免注册公共计数器 `https://abacus.jasoncameron.dev/hit/loopzlx-site/{pv|uv}`（只发计数 GET，无 cookie、无浏览数据），显示 = 基准 7678 / 73 + 全局计数；`uv` 同一浏览器同一天只 +1 次。请求失败（被墙/离线/限流）就保持本地模拟（按时间自然增长），数字不会掉 0。
- 想换成自建：部署 `blog/worker/vercel/api/stats.js`（需 Vercel KV），在 `html/home/home.html` 加 `<meta name="lzx-stats-api" content="https://<你的域名>/api/stats">`，自建端点优先于公共计数器。
- 测试公用工具在 `tests/helpers.py`（`wait_state` / `settle` / `canvas_rect` / `touch`）：新用例别再用固定 `wait_for_timeout` 等数据就绪。
