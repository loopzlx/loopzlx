// Blog 构建：content/blog/*.md → blog/data/posts.json（索引，含搜索摘要）+ blog/posts/<slug>.md（正文）+ blog/feed.xml
// 用法：node tools/build-blog.mjs            只发布 published: true
//      node tools/build-blog.mjs --drafts   连草稿一起生成（本地预览用，别提交）
//      node tools/build-blog.mjs --check    只校验，不写文件
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'content/blog');
const OUT = path.join(ROOT, 'blog');
const args = new Set(process.argv.slice(2));
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const SITE = String(CFG.siteUrl || 'https://example.com/').replace(/\/?$/, '/');
/* 专栏 / 系列：frontmatter 里写 series: "<key>"，同一 key 的文章自动聚成一辑（按日期从旧到新） */
const SERIES = { buildlog: { zh: '建站实录', en: 'Building LOOPZLX' } };
/* 复用站点自己的 marked（js/vendor/marked.min.js），静态页和阅读器渲染出来完全一致 */
const require = createRequire(import.meta.url);
const { marked } = require(path.join(ROOT, 'js/vendor/marked.min.js'));

/* 极简 frontmatter 解析：标量 / 布尔 / 行内数组 [a, b] / "- x" 列表 */
function parseFront(src, file) {
  const m = src.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(file + ': 缺少 frontmatter（文件开头需要 --- … ---）');
  const meta = {}; let key = null;
  const val = (v) => {
    v = v.trim();
    if (/^(true|false)$/.test(v)) return v === 'true';
    if (/^".*"$|^'.*'$/.test(v)) return v.slice(1, -1);
    return v;
  };
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const li = line.match(/^\s+-\s+(.*)$/);
    if (li && key) { (meta[key] = Array.isArray(meta[key]) ? meta[key] : []).push(val(li[1])); continue; }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) throw new Error(file + ': 无法解析 frontmatter 行 → ' + line);
    key = kv[1];
    if (kv[2].startsWith('[') && kv[2].endsWith(']')) meta[key] = kv[2].slice(1, -1).split(',').map((x) => val(x)).filter((x) => x !== '');
    else meta[key] = kv[2] === '' ? [] : val(kv[2]);
  }
  return { meta, body: m[2] };
}

const plain = (md) => md
  .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, ' ').replace(/[#>*_~|-]+/g, ' ').replace(/\s+/g, ' ').trim();
const readMin = (t) => {
  const cjk = (t.match(/[一-鿿぀-ヿ]/g) || []).length;
  const words = (t.replace(/[一-鿿぀-ヿ]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 400 + words / 220));
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const errors = [], posts = [], slugs = new Set();
for (const f of fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((x) => x.endsWith('.md')).sort() : []) {
  try {
    const { meta, body } = parseFront(fs.readFileSync(path.join(SRC, f), 'utf8'), f);
    const need = ['title', 'slug', 'date'];
    for (const k of need) if (!meta[k]) throw new Error(f + ': 缺少必填字段 ' + k);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) throw new Error(f + ': slug 只能是小写字母/数字/连字符 → ' + meta.slug);
    if (slugs.has(meta.slug)) throw new Error(f + ': slug 重复 → ' + meta.slug);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(meta.date))) throw new Error(f + ': date 需为 YYYY-MM-DD');
    slugs.add(meta.slug);
    const published = meta.published === true;
    if (!published && !args.has('--drafts')) continue;
    const text = plain(body);
    posts.push({
      slug: meta.slug, title: meta.title, description: meta.description || text.slice(0, 120),
      date: String(meta.date), updated: String(meta.updated || meta.date),
      category: meta.category || '未分类', tags: [].concat(meta.tags || []).map(String),
      cover: meta.cover || '', pinned: meta.pinned === true, lang: meta.lang || 'zh-CN',
      draft: !published, minutes: readMin(text), issue: meta.issue ? Number(meta.issue) : 0, series: meta.series ? String(meta.series) : '', series_order: meta.series_order ? Number(meta.series_order) : 99,
      text: text.slice(0, 2400).toLowerCase(), _body: body.trim() + '\n',
    });
  } catch (e) { errors.push(e.message); }
}
if (errors.length) { console.error('✗ Blog 内容校验失败：\n  ' + errors.join('\n  ')); process.exit(1); }
posts.sort((a, b) => (b.pinned - a.pinned) || b.date.localeCompare(a.date));
console.log(`✓ ${posts.length} 篇文章通过校验` + (args.has('--drafts') ? '（含草稿）' : ''));
if (args.has('--check')) process.exit(0);

