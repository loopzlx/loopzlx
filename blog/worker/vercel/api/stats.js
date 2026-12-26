/* /api/stats —— 站点访问量计数（无 Cookie：只用「日期 + 粗略网段」做去重，不落原始 IP）
 * 存储用 Vercel KV（免费额度够个人站）；没配 KV 时返回 501，前端会自动回落到本地模拟，不会白屏。
 * 部署：cd blog/worker/vercel && vercel --prod，并在 Vercel 项目里加 KV 集成（自动注入 KV_REST_API_URL / KV_REST_API_TOKEN）。
 */
const KEY_PV = 'lzx:stats:pv';
const KEY_UV = 'lzx:stats:uv:seen';

async function kv(cmd) {
    const url = process.env.KV_REST_API_URL, token = process.env.KV_REST_API_TOKEN;
    if (!url || !token) return null;
    const r = await fetch(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(cmd)
    });
    if (!r.ok) return null;
    return (await r.json()).result;
}

/* 无 Cookie 去重：日 + 网段（IPv4 前 3 段 / IPv6 前 4 组）哈希，不含完整 IP */
function visitorHash(req) {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || '0.0.0.0';
    const coarse = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip.split('.').slice(0, 3).join('.');
    const day = new Date().toISOString().slice(0, 10);
    let h = 0;
    const s = coarse + '|' + day + '|' + (req.headers['user-agent'] || '').slice(0, 80);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return 'v' + h.toString(36) + ':' + day;
}

export default async function handler(req, res) {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'content-type');
    if (req.method === 'OPTIONS') return res.status(204).end();

    const pv = await kv(['INCR', KEY_PV]);
    if (pv === null) return res.status(501).json({ error: 'kv-not-configured' });

    /* 同一访客同一天只记一次 UV：SADD 返回 1 才算新增 */
    const added = await kv(['SADD', KEY_UV, visitorHash(req)]);
    const uv = (await kv(['SCARD', KEY_UV])) || 0;
    return res.status(200).json({ pv: Number(pv) || 0, uv: Number(uv) || 0, counted: added === 1 });
}
