# loopzlx-oauth · Vercel 版（多域名白名单）

替换 Vercel 项目 `loopzlx-oauth` 里的 `api/login.js` 和 `api/callback.js` 即可，前端 `js/app/oauth.js`、`config.json` 都不用动。

## 它解决什么

旧版只认一个域名，`postMessage` 的目标写死，所以只有 `https://loopzlx.vercel.app` 能登录，预览域名 / localhost 只掉回 Token。
新版把「允许的站点域名」放进环境变量，`/api/login` 接收前端传的 `?origin=`，白名单内就记进 `lzx_site` cookie，回调时按这个 cookie 决定 `postMessage` 的目标。

## 部署

1. 覆盖仓库里的 `api/login.js`、`api/callback.js`（本目录 `api/` 下两个文件）。
2. Vercel → 项目 → Settings → Environment Variables：

| 变量 | 值 | 说明 |
|---|---|---|
| `GITHUB_CLIENT_ID` | `Ov23liBhopuAUnpJa6hW` | 公开，可留明文 |
| `GITHUB_CLIENT_SECRET` | 你的 secret | 只放这里，别写进代码 |
| `SITE_ORIGIN` | `https://loopzlx.vercel.app,https://你的预览域名` | 英文逗号分隔，不带路径、不带结尾 `/` |
| `OAUTH_BASE` | `https://loopzlx-oauth.vercel.app` | 可选。拼 `redirect_uri` 用；写死它，预览域名点登录也能回到同一个回调 |

3. Redeploy（推仓库会自动触发）。
4. GitHub → Settings → Developer settings → OAuth Apps → 你的 App，Authorization callback URL 保持
   `https://loopzlx-oauth.vercel.app/api/callback`，不用改。

## 以后加域名

只改 `SITE_ORIGIN`，加一个逗号分隔的地址，重新部署即可。前端不用改，GitHub 回调也不用改。

## 验证

```bash
# 白名单内的域名 → 302 到 GitHub，且 cookie 里是它
curl -si "https://loopzlx-oauth.vercel.app/api/login?client_id=Ov23liBhopuAUnpJa6hW&origin=https://loopzlx.vercel.app" | grep -iE "^(HTTP|location|set-cookie)"

# 非白名单 → 退回 SITE_ORIGIN 的第一个
curl -si "https://loopzlx-oauth.vercel.app/api/login?client_id=Ov23liBhopuAUnpJa6hW&origin=https://evil.example" | grep -i set-cookie

# state 不对 → 400 state mismatch
curl -si "https://loopzlx-oauth.vercel.app/api/callback?state=x&code=y" | head -1
```

浏览器侧：主域名和预览域名各点一次「用 GitHub 登录」，两次都应该弹出授权页并在结束后自动关窗、拿到 token。

## 注意

- 如果那个仓库的 `package.json` 写了 `"type": "module"`，CommonJS 的 `require` 会报错。两种改法：把两个文件的后缀改成 `.cjs`（Vercel 认），或者把 `module.exports = async (req,res)=>` 换成 `export default async function handler(req,res)`，`require` 换成 `import`。
- `api/views.js`（文章阅读数代理）不在这次改动范围内，别覆盖。
- OAuth App 申请的是 `public_repo`，权限比 fine-grained Token 宽；只是登录留言/评论够用，在意的话继续用 Token 登录。
- `api/callback.js` 会多传一个 `redirect_uri` 给 GitHub 换 token，这个必须和授权时一致，否则 GitHub 返回 `redirect_uri_mismatch`。
