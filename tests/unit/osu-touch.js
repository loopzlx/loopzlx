/* 触屏多指输入 + 判定窗口回归：node tests/osu-touch.js */
const assert = require('node:assert/strict');
global.window = { Osu: {} };
global.localStorage = { getItem() { return null; }, setItem() { } };
require('../../js/osu/osu-core.js');
require('../../js/osu/osu-touch.js');

const O = window.Osu, S = O.S, T = O.touch;

/* ---------- 1. 判定窗口照官方 difficultyRange ---------- */
function win(mode, od, key) { S.mode = mode; S.od = od; S.mods = {}; return O.util.win(key); }
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-9, `${label}: ${a} != ${b}`);

near(win('std', 5, 'PERFECT'), 49.5, 'std OD5 300');
near(win('std', 5, 'GREAT'), 99.5, 'std OD5 100');
near(win('std', 5, 'GOOD'), 149.5, 'std OD5 50');
near(win('std', 0, 'PERFECT'), 79.5, 'std OD0 300');
near(win('std', 10, 'PERFECT'), 19.5, 'std OD10 300');
near(win('std', 0, 'GREAT'), 139.5, 'std OD0 100');
near(win('std', 10, 'GREAT'), 59.5, 'std OD10 100');
near(win('std', 0, 'GOOD'), 199.5, 'std OD0 50');

near(win('taiko', 5, 'PERFECT'), 34.5, 'taiko OD5 great');
near(win('taiko', 5, 'GOOD'), 79.5, 'taiko OD5 ok');
near(win('taiko', 5, 'MISS'), 94.5, 'taiko OD5 miss');
near(win('taiko', 0, 'PERFECT'), 49.5, 'taiko OD0 great');
near(win('taiko', 10, 'PERFECT'), 19.5, 'taiko OD10 great');

near(win('mania', 5, 'PERFECT'), 16, 'mania OD5 perfect');
near(win('mania', 5, 'GREAT'), 48.5, 'mania OD5 320');
near(win('mania', 5, 'GOOD'), 81.5, 'mania OD5 300');
near(win('mania', 5, 'OK'), 111.5, 'mania OD5 200');
near(win('mania', 5, 'MEH'), 135.5, 'mania OD5 100');

/* ---------- 2. std：两指交替 ---------- */
T.reset('std');
let out = T.down(1, 100, 100, { mode: 'std', direct: () => true });
assert.deepEqual(out.map(e => e.k), ['move', 'down'], 'std 第一指：先挪光标再按键');
assert.equal(T.map.owner, T.map.touches[0]);

/* 第二指落在另一个圈上（直接触点）：抢走光标，用右键 */
out = T.down(2, 300, 100, { mode: 'std', direct: () => true });
assert.deepEqual(out.map(e => e.k), ['move', 'down'], 'std 第二指：接管光标并按键');
assert.equal(T.map.owner, T.map.touches[1], '直接触点接管光标');

/* 抬起第一指：只松自己的键，光标仍归第二指 */
out = T.up(1);
assert.deepEqual(out.map(e => e.k), ['up'], 'std 第一指抬起只松自己的键');
assert.equal(T.map.owner, T.map.touches[0], '光标留在仍按着的那根手指上');
out = T.up(2);
assert.deepEqual(out.map(e => e.k), ['up'], 'std 最后一指抬起');
assert.equal(T.map.owner, null, '全部松开后光标无主');

/* 非直接触点、且原持有者几乎没动 → 新手指接管 */
T.reset('std');
T.down(1, 10, 10, { mode: 'std', direct: () => false });
out = T.down(2, 20, 20, { mode: 'std', direct: () => false });
assert.equal(T.map.owner, T.map.touches[1], '原持有者移动 < 100 单位，新手指接管');
assert.deepEqual(out.map(e => e.k), ['move', 'down']);

/* 非直接触点、原持有者已经拖出 100 单位 → 新手指不带光标，原持有者被松键 */
T.reset('std');
T.down(1, 100, 100, { mode: 'std', direct: () => false });
T.move(1, 260, 100, { mode: 'std' });
const t1 = T.map.touches[0];
assert.ok(t1.dist >= 100, '累计移动距离要按每个触点各自记 ' + t1.dist);
out = T.down(2, 500, 500, { mode: 'std', direct: () => false });
assert.equal(T.map.owner, t1, '拖过 100 单位后光标不换手');
assert.deepEqual(out.map(e => e.k), ['up', 'down'], '原持有者松键、新手指改按右键（两指交替打串）');
assert.equal(t1.action, null, '原持有者此后不再算按键');

/* ---------- 3. mania：同列多指只收发一次 ---------- */
T.reset('mania');
const geo = { mode: 'mania', w: 800, h: 400, cols: 4 };
out = T.down(11, 100, 300, geo);
assert.deepEqual(out, [{ k: 'down', lane: 0 }], 'mania 第一列按下');
out = T.down(12, 120, 320, geo);
assert.deepEqual(out, [], '同列第二指不重复按键');
out = T.up(11);
assert.deepEqual(out, [], '同列还剩一指时不松键');
out = T.up(12);
assert.deepEqual(out, [{ k: 'up', lane: 0 }], '同列最后一指抬起才松键');
out = T.down(13, 780, 100, geo);
assert.deepEqual(out, [{ k: 'down', lane: 3 }], 'mania 最右一列按 3');
T.reset('mania');

/* ---------- 4. taiko：四区 KDDK ---------- */
const tg = { mode: 'taiko', w: 800, h: 400 };
T.reset('taiko');
assert.equal(T.map.laneAt(380, 200, tg), 0, '中心偏左 = don 左');
assert.equal(T.map.laneAt(390, 200, tg), 0, '中心附近偏左 = don 左');
assert.equal(T.map.laneAt(420, 200, tg), 2, '中心偏右 = don 右');
assert.equal(T.map.laneAt(120, 200, tg), 1, '左边 = ka 左');
assert.equal(T.map.laneAt(700, 200, tg), 3, '右边 = ka 右');
out = T.down(21, 700, 200, tg);
assert.deepEqual(out, [{ k: 'down', lane: 3 }], 'taiko 右侧按下 → ka 右');
out = T.down(22, 405, 200, tg);
assert.deepEqual(out, [{ k: 'down', lane: 2 }], 'taiko 另一指按中心 → don 右（多指互不打断）');
assert.equal(T.map.touches.length, 2, '两根手指同时按着');
out = T.releaseAll();
assert.equal(out.length, 2, 'releaseAll 把两指都松开');
assert.equal(T.map.touches.length, 0, '触点清空');

/* ---------- 5. taiko 判定档位只有 300 / 100 ---------- */
const taiko = require('../../js/osu/osu-mode-taiko.js') || window.Osu.modes && window.Osu.modes.taiko;
const M = window.Osu.modes && window.Osu.modes.taiko;
if (M && M.tierUp) {
  assert.equal(M.tierUp('PERFECT'), 'GREAT');
  assert.equal(M.tierUp('GOOD'), 'OK');
  assert.equal(M.tierUp('OK'), 'MISS');
  assert.equal(M.tierUp('MEH'), 'MISS');
}

console.log('PASS: osu touch mapper (std 两指交替 / mania 同列 / taiko 四区) + 官方判定窗口');