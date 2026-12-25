/* /api/callback —— GitHub 回跳：核对 state、用 code 换 token、把 token postMessage 给白名单里的那个域名。
 * token 只出现在这次响应里，不写日志、不落库；页面带 no-store 与 no-referrer。
 * 任何失败都会 postMessage 一个 { type, token:'', error } 回去，前端据此显示中文原因。
 *
 * 安全：
 *   - state 必须与 HttpOnly cookie 一致（CSRF 防护），失败返回 400 并通知 opener 错误。
 *   - 目标域名只从白名单里取，通配只匹配单层子域；不会把 token 发给未知来源。
 *   - 浏览器带 Referer 时也只允许白名单来源（GitHub 回跳通常不带 Referer）。
 *   - 单实例内存限流（每 IP 每分钟 30 次），避免反复用 code 刷换 token 接口。
 */
const GH = 'https://github.com';

const RATE = { max: 30, winMs: 60 * 1000, hits: new Map() };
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

const escR = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
// 白名单条目支持通配：https://*.vercel.app 匹配单层子域（预览域名都是单层 label）
const matches = (entry, site) => {
  if (entry === site) return true;
  if (entry.indexOf('*') < 0) return false;
  try { return new RegExp('^' + escR(entry).replace(/\*/g, '[^.]+') + '$').test(site); } catch (e) { return false; }
};
const originOf = (s) => { try { return new URL(s).origin; } catch (e) { return ''; } };

const readCookie = (req, name) => {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? m[1] : '';
};

const enc = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const safe = (s) => String(s || '').replace(/[<>&"]/g, '');

module.exports = async (req, res) => {
  const u = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const clear = [
    'lzx_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0',
    'lzx_site=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0',
  ];

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const fail = (status, error) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', clear);
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
    const list = allowed();
    const target = list.filter((e) => e.indexOf('*') < 0)[0] || list[0] || '';
    const msg = { type: 'lzx-blog-oauth', token: '', error };
    res.status(status).send(`<!doctype html><meta charset="utf-8"><title>登录未完成</title>
<body style="font:14px/1.6 system-ui,sans-serif;padding:24px;background:#0d1117;color:#c9d1d9">
登录未完成：${safe(error)}
<script>
  try { if (window.opener && ${enc(target)}) window.opener.postMessage(${enc(msg)}, ${enc(target)}); } catch (e) {}
  setTimeout(function () { try { window.close(); } catch (e) {} }, 600);
</script>`);
  };

  if (req.method && req.method !== 'GET') return fail(405, 'method');
  if (limited(clientIp(req))) { res.setHeader('Retry-After', '60'); return fail(429, 'rate'); }

  const list = allowed();
  const refOrigin = originOf(req.headers.referer || '');
  if (refOrigin && !list.some((e) => matches(e, refOrigin))) return fail(403, 'origin');

  const site = decodeURIComponent(readCookie(req, 'lzx_site') || '');
  const target = site && list.some((e) => matches(e, site))
    ? site
    : (list.filter((e) => e.indexOf('*') < 0)[0] || list[0] || '');

  const stateCookie = readCookie(req, 'lzx_state');
  const stateParam = u.searchParams.get('state') || '';
  const stateOk = !!(stateCookie && stateParam && stateCookie === stateParam);
  const code = u.searchParams.get('code') || '';

  if (!stateOk) return fail(400, 'state');

  let token = '', error = '';
  if (u.searchParams.get('error')) {
    error = safe(u.searchParams.get('error')).slice(0, 80);
  } else if (!code) {
    error = 'no_code';
  } else {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(`${GH}/login/oauth/access_token`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: (process.env.OAUTH_BASE || `https://${req.headers.host}`).replace(/\/+$/, '') + '/api/callback',
        }),
      });
      const j = await r.json().catch(() => ({}));
      token = j.access_token || '';
      error = j.error || (token ? '' : 'no_token');
      if (error && j.error_description) error += ':' + String(j.error_description).slice(0, 80);
    } catch (e) {
      error = e && e.name === 'AbortError' ? 'github_timeout' : 'github_network';
    } finally {
      clearTimeout(timer);
    }
  }

  // 只打「结果」，不打 token 本身；用来在 Vercel Runtime Logs 里定位失败环节
  console.log('[lzx-oauth] callback ' + JSON.stringify({
    stateOk, hadCookie: !!stateCookie, site: target, code: !!code,
    token: token ? 'yes' : 'no', error: error || '', origins: list.length,
  }));

  const msg = { type: 'lzx-blog-oauth', token: token ? String(token) : '', error: error ? String(error) : '' };
  const html = `<!doctype html><meta charset="utf-8"><title>登录完成</title>
<body style="font:14px/1.6 system-ui,sans-serif;padding:24px;background:#0d1117;color:#c9d1d9">
${token ? '登录成功，窗口即将关闭…' : '登录未完成：' + safe(error)}
<script>
  try { if (window.opener && ${enc(target)}) window.opener.postMessage(${enc(msg)}, ${enc(target)}); } catch (e) {}
  setTimeout(function () { try { window.close(); } catch (e) {} }, 400);
</script>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Set-Cookie', clear);
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
  res.status(200).send(html);
};