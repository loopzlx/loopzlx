#!/usr/bin/env node
/* 双语漏翻体检
   站内工具页的双语是「中文原文 → 英文」字典（js/tools/tool-i18n.js），
   最大的风险不是翻错，而是新加了一句中文忘了进字典 —— 英文界面里就冒出一行中文。
   这个脚本做三件事：
     1. 字典自检：值等于键（等于没翻）、重复键
     2. 覆盖率：页面里出现的中文（正文 / placeholder / title / aria-label）是否都在该页字典里
     3. 反向：字典里有、页面里已经删掉的老条目（只提示，不算失败）
   用法：node tools/check-i18n.mjs */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'js/tools/tool-i18n.js');
const src = fs.readFileSync(SRC, 'utf8');

/* ---------- 1. 从 tool-i18n.js 抽出每张字典的键 ---------- */
const tables = {};              // TABLE_NAME -> Set(中文)
const tableRe = /var ([A-Z_]+) = \{([\s\S]*?)\n    \};/g;
for (const m of src.matchAll(tableRe)) {
    const keys = new Set();
    for (const k of m[2].matchAll(/["']((?:[^"'\\]|\\.)*)["']\s*:/g)) keys.add(k[1]);
    tables[m[1]] = keys;
}

/* 页面 → 字典表的映射（DICTS 对象） */
const mapBlock = src.match(/var DICTS = \{([\s\S]*?)\n    \};/);
const pageToTable = {};
for (const m of (mapBlock ? mapBlock[1] : '').matchAll(/(['"]?)([\w-]+)\1\s*:\s*([A-Z_]+)/g)) {
    pageToTable[m[2]] = m[3];
}

/* ---------- 2. 扫描页面里的中文 ---------- */
const CJK = /[\u4e00-\u9fa5]/;
/* 允许出现中文的固定文案：语言开关的按钮名（要显示目标语言本名）、示例文本 */
const ALLOW = new Set(['中文', '英文', 'Hello 世界 123']);
let allowed = 0;
const problems = [];
const notes = [];
const used = new Set();          // "TABLE::键"，用于反向检查

function stripNonText(html) {
    return html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<\!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, '\n');
}

const toolPages = fs.readdirSync(path.join(ROOT, 'html/tools')).filter((f) => f.endsWith('.html'));

for (const file of toolPages) {
    const name = file.replace(/\.html$/, '');
    const table = pageToTable[name];
    const html = fs.readFileSync(path.join(ROOT, 'html/tools', file), 'utf8');

    // 只检查注入了工具双语层的页面（要引 tool-i18n.js）
    const hasI18n = html.includes('tool-i18n.js');
    if (!hasI18n) continue;

    if (!table) { problems.push(`${file}: 没在 DICTS 里登记字典表（英文界面会全中文）`); continue; }

    const dict = tables[table];
    if (!dict) { problems.push(`${file}: DICTS 指向的 ${table} 表不存在`); continue; }

    // 2a. 正文里的中文短句
    const text = stripNonText(html);
    for (const line of text.split('\n')) {
        const t = line.trim();
        if (!t || !CJK.test(t) || t.length > 60) continue;
        used.add(table + '::' + t);
        if (ALLOW.has(t)) { allowed++; continue; }
        if (!dict.has(t)) problems.push(`${file}: 正文未翻译「${t}」`);
    }

    // 2b. 属性里的中文（placeholder / title / aria-label）——曾经 VPN 页就是这里漏的
    for (const m of html.matchAll(/\s(placeholder|title|aria-label)="([^"]*)"/g)) {
        const v = m[2].trim();
        if (!v || !CJK.test(v)) continue;
        used.add(table + '::' + v);
        if (!dict.has(v)) problems.push(`${file}: ${m[1]} 未翻译「${v}」`);
    }
}

/* ---------- 3. 字典自身健康度 ---------- */
const selfDup = [];
for (const m of src.matchAll(/var ([A-Z_]+) = \{([\s\S]*?)\n    \};/g)) {
    const seen = new Set();
    for (const k of m[2].matchAll(/["']((?:[^"'\\]|\\.)*)["']\s*:\s*["']((?:[^"'\\]|\\.)*)["']/g)) {
        if (seen.has(k[1])) selfDup.push(`${m[1]}: 重复键「${k[1]}」`);
        else if (k[1] === k[2] && k[1].length > 4) notes.push(`${m[1]}: 「${k[1]}」英文与中文相同`);
        seen.add(k[1]);
    }
}

/* ---------- 4. 反向：字典里没人用的条目 ---------- */
for (const [table, keys] of Object.entries(tables)) {
    // 只对脚本里能对上的表做反向检查（页面 JS 里 TP('中文', ...) 也算使用）
    const page = Object.keys(pageToTable).find((p) => pageToTable[p] === table);
    if (!page) continue;
    const jsFile = path.join(ROOT, 'js/tools', page + '.js');
    let extra = '';
    if (fs.existsSync(jsFile)) extra = fs.readFileSync(jsFile, 'utf8');
    const htmlFile = path.join(ROOT, 'html/tools', page + '.html');
    if (fs.existsSync(htmlFile)) extra += fs.readFileSync(htmlFile, 'utf8');
    for (const k of keys) {
        if (!extra.includes(k) && !used.has(table + '::' + k)) notes.push(`${table}: 疑似未使用「${k}」`);
    }
}

/* ---------- 输出 ---------- */
const total = Object.values(tables).reduce((n, s) => n + s.size, 0);
console.log(`字典 ${Object.keys(tables).length} 张 / ${total} 条；覆盖 ${Object.keys(pageToTable).length} 个工具页`);
if (selfDup.length) selfDup.forEach((d) => console.log('  ! ' + d));
if (notes.length) console.log(`  （提示 ${notes.length} 条字典条目疑似未使用，不计失败）`);

if (!problems.length) {
    console.log(`✓ 双语体检通过：没有漏翻、没有空翻译（${allowed} 处固定保留中文）`);
    process.exit(0);
}
console.log(`✗ 漏翻 / 异常 ${problems.length} 处：`);
problems.forEach((p) => console.log('  ' + p));
process.exit(1);