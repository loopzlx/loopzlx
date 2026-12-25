// 分享图：blog/og/<slug>.png（文章）+ assets/og/<slug>.png（站内页面），1200×630。
// 用 Playwright 渲染，缺少时跳过（不影响构建）。
// 用法：node tools/build-og.mjs         只生成缺失/过期的图
//      node tools/build-og.mjs --all    全部重做
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'blog/og');
const all = process.argv.includes('--all');
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, 'blog/data/posts.json'), 'utf8')).posts.filter((p) => !p.draft);
const SITE = String(JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).siteUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
fs.mkdirSync(OUT, { recursive: true });

/* 站内页面也各来一张：和文章同一套白底瑞士风，省得分享出去只有一行字 */
const PAGE_OUT = path.join(ROOT, 'assets/og');
fs.mkdirSync(PAGE_OUT, { recursive: true });
const PAGES = [
  ['changelog', 'LOG', 'Changelog', 'Every release, newest first', 'html/changelog/changelog.html'],
  ['about', 'ABOUT', 'About', 'Who builds this, and how', 'html/about/about.html'],
  ['licenses', 'LICENSES', 'Licenses', 'Fonts, icons and third-party code', 'html/licenses/licenses.html'],
  ['toolkit', 'TOOLS', 'Toolkit', 'JWT, JSON, YAML, hashes', 'html/tools/toolkit.html'],
  ['ascii', 'TOOLS', 'ASCII', 'Images to ASCII, GIF, HTML', 'html/tools/ascii.html'],
  ['media', 'TOOLS', 'Media', 'Convert, extract, transcode', 'html/tools/media.html'],
  ['songid', 'TOOLS', 'Song ID', 'Identify what is playing', 'html/tools/songid.html'],
  ['speed', 'TOOLS', 'Speed Test', 'Down, up and ping', 'html/tools/speed.html'],
  ['unicode', 'TOOLS', 'Unicode', 'Code points, names, encodings', 'html/tools/unicode.html'],
  ['keymon', 'TOOLS', 'Key Monitor', 'Hold any key, see how long it lasts', 'html/tools/keymon.html'],
  ['desk', 'TOOLS', 'Desk Tools', 'Everyday small utilities', 'html/tools/desk.html'],
  ['lan-share', 'TOOLS', 'LAN Share', 'Browser-to-browser file transfer', 'html/tools/lan-share.html'],
  ['vpn', 'TOOLS', 'VPN Nodes', 'Subscription parser', 'html/tools/vpn-node-manager.html'],
];
/* 8 个作品详情页各来一张：标题用英文项目名，副题用 kicker + 一句简介 */
const projSrc = fs.readFileSync(path.join(ROOT, 'js/pages/projects-data.js'), 'utf8');
const projCtx = { window: {} };
vm.runInNewContext(projSrc, projCtx);
const PROJECTS = projCtx.window.LZX_PROJECTS || [];
const projTodo = PROJECTS.filter((p) => {
  const slug = 'project-' + p.id;
  const f = path.join(PAGE_OUT, slug + '.png'), h = path.join(PAGE_OUT, '.' + slug + '.hash');
  const sig = [p.title.en, p.kicker.en, p.tagline.en, p.num].join('|');
  return all || !fs.existsSync(f) || !fs.existsSync(h) || fs.readFileSync(h, 'utf8') !== sig;
});
const pageTodo = PAGES.filter(([slug, , title, sub]) => {
  const f = path.join(PAGE_OUT, slug + '.png'), h = path.join(PAGE_OUT, '.' + slug + '.hash');
  const sig = [title, sub].join('|');
  return all || !fs.existsSync(f) || !fs.existsSync(h) || fs.readFileSync(h, 'utf8') !== sig;
});

const todo = posts.filter((p) => {
  const f = path.join(OUT, p.slug + '.png'), h = path.join(OUT, '.' + p.slug + '.hash');
  const sig = [p.title, p.category, p.date].join('|');
  return all || !fs.existsSync(f) || !fs.existsSync(h) || fs.readFileSync(h, 'utf8') !== sig;
});
/* 清理已删除文章的图 */
for (const f of fs.readdirSync(OUT)) {
  const m = f.match(/^\.?(.+?)(\.png|\.hash)$/);
  if (m && !posts.some((p) => p.slug === m[1])) fs.unlinkSync(path.join(OUT, f));
}
if (!todo.length && !pageTodo.length && !projTodo.length) { console.log('✓ 分享图已是最新'); process.exit(0); }

if (!pageTodo.length && todo.length) {
  /* 只差文章：下面统一处理 */
}

