#!/usr/bin/env node
/* 生成 ⌘K 全局命令面板的索引 data/cmdk.json
   覆盖：博客文章（含正文权重）、核心页面、9 个工具页、GameHub / osu!、Celeste Wiki 的 26 个章节
   数据来源：data/search-index.json（build-blog 产出）+ 直接扫 HTML，保证和磁盘一致 */

import fs from 'node:fs';
import path from 'node:path';
import { pinyin } from 'pinyin-pro';

const ROOT = path.resolve(import.meta.dirname, '..');
const items = [];

/* ---------- 1. 博客文章 + 静态页（来自 search-index） ---------- */
let idx = { items: [] };
try { idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/search-index.json'), 'utf8')); } catch { }

for (const it of idx.items || []) {
    // html/ 下都是被 load.html 注入的片段页，直接跳过去会是裸样式，交给下面的精编条目
    if (it.k !== 'post') continue;
    items.push({
        t: it.t,
        d: it.d || '',
        k: 'post',
        a: { type: 'url', v: 'blog/index.html' + it.u },
        x: String(it.text || '').slice(0, 400),
    });
}

/* ---------- 2. 工具页（标题 + 一句话说明，跟随 site 语言由前端切换） ---------- */
/* 字段：覆盖层视图名 / 英文名 / 中文名 / 中文说明 / 英文说明 */
const TOOLS = [
    ['suite', 'Toolkit', '开发者工具箱', 'JWT、JSON、YAML、Base64、URL', 'JWT, JSON, YAML, Base64, URL'],
    ['share', 'LAN Share', '局域网传文件', '浏览器直连，不经过服务器', 'Direct browser-to-browser transfer'],
    ['vpn', 'VPN Nodes', '节点管理', '订阅解析与测速', 'Subscription parsing and speed test'],
    ['ascii', 'ASCII', '图片转字符画', 'GIF 动图 · 编码查询', 'Images to ASCII, GIF frames, code lookup'],
    ['media', 'Media', '音视频处理', '转码 · 提取 · 裁剪', 'Convert, extract, trim'],
    ['songid', 'Song ID', '听歌识曲', '识别正在播放的曲子', 'Identify what is playing'],
    ['speed', 'Speed Test', '网速测速', '下行 / 上行 / 延迟', 'Down, up and latency'],
    ['type', 'Type & CSS', '字体与渐变', '字体展示 · 字符集 · CSS 渐变', 'Font specimens, glyphs, gradients'],
    ['unicode', 'Unicode', '字符查询', '码位 · 名称 · 易混字符', 'Code points, names, lookalikes'],
    ['utils', 'Desk Tools', '桌面小工具', '打字测速 · 节拍器 · 帧率', 'Typing speed, metronome, FPS'],
];
for (const [view, en, zh, zhDesc, enDesc] of TOOLS) {
    items.push({ t: en, tz: zh, d: zhDesc, de: enDesc, k: 'tool', a: { type: 'tool', v: view } });
}

/* ---------- 3. Celeste Wiki 章节 ---------- */
const WIKI_EN = {
    'sec-frames': '1.1 Number sheet',
    'sec-base': '1.2 Prerequisites',
    'sec-sub': '2.1 Subpixels · theory',
    'sec-subtut': '2.2 Subpixels · practice',
    'sec-mech': '2.3 Jelly & engine internals',
    'sec-quirk': '2.4 Quirks & edge cases',
    'sec-dash': '3.1 Dash tech',
    'sec-entity': '3.2 Entity tech',
    'sec-theo': '3.3 Theo crystal',
    'sec-jelly': '3.4 Jelly / Glider',
    'sec-nodash': '4.1 Dashless tech',
    'sec-cpop': '4.2 Ceiling pop',
    'sec-hard': '5.1 Hard tech breakdown',
    'sec-tas': '5.2 TAS sequences',
    'sec-gmplus': '5.3 GM+ tech (Gym Plus / Strawberry Jam)',
    'sec-gm': '5.4 Difficulty reference',
    'sec-all': '6.1 All tech table',
    'sec-code': '6.2 Source-code evidence',
    'sec-res': '6.3 Learning resources',
    'sec-tools': '6.4 Tools & docs',
    'sec-sites': '6.5 Community sites',
    'sec-glossary': '6.6 Glossary & versions',
    'sec-assist': '7.1 Assist mode & rules',
    'sec-props': '7.2 Objects & platforms',
    'sec-hazards': '7.3 Hazards & collisions',
    'sec-debug': '7.4 Debug & cheat mode',
};
try {
    const wiki = fs.readFileSync(path.join(ROOT, 'html/wiki/wiki.html'), 'utf8');
    for (const m of wiki.matchAll(/<section class="sec" id="([^"]+)"[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/g)) {
        const id = m[1];
        const zh = m[2].replace(/<[^>]+>/g, '').trim();
        items.push({
            t: WIKI_EN[id] || zh, tz: zh, d: zh, de: zh,
            k: 'wiki', a: { type: 'wiki', v: id }, x: 'celeste wiki 蔚蓝 攻略 技巧 ' + zh,
        });
    }
} catch { }

