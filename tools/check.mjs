// 构建期一致性校验：任何一项失败都退出 1（接在 npm run build 末尾 + CI 里）。
//   · 文章里引用的图片文件存在
//   · 文章内部链接 #/post/<slug> 指向已发布文章
//   · 所有页面的 canonical / og:url / og:image / twitter:image 与 version.json 的 siteUrl 同源
//   · blog/data/config.json 的 site / origin 同源
//   · 每篇已发布文章都有 blog/p/<slug>.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SITE = String(JSON.parse(rd('version.json')).siteUrl || '').replace(/\/?$/, '/');
const ORIGIN = new URL(SITE).origin;
const errs = [];
const posts = JSON.parse(rd('blog/data/posts.json')).posts.filter((p) => !p.draft);
const slugs = new Set(posts.map((p) => p.slug));

for (const p of posts) {
  const body = rd('blog/posts/' + p.slug + '.md');
  for (const m of body.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) {
    const u = m[1]; if (/^(https?:|data:|\/\/)/.test(u)) continue;
    if (!fs.existsSync(path.join(ROOT, 'blog', u.split(/[?#]/)[0]))) errs.push(`${p.slug}: 图片不存在 ${u}`);
  }
  for (const m of body.matchAll(/\]\(#\/post\/([a-z0-9-]+)\)/g)) if (!slugs.has(m[1])) errs.push(`${p.slug}: 内部链接指向不存在的文章 ${m[1]}`);
  if (p.cover && !/^https?:/.test(p.cover) && !fs.existsSync(path.join(ROOT, 'blog', p.cover))) errs.push(`${p.slug}: 封面不存在 ${p.cover}`);
  if (!fs.existsSync(path.join(ROOT, 'blog/p', p.slug + '.html'))) errs.push(`${p.slug}: 缺少分享页 blog/p/${p.slug}.html（先运行 node tools/build-blog.mjs）`);
}
for (const f of ['index.html', 'load.html', 'html/wiki/wiki.html', 'html/wiki/wiki.en.html']) {
  const s = rd(f);
  for (const m of s.matchAll(/<(?:link rel="(?:canonical|alternate)"[^>]*href|meta (?:property="og:(?:url|image)"|name="twitter:image") content)="(https?:[^"]+)"/g)) {
    if (new URL(m[1]).origin !== ORIGIN) errs.push(`${f}: 域名 ${m[1]} 与 siteUrl(${ORIGIN}) 不一致`);
  }
}
const cfg = JSON.parse(rd('blog/data/config.json'));
for (const [k, v] of [['site', cfg.site], ['comments.oauth.origin', cfg.comments?.oauth?.origin], ['views.origin', cfg.views?.origin]]) {
  if (v && new URL(v).origin !== ORIGIN) errs.push(`blog/data/config.json: ${k}=${v} 与 siteUrl 不一致（运行 node tools/build.mjs）`);
}
if (errs.length) { console.error('✗ 一致性校验失败：\n  ' + errs.join('\n  ')); process.exit(1); }
console.log(`✓ 一致性校验通过（${posts.length} 篇文章，域名 ${ORIGIN}）`);
