// 评论备份校验 / 恢复 / 演练。
//
// 用法：
//   node tools/restore-comments.mjs comments.json --check    # 只校验 JSON 结构（不联网）
//   node tools/restore-comments.mjs comments.json --verify   # 默认：与线上 Issues/评论逐条比对，不写入
//   node tools/restore-comments.mjs comments.json --apply    # 补建线上缺失的 Issue / 评论（需写权限 GITHUB_TOKEN）
//
// 说明：
//   - 备份来自 tools/backup-comments.mjs（.github/workflows/comments-backup.yml 每月生成到 backup 分支）。
//   - 恢复按「Issue 编号 → 标题」匹配；评论按 GitHub comment id → 归一化正文匹配，避免重复写入。
//   - GitHub API 无法把评论的 created_at 还原成旧时间，补建评论会使用当前时间，其余字段尽量保持。
//   - `--apply` 需要 GITHUB_TOKEN 或 GH_TOKEN，且对评论仓库有 Issues 读写权限；`--verify` 匿名也能跑（受 60 次/小时限额）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'blog/data/config.json'), 'utf8'));
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) || '';
const MODE = args.includes('--apply') ? 'apply' : args.includes('--check') ? 'check' : 'verify';
let OVERRIDE_REPO = '';
const ri = args.indexOf('--repo');
if (ri >= 0 && args[ri + 1]) OVERRIDE_REPO = args[ri + 1];
if (!file) { console.error('用法：node tools/restore-comments.mjs <backup.json> [--check|--verify|--apply] [--repo owner/name]'); process.exit(2); }
if (!fs.existsSync(file)) { console.error('备份文件不存在：' + file); process.exit(2); }

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const repo = OVERRIDE_REPO || data.repo || (cfg.comments && cfg.comments.repo);
const fail = (m) => { console.error('✗ ' + m); process.exit(1); };

/* ---------- 1) 结构校验 ---------- */
function checkSchema() {
  if (!repo || !/^[^/]+\/[^/]+$/.test(repo)) fail('缺少合法的 repo（owner/name）');
  if (!Array.isArray(data.issues)) fail('issues 必须是数组');
  const nums = new Set();
  let nc = 0;
  for (const [i, it] of data.issues.entries()) {
    if (!it || typeof it.number !== 'number') fail(`issues[${i}] 缺少 number`);
    if (nums.has(it.number)) fail(`Issue 编号重复：${it.number}`);
    nums.add(it.number);
    if (typeof it.title !== 'string' || !it.title) fail(`Issue #${it.number} 缺少 title`);
    if (typeof it.body !== 'string') fail(`Issue #${it.number} 缺少 body`);
    if (it.state !== 'open' && it.state !== 'closed') fail(`Issue #${it.number} state 非法：${it.state}`);
    if (!Array.isArray(it.labels)) fail(`Issue #${it.number} labels 必须是数组`);
    if (!Array.isArray(it.comments)) fail(`Issue #${it.number} comments 必须是数组`);
    for (const [j, c] of it.comments.entries()) {
      if (typeof c.body !== 'string') fail(`Issue #${it.number} 的第 ${j + 1} 条评论缺少 body`);
      nc++;
    }
  }
  console.log(`✓ 备份结构有效：${repo} · ${data.issues.length} 个 Issue · ${nc} 条评论 · 导出时间 ${data.exported || '未知'}`);
  return { nc };
}

if (MODE === 'check') { checkSchema(); process.exit(0); }

/* ---------- 2) GitHub API ---------- */
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const H = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {}),
};
async function api(url, opts) {
  const r = await fetch(url, { ...(opts || {}), headers: { ...H, ...((opts && opts.body) ? { 'Content-Type': 'application/json' } : {}), ...((opts && opts.headers) || {}) } });
  if (r.status === 204) return { data: null, res: r };
  const text = await r.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (e) { body = text; }
  return { data: body, res: r, ok: r.ok, status: r.status };
}
async function all(url) {
  const out = [];
  for (let u = url; u;) {
    const r = await fetch(u, { headers: H });
    if (!r.ok) throw new Error('GitHub ' + r.status + ' ' + u + (r.status === 403 ? '（可能触发匿名限流；设置 GITHUB_TOKEN 后重试）' : ''));
    out.push(...await r.json());
    const m = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || '');
    u = m && m[1];
  }
  return out;
}
const normBody = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/\s+$/g, '').trim();

