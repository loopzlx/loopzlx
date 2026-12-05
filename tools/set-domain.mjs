// 换域名：node tools/set-domain.mjs https://example.com/
// 只改 version.json 的 siteUrl，然后重建所有依赖域名的产物，并列出必须在站外手动处理的事项。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let u = process.argv[2];
if (!u || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(u)) { console.error('用法：node tools/set-domain.mjs https://新域名/'); process.exit(1); }
u = u.replace(/\/?$/, '/');
const f = path.join(ROOT, 'version.json'), v = JSON.parse(fs.readFileSync(f, 'utf8')), old = v.siteUrl;
v.siteUrl = u; fs.writeFileSync(f, JSON.stringify(v, null, 2));
const run = (c) => execSync(c, { cwd: ROOT, stdio: 'inherit' });
run('node tools/build-blog.mjs'); run('node tools/build.mjs'); run('node tools/build-og.mjs --all'); run('node tools/check.mjs');
console.log(`\n✓ siteUrl: ${old} → ${u}\n\n还需要你在站外手动处理：
  1. 托管平台（Vercel 等）添加新域名并设为主域名；旧域名做 301 跳转到新域名。
  2. GitHub OAuth App：Homepage URL 改成新域名；（回调地址若指向 OAuth 代理则不用动）。
  3. OAuth / 阅读量代理（loopzlx-oauth.vercel.app）的“允许来源”环境变量加上新域名。
  4. assets/og.png、assets/og-wiki.png 里画着域名文字，需要重画（blog/og/*.png 已自动重生成）。
  5. 评论 Issue 里的旧文章链接是历史记录，不用改。
  6. 在 Google Search Console / Bing 站长平台提交新的 sitemap.xml。`);
