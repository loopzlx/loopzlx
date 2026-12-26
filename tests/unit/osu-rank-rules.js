/* Rank heuristics regression. These are simulation rules, not official rank parity. */
const assert = require('node:assert/strict');
global.window = { Osu: {} };
global.localStorage = { getItem(){ return null; }, setItem(){} };
require('../../js/osu/osu-core.js');
const O = window.Osu, S = O.S;
function rank(mode, acc, counts, judged, failed=false) {
  S.mode=mode; S.counts=counts; S.judged=judged; S.failed=false;
  return O.rankOf(acc, failed);
}
assert.equal(rank('std',100,{GREAT:100},100),'SS');
assert.equal(rank('std',100,{GREAT:99,MISS:1},100),'S');
assert.equal(rank('std',96,{GREAT:95,MEH:5},100),'A');
assert.equal(rank('taiko',94,{GREAT:94,OK:6},100),'A');
assert.equal(rank('mania',85,{PERFECT:80,GOOD:20},100),'B');
assert.equal(rank('catch',100,{GREAT:99,BREAK:1},100),'S');
assert.equal(rank('mania',100,{PERFECT:100},100,true),'F');
console.log('PASS: osu rank heuristic with fail, miss, break, and low-judgment constraints');
