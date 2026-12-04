# LOOPZLX Blog

独立的纯静态博客模块（不影响主页 / GameHub / osu / Tools）。入口 `blog/index.html`，哈希路由，GitHub Pages 友好。

## 写文章
1. 在 `content/blog/` 新建 `xxx.md`，开头写 frontmatter：
   ```yaml
   ---
   title: "标题"           # 必填
   slug: "my-post"         # 必填，小写字母/数字/连字符，唯一
   date: "2026-12-05"      # 必填 YYYY-MM-DD
   updated: "2026-12-06"   # 可选
   description: "摘要"
   category: "开发"
   tags: [A, B]
   cover: ""               # 可选，图片放 blog/images/ 后写相对路径 images/x.webp
   published: true         # false = 草稿，不会进入公开列表
   pinned: false
   lang: "zh-CN"           # 或 en-US
   issue: 0                # 可选：已有评论 Issue 编号，省去一次搜索
   ---
   ```
2. `node tools/build-blog.mjs`（`--drafts` 本地预览草稿，`--check` 仅校验）→ 生成 `blog/data/posts.json`、`blog/posts/*.md`、`blog/feed.xml`。
3. `node tools/build.mjs` 刷新 Service Worker，提交推送即发布。

## 评论（GitHub Issues）
- 配置：`blog/data/config.json` → `comments.repo`（建议单独建一个**公开**仓库专门放评论，如 `you/blog-comments`，并开启 Issues）。
- 每篇文章对应一个标题为 `[blog] <slug>` 的 Issue；第一位登录评论者发表时自动创建，也可手动建好并把编号写进文章的 `issue:`。
- 读：匿名调用 GitHub REST API（60 次/小时/IP，页面带 5 分钟缓存）。写：访客自己的 GitHub 身份。
- 登录：① Token（fine-grained，仅该仓库 Issues 读写）② 可选 OAuth（部署 `blog/worker/oauth-worker.js`）③ 不登录则跳转 GitHub 评论。
- 管理：在 GitHub 上锁定 / 删除 / 屏蔽 / 举报；仓库所有者在页面上可直接删任何评论。
- 安全：评论 HTML 来自 GitHub 渲染后再经 DOMPurify；页面有严格 CSP（只允许连 api.github.com）；Token 不进存档码、不发往别处。
- 网络：评论依赖 GitHub 可访问性；不可达时只提示，不影响阅读。

## 友链
`blog/data/friends.json`，`status: "approved"` 才显示。申请按钮跳转到 GitHub Issue 模板（`friends.applyRepo`）。

## 文件
`blog/index.html` · `css/blog.css` · `js/blog/blog-{app,comments,i18n,theme-init}.js` · `js/vendor/{marked,purify,highlight}.min.js` · `tools/build-blog.mjs`
