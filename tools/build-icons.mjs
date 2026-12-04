// 把 tools/icons/src/*.svg 编译成 css/icons.css（CSS mask）。用法：node tools/build-icons.mjs
// 图标：Font Awesome Free 7.1.0 (CC BY 4.0)，署名保留在各 SVG 的注释里。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'tools/icons/src');
// 旧版（FA 5/6）类名 → 实际文件名
const ALIAS = { 'times': 'xmark', 'exclamation-triangle': 'triangle-exclamation' };
const files = readdirSync(SRC).filter(f => f.endsWith('.svg')).sort();
let css = `/* 由 tools/build-icons.mjs 生成，请勿手改。图标：Font Awesome Free 7.1.0, CC BY 4.0 (https://fontawesome.com/license/free)。
   用法与 Font Awesome 兼容：<i class="fas fa-play"></i>、<i class="fab fa-github"></i>、fa-spin。颜色跟随 currentColor，大小跟随 font-size。 */
.fa, .fas, .fab, .fa-solid, .fa-brands { display: inline-block; width: 1em; height: 1em; vertical-align: -0.125em; background: transparent; flex: none; }
.fa-spin { animation: lzx-fa-spin 1s linear infinite; }
@keyframes lzx-fa-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .fa-spin { animation-duration: 3s; } }
`;
const enc = (svg) => encodeURIComponent(svg.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim()).replace(/'/g, '%27').replace(/"/g, '%22');
const rule = (names, svg) => {
  const sel = names.map(n => '.fa-' + n).join(', ');
  const u = 'url("data:image/svg+xml,' + enc(svg) + '")';
  return `${sel} { background-color: currentColor; -webkit-mask: ${u} center / contain no-repeat; mask: ${u} center / contain no-repeat; }\n`;
};
for (const f of files) {
  const name = f.replace(/\.svg$/, '');
  const names = [name, ...Object.keys(ALIAS).filter(k => ALIAS[k] === name)];
  css += rule(names, readFileSync(join(SRC, f), 'utf8'));
}
writeFileSync(join(root, 'css/icons.css'), css);
console.log('icons.css:', files.length, 'icons,', css.length, 'bytes');
