/* /api/login —— GitHub OAuth 第一步：校验 client_id、校验来源白名单、跳去 GitHub。
 *
 * 环境变量（Vercel → Settings → Environment Variables）：
 *   GITHUB_CLIENT_ID      OAuth App 的 Client ID（公开）
 *   GITHUB_CLIENT_SECRET  OAuth App 的 Client Secret（敏感，只在服务端用）
 *   SITE_ORIGIN           允许登录的站点域名，英文逗号分隔，不带路径、不带结尾斜杠
 *                         例：https://loopzlx.vercel.app,https://loopzlx.github.io,http://localhost:8770
 *                         支持 * 通配，只匹配一层子域（如 https://*.vercel.app）
 *   OAUTH_BASE            本服务的对外地址，用来拼 redirect_uri，默认取请求的 host
 *                         固定写死它，预览域名上点登录也能回到同一个 callback（GitHub 只认一个回调地址）。
 *
 * 安全：
 *   - 显式传入的 ?origin= 必须在白名单内，否则直接 403，不再静默回退（避免钓鱼站点白拿登录弹窗）。
 *   - 浏览器带 Referer 时，Referer 的来源也必须在白名单内。
 *   - 单实例内存限流（每 IP 每分钟 20 次），尽力削弱批量刷 /login 的滥用；Vercel 多实例下为近似值。
 */
const GH = 'https://github.com';
const { randomUUID } = require('crypto');

const RATE = { max: 20, winMs: 60 * 1000, hits: new Map() };
function limited(ip) {
  const now = Date.now();
  if (RATE.hits.size > 2000) {
    for (const [k, v] of RATE.hits) if (now - v.start > RATE.winMs) RATE.hits.delete(k);
  }
  let rec = RATE.hits.get(ip);
  if (!rec || now - rec.start > RATE.winMs) { rec = { start: now, n: 0 }; RATE.hits.set(ip, rec); }
  rec.n++;
  return rec.n > RATE.max;
}
const clientIp = (req) => String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket && req.socket.remoteAddress || 'unknown').trim();

const allowed = () => String(process.env.SITE_ORIGIN || '')
  .split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean);

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const matches = (entry, site) => {
  if (entry === site) return true;
  if (entry.indexOf('*') < 0) return false;
  try { return new RegExp('^' + esc(entry).replace(/\*/g, '[^.]+') + '$').test(site); } catch (e) { return false; }
};
const originOf = (s) => { try { return new URL(s).origin; } catch (e) { return ''; } };

const cookie = (name, value, maxAge) =>
  `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  if (req.method && req.method !== 'GET') return res.status(405).send('method not allowed');
  if (limited(clientIp(req))) {
    res.setHeader('Retry-After', '60');
    return res.status(429).send('too many requests');
  }

  const cid = process.env.GITHUB_CLIENT_ID || '';
  const u = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const want = String(u.searchParams.get('origin') || '').trim().replace(/\/+$/, '');
  const got = u.searchParams.get('client_id') || '';

  if (!cid) {
    console.log('[lzx-oauth] login missing GITHUB_CLIENT_ID');
    return res.status(500).send('missing GITHUB_CLIENT_ID');
  }
  if (got !== cid) {
    console.log('[lzx-oauth] login bad client_id');
    return res.status(400).send('bad client_id');
  }

  const list = allowed();
  if (!list.length) {
    console.log('[lzx-oauth] login missing SITE_ORIGIN');
    return res.status(500).send('missing SITE_ORIGIN');
  }

  /* 来源校验：显式 origin 必须是白名单；浏览器带了 Referer 也校验（防止其它站点直接嵌登录弹窗）。 */
  const refOrigin = originOf(req.headers.referer || '');
  if (refOrigin && !list.some((e) => matches(e, refOrigin))) {
    console.log('[lzx-oauth] login blocked referer ' + JSON.stringify({ refOrigin }));
    return res.status(403).send('origin not allowed');
  }
  let site = '';
  if (want) {
    if (!list.some((e) => matches(e, want))) {
      console.log('[lzx-oauth] login blocked origin ' + JSON.stringify({ want }));
      return res.status(403).send('origin not allowed');
    }
    site = want;
  } else {
    site = refOrigin || list.filter((e) => e.indexOf('*') < 0)[0] || list[0];
  }

  const base = (process.env.OAUTH_BASE || `https://${req.headers.host || ''}`).replace(/\/+$/, '');
  const state = randomUUID();
  const redirectUri = base + '/api/callback';
  const loc = `${GH}/login/oauth/authorize`
    + `?client_id=${encodeURIComponent(cid)}`
    + '&scope=public_repo'
    + `&state=${state}`
    + `&redirect_uri=${encodeURIComponent(redirectUri)}`;

  console.log('[lzx-oauth] login ' + JSON.stringify({ site, base, origins: list.length }));

  res.setHeader('Set-Cookie', [
    cookie('lzx_state', state, 600),
    cookie('lzx_site', encodeURIComponent(site), 600),
  ]);
  res.statusCode = 302;
  res.setHeader('Location', loc);
  res.end();
};