# loopzlx-oauth · Vercel 版（多域名白名单 + 基础加固）

生产项目 `loopzlx-oauth`（`https://loopzlx-oauth.vercel.app`）的源码副本。改这里之后，同步到 `loopzlx/loopzlx-oauth` 仓库的 `api/` 会自动触发 Vercel 部署；前端 `js/app/oauth.js`、`blog/data/config.json` 不用动。

## 端点

| 路径 | 作用 |
|---|---|
| `GET /api/login?client_id=…&origin=…` | 校验 client_id 与来源白名单，写 `lzx_state` / `lzx_site` cookie，302 去 GitHub |
| `GET /api/callback?code=…&state=…` | 校验 state 与来源，用 code 换 token，把 token `postMessage` 给白名单里的那个域名后关窗 |

## 安全策略

- **来源白名单**：`?origin=` 必须在 `SITE_ORIGIN` 里，不在白名单直接 `403 origin not allowed`（不再静默回退到首个域名）。浏览器带 `Referer` 时同样校验 Referer 来源。
- **state 校验**：`/api/callback` 要求 URL 的 `state` 与 HttpOnly `lzx_state` cookie 一致；失败返回 400，并回传 `{ error }` 给前端。
- **postMessage 目标**：只从白名单取值；通配符（如 `https://*.vercel.app`）只匹配单层子域。
- **限流**：单实例内存限流（`/login` 每 IP 20 次/分钟，`/callback` 30 次/分钟），超限返回 429 + `Retry-After`。Vercel 多实例下为近似值，不是强一致的网关限流。
- **Token 不落日志**：`console.log` 只记录 state 是否通过、站点、是否有 token，不打印 token 本身。
- **响应头**：`Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer`；回调页带 CSP（只允许内联脚本）。

## 部署

1. 把本目录 `api/login.js`、`api/callback.js` 同步到 `loopzlx/loopzlx-oauth` 仓库并推送（Vercel 自动部署）。
2. Vercel → 项目 → Settings → Environment Variables：

| 变量 | 值 | 说明 |
|---|---|---|
| `GITHUB_CLIENT_ID` | `Ov23liBhopuAUnpJa6hW` | 公开，可留明文 |
| `GITHUB_CLIENT_SECRET` | 你的 secret | 只放这里，别写进代码 |
| `SITE_ORIGIN` | `https://loopzlx.vercel.app,https://loopzlx.github.io,https://*.vercel.app,http://localhost:8770` | 英文逗号分隔，不带路径、不带结尾 `/`；按实际需要的来源保留，不要放 `*` 泛域名以外的宽泛通配 |
| `OAUTH_BASE` | `https://loopzlx-oauth.vercel.app` | 拼 `redirect_uri` 用；写死它，预览域名点登录也能回到同一个回调 |

3. GitHub → Settings → Developer settings → OAuth Apps → 该 App 的 Authorization callback URL 保持 `https://loopzlx-oauth.vercel.app/api/callback`。
4. 密钥 / Token 轮换：若曾把 Client Secret 贴到聊天或日志里，去 GitHub OAuth App 重新生成并只更新 Vercel 环境变量，然后 Redeploy。

## 验证

```bash
# 白名单内 → 302 到 GitHub，cookie 里是它
curl -si "https://loopzlx-oauth.vercel.app/api/login?client_id=Ov23liBhopuAUnpJa6hW&origin=https://loopzlx.vercel.app" | grep -iE "^(HTTP|location|set-cookie)"

# 非白名单 → 期望 403 origin not allowed
curl -si "https://loopzlx-oauth.vercel.app/api/login?client_id=Ov23liBhopuAUnpJa6hW&origin=https://evil.example" | head -1

# state 不对 → 期望 400，页面回传 error: state
curl -si "https://loopzlx-oauth.vercel.app/api/callback?state=x&code=y" | head -1

# 限流 → 连续请求 25 次后出现 429
for i in $(seq 1 25); do curl -s -o /dev/null -w "%{http_code}\n" "https://loopzlx-oauth.vercel.app/api/login?client_id=Ov23liBhopuAUnpJa6hW&origin=https://evil.example"; done | sort | uniq -c
```

## 本地自测

`api/login.js` 与 `callback.js` 是纯 CommonJS 函数，可在本地用 mock `req/res` 直接跑（见 `tests/92-maintenance.py` 或临时 node 脚本）。

## 注意

- 申请的 scope 是 `public_repo`，比 fine-grained Token 宽；普通登录评论/留言够用，在意权限的用户仍可继续用个人 fine-grained Token 登录。
- 若仓库里加了 `package.json` 且写了 `"type": "module"`，把两个文件改成 `.cjs`，或把 `module.exports` 换成 `export default async function handler`，`require` 换成 `import`。