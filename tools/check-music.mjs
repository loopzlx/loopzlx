// 歌单巡检：对 js/app/ui/audio-player.js 里的每个 http(s) 音源发 HEAD（失败再试 Range GET），列出失效项；有失效则退出 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'js/app/ui/audio-player.js'), 'utf8');
const urls = [...new Set([...src.matchAll(/src:\s*"(https?:[^"]+)"/g)].map((m) => m[1]))];
const bad = [];
let i = 0;
async function ok(u) {
  for (const o of [{ method: 'HEAD' }, { method: 'GET', headers: { Range: 'bytes=0-1' } }]) {
    try { const r = await fetch(u, { ...o, redirect: 'follow', signal: AbortSignal.timeout(15000) }); if (r.ok || r.status === 206) return true; } catch {}
  }
  return false;
}
await Promise.all(Array.from({ length: 6 }, async () => { while (i < urls.length) { const u = urls[i++]; if (!(await ok(u))) bad.push(u); } }));
console.log(`检查 ${urls.length} 个音源，失效 ${bad.length} 个`);
bad.forEach((u) => console.log('  ✗ ' + u));
process.exit(bad.length ? 1 : 0);
