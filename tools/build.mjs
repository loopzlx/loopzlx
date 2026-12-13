// 统一版本号 + 生成 Service Worker 预缓存清单。
// 用法: node tools/build.mjs        （版本号只在 version.json 里改一处）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const VERSION = CFG.version;
const SITE = String(CFG.siteUrl || 'https://example.com/').replace(/\/?$/, '/');   // 域名只在 version.json 里改一处
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
let changed = [];

function patch(file, fn) {
  const before = rd(file), after = fn(before);
  if (before !== after) { wr(file, after); changed.push(file); }
}

/* 1) 所有 ?v=x.y.z 统一成 version.json 的版本（load.html + 各 loader） */
patch('load.html', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/osu.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/gamehub.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/tools.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/celeste.js', (s) => s.replace(/var VER = '\?v=[0-9.]+'/, "var VER = '?v=" + VERSION + "'"));
patch('html/home/home.html', (s) => s.replace(/KERNEL_V[0-9.]+_OS/, 'KERNEL_V' + VERSION + '_OS'));
patch('package.json', (s) => s.replace(/("version":\s*")[0-9.]+(")/, '$1' + VERSION + '$2'));

/* 1b) SEO / 分享：域名、成就数量与代码保持一致；robots.txt + sitemap.xml 由域名生成 */
const achCount = (rd('js/app/achievements.js').match(/\bid:\s*'/g) || []).length;
for (const f of ['index.html', 'load.html']) {
  patch(f, (s) => s
    .replace(/(<meta property="og:url" content=")[^"]*(")/, '$1' + SITE + '$2')
    .replace(/(<link rel="canonical" href=")[^"]*(")/, '$1' + SITE + '$2')
    .replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*(")/g, '$1' + SITE + 'assets/og.png$2')
    .replace(/\d+ 项成就/g, achCount + ' 项成就'));
}
/* Celeste Wiki（单文件，页内自带中 / 英切换）：canonical / og 跟着域名走 */
patch('html/wiki/wiki.html', (s) => s
  .replace(/(<meta property="og:url" content=")[^"]*(")/, '$1' + SITE + 'html/wiki/wiki.html$2')
  .replace(/(<link rel="canonical" href=")[^"]*(")/, '$1' + SITE + 'html/wiki/wiki.html$2')
  .replace(/(<link rel="alternate" hreflang="zh-CN" href=")[^"]*(")/, '$1' + SITE + 'html/wiki/wiki.html$2')
  .replace(/(<link rel="alternate" hreflang="x-default" href=")[^"]*(")/, '$1' + SITE + 'html/wiki/wiki.html$2')
  .replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*(")/g, '$1' + SITE + 'assets/og-wiki.png$2'));
function writeIfChanged(file, text) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) { fs.writeFileSync(p, text); changed.push(file); }
}
writeIfChanged('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + 'sitemap.xml\n');
writeIfChanged('sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <url><loc>' + SITE + '</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n' +
  '  <url><loc>' + SITE + 'blog/</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>\n' +
  '  <url><loc>' + SITE + 'html/wiki/wiki.html</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>\n' +
  '</urlset>\n');

/* 1c) 博客配置里的域名跟随 siteUrl（后台生成链接、OAuth/阅读量来源校验） */
patch('blog/data/config.json', (s) => {
  const c = JSON.parse(s), o = new URL(SITE).origin;
  c.site = SITE;
  if (c.comments && c.comments.oauth) c.comments.oauth.origin = o;
  if (c.views) c.views.origin = o;
  return JSON.stringify(c, null, 2) + '\n';
});

/* 2) 预缓存清单：全站静态文件（不含测试 / 工具 / 文档 / 构建产物） */
const skipDir = new Set(['content', 'node_modules', 'tests', 'tools', '.git', '.github']);
const skipFile = new Set(['404.html', 'sw.js', 'version.json', 'robots.txt', 'sitemap.xml', 'package.json', 'package-lock.json', 'README.md', 'FIXES.txt', 'CHANGELOG.txt', '.gitignore', 'oauth-worker.js']);
/* 预缓存只放"首屏与小体积"文件：大件（wiki 正文、音频编解码器、osu 模式大图、分享图）
   留给运行时缓存，第一次用到才下载，SW 安装时不再一次拉 4MB。 */
const LAZY_MIN = 100 * 1024;
const KEEP_BIG = [/^\.\/css\//, /^\.\/data\//];
const core = ['./'], lazy = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (dir === ROOT && skipDir.has(f.name)) continue;
    if (dir === path.join(ROOT, 'blog') && (f.name === 'p' || f.name === 'og')) continue;   // 分享页与分享图只给爬虫，不预缓存
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (!skipFile.has(f.name) && !f.name.endsWith('.md')) {
      const rel = './' + path.relative(ROOT, p).split(path.sep).join('/');
      const big = fs.statSync(p).size > LAZY_MIN && !KEEP_BIG.some((rx) => rx.test(rel));
      (big ? lazy : core).push(rel);
    }
  }
})(ROOT);

/* 首屏只用「最近三条更新」：把完整 changelog 从首屏请求里摘出去，
   否则每次访问都要拉一份 30KB+ 的 version.json。完整版仍留在 version.json，给 /changelog 页用。 */
const latest = {
  version: VERSION,
  items: (CFG.changelog || []).slice(0, 3).map((c) => ({ version: c.version, date: c.date, note: c.note, noteEn: c.noteEn || c.note })),
};
const latestStr = JSON.stringify(latest, null, 2) + '\n';
const latestRel = 'data/latest.json';
if (!fs.existsSync(path.join(ROOT, latestRel)) || rd(latestRel) !== latestStr) {
  wr(latestRel, latestStr);
  changed.push(latestRel);
}

const sw = rd('tools/sw.template.js')
  .replace('__CACHE__', 'lzx-v' + VERSION)
  .replace('__CORE__', JSON.stringify(core, null, 2));
if (!fs.existsSync(path.join(ROOT, 'sw.js')) || rd('sw.js') !== sw) { wr('sw.js', sw); changed.push('sw.js'); }

const kb = (list) => Math.round(list.reduce((n, rel) => n + fs.statSync(path.join(ROOT, rel)).size, 0) / 1024);
console.log('version', VERSION, '| precache', core.length, 'files /', kb(core) + 'KB', '| lazy', lazy.length, 'files /', kb(lazy) + 'KB | updated:', changed.join(', ') || '(none)');
