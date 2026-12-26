/* osu!std 原版换算：CS 半径 / AR preempt / HR·EZ / stacking / combo 序号与颜色 */
const assert = require('assert'), vm = require('vm'), fs = require('fs');
const OSU = {
  S: { notes: [], mods: {}, cs: 4 },
  util: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t, rgba: () => '', bisect: () => 0, win: () => 100 },
  modes: {}, pal: () => ({}), settings: { num: (k, d) => d, on: () => false }
};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-standard.js', 'utf8'), { window: { Osu: OSU }, performance: { now: () => 1 }, Math, console });
const M = OSU.modes.std, near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, a + ' !~ ' + b);

/* CS 半径：54.4 − 4.48·CS（CS5 → 32，CS0 → 54.4） */
near(M.difficulty({ cs: 5, ar: 5 }).radius, 32); near(M.difficulty({ cs: 0, ar: 5 }).radius, 54.4);
/* AR → preempt：AR0 1800ms，AR5 1200ms，AR10 450ms */
near(M.difficulty({ cs: 4, ar: 0 }).preempt, 1.8); near(M.difficulty({ cs: 4, ar: 5 }).preempt, 1.2); near(M.difficulty({ cs: 4, ar: 10 }).preempt, 0.45);
/* 老格式没有 AR → 用 OD */
near(M.difficulty({ cs: 4, od: 8 }).preempt, 1.2 - 0.75 * 3 / 5);
/* HR：CS×1.3、AR×1.4 封顶 10；EZ 减半 */
let d = M.difficulty({ cs: 4, ar: 8 }, { HR: true }); near(d.cs, 5.2); near(d.ar, 10);
d = M.difficulty({ cs: 8, ar: 9 }, { HR: true }); near(d.cs, 10);
d = M.difficulty({ cs: 4, ar: 8 }, { EZ: true }); near(d.cs, 2); near(d.ar, 4);

/* stacking：同位置连续圆圈按时间倒序成链，最早的偏得最多（向左上） */
const C = (t, x, y) => ({ type: 'circle', time: t, x, y });
let objs = [C(1, 100, 100), C(1.2, 100, 100), C(1.4, 100, 100), C(1.6, 300, 300)];
let st = M.applyStacking(objs, 1200, 0.7, 4);
assert.deepStrictEqual(Array.from(st.heights), [2, 1, 0, 0], 'earlier objects get the higher stack');
assert(st.offset < 0, 'offset goes up-left');
/* 间隔超过 preempt×leniency 不堆叠 */
st = M.applyStacking([C(1, 50, 50), C(3, 50, 50)], 1200, 0.7, 4);
assert.deepStrictEqual(Array.from(st.heights), [0, 0]);
/* 位置差 ≥3px 不堆叠 */
st = M.applyStacking([C(1, 50, 50), C(1.2, 54, 50)], 1200, 0.7, 4);
assert.deepStrictEqual(Array.from(st.heights), [0, 0]);
/* 圆圈落在滑条尾上：滑条尾“压”着圆圈，圆圈不动、滑条整体上移 */
const sl = { type: 'slider', time: 1, endTime: 1.5, x: 10, y: 10, ex: 200, ey: 200 };
st = M.applyStacking([sl, C(1.6, 200, 200)], 1200, 0.7, 4);
assert.deepStrictEqual(Array.from(st.heights), [0, -1], 'circle on a slider tail is pushed the other way');

/* build：combo 序号 / 颜色 / HR 翻转 / 堆叠位移 */
const chart = { cs: 4, ar: 5, od: 5, stackLeniency: 0.7, colours: ['#ff0000', '#00ff00'],
  objects: [
    { type: 'circle', time: 1, x: 100, y: 100, newCombo: true }, { type: 'circle', time: 2, x: 200, y: 50 },
    { type: 'circle', time: 3, x: 300, y: 80, newCombo: true }, { type: 'circle', time: 3.5, x: 300, y: 80 }] };
OSU.S.mods = {};
let notes = M.build(chart);
assert.deepStrictEqual(Array.from(notes).map(n => n.idx), [1, 2, 1, 2], 'combo numbers restart at New Combo');
assert.deepStrictEqual(Array.from(notes).map(n => n.color), ['#ff0000', '#ff0000', '#00ff00', '#00ff00'], 'combo colours rotate on New Combo');
assert(notes[2].x < 300 && notes[2].y < 80 && notes[3].x === 300, 'stacked earlier circle shifted up-left, latest stays');
OSU.S.mods = { HR: true };
notes = M.build({ ...chart, objects: chart.objects.slice(0, 2) });
near(notes[0].y, 284); near(notes[1].y, 334);
assert(M.radius() > 0);
console.log('osu-std-fidelity: PASS');