async function fetchLive(repoName) {
  const raw = (await all(`https://api.github.com/repos/${repoName}/issues?state=all&per_page=100`)).filter((x) => !x.pull_request);
  const live = [];
  for (const i of raw) {
    const cs = i.comments ? await all(i.comments_url + '?per_page=100') : [];
    live.push({
      number: i.number, title: i.title, state: i.state, labels: (i.labels || []).map((l) => (typeof l === 'string' ? l : l.name)), body: i.body || '',
      comments: cs.map((c) => ({ id: c.id, body: c.body || '', created_at: c.created_at, user: c.user && c.user.login })),
    });
  }
  return live;
}

function compare(backup, live) {
  const liveByNum = new Map(live.map((x) => [x.number, x]));
  const liveByTitle = new Map(live.map((x) => [x.title, x]));
  const report = { missingIssues: [], missingComments: [], labelDiffs: [], stateDiffs: [], unvisited: [] };
  for (const b of backup.issues) {
    const l = liveByNum.get(b.number) || liveByTitle.get(b.title);
    if (!l) { report.missingIssues.push(b); for (const c of b.comments) report.missingComments.push({ issue: b.number, comment: c }); continue; }
    if (l.state !== b.state) report.stateDiffs.push({ number: b.number, backup: b.state, live: l.state });
    const missingLabels = b.labels.filter((x) => l.labels.indexOf(x) < 0);
    if (missingLabels.length) report.labelDiffs.push({ number: b.number, missing: missingLabels });
    const ids = new Set(l.comments.map((c) => c.id));
    const bodies = new Map();
    for (const c of l.comments) bodies.set(normBody(c.body), (bodies.get(normBody(c.body)) || 0) + 1);
    for (const c of b.comments) {
      if (ids.has(c.id)) continue;
      const nb = normBody(c.body), n = bodies.get(nb) || 0;
      if (n > 0) { bodies.set(nb, n - 1); continue; }  // 正文匹配到（例如重编号后）
      report.missingComments.push({ issue: b.number, comment: c });
    }
  }
  return report;
}

function printReport(rep, liveCount) {
  console.log(`线上现有：${liveCount.issues} 个 Issue · ${liveCount.comments} 条评论`);
  console.log(`对比结果：缺失 Issue ${rep.missingIssues.length} · 缺失评论 ${rep.missingComments.length} · 状态差异 ${rep.stateDiffs.length} · 标签差异 ${rep.labelDiffs.length}`);
  for (const x of rep.missingIssues) console.log(`  - 缺失 Issue #${x.number} ${x.title}`);
  for (const x of rep.missingComments.slice(0, 20)) console.log(`  - Issue #${x.issue} 缺失评论：${String(x.comment.body || '').replace(/\s+/g, ' ').slice(0, 60)}…`);
  if (rep.missingComments.length > 20) console.log(`  … 另有 ${rep.missingComments.length - 20} 条`);
  for (const x of rep.stateDiffs) console.log(`  - Issue #${x.number} 状态：备份 ${x.backup} / 线上 ${x.live}`);
  for (const x of rep.labelDiffs) console.log(`  - Issue #${x.number} 缺少标签：${x.missing.join(', ')}`);
}

/* ---------- 3) 校验 / 恢复 ---------- */
const backupCounts = checkSchema();
if (!TOKEN && MODE === 'apply') fail('--apply 需要设置 GITHUB_TOKEN 或 GH_TOKEN（对评论仓库有 Issues 读写权限）');

