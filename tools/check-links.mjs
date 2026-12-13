#!/usr/bin/env node
/* 内链体检：扫所有 HTML 的 href / src，报 404、空链接、失效锚点。
   纯静态站最容易出的两个事故都在这里：404 页跳空链接、改了文件名忘了同步引用。
   用法：node tools/check-links.mjs        （有问题退出码 1） */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKIP_DIR = new Set(['node_modules', '.git', '.vercel', 'tests', 'tools', 'data']);

function walk(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIR.has(e.name) && dir === ROOT) continue; // 只跳过根目录下的工具/测试目录
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith('.html')) out.push(p);
    }
    return out;
}

const files = walk(ROOT);
const exists = (p) => fs.existsSync(p);
const idCache = new Map();

function idsOf(file) {
    if (idCache.has(file)) return idCache.get(file);
    const set = new Set();
    let html = '';
    try { html = fs.readFileSync(file, 'utf8'); } catch { }
    for (const m of html.matchAll(/\sid=["']([^"']+)["']/g)) set.add(m[1]);
    for (const m of html.matchAll(/\sname=["']([^"']+)["']/g)) set.add(m[1]);
    for (const m of html.matchAll(/\sdata-(?:sec|tab)=["']([^"']+)["']/g)) set.add(m[1]); // 后台的 hash 路由
    idCache.set(file, set);
    return set;
}

const problems = [];
const seen = new Set();

for (const file of files) {
    const rel = path.relative(ROOT, file);
    const html = fs.readFileSync(file, 'utf8');
    const re = /\s(?:href|src)=["']([^"']*)["']/gi;
    let m;
    while ((m = re.exec(html))) {
        const raw = m[1].trim();
        if (!raw) { problems.push({ rel, raw: '(空)', why: '空链接' }); continue; }
        if (/^(https?:|\/\/|mailto:|tel:|javascript:|data:|blob:|about:)/i.test(raw)) continue;
        if (raw.includes('${') || raw.includes('{{')) continue;   // JS 模板串，不是真链接
        const key = rel + '|' + raw;
        if (seen.has(key)) continue;
        seen.add(key);

        const [beforeHashRaw, hash] = raw.split('#');
        const beforeHash = beforeHashRaw.split('?')[0];   // ?v=7.42.0 只是缓存戳
        let target = beforeHash ? path.resolve(path.dirname(file), beforeHash) : file;

        // 片段页（html/home/home.html 等）是被注入到根页里的，相对路径实际按站点根解析
        if (!target || !exists(target)) {
            const alt = beforeHash ? path.resolve(ROOT, beforeHash) : null;
            if (alt && exists(alt)) target = alt;
            else {
                problems.push({ rel, raw, why: '目标文件不存在' });
                continue;
            }
        }
        if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');

        // #/post/xxx 是博客的 SPA 路由，不是页内锚点
        if (hash && !hash.startsWith('/') && target.endsWith('.html') && exists(target)) {
            const ids = idsOf(target);
            if (!ids.has(hash) && !ids.has(decodeURIComponent(hash))) {
                problems.push({ rel, raw, why: '锚点在该页不存在' });
            }
        }
    }
}

if (!problems.length) {
    console.log(`✓ 内链体检通过（${files.length} 个页面，零空链 / 零死链 / 零失效锚点）`);
    process.exit(0);
}
console.log(`✗ 内链问题 ${problems.length} 处：`);
for (const p of problems) console.log(`  ${p.rel}  →  ${p.raw}   [${p.why}]`);
process.exit(1);