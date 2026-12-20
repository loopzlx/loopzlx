// 作品详情静态页：为 8 个项目各生成 html/projects/project-<id>.html
// 目的：每个项目有自己可被爬虫直接读到的 canonical / OG / Twitter / JSON-LD，
// 分享卡片和搜索结果不再全是同一个 project.html?id= 壳。
// 数据源仍是 js/pages/projects-data.js；改项目只改那一处，构建时自动派生。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const SITE = String(CFG.siteUrl || 'https://example.com/').replace(/\/?$/, '/');

function loadProjects() {
  const src = fs.readFileSync(path.join(ROOT, 'js/pages/projects-data.js'), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx);
  return ctx.window.LZX_PROJECTS || (ctx.window.LZXProject && ctx.window.LZXProject.all ? ctx.window.LZXProject.all() : []);
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = loadProjects();
if (!P.length) { console.error('✗ projects-data.js 里没有项目'); process.exit(1); }

const tpl = fs.readFileSync(path.join(ROOT, 'html/projects/project.html'), 'utf8');
const OUT = path.join(ROOT, 'html/projects');
const manifest = [];
let wrote = 0;

for (const p of P) {
  const rel = 'html/projects/project-' + p.id + '.html';
  const url = SITE + rel;
  const title = p.title.en + ' · Projects · LOOPZLX';
  const desc = p.tagline.en;
  const img = SITE + 'assets/og/project-' + p.id + '.png';
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: p.title.en,
    alternateName: p.title.zh,
    headline: p.title.en,
    description: desc,
    url,
    mainEntityOfPage: url,
    image: img,
    inLanguage: ['en', 'zh-CN'],
    genre: p.kicker.en,
    keywords: (p.stack || []).join(', '),
    author: { '@type': 'Person', name: 'LOOPZLX', url: SITE.replace(/\/$/, '') },
    isPartOf: { '@type': 'WebSite', name: 'LOOPZLX', url: SITE.replace(/\/$/, '') },
  };
  const tags = [
    '<link rel="canonical" href="' + url + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="LOOPZLX">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:image" content="' + img + '">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(title) + '">',
    '<meta name="twitter:description" content="' + esc(desc) + '">',
    '<meta name="twitter:image" content="' + img + '">',
    '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '<\/script>',
  ].join('\n');
  let s = tpl;
  s = s.replace(/\n?[ \t]*<title>[^<]*<\/title>/, '\n<title>' + esc(title) + '</title>');
  s = s.replace(/\n?[ \t]*<meta name="description" content="[^"]*">/, '\n<meta name="description" content="' + esc(desc) + '">\n' + tags);
  s = s.replace(/<body data-page="project">/, '<body data-page="project" data-pid="' + esc(p.id) + '">');
  const file = path.join(OUT, 'project-' + p.id + '.html');
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== s) { fs.writeFileSync(file, s); wrote++; }
  manifest.push({ id: p.id, path: rel });
}
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
const mpath = path.join(ROOT, 'data/projects-pages.json');
const mtext = JSON.stringify(manifest, null, 2) + '\n';
if (!fs.existsSync(mpath) || fs.readFileSync(mpath, 'utf8') !== mtext) fs.writeFileSync(mpath, mtext);
/* 清掉已经不存在项目的旧页面 */
const ids = new Set(P.map((p) => p.id));
for (const f of fs.readdirSync(OUT)) {
  const m = /^project-(.+)\.html$/.exec(f);
  if (m && !ids.has(m[1])) fs.unlinkSync(path.join(OUT, f));
}
console.log('✓ project pages', P.length, wrote ? '· wrote ' + wrote : '· up to date');