/* ---------- 4. 核心页面 ---------- */
items.push(
    { t: 'Celeste Wiki', tz: '蔚蓝百科', d: '蔚蓝技巧百科 · 77 项技巧', de: 'Celeste tech encyclopedia · 77 entries', k: 'page', a: { type: 'wiki', v: '' } },
    { t: 'GameHub · osu!', tz: '游戏中心', d: '游戏合集 · WASM 加载器 · 节奏游戏', de: 'Games · WASM loader · rhythm', k: 'game', a: { type: 'game' } },
    { t: 'Glyph Engine', tz: '字符引擎', d: 'ASCII 动态图与 3D 渲染 · 24 个演示', de: 'ASCII motion and 3D renders · 24 demos', k: 'page', a: { type: 'url', v: 'html/glyph/index.html' } },
    { t: 'Changelog', tz: '更新日志', d: '67 个版本的完整时间轴', de: 'Full release timeline', k: 'page', a: { type: 'url', v: 'html/changelog/changelog.html' } },
    { t: 'Blog', tz: '博客', d: '文章与更新日志', de: 'Posts and release notes', k: 'page', a: { type: 'blog' } },
    { t: 'About', tz: '关于', d: '关于本站 · 留言板', de: 'About this site · guestbook', k: 'page', a: { type: 'url', v: 'html/about/about.html' } },
    { t: 'Licenses', tz: '开源许可', d: '开源许可与致谢', de: 'Open-source licenses', k: 'page', a: { type: 'url', v: 'html/licenses/licenses.html' } },
);

/* 拼音索引：py = 首字母串（wlbk），pyf = 全拼串（weilanbaike），供 K 面板 / 404 搜索吃中文拼音输入 */
const pyStr = (str, pattern) => {
    try {
        const clean = String(str || '').replace(/^\s*[\d.]+\s*/, '');
        return pinyin(clean, { pattern, toneType: 'none', type: 'array' })
            .join('').toLowerCase().replace(/[^a-z]/g, '');
    } catch { return ''; }
};
items.forEach((it) => {
    const src = [it.tz, it.t].filter(Boolean).join(' ');
    it.py = pyStr(src, 'first');
    it.pyf = pyStr(src, 'pinyin');
});

const seen = new Set();
const out = items.filter((it) => {
    const key = it.k + '|' + it.t + '|' + JSON.stringify(it.a);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
});

fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(
    path.join(ROOT, 'data/cmdk.json'),
    JSON.stringify({ generated: new Date().toISOString().slice(0, 10), items: out })
);
console.log(`→ data/cmdk.json（${out.length} 条：${out.filter(i => i.k === 'wiki').length} 个 wiki 章节 + ${out.filter(i => i.k === 'tool').length} 个工具 + ${out.filter(i => i.k === 'post').length} 篇文章 + 其它页面）`);