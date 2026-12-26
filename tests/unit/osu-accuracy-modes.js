/* Mode-specific accuracy regression: node tests/osu-accuracy-modes.js */
const assert = require('node:assert/strict');
global.window = { Osu: {} };
global.localStorage = { getItem(){ return null; }, setItem(){} };
require('../../js/osu/osu-core.js');
const O = window.Osu, S = O.S;
function check(mode, counts, judged, expected, label) {
  S.mode = mode; S.counts = counts; S.judged = judged;
  assert.ok(Math.abs(O.acc() - expected) < 1e-9, `${label}: ${O.acc()} != ${expected}`);
}
check('taiko', { GREAT: 10 }, 10, 100, 'Taiko full 300 accuracy');
check('taiko', { GREAT: 1, OK: 1, MEH: 1, MISS: 1 }, 4, 37.5, 'Taiko 300/100/50/miss');
check('std', { GREAT: 3, OK: 1, MEH: 1, MISS: 1 }, 6, 58.333333333333336, 'standard weights');
check('catch', { GREAT: 5, OK: 1, MISS: 1 }, 7, 76.19047619047619, 'catch mapped weights');
check('mania', { PERFECT: 1, GREAT: 1, GOOD: 1, OK: 1, MEH: 1, MISS: 1 }, 6, 50.520833333333336, 'mania 320 scale');
check('mania', { PERFECT: 4 }, 4, 100, 'mania perfect');
console.log('PASS: osu accuracy mode weights (std/catch/taiko 300 scale, mania 320 scale)');
