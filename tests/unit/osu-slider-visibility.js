/* osu!std 长滑条可见性：头越过判定线后必须继续画到 endTime
   （历史 bug：只按 t-0.45 取窗口，3 秒滑条滑到 1 秒整条被抽掉 → "音符中途消失"） */
const assert = require('assert'), vm = require('vm'), fs = require('fs');

function bisect(list, t) {
  let lo = 0, hi = list.length - 1, ans = list.length;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (list[mid].time >= t) { ans = mid; hi = mid - 1; } else lo = mid + 1; }
  return ans;
}
const OSU = {
  S: { notes: [], mods: {}, cs: 4, cursor: { x: 0, y: 0, down: true } },
  util: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t, rgba: () => 'rgba(255,255,255,1)', bisect, win: () => 100, difficultyRange: (od, a, b, c) => b },
  modes: {}, pal: () => ({ primary: '#f0a', secondary: '#0af', text: '#fff', light: false }),
  settings: { num: (k, d) => d, on: () => false }
};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-standard.js', 'utf8'), { window: { Osu: OSU }, performance: { now: () => 1 }, Math, console });
const M = OSU.modes.std;

/* 记录所有 canvas 绘制调用 */
function makeCtx(ops) {
  const grad = { addColorStop() {} };
  const base = {
    createRadialGradient: () => grad, createLinearGradient: () => grad,
    measureText: () => ({ width: 10 }), save() {}, restore() {}, translate() {}, rotate() {}, setTransform() {},
    canvas: { width: 1280, height: 800 }
  };
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      return function () { ops.push(String(k)); };
    },
    set() { return true; }
  });
}

const chart = { cs: 4, ar: 5, od: 5, objects: [
  { type: 'slider', time: 0, endTime: 3, x: 100, y: 100, ex: 400, ey: 300, slides: 1,
    path: { length: 400, cumulative: [0, 400], points: [{ x: 100, y: 100 }, { x: 400, y: 300 }] } }
] };
OSU.S.notes = M.build(chart);
assert(OSU.S.notes.length === 1, 'one slider built');
const note = OSU.S.notes[0];
const l = { w: 1280, h: 800 };
M.layout(l);

/* 1) 头刚过：t = 1.5（dt = -1.5）——正在滑，必须照画 */
let ops = [];
note.holding = true;
M.draw(makeCtx(ops), 1.5, l);
assert(ops.length > 0, 'a slider being held must keep drawing after its head passes');

/* 2) miss 了头、没在滑：原版仍把滑条画到结束 */
ops = [];
note.holding = false; note.judged = true;
M.draw(makeCtx(ops), 2.2, l);
assert(ops.length > 0, 'a missed slider body should still be drawn until its end time');

/* 3) 过了 endTime 就该收掉 */
ops = [];
note.holding = false;
M.draw(makeCtx(ops), 3.6, l);
assert(ops.length === 0, 'slider must be dropped after its end time');

/* 4) 转盘整段都要在（原有行为不能回退） */
OSU.S.notes = [{ type: 'spinner', time: 0, endTime: 4, x: 256, y: 192 }];
ops = [];
M.draw(makeCtx(ops), 3.0, l);
assert(ops.length > 0, 'spinner stays visible for its whole duration');

console.log('std slider visibility after head passes: PASS');
