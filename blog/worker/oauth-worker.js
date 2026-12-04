/* 可选：GitHub OAuth 登录用的 Cloudflare Worker（也可改成任意 Serverless 平台）。
 * 作用：用 Client Secret 把 OAuth code 换成 token，再 postMessage 给 Blog 页面。Secret 只在这里，不进前端。
 *
 * 部署：
 *  1. GitHub → Settings → Developer settings → OAuth Apps → New：
 *     Authorization callback URL = https://<你的worker域名>/callback
 *  2. Worker 环境变量：GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET（Secret）、SITE_ORIGIN（如 https://loopzlx.example.com，不带路径）
 *  3. blog/data/config.json → comments.oauth = { "clientId": "<同上>", "proxy": "https://<你的worker域名>" }
 *
 * 权限说明：普通 OAuth App 评论需要 public_repo scope，权限比 fine-grained Token 宽；
 * 在意的话请只用 Token 登录，或改用 GitHub App（用户令牌可限定到单个仓库）。 */
const GH = 'https://github.com';
const page = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
const enc = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/login') {
      if (url.searchParams.get('client_id') !== env.GITHUB_CLIENT_ID) return new Response('bad client_id', { status: 400 });
      const state = crypto.randomUUID();
      const loc = `${GH}/login/oauth/authorize?client_id=${env.GITHUB_CLIENT_ID}&scope=public_repo&state=${state}&redirect_uri=${encodeURIComponent(url.origin + '/callback')}`;
      return new Response(null, { status: 302, headers: { location: loc, 'set-cookie': `lzx_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600` } });
    }
    if (url.pathname === '/callback') {
      const cookie = (req.headers.get('cookie') || '').match(/lzx_state=([\w-]+)/);
      if (!cookie || cookie[1] !== url.searchParams.get('state')) return new Response('state mismatch', { status: 400 });
      const r = await fetch(`${GH}/login/oauth/access_token`, {
        method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: url.searchParams.get('code') }),
      });
      const j = await r.json();
      const msg = { type: 'lzx-blog-oauth', token: j.access_token || '', error: j.error || '' };
      return page(`<!doctype html><meta charset=utf-8><body style="font:14px sans-serif;padding:24px">OK, closing…<script>
        try { opener.postMessage(${enc(msg)}, ${enc(env.SITE_ORIGIN)}); } catch (e) {} setTimeout(function () { close(); }, 300);
      </script>`);
    }
    return new Response('LOOPZLX blog oauth worker', { status: 200 });
  },
};