let chromium;
try { chromium = (await import('node:module')).createRequire(import.meta.url)('playwright').chromium; } catch { console.log('· 未安装 playwright，跳过分享图（npm i -D playwright）'); process.exit(0); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
const pg = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const p of todo) {
  const size = p.title.length > 28 ? 56 : p.title.length > 16 ? 68 : 84;
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#fff;color:#0a0a0a;font-family:Inter,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;padding:64px 72px;display:flex;flex-direction:column;border-top:18px solid #e30613}
    .top{display:flex;justify-content:space-between;font-size:26px;letter-spacing:.2em;font-weight:700}.top span:last-child{color:#666;font-weight:500;letter-spacing:.04em}
    h1{margin-top:auto;font-size:${size}px;line-height:1.14;font-weight:800;letter-spacing:-.02em;max-width:1000px}
    .meta{margin-top:30px;padding-top:24px;border-top:3px solid #0a0a0a;display:flex;gap:28px;font-size:26px;color:#444}.meta b{color:#e30613}
  </style><div class="top"><span>LOOPZLX<b style="color:#e30613">/</b>BLOG</span><span>${esc(SITE)}</span></div>
  <h1>${esc(p.title)}</h1><div class="meta"><b>${esc(p.category)}</b><span>${esc(p.date)}</span><span>${esc(p.tags.slice(0, 3).map((x) => '#' + x).join('  '))}</span></div>`);
  await pg.screenshot({ path: path.join(OUT, p.slug + '.png') });
  fs.writeFileSync(path.join(OUT, '.' + p.slug + '.hash'), [p.title, p.category, p.date].join('|'));
  console.log('  og →', p.slug);
}
for (const [slug, section, title, sub, pagePath] of pageTodo) {
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#fff;color:#0a0a0a;font-family:Inter,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;padding:64px 72px;display:flex;flex-direction:column}
    .top{display:flex;justify-content:space-between;font-size:26px;letter-spacing:.2em;font-weight:700}
    .top span:last-child{color:#666;font-weight:500;letter-spacing:.04em}
    h1{margin-top:auto;font-size:96px;line-height:1.05;font-weight:800;letter-spacing:-.03em}
    p{margin-top:18px;font-size:32px;color:#444}
    .meta{margin-top:34px;padding-top:24px;border-top:3px solid #0a0a0a;display:flex;gap:28px;font-size:24px;color:#666;font-family:ui-monospace,Menlo,Consolas,monospace}
    .meta b{color:#e30613;font-weight:700}
  </style><div class="top"><span>LOOPZLX<b style="color:#e30613">/</b>${esc(section)}</span><span>${esc(SITE)}</span></div>
  <h1>${esc(title)}</h1><p>${esc(sub)}</p>
  <div class="meta"><b>/</b><span>${esc(pagePath)}</span></div>`);
  await pg.screenshot({ path: path.join(PAGE_OUT, slug + '.png') });
  fs.writeFileSync(path.join(PAGE_OUT, '.' + slug + '.hash'), [title, sub].join('|'));
  console.log('  og →', 'assets/og/' + slug + '.png');
}

for (const p of projTodo) {
  const slug = 'project-' + p.id;
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#fcfcfc;color:#0a0a0a;font-family:Inter,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;padding:60px 72px 54px;display:flex;flex-direction:column;position:relative;overflow:hidden}
    .top{display:flex;justify-content:space-between;font-size:24px;letter-spacing:.2em;font-weight:700}
    .top span:last-child{color:#666;font-weight:500;letter-spacing:.04em}
    .num{position:absolute;right:56px;top:104px;font-size:190px;line-height:1;font-weight:900;letter-spacing:-.07em;color:#e9e9e9}
    .kicker{margin-top:auto;font-size:24px;letter-spacing:.22em;font-weight:700;color:#e30613}
    h1{margin-top:14px;font-size:84px;line-height:1.02;font-weight:800;letter-spacing:-.035em;max-width:900px;position:relative}
    p{margin-top:22px;font-size:28px;line-height:1.4;color:#444;max-width:880px}
    .meta{margin-top:34px;padding-top:22px;border-top:3px solid #0a0a0a;display:flex;justify-content:space-between;gap:24px;font-size:22px;color:#555;font-family:ui-monospace,Menlo,Consolas,monospace}
    .meta b{color:#0a0a0a;font-weight:700}
  </style><div class="top"><span>LOOPZLX<b style="color:#e30613">/</b>PROJECTS</span><span>${esc(SITE)}</span></div>
  <div class="num">${esc(p.num)}</div>
  <div class="kicker">${esc(p.kicker.en)}</div>
  <h1>${esc(p.title.en)}</h1>
  <p>${esc(p.tagline.en)}</p>
  <div class="meta"><b>${esc(p.status.en)}</b><span>${esc(p.year)}</span><span>${esc((p.stack || []).slice(0, 3).join('  ·  '))}</span></div>`);
  await pg.screenshot({ path: path.join(PAGE_OUT, slug + '.png') });
  fs.writeFileSync(path.join(PAGE_OUT, '.' + slug + '.hash'), [p.title.en, p.kicker.en, p.tagline.en, p.num].join('|'));
  console.log('  og →', 'assets/og/' + slug + '.png');
}

await browser.close();
console.log(`✓ 生成 ${todo.length} 张文章图 + ${pageTodo.length} 张页面图 + ${projTodo.length} 张项目图`);
