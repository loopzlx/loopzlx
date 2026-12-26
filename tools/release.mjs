#!/usr/bin/env node
/* 一键发版：升版本号 → 写 changelog → 跑完整构建与体检 → 提交（可选推送）
 *
 * 用法：
 *   node tools/release.mjs --patch --note "中文说明" --noteEn "English note"
 *   node tools/release.mjs --minor --note "…" --noteEn "…"            # 有功能级改动
 *   node tools/release.mjs --patch --note "…" --noteEn "…" --push     # 直接推 GitHub
 *   node tools/release.mjs --patch --internal --note "…"             # 纯维护条目：只进 changelog，不上首页
 *   不带 --note 时用 git 最近一条提交标题兜底（仍建议手写）
 *
 * 推送需要一个 PAT：export GITHUB_TOKEN=ghp_xxx 之后加 --push
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f, d = '') => {
    const i = args.indexOf(f);
    return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const VJ = path.join(ROOT, 'version.json');
const cfg = JSON.parse(fs.readFileSync(VJ, 'utf8'));

/* ---------- 1. 算新版本号 ---------- */
const [maj, min, pat] = String(cfg.version).split('.').map(Number);
let next;
if (has('--major')) next = `${maj + 1}.0.0`;
else if (has('--minor')) next = `${maj}.${min + 1}.0`;
else next = `${maj}.${min}.${pat + 1}`;

function sh(cmd, argv, opts = {}) {
    return execFileSync(cmd, argv, { cwd: ROOT, encoding: 'utf8', stdio: opts.quiet ? 'pipe' : 'inherit', ...opts });
}

/* ---------- 2. changelog ---------- */
let note = val('--note');
let noteEn = val('--noteEn');
if (!note) {
    try { note = sh('git', ['log', '-1', '--pretty=%s'], { quiet: true }).trim(); } catch { note = 'Misc fixes.'; }
}
if (!noteEn) noteEn = note;

const today = new Date().toISOString().slice(0, 10);
cfg.version = next;
const entry = { version: next, date: today, note, noteEn };
if (has('--internal')) entry.internal = true;
/* 最近 25 条留在 version.json（首屏 / 首页 / 更新日志都读它），更早的滚进 version-archive.json，
   避免 version.json 无限膨胀；更新日志页会同时读两份文件。 */
const KEEP_CHANGELOG = 25;
const allEntries = [entry, ...(cfg.changelog || [])];
cfg.changelog = allEntries.slice(0, KEEP_CHANGELOG);
const moved = allEntries.slice(KEEP_CHANGELOG);
fs.writeFileSync(VJ, JSON.stringify(cfg, null, 2) + '\n');
console.log(`version.json → ${next}`);
if (moved.length) {
    const AJ = path.join(ROOT, 'version-archive.json');
    let archive = { changelog: [] };
    try { archive = JSON.parse(fs.readFileSync(AJ, 'utf8')); } catch { /* 首次归档 */ }
    archive.changelog = [...moved, ...(archive.changelog || [])];
    fs.writeFileSync(AJ, JSON.stringify(archive, null, 2) + '\n');
    console.log(`version-archive.json → 归档 ${moved.length} 条（version.json 保留最新 ${KEEP_CHANGELOG} 条）`);
}

/* ---------- 3. 构建 + 体检（任一环节失败就停，不提交） ---------- */
try {
    sh('npm', ['run', 'build']);
} catch (e) {
    console.error('\n构建或体检失败，版本号已写在 version.json，修好后重跑同一命令即可（不会重复升版）');
    process.exit(1);
}

/* ---------- 4. 提交 ---------- */
const short = note.length > 60 ? note.slice(0, 60) + '…' : note;
sh('git', ['add', '-A']);
try {
    sh('git', ['commit', '-m', `release: v${next} — ${short}`]);
    console.log(`已提交：release: v${next} — ${short}`);
} catch {
    console.log('没有需要提交的改动（可能已经提交过）');
}

/* ---------- 5. 可选推送 ---------- */
if (has('--push')) {
    const token = process.env.GITHUB_TOKEN;
    if (!token) { console.error('缺少 GITHUB_TOKEN，跳过推送'); process.exit(1); }
    sh('git', ['push', `https://loopzlx:${token}@github.com/loopzlx/loopzlx.github.io.git`, 'main']);
    console.log('已推送到 GitHub，约 30–90 秒后线上生效');
} else {
    console.log(`\n下一步：git push（或加 --push 让脚本推，需要 GITHUB_TOKEN 环境变量）`);
}