let live;
try { live = await fetchLive(repo); } catch (e) { fail(e.message); }
const liveView = {
  issues: live.length,
  comments: live.reduce((n, x) => n + x.comments.length, 0),
};

const rep = compare(data, live);
printReport(rep, liveView);

if (MODE === 'verify') {
  const bad = rep.missingIssues.length + rep.missingComments.length + rep.stateDiffs.length;
  if (bad) { console.log('✗ 备份与线上不一致（只读比对，未写入）'); process.exit(1); }
  console.log('✓ 备份与线上一致（恢复演练通过）');
  process.exit(0);
}

/* apply：补建缺失的 Issue / 评论 / 状态 / 标签 */
const labelExists = async (name) => (await api(`https://api.github.com/repos/${repo}/labels/${encodeURIComponent(name)}`)).ok;
const liveNow = new Map(live.map((x) => [x.number, x]));
const titleNow = new Map(live.map((x) => [x.title, x]));
let madeIssues = 0, madeComments = 0, patched = 0;

for (const b of data.issues) {
  let l = liveNow.get(b.number) || titleNow.get(b.title);
  if (!l) {
    const labels = [];
    for (const name of b.labels) if (await labelExists(name)) labels.push(name);
    let r = await api(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify({ title: b.title, body: b.body || '', labels }) });
    if (!r.ok && r.status === 422) r = await api(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify({ title: b.title, body: b.body || '' }) });
    if (!r.ok) fail(`创建 Issue 失败（${b.title}）：${r.status} ${JSON.stringify(r.data)}`);
    madeIssues++;
    l = { number: r.data.number, title: b.title, state: 'open', labels, body: b.body || '', comments: [] };
    console.log(`  + 创建 Issue #${l.number} ${b.title}`);
  }
  const patch = {};
  if (l.state !== b.state) patch.state = b.state;
  const haveLabels = new Set(l.labels || []);
  for (const name of b.labels) if (!haveLabels.has(name) && await labelExists(name)) haveLabels.add(name);
  if (b.labels.some((x) => (l.labels || []).indexOf(x) < 0) && haveLabels.size) patch.labels = [...haveLabels];
  if (Object.keys(patch).length) {
    const r = await api(`https://api.github.com/repos/${repo}/issues/${l.number}`, { method: 'PATCH', body: JSON.stringify(patch) });
    if (r.ok) patched++; else console.log(`  ! Issue #${l.number} 更新失败：${r.status}`);
  }
  /* 评论匹配：先拉线上该 Issue 的最新评论（新建 Issue 为空） */
  const cur = l.number && madeIssues && l.comments.length === 0
    ? (await api(`https://api.github.com/repos/${repo}/issues/${l.number}/comments?per_page=100`)).data || []
    : await all(`https://api.github.com/repos/${repo}/issues/${l.number}/comments?per_page=100`).catch(() => []);
  const ids = new Set(cur.map((c) => c.id));
  const bodies = new Map();
  for (const c of cur) bodies.set(normBody(c.body), (bodies.get(normBody(c.body)) || 0) + 1);
  for (const c of b.comments) {
    if (ids.has(c.id)) continue;
    const nb = normBody(c.body), n = bodies.get(nb) || 0;
    if (n > 0) { bodies.set(nb, n - 1); continue; }
    const r = await api(`https://api.github.com/repos/${repo}/issues/${l.number}/comments`, { method: 'POST', body: JSON.stringify({ body: c.body || '' }) });
    if (!r.ok) { console.log(`  ! Issue #${l.number} 补评论失败：${r.status}`); continue; }
    madeComments++;
    console.log(`  + 补评论 → Issue #${l.number}（原 ${c.created_at || '?'}，现为当前时间）`);
  }
}
console.log(`✓ 恢复完成：补建 Issue ${madeIssues} · 补评论 ${madeComments} · 更新状态/标签 ${patched}`);
console.log('提示：恢复后再跑一次 --verify 可确认一致。');