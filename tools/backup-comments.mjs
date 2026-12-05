// 评论备份：把评论仓库的全部 Issue + 评论导出成一个 JSON（公开数据，用 GITHUB_TOKEN 读取以提高限额）。
// 用法：node tools/backup-comments.mjs <输出文件>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'blog/data/config.json'), 'utf8'));
const repo = cfg.comments && cfg.comments.repo;
const out = process.argv[2] || 'comments-backup.json';
if (!repo) { console.error('config.json 缺少 comments.repo'); process.exit(1); }
const H = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) };
async function all(url) {
  const res = [];
  for (let u = url; u;) {
    const r = await fetch(u, { headers: H });
    if (!r.ok) throw new Error(r.status + ' ' + u);
    res.push(...await r.json());
    const m = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || ''); u = m && m[1];
  }
  return res;
}
const issues = await all(`https://api.github.com/repos/${repo}/issues?state=all&per_page=100`);
const data = [];
for (const i of issues.filter((x) => !x.pull_request)) {
  const comments = i.comments ? await all(i.comments_url + '?per_page=100') : [];
  data.push({ number: i.number, title: i.title, state: i.state, labels: i.labels.map((l) => l.name), user: i.user && i.user.login, created_at: i.created_at, body: i.body,
    comments: comments.map((c) => ({ id: c.id, user: c.user && c.user.login, created_at: c.created_at, updated_at: c.updated_at, body: c.body, reactions: c.reactions && c.reactions.total_count })) });
}
fs.writeFileSync(out, JSON.stringify({ repo, exported: new Date().toISOString(), issues: data }, null, 1));
console.log(`✓ ${repo}: ${data.length} 个 Issue，${data.reduce((n, i) => n + i.comments.length, 0)} 条评论 → ${out}`);
