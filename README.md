# LOOPZLX · Personal Static Site

纯静态个人站：主页、GameHub（osu! / Celeste 网页复刻）、Tools、Celeste Wiki、Blog、照片墙、项目与站点工具。
构建脚本与版本号以 `version.json` 为准，无后端依赖，评论 / 留言板由 GitHub Issues 承载。

## 入口与镜像

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 主站 · GitHub Pages | https://loopzlx.github.io/load.html | 默认入口；偶发 503 / 加载慢时见下方降级 |
| 镜像 · Vercel | https://loopzlx.vercel.app/ | GitHub Pages 不可访问或网络受限时使用，与主站同一份源码 |

## 外部依赖与降级

- **GitHub 登录**：全站统一走 `js/app/oauth.js`（`LZXOAuth`），登录态持久保存在 `localStorage` 的 `lzx.gh.auth`（旧键 `lzx.blog.gh` / `lzx.write.token` 首次加载自动迁移），跨标签页同步；只有 401 才清 token，网络错误保留。
- **Token 兜底**：OAuth 服务不可用或限流时，控制台、评论区、留言板和 `admin.html` 都可以改用个人 GitHub Token 登录。Token 只保存在本机浏览器，不进入存档码，也不会上传。
- **音乐外链**：`loopzlx-music` 音频按顺序回退：非中国 IP 为 GitHub Pages → `raw.githubusercontent.com` → jsDelivr → `gh-proxy.com` → 曲目 `alt` 备用直链；中国 IP（`api.country.is` 判定，失败退回 `Asia/Shanghai` 等时区判断，结果仅存 `sessionStorage`）改为 `gh-proxy.com` 优先，其余镜像依次兜底。单源失败自动切换镜像；所有源都失败才标记「失效」并尝试下一首。线路问题通常等几秒重试或换镜像即可恢复，不必清理播放器数据。
- **访问量**：页脚「本站访问 / 独立访客」与博客文章「N 次阅读」用 `abacus.jasoncameron.dev` 公共计数器（免注册、无 Cookie；gh 站与 Vercel 镜像的站点访问量分开计 key，文章阅读量共用 `loopzlx-blog` 命名空间）；请求失败自动回落本地模拟，不会显示 0。
- **评论 / 留言**：存储在 `loopzlx/loopzlx-blog-comments` 仓库 Issues；每月 1 日 03:17 UTC 由 `.github/workflows/comments-backup.yml` 自动备份到 `backup` 分支 `comments/YYYY-MM.json`，也可在 Actions 里手动 `workflow_dispatch`。本地手动备份：`node tools/backup-comments.mjs ./comments.json`。
- **本地预览**：不要直接双击 `index.html`；在仓库根目录运行 `python3 -m http.server 8770`（或 `npm run serve`），打开 `http://localhost:8770/load.html`。

## 常用命令

```bash
npm ci                 # 安装构建依赖
npm run serve          # 本地静态服务器（8770）
npm run build          # 重拼 bundle / sw.js / 索引 / 搜索索引，并跑一致性 + 性能预算 + 内链 + 双语检查
npm test               # 全量回归：node --check + osu/celeste 单测 + Playwright 页面测试
npm run check:a11y     # 无障碍体检：对比度 / 可访问名 / aria / 重复 id / 6 主题 / 390·320 手机宽度 / 键盘焦点
npm run release -- --patch --note "中文说明" --noteEn "English note"
```

`npm test` 与 `npm run check:a11y` 都支持并发（用例之间互不共享状态）：

```bash
TEST_JOBS=3 npm test            # 并发跑 3 个浏览器用例（CI 里自动用 3；本地默认 1）
A11Y_JOBS=6 npm run check:a11y  # 无障碍审计并发度（默认 4）
```

`npm run build` 内置性能预算（`tools/check.mjs`）：`core.js` gzip ≤ 96KB、`deferred.js` ≤ 64KB、`loaders.js` ≤ 20KB、Service Worker 预缓存总量 ≤ 6MB，超出直接失败。

## 发布与维护约定

- `sw.js` 是生成物，改缓存策略请改 `tools/sw.template.js`，再 `npm run build`。
- `js/bundles/{core,deferred,loaders}.js` 由 `tools/build-bundles.mjs` 重拼，不要直接手改。
- 首页「最近更新」只展示用户可感知的更新：`version.json` 中带 `"internal": true` 的纯维护条目（SW、缓存、构建等）只进 `/changelog`，发布时可加 `--internal` 标记。
- `version.json` 只保留最近 25 条更新记录，更早的由 `release.mjs` 自动归档到 `version-archive.json`（更新日志页合并展示）；版本号从 8.0.0 起按 semver 走（修复 `--patch`、功能 `--minor`、大改版 `--major`）。
- GitHub Pages 由 `.github/workflows/deploy.yml` 现场构建并部署（Actions 部署），不再由 bot 自动提交生成物到 `main`。
- 更多菜单、首页加载、页脚内容等改动后请跑一遍 `npm run build && npm test && npm run check:a11y`。
