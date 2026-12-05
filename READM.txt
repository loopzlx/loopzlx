LOOPZLX · 赛博终端风个人主页
============================
纯静态站（无后端），数据存浏览器 localStorage。PWA，支持离线。版本号见 version.json。

一、运行
  需要 http 服务（直接双击打开会因 fetch 被拦截而缺模块）：
      python3 -m http.server 8770        然后打开 http://localhost:8770/load.html
  入口：index.html（开机动画）→ load.html（外壳，按顺序懒加载各模块）。

二、目录
  index.html / load.html     开机动画 / 外壳
  html/wiki/wiki.html / wiki.en.html   站点百科（中 / 英）；html/tools/  Tools 工具箱的三个独立页面；404.html 404 页
  html/home/home.html        主页片段；html/osu ... 各覆盖层片段
  css/style.css              站点样式；css/tailwind.local.css 由 Tailwind 编译生成（勿手改）
  js/app/ 与 js/loaders/              主页、终端、存档工具箱、成就、播放器、各模块 loader
  js/osu/  js/celeste/  js/gamehub/   三个游戏模块
  img/projects/              「精选作品」封面（SVG，深/浅主题各一套）
  tools/                     build.mjs（版本号 + Service Worker）、build-tailwind.mjs、build-icons.mjs（图标）；开发约定见 CONTRIBUTING.txt
  tests/                     Playwright 回归脚本（run.sh 按编号依次跑）
  version.json               版本号与站点域名（siteUrl）——只在这里改

三、模块
  主页 / 终端   数字雨、8 套主题、27 条终端命令、成就、音乐播放器、贡献墙贪吃蛇
  osu!          std / taiko / catch / mania，导入 .osz，回放（进度条 / 倍速 / ←→ 5 秒）
  Celeste       手感复刻 + 关卡编辑器、影子（ghost）、自定义按键、触控摇杆
  GameHub       2048 / 贪吃蛇 / 扫雷，支持续局
  Tools 工具箱  VPN 节点管理器 / 综合工具箱 / 局域网分享（More ▸ Tools；iframe 懒加载，随站点主题与语言）
  存档工具箱    存档码（打包/导入/合并）、分享链接与二维码、/diag 自检

四、构建与发布
  npm install                 （仅为 Tailwind；运行站点本身不需要 node）
  npm run build:all           = build:css（Tailwind）+ build:icons（css/icons.css）+ build（版本号 / sw.js / robots / sitemap）
  · 改版本号：只改 version.json，再跑 npm run build。
  · 改域名：只改 version.json 的 siteUrl，再跑 npm run build（og / canonical / sitemap 自动同步）。
  · 新增或改动了 html/js 里的 Tailwind 类名后，需要重跑 build:css。
  · 提交前请把生成物（sw.js、load.html 里的 ?v=、css/tailwind.local.css 等）一并提交，CI 会检查。

五、测试
  bash tests/run.sh                             默认端口 8770
  PORT=8771 CHROMIUM=/path/to/chrome OUT_DIR=./out bash tests/run.sh
  依赖：python3 + playwright（pip install playwright && playwright install chromium）。
  CI：.github/workflows/test.yml。

六、离线与低功耗
  · Service Worker 预缓存全站静态文件；代码走网络优先、断网回落缓存，图片走缓存优先。
  · 低功耗模式（外观面板）：停掉数字雨 / 贡献墙蛇 / 频谱，关毛玻璃与 CSS 动画。

七、外部依赖（站点自己的服务之外）
  音乐     见 js/app/audio-player.js 的歌单配置
  图标     Font Awesome（cdnjs）
  这些不可用时对应功能降级，不影响其余部分。

八、安全约定
  · 任何来自存档码、分享链接、导入文件（.osz 等）或外部接口的字符串，写入 innerHTML 前必须转义
    （各文件内的 esc()）；能用 textContent 就用 textContent。
  · 存档码导入只接受白名单 key；分享链接只预填、不自动写入。

更新记录见 CHANGELOG.txt（含 v7.0.0 之前的完整历史）。

给 AI 助手 / 自动化改代码的人：请先读 AGENTS.md。
