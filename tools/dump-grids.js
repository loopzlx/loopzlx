/* 把内置关卡的矩形还原成字符网格（给 tools/bake-terrain.py 用）
   用法：node tools/dump-grids.js > /tmp/grids-own.json */
const fs = require('fs'), vm = require('vm'), path = require('path');
const DIR = path.join(__dirname, '..', 'js', 'celeste');
const S = { console, Math, Object, Array, JSON, Uint8Array, isNaN, parseInt, parseFloat,
  window: {}, document: { addEventListener() {}, createElement() { return { style: {} }; }, head: { appendChild() {} }, documentElement: {} } };
S.window.window = S.window; S.globalThis = S; vm.createContext(S); S.window.addEventListener = () => {};
['celeste-core.js', 'celeste-entities.js', 'celeste-player.js', 'celeste-level.js', 'celeste-level-1a.js']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), S));
const out = {};
S.window.Celeste.LEVELS.forEach(l => {
  const d = l.data;
  const grid = Array.from({ length: d.h }, () => Array(d.w).fill('0'));
  (d.rects || []).forEach(([x, y, w, h]) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (grid[j] && i < d.w) grid[j][i] = '1';
  });
  out[l.id] = { cols: d.w, rows: d.h, fg: grid.map(r => r.join('')), bg: grid.map(() => '0'.repeat(d.w)) };
});
process.stdout.write(JSON.stringify(out));
