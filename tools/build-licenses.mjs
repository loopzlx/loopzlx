// 第三方依赖与许可证清单 → html/licenses/licenses.html（版本号从 js/vendor 文件头读取，升级后重跑即可）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const head = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').slice(0, 600);
const ver = (f, re) => (head(f).match(re) || [])[1] || '?';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rows = [
  ['marked', ver('js/vendor/marked.min.js', /marked v([\d.]+)/), 'MIT', 'https://github.com/markedjs/marked', 'js/vendor/marked.min.js'],
  ['DOMPurify', ver('js/vendor/purify.min.js', /DOMPurify ([\d.]+)/), 'Apache-2.0 / MPL-2.0', 'https://github.com/cure53/DOMPurify', 'js/vendor/purify.min.js'],
  ['highlight.js', ver('js/vendor/highlight.min.js', /Highlight\.js v([\d.]+)/), 'BSD-3-Clause', 'https://highlightjs.org', 'js/vendor/highlight.min.js'],
  ['JSZip', ver('js/vendor/jszip.min.js', /JSZip v([\d.]+)/), 'MIT / GPL-3.0', 'https://stuk.github.io/jszip/', 'js/vendor/jszip.min.js'],
  ['lamejs', ver('js/vendor/lame.min.js', /v?(\d+\.\d+\.\d+)/), 'LGPL-3.0', 'https://github.com/zhuker/lamejs', 'js/vendor/lame.min.js'],
  ['Inter', '', 'SIL OFL 1.1', 'https://rsms.me/inter/', 'assets/fonts/inter-var.woff2'],
  ['Orbitron', '', 'SIL OFL 1.1', 'https://github.com/theleagueof/orbitron', 'assets/fonts/orbitron-var.woff2'],
  ['Space Grotesk', '', 'SIL OFL 1.1', 'https://github.com/floriankarsten/space-grotesk', 'assets/fonts/space-grotesk-var.woff2'],
  ['Share Tech Mono', '', 'SIL OFL 1.1', 'https://fonts.google.com/specimen/Share+Tech+Mono', 'assets/fonts/share-tech-mono.woff2'],
  ['JetBrains Mono', '', 'SIL OFL 1.1', 'https://www.jetbrains.com/lp/mono/', 'assets/fonts/jetbrains-mono-400.woff2'],
].filter((r) => fs.existsSync(path.join(ROOT, r[4])));
const body = rows.map((r) => `<tr><td><a href="${r[3]}" rel="noopener noreferrer">${esc(r[0])}</a></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td><code>${esc(r[4])}</code></td></tr>`).join('\n');
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'">
<title>开源许可 · Licenses · LOOPZLX</title><meta name="description" content="LOOPZLX 使用的第三方库与字体及其许可证 / Third-party libraries, fonts and licenses.">
<link rel="icon" href="../../assets/avatar.png"><script src="../../js/blog/blog-theme-init.js"></script>
<link rel="stylesheet" href="../../css/fonts.css"><link rel="stylesheet" href="../../css/style.css"><link rel="stylesheet" href="../../css/blog.css">
<style>.lic{width:100%;border-collapse:collapse;font-size:14px}.lic th,.lic td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--glass-border);vertical-align:top}.lic code{font-size:12px;color:var(--text-muted);word-break:break-all}.lic-wrap{overflow-x:auto}</style></head>
<body><header class="bl-top"><a class="bl-brand" href="../../load.html">LOOPZLX<b>/</b>LICENSES</a><nav class="bl-nav"></nav><div class="bl-tools"><a class="bl-btn" href="../../load.html">← 主页</a></div></header>
<main class="bl-main"><section class="bl-friends"><h1>开源许可 / Licenses</h1>
<p class="bl-muted">站点没有使用任何外部 CDN：下列库与字体全部随站点分发，版本由构建脚本从文件头读取（<code>node tools/build-licenses.mjs</code>）。音乐的版权归原作者所有，仅作个人展示。</p>
<div class="lic-wrap"><table class="lic"><thead><tr><th>名称</th><th>版本</th><th>许可证</th><th>文件</th></tr></thead><tbody>
${body}
</tbody></table></div></section></main></body></html>
`;
fs.mkdirSync(path.join(ROOT, 'html/licenses'), { recursive: true });
const out = path.join(ROOT, 'html/licenses/licenses.html');
if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== html) { fs.writeFileSync(out, html); console.log('→ html/licenses/licenses.html'); } else console.log('✓ licenses 已是最新');
