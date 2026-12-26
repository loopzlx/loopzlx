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

/* 1) 所有 ?v=x.y.z 统一成 version.json 的版本（load.html / index.html + 各 loader） */
patch('load.html', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('index.html', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/app/boot-load.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/osu.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/gamehub.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/tools.js', (s) => s.replace(/\?v=[0-9.]+/g, '?v=' + VERSION));
patch('js/loaders/celeste.js', (s) => s.replace(/var VER = '\?v=[0-9.]+'/, "var VER = '?v=" + VERSION + "'"));
patch('html/home/home.html', (s) => s.replace(/KERNEL_V[0-9.]+_OS/, 'KERNEL_V' + VERSION + '_OS'));
patch('package.json', (s) => s.replace(/("version":\s*")[0-9.]+(")/, '$1' + VERSION + '$2'));

/* 1b) SEO / 分享：域名、成就数量与代码保持一致；robots.txt + sitemap.xml 由域名生成 */
const achCount = (rd('js/app/ui/achievements.js').match(/\bid:\s*'/g) || []).length;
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
/* 1b-2) 子页面 SEO：canonical 与 og/twitter 全部由构建写入（分享图见 tools/build-og.mjs）
   已有同名标签先剥掉再插一份，避免手工改过的页面出现两条 */
const SEO_PAGES = [
  ['blog/index.html', 'blog/', 'blog'],
  ['html/changelog/changelog.html', 'html/changelog/changelog.html', 'changelog'],
  ['html/about/about.html', 'html/about/about.html', 'about'],
  ['html/licenses/licenses.html', 'html/licenses/licenses.html', 'licenses'],
  ['html/tools/toolkit.html', 'html/tools/toolkit.html', 'toolkit'],
  ['html/tools/ascii.html', 'html/tools/ascii.html', 'ascii'],
  ['html/tools/media.html', 'html/tools/media.html', 'media'],
  ['html/tools/songid.html', 'html/tools/songid.html', 'songid'],
  ['html/tools/speed.html', 'html/tools/speed.html', 'speed'],
  ['html/tools/unicode.html', 'html/tools/unicode.html', 'unicode'],
  ['html/tools/keymon.html', 'html/tools/keymon.html', 'keymon'],
  ['html/tools/desk.html', 'html/tools/desk.html', 'desk'],
  ['html/tools/lan-share.html', 'html/tools/lan-share.html', 'lan-share'],
  ['html/tools/vpn-node-manager.html', 'html/tools/vpn-node-manager.html', 'vpn'],
];
function seoHead(s, absUrl, img) {
  const title = (s.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
  const desc = (s.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
  const img800 = SITE + img;
  const tags = [
    '<link rel="canonical" href="' + absUrl + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="LOOPZLX">',
    '<meta property="og:url" content="' + absUrl + '">',
    '<meta property="og:title" content="' + title + '">',
    desc ? '<meta property="og:description" content="' + desc + '">' : '',
    '<meta property="og:image" content="' + img800 + '">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + title + '">',
    desc ? '<meta name="twitter:description" content="' + desc + '">' : '',
    '<meta name="twitter:image" content="' + img800 + '">',
  ].filter(Boolean).join('\n    ');
  const stripped = s
    .replace(/\n?[ \t]*<link rel="canonical"[^>]*>/g, '')
    .replace(/\n?[ \t]*<meta property="og:[^>]*>/g, '')
    .replace(/\n?[ \t]*<meta name="twitter:[^>]*>/g, '');
  return stripped.replace('</head>', '    ' + tags + '\n</head>');
}
for (const [file, rel, slug] of SEO_PAGES) {
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  patch(file, (s) => seoHead(s, SITE + rel, 'assets/og/' + slug + '.png'));
}

/* 百科离线包清单：用户在「数据」面板里点一下，SW 就照这份清单把 wiki 抓进 lzx-wiki */
(function () {
  const dir = path.join(ROOT, 'html/wiki');
  const list = [];
  (function walkWiki(d) {
    for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walkWiki(p);
      else if (/\.(html|css|js)$/.test(f.name)) list.push('./' + path.relative(ROOT, p).split(path.sep).join('/'));
    }
  })(dir);
  const total = list.reduce((n, rel) => n + fs.statSync(path.join(ROOT, rel)).size, 0);
  writeIfChanged('data/precache-wiki.json', JSON.stringify({ generated: VERSION, files: list, bytes: total }, null, 0) + '\n');
})();

writeIfChanged('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + 'sitemap.xml\n');
/* 可被搜索引擎单独打开的页面（覆盖层/片段页不算：home.html、skeleton 之类）
   [路径, 变更频率, 权重] */
const PAGES = [
  ['', 'weekly', '1.0'],
  ['blog/', 'weekly', '0.7'],
  ['html/changelog/changelog.html', 'weekly', '0.6'],
  ['html/projects/projects.html', 'monthly', '0.6'],
  ['html/wiki/wiki.html', 'monthly', '0.6'],
  ['html/about/about.html', 'monthly', '0.5'],
  ['html/licenses/licenses.html', 'yearly', '0.3'],
  ['html/tools/toolkit.html', 'monthly', '0.5'],
  ['html/tools/ascii.html', 'monthly', '0.4'],
  ['html/tools/media.html', 'monthly', '0.4'],
  ['html/tools/songid.html', 'monthly', '0.4'],
  ['html/tools/speed.html', 'monthly', '0.4'],
  ['html/tools/unicode.html', 'monthly', '0.4'],
  ['html/tools/keymon.html', 'monthly', '0.4'],
  ['html/tools/desk.html', 'monthly', '0.3'],
  ['html/tools/lan-share.html', 'monthly', '0.3'],
  ['html/tools/vpn-node-manager.html', 'monthly', '0.3'],
];
/* 8 个作品详情静态页（由 tools/build-projects.mjs 生成清单） */
try {
  const pj = JSON.parse(fs.readFileSync('data/projects-pages.json', 'utf8'));
  for (const x of pj) PAGES.push([x.path, 'monthly', '0.5']);
} catch (e) { console.warn('· 读不到 data/projects-pages.json，sitemap 少作品详情页'); }
const today = new Date().toISOString().slice(0, 10);
/* 博客每篇文章都有静态全文页 blog/p/<slug>.html，单独进 sitemap，lastmod 用文章自己的更新日期 */
let postUrls = [];
try {
  const posts = JSON.parse(fs.readFileSync('blog/data/posts.json', 'utf8')).posts || [];
  postUrls = posts.filter((x) => !x.draft)
    .map((x) => ['blog/p/' + x.slug + '.html', x.updated || x.date || today, '0.6']);
} catch (e) { console.warn('· 读不到 blog/data/posts.json，sitemap 只收录固定页'); }
writeIfChanged('sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  PAGES.map(([p, f, w]) => '  <url><loc>' + SITE + p + '</loc><lastmod>' + today +
    '</lastmod><changefreq>' + f + '</changefreq><priority>' + w + '</priority></url>\n').join('') +
  postUrls.map(([p, d, w]) => '  <url><loc>' + SITE + p + '</loc><lastmod>' + d +
    '</lastmod><changefreq>monthly</changefreq><priority>' + w + '</priority></url>\n').join('') +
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
const skipFile = new Set(['404.html', 'sw.js', 'version.json', 'version-archive.json', 'robots.txt', 'sitemap.xml', 'package.json', 'package-lock.json', 'README.md', 'FIXES.txt', '.gitignore', '.nojekyll', 'oauth-worker.js']);
/* 预缓存只放"首屏与小体积"文件：大件（wiki 正文、音频编解码器、osu 模式大图、分享图）
   留给运行时缓存，第一次用到才下载，SW 安装时不再一次拉 4MB。 */
/* 这些已经是 js/bundles/*.js 的内容，运行时不单独请求，不用进预缓存 */
const BUNDLED = /^\.\/js\/(app\/(ui\/)?(achievements|effects|site-nav|oauth|savecode|audio-player|main|cmdk)|loaders\/(osu|gamehub|celeste|tools|blog))\.js$/;
const LAZY_MIN = 100 * 1024;
const KEEP_BIG = [/^\.\/css\//, /^\.\/data\//];
/* 不进预缓存：分享图（只给爬虫看）、用户上传的原件（按需加载）、构建脚本用的清单 */
/* 照片墙：整墙 22 张（约 1MB）只在打开照片墙时才需要，改成运行时按需缓存 */
/* 预缓存只留「首屏 + 常用外壳」：游戏/工具/百科/博客正文这些打开才用的资源交给 SW 运行时缓存（代码是网络优先 + 回写缓存，断网照样能用） */
const SKIP_REL = /^\.\/(assets\/og\/|assets\/uploads\/|img\/(photos|osu|projects)\/|js\/(vendor|osu|celeste|gamehub|blog|tools|pages)\/|css\/(osu\.css|tools\/|wiki|gamehub)|html\/(tools|gamehub|wiki)\/|data\/projects-pages\.json$)/;
/* 字体：核心界面字体进预缓存；Type & CSS 工具专用的那几套只在打开工具时按需缓存 */
const FONT_REL = /^\.\/assets\/fonts\//;
const CORE_FONT = /(inter-var|orbitron-var|space-grotesk-var|share-tech-mono|jetbrains-mono-\d+)\.woff2$/;
const core = ['./'], lazy = [], allRel = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (dir === ROOT && skipDir.has(f.name)) continue;
    if (dir === path.join(ROOT, 'blog') && (f.name === 'p' || f.name === 'og')) continue;   // 分享页与分享图只给爬虫，不预缓存
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (!skipFile.has(f.name) && !f.name.endsWith('.md')) {
      const rel = './' + path.relative(ROOT, p).split(path.sep).join('/');
      allRel.push(rel);   // 完整清单：console 的「预加载」用它，和是否预缓存无关
      if (BUNDLED.test(rel) || SKIP_REL.test(rel)) continue;
      const big = (fs.statSync(p).size > LAZY_MIN && !KEEP_BIG.some((rx) => rx.test(rel)))
        || (FONT_REL.test(rel) && !CORE_FONT.test(rel));
      (big ? lazy : core).push(rel);
    }
  }
})(ROOT);

/* 首屏只用「最近三条更新」：把完整 changelog 从首屏请求里摘出去，
   否则每次访问都要拉一份 30KB+ 的 version.json。完整版仍留在 version.json，给 /changelog 页用。 */
const latest = {
  version: VERSION,
  /* internal:true 的纯维护条目（SW/缓存/构建等）只进完整 changelog，不上首页 */
  items: (CFG.changelog || []).filter((c) => !c.internal).slice(0, 3).map((c) => ({ version: c.version, date: c.date, note: c.note, noteEn: c.noteEn || c.note })),
};
const latestStr = JSON.stringify(latest, null, 2) + '\n';
const latestRel = 'data/latest.json';
if (!fs.existsSync(path.join(ROOT, latestRel)) || rd(latestRel) !== latestStr) {
  wr(latestRel, latestStr);
  changed.push(latestRel);
}

/* 首页 Recently：从博客索引、照片清单、最新更新各取一条，构建期合成一个小 JSON（首页不用拉整份 posts.json） */
const recent = { post: null, photo: null, update: latest.items[0] || null };
try {
  const pj = JSON.parse(rd('blog/data/posts.json'));
  const post = (pj.posts || []).filter((p) => !p.draft).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  if (post) recent.post = { slug: post.slug, title: post.title, date: post.date, minutes: post.minutes, category: post.category };
} catch (e) {}
const photoHits = [...rd('js/pages/photos.js').matchAll(/\['(p\d+)',\s*\d+,\s*\d+,\s*'([^']+)',\s*'([^']+)'/g)];
if (photoHits.length) {
  const m = photoHits[photoHits.length - 1];
  recent.photo = { id: m[1], zh: m[2], en: m[3] };
}
const recentRel = 'data/recent.json';
const recentStr = JSON.stringify(recent, null, 2) + '\n';
if (!fs.existsSync(path.join(ROOT, recentRel)) || rd(recentRel) !== recentStr) {
  wr(recentRel, recentStr);
  changed.push(recentRel);
}

/* 预加载分组清单：控制台「预加载」按模块拉取对应文件，组别与 js/app/preload.js 的 MODULES 一致 */
const PRELOAD_GROUPS = {
  osu: [/^\.\/html\/osu\//, /^\.\/css\/osu\.css$/, /^\.\/js\/osu\//, /^\.\/js\/mobile-landscape\.js$/, /^\.\/img\/osu\//, /^\.\/js\/vendor\/jszip\.min\.js$/],
  gamehub: [/^\.\/html\/gamehub\//, /^\.\/css\/gamehub(?:-lab)?\.css$/, /^\.\/js\/gamehub\//],
  celeste: [/^\.\/html\/celeste\//, /^\.\/css\/celeste\.css$/, /^\.\/js\/celeste\//],
  tools: [/^\.\/html\/tools\//, /^\.\/css\/tools\//, /^\.\/css\/tools\.css$/, /^\.\/js\/tools\//, /^\.\/js\/vendor\/(?:jszip|lame)\.min\.js$/],
  glyph: [/^\.\/html\/glyph\//],
  photos: [/^\.\/html\/photos\//, /^\.\/css\/photos\.css$/, /^\.\/js\/photos\.js$/, /^\.\/img\/photos\//],
  blog: [/^\.\/blog\//, /^\.\/css\/blog\.css$/, /^\.\/js\/blog\//, /^\.\/js\/vendor\/(?:marked|purify|highlight)\.min\.js$/],
  wiki: [/^\.\/html\/wiki\//],
  about: [/^\.\/html\/about\//, /^\.\/css\/about\.css$/, /^\.\/js\/about\//],
};
const preload = { generated: VERSION, modules: {} };
const allPreloadFiles = allRel;
for (const [id, rxs] of Object.entries(PRELOAD_GROUPS)) {
  const seen = new Set(), files = [];
  let bytes = 0;
  for (const rel of allPreloadFiles) {
    if (seen.has(rel) || !rxs.some((rx) => rx.test(rel))) continue;
    seen.add(rel);
    files.push(rel.replace(/^\.\//, ''));
    try { bytes += fs.statSync(path.join(ROOT, rel)).size; } catch (e) {}
  }
  preload.modules[id] = { files, bytes };
}
writeIfChanged('data/preload.json', JSON.stringify(preload, null, 1) + '\n');

const sw = rd('tools/sw.template.js')
  .replace('__CACHE__', 'lzx-v' + VERSION)
  .replace('__CORE__', JSON.stringify(core, null, 2));
if (!fs.existsSync(path.join(ROOT, 'sw.js')) || rd('sw.js') !== sw) { wr('sw.js', sw); changed.push('sw.js'); }

const kb = (list) => Math.round(list.reduce((n, rel) => n + fs.statSync(path.join(ROOT, rel)).size, 0) / 1024);
console.log('version', VERSION, '| precache', core.length, 'files /', kb(core) + 'KB', '| lazy', lazy.length, 'files /', kb(lazy) + 'KB | updated:', changed.join(', ') || '(none)');
