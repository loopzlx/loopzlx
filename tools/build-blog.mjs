// Blog 构建：content/blog/*.md → blog/data/posts.json（索引，含搜索摘要）+ blog/posts/<slug>.md（正文）+ blog/feed.xml
// 用法：node tools/build-blog.mjs            只发布 published: true
//      node tools/build-blog.mjs --drafts   连草稿一起生成（本地预览用，别提交）
//      node tools/build-blog.mjs --check    只校验，不写文件
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'content/blog');
const OUT = path.join(ROOT, 'blog');
const args = new Set(process.argv.slice(2));
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const SITE = String(CFG.siteUrl || 'https://example.com/').replace(/\/?$/, '/');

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
      draft: !published, minutes: readMin(text), issue: meta.issue ? Number(meta.issue) : 0,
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
/* 分享页：blog/p/<slug>.html 带 OG/Twitter 标签（哈希路由对爬虫不可见），再跳转到真正的文章 */
const escA = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'p'))) if (f.endsWith('.html')) fs.unlinkSync(path.join(OUT, 'p', f));
for (const p of index.filter((x) => !x.draft)) {
  const url = SITE + 'blog/p/' + p.slug + '.html', dest = SITE + 'blog/#/post/' + p.slug;
  const img = SITE + 'blog/og/' + p.slug + '.png';
  fs.writeFileSync(path.join(OUT, 'p', p.slug + '.html'),
    `<!doctype html>\n<html lang="${escA(p.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n` +
    `<title>${escA(p.title)} · LOOPZLX Blog</title><meta name="description" content="${escA(p.description)}">\n` +
    `<link rel="canonical" href="${url}">\n<meta property="og:type" content="article"><meta property="og:title" content="${escA(p.title)}"><meta property="og:description" content="${escA(p.description)}">\n` +
    `<meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">\n` +
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escA(p.title)}"><meta name="twitter:image" content="${img}">\n` +
    `<meta http-equiv="refresh" content="0;url=../#/post/${p.slug}"></head><body><p><a href="../#/post/${p.slug}">${escA(p.title)}</a></p>\n` +
    `<script>location.replace('../#/post/${p.slug}');</script></body></html>\n`);
}
console.log('→ blog/data/posts.json · blog/posts/*.md · blog/p/*.html · blog/feed.xml');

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