fs.mkdirSync(path.join(OUT, 'posts'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'posts'))) if (f.endsWith('.md')) fs.unlinkSync(path.join(OUT, 'posts', f));
for (const p of posts) fs.writeFileSync(path.join(OUT, 'posts', p.slug + '.md'), p._body);
const index = posts.map(({ _body, ...r }) => r);
fs.writeFileSync(path.join(OUT, 'data/posts.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), posts: index }, null, 1));

const pub = index.filter((p) => !p.draft).slice(0, 20);
fs.writeFileSync(path.join(OUT, 'feed.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n' +
  `<title>LOOPZLX Blog</title><link>${SITE}blog/</link><description>LOOPZLX Blog</description>\n` +
  pub.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}blog/#/post/${p.slug}</link><guid isPermaLink="false">lzx-blog-${p.slug}</guid><pubDate>${new Date(p.date + 'T00:00:00Z').toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n') +
  '\n</channel></rss>\n');
/* 单篇静态页：blog/p/<slug>.html 直接渲染正文，搜索引擎能读、收藏夹能开；
   顶部给一个「进阅读器」的入口（阅读器里有评论、目录高亮、字号等）。 */
const escH = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (t) => String(t).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'sec';

function renderBody(md) {
  let html = marked.parse(md, { gfm: true, mangle: false, headerIds: false });
  /* 给 h2/h3 补 id（marked 新版本默认不加），顺便收一份目录 */
  const toc = [];
  html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (m, lv, inner) => {
    const id = slugify(inner);
    toc.push({ lv: +lv, id, text: inner.replace(/<[^>]+>/g, '') });
    return '<h' + lv + ' id="' + id + '">' + inner + '</h' + lv + '>';
  });
  /* 代码块套一层站内同款外框，带语言标签和复制按钮 */
  html = html.replace(/<pre><code(?: class="language-([\w-]+)")?>([\s\S]*?)<\/code><\/pre>/g,
    (m, lang, code) => '<div class="bl-code"><div class="bl-code-bar"><span>' + escH(lang || 'text') +
      '</span><button type="button" class="bl-copy">COPY</button></div><pre><code>' + code + '</code></pre></div>');
  return { html, toc };
}

function relatedOf(p, all) {
  const score = (x) => {
    if (!x || x.slug === p.slug) return -1;
    let n = 0;
    for (const t of p.tags) if (x.tags.includes(t)) n += 2;
    if (x.category === p.category) n += 1;
    return n;
  };
  const ranked = all.map((x) => ({ x, n: score(x) }))
    .filter((r) => r.x)
    .sort((a, b) => b.n - a.n || String(b.x.date).localeCompare(String(a.x.date)));
  const hits = ranked.filter((r) => r.n > 0).map((r) => r.x);
  /* 标签/分类都不撞的时候退化成「最近三篇」，别让这块空着 */
  return (hits.length ? hits : ranked.map((r) => r.x)).filter((x) => x.slug !== p.slug).slice(0, 3);
}

function seriesOf(p, all) {
  if (!p.series) return [];
  return all.filter((x) => x.series === p.series).sort((a, b) => (a.series_order || 99) - (b.series_order || 99) || String(a.date).localeCompare(String(b.date)));
}
function seriesHtml(p, series) {
  if (!series || series.length < 2) return '';
  const name = (SERIES[p.series] && SERIES[p.series].zh) || p.series;
  return '<section class="bl-series"><h2>系列 · ' + escH(name) + '<small>' + series.length + ' 篇 · 按时间顺序</small></h2><ol>' +
    series.map((x, i) => '<li' + (x.slug === p.slug ? ' class="is-cur"' : '') + '><a href="' + x.slug + '.html"><b>' + String(i + 1).padStart(2, '0') + '</b><span>' + escH(x.title) + '</span></a></li>').join('') + '</ol></section>';
}
function staticPage(p, html, toc, prev, next, rel, series) {
  const url = SITE + 'blog/p/' + p.slug + '.html';
  const img = SITE + 'blog/og/' + p.slug + '.png';
  const alternates = [prev, next].filter(Boolean).map((x) => ({ '@type': 'Article', name: x.title, url: SITE + 'blog/p/' + x.slug + '.html' }));
  const ld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated,
    inLanguage: p.lang, image: img, url, mainEntityOfPage: url,
    author: { '@type': 'Person', name: 'LOOPZLX', url: SITE },
    keywords: p.tags.join(', '), articleSection: p.category,
    ...(alternates.length ? { relatedLink: alternates.map((x) => x.url) } : {}),
  };
  return `<!doctype html>
<html lang="${escH(p.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escH(p.title)} · LOOPZLX Blog</title>
<meta name="description" content="${escH(p.description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/rss+xml" title="LOOPZLX Blog" href="../feed.xml">
<link rel="icon" href="../../assets/avatar.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="LOOPZLX">
<meta property="og:title" content="${escH(p.title)}">
<meta property="og:description" content="${escH(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="${p.date}">
<meta property="article:modified_time" content="${p.updated}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escH(p.title)}">
<meta name="twitter:description" content="${escH(p.description)}">
<meta name="twitter:image" content="${img}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script src="../../js/blog/blog-theme-init.js"></script>
<link rel="stylesheet" href="../../css/fonts.css">
<link rel="stylesheet" href="../../css/style.css">
<link rel="stylesheet" href="../../css/icons.css">
<link rel="stylesheet" href="../../css/blog.css">
<link rel="stylesheet" href="../../css/responsive.css">
</head>
<body class="bl-static">
<div class="bl-progress" id="bl-read" aria-hidden="true"></div>
<header class="bl-top">
  <a class="bl-brand" href="../">LOOPZLX<b>/</b>BLOG</a>
  <nav class="bl-nav" aria-label="Blog"><a href="../">文章</a><a href="../feed.xml">RSS</a></nav>
  <div class="bl-tools">
    <a class="bl-btn" href="../#/post/${p.slug}"><i class="fas fa-book" aria-hidden="true"></i> 阅读器</a>
    <a class="bl-btn" href="../../load.html">← 主页</a>
  </div>
</header>
<main class="bl-main">
  <div class="bl-layout bl-layout-post">
    <article class="bl-article">
      <a class="bl-link" href="../">← 全部文章</a>
      <header class="bl-ahead">
        <div class="bl-chips"><span class="bl-chip bl-chip-cat">${escH(p.category)}</span>${p.tags.map((x) => '<span class="bl-chip">#' + escH(x) + '</span>').join('')}</div>
        <h1>${escH(p.title)}</h1>
        <div class="bl-meta"><time datetime="${p.date}">${p.date}</time><span>· ${p.minutes} 分钟</span>${p.updated !== p.date ? '<span>· 更新于 ' + p.updated + '</span>' : ''}<span>· ${escH(p.lang)}</span></div>
      </header>
      <div class="bl-md">${html}</div>
      ${seriesHtml(p, series)}
      ${rel && rel.length ? '<section class="bl-rel"><h2>相关文章</h2><div class="bl-pn">' + rel.map((x) => '<a href="' + x.slug + '.html"><small>' + escH(x.category) + ' · ' + x.date + '</small><span>' + escH(x.title) + '</span></a>').join('') + '</div></section>' : ''}
      <p class="bl-static-note">这是文章的静态全文页；<a href="../#/post/${p.slug}">在阅读器里打开</a>可以看目录跳转、评论和阅读进度。</p>
      <nav class="bl-pn" aria-label="上一篇 / 下一篇">${prev ? '<a href="' + prev.slug + '.html"><small>← 上一篇</small><span>' + escH(prev.title) + '</span></a>' : '<span></span>'}${next ? '<a class="is-next" href="' + next.slug + '.html"><small>下一篇 →</small><span>' + escH(next.title) + '</span></a>' : '<span></span>'}</nav>
    </article>
    <aside class="bl-side bl-toc-wrap">${toc.length ? '<details class="bl-toc" open><summary>目录</summary><ul>' + toc.map((t) => '<li class="l' + t.lv + '"><a href="#' + t.id + '">' + escH(t.text) + '</a></li>').join('') + '</ul></details>' : ''}</aside>
  </div>
</main>
<footer class="bl-foot"><span>© LOOPZLX</span><span>静态站 · 评论由 GitHub Issues 提供</span><a href="#">回到顶部 ↑</a></footer>
<script src="../../js/app/ui/achievements.js"></script>
<script src="../../js/blog/blog-track.js"></script>
<script>
/* 手机上目录本来就只占版面，先收起，点了再展开 */
if (window.innerWidth < 900) { var dt = document.querySelector('.bl-toc'); if (dt) dt.open = false; }

/* 阅读进度条 + 目录当前章节高亮（都只读滚动位置，不监听滚动事件里的布局） */
(function () {
  var bar = document.getElementById('bl-read');
  var heads = [].slice.call(document.querySelectorAll('.bl-md h2[id], .bl-md h3[id]'));
  var links = {};
  document.querySelectorAll('.bl-toc a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  function paint() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.scrollY || doc.scrollTop || 0;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    var cur = null;
    for (var i = 0; i < heads.length; i++) if (heads[i].getBoundingClientRect().top < 120) cur = heads[i].id;
    for (var k in links) links[k].classList.toggle('is-on', k === cur);
  }
  var raf = 0;
  window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(); }); }, { passive: true });
  window.addEventListener('resize', paint);
  paint();
})();
/* ← → 切上下篇，和目录/阅读进度互不干扰 */
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  var t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(t.tagName))) return;
  var sel = e.key === 'ArrowLeft' ? 'nav.bl-pn a:not(.is-next)' : e.key === 'ArrowRight' ? 'nav.bl-pn a.is-next' : '';
  if (!sel) return;
  var a = document.querySelector(sel);
  if (a && a.getAttribute('href')) { e.preventDefault(); location.href = a.getAttribute('href'); }
});
document.addEventListener('click', function (e) {
  var b = e.target.closest('.bl-copy'); if (!b) return;
  var code = b.closest('.bl-code').querySelector('code'); if (!code) return;
  navigator.clipboard.writeText(code.textContent).then(function () {
    b.textContent = 'COPIED'; setTimeout(function () { b.textContent = 'COPY'; }, 1200);
  });
});
</script>
</body>
</html>
`;
}

fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'p'))) if (f.endsWith('.html')) fs.unlinkSync(path.join(OUT, 'p', f));
const live = posts.filter((p) => !p.draft);
live.forEach((p, i) => {
  const { html, toc } = renderBody(p._body);
  fs.writeFileSync(path.join(OUT, 'p', p.slug + '.html'), staticPage(p, html, toc, live[i + 1], live[i - 1], relatedOf(p, live), seriesOf(p, live)));
});
console.log('→ blog/data/posts.json · blog/posts/*.md · blog/p/*.html（静态全文） · blog/feed.xml');

/* ---------- 站内搜索索引：博客文章 + html/ 下的静态页 ---------- */
const strip = (h) => String(h).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

function walkPages(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkPages(full));
    else if (e.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const pages = [];
for (const full of walkPages(path.join(ROOT, 'html'))) {
  const rel = path.relative(ROOT, full).split(path.sep).join('/');
  if (/(^|\/)(404|admin)\.html$/.test(rel)) continue;
  const html = fs.readFileSync(full, 'utf8');
  const pick = (re) => (html.match(re) || [])[1] || '';
  /* 优先 aria-label / data-zh / data-en 这类干净的文本，再退到 h1、title、文件名 */
  const h1raw = pick(/<h1[^>]*(?:data-zh=["']([^"']*)["']|aria-label=["']([^"']*)["'])[^>]*>[\s\S]*?<\/h1>/i) ||
    pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleTxt = pick(/<title>([\s\S]*?)<\/title>/i).replace(/<[^>]*>/g, ' ').replace(/\s*[·|—-]\s*LOOPZLX.*$/i, '');
  const descTxt = pick(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const fileTxt = path.basename(rel, '.html').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  let name = strip(h1raw) || strip(titleTxt) || fileTxt;
  name = name.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[↗→›»\s]+$/u, '').slice(0, 40);
  if (/wiki/i.test(rel)) name = /wiki\.en/i.test(rel) ? 'Site Wiki (EN)' : '站点百科';
  const d = strip(descTxt || h1raw).replace(/\s+/g, ' ').slice(0, 120);
  pages.push({ k: 'page', t: name, d, u: rel, text: (name + ' ' + d + ' ' + strip(html)).slice(0, 1200).toLowerCase() });
}

const idx = [
  ...index.filter((p) => !p.draft).map((p) => ({
    k: 'post', t: p.title, d: p.description, u: '#/post/' + p.slug, date: p.date,
    text: (p.title + ' ' + p.description + ' ' + p.category + ' ' + p.tags.join(' ') + ' ' + (p.text || '')).toLowerCase(),
  })),
  ...pages,
];
const outDir = path.join(ROOT, 'data');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'search-index.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), items: idx }));
console.log(`→ data/search-index.json（${idx.length} 条：${index.filter((p) => !p.draft).length} 篇文章 + ${pages.length} 个页面）`);
