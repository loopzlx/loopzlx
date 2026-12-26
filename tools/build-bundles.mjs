// 首屏脚本打包：把 load.html 原先串行拉的 13 个 js 拼成 2 个包。
// 源码仍是 js/app/*.js、js/loaders/*.js（逐个改，别改产物）；改完跑 npm run build 自动重拼。
// 用法：node tools/build-bundles.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version;
const OUT = path.join(ROOT, 'js/bundles');

/* 顺序即执行顺序，别随手调：audio-player 要先于 main，celeste 要先于 blog（后者负责触发 boot.chain） */
const BUNDLES = {
  core: [
    'js/app/ui/achievements.js',
    'js/app/ui/site-nav.js',
    'js/app/oauth.js',
    'js/app/ui/audio-player.js',
    'js/app/main.js',
    'js/app/ui/gallery.js',
    'js/app/ui/cmdk.js',
  ],
  /* 首帧用不到：频谱/主题挑submenu/离线小标（effects）+ 存档码面板与自检（savecode） */
  deferred: [
    'js/app/stats.js',
    'js/app/ui/effects.js',
    'js/app/preload.js',
    'js/app/savecode.js',
  ],
  loaders: [
    'js/loaders/osu.js',
    'js/loaders/gamehub.js',
    'js/loaders/celeste.js',
    'js/loaders/tools.js',
    'js/loaders/blog.js',
    'js/loaders/frames.js',
  ],
};

fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [name, files] of Object.entries(BUNDLES)) {
  const parts = files.map((f) => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm, '');
    return '/* ==== ' + f + ' ==== */\n' + src.replace(/\s+$/, '');
  });
  const head = '/* LOOPZLX bundle:' + name + ' v' + VERSION + ' — 由 tools/build-bundles.mjs 生成，别手改。\n' +
    '   源码：' + files.join('、') + ' */\n';
  const out = head + parts.join('\n;\n') + '\n';
  const file = path.join(OUT, name + '.js');
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (old !== out) { fs.writeFileSync(file, out); console.log('  bundle →', 'js/bundles/' + name + '.js', (out.length / 1024).toFixed(1) + 'KB'); }
}
for (const f of fs.readdirSync(OUT)) {
  if (f.endsWith('.js') && !BUNDLES[f.replace(/\.js$/, '')]) fs.unlinkSync(path.join(OUT, f));
}
console.log('✓ bundles', Object.keys(BUNDLES).map((k) => k + '.js').join(' + '), 'v' + VERSION);