const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
let perf = 1000;
const seekEvents = Array.from({ length: 350 }, (_, i) => [i * 1000, 'GREAT', 0, 0]);
const seekObjects = Array.from({ length: 350 }, (_, i) => ({ time: i, type: 'circle' }));
const saved = [
  { v: 2, at: 1, mode: 'std', title: 'Clock Test', version: '', score: 0, acc: 100, maxCombo: 0, mods: {}, speed: 1, dur: 500, noteCount: 1,
    events: [[0, 'GREAT', 0, 0], [1000, 'GREAT', 0, 0]],
    chart: { title: 'Clock Test', version: '', objects: [{ time: 0, type: 'circle' }] } },
  { v: 2, at: 2, mode: 'std', title: 'Seek Drain Test', version: '', score: 0, acc: 100, maxCombo: 0, mods: {}, speed: 1, dur: 350, noteCount: 350,
    events: seekEvents,
    chart: { title: 'Seek Drain Test', version: '', objects: seekObjects } }
];
let hits = 0;
const logs = [], toasts = [];
const OSU = {
  S: { songTime: 0, speed: 1, notes: [], score: 0, maxCombo: 0, health: 1, mods: {}, mode: 'std' },
  game: { start(chart, mode) {
    OSU.S.songTime = -100; OSU.S.running = true; OSU.S.replay = null; OSU.S.chart = chart;
    OSU.S.songEnd = chart.objects.length > 10 ? 350 : 500;
    OSU.S.notes = (chart.objects || []).map((o) => ({ time: o.time, judged: false }));
    if (mode) OSU.S.mode = mode;
  } },
  bm: { buildNotes: (chart) => (chart.objects || []).slice() },
  modes: { std: {} },
  audio: { now: () => 0, playBuffer: () => {}, stopBuffer: () => {} },
  ui: { showView() {}, toast: (m) => toasts.push(m) },
  log(m) { logs.push(m); }, addMiss() {}, addHit() { hits++; }, util: {}, popup() {}, spark() {}
};
const context = { window: { Osu: OSU }, performance: { now: () => perf }, Date, Math, JSON,
  document: { hidden: false, getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
    createElement: () => ({ style: {}, appendChild() {}, addEventListener() {}, querySelector: () => null }) },
  localStorage: { getItem: () => JSON.stringify(saved), setItem() {}, removeItem() {} },
  requestAnimationFrame() {}, setInterval() {}, clearInterval() {}, console };
vm.runInNewContext(fs.readFileSync('js/osu/osu-replay.js', 'utf8'), context);
const R = OSU.replay;
assert(R.play(0), 'replay should initialize');
let r = OSU.S.replay; r.t = 0; r.lastPerf = perf;
perf += 16; assert(Math.abs(R.clock() - 0.016) < 1e-9, '16ms frame advances');
assert.strictEqual(R.clock(), r.t, 'same timestamp read does not advance');
perf += 200; assert(Math.abs(R.clock() - 0.216) < 1e-9, '200ms dropped frame is fully accounted');
perf += 500; assert(Math.abs(R.clock() - 0.716) < 1e-9, '500ms frame is accounted at stall boundary');
perf += 1000; assert(Math.abs(R.clock() - 0.716) < 1e-9, 'long suspension does not jump replay');
perf += 25; assert(Math.abs(R.clock() - 0.741) < 1e-9, 'clock resumes after suspension');
r.hold = true; perf += 100; assert(Math.abs(R.clock() - 0.741) < 1e-9, 'hold freezes time while refreshing anchor');
r.hold = false; r.rate = 2; perf += 50; assert(Math.abs(R.clock() - 0.841) < 1e-9, 'rate multiplier applied');
r.rate = 1; context.document.hidden = true; perf += 100; assert(Math.abs(R.clock() - 0.841) < 1e-9, 'hidden document freezes replay');
context.document.hidden = false; perf += 100; assert(Math.abs(R.clock() - 0.941) < 1e-9, 'visible resume continues from fresh anchor without hidden-time jump');
assert(R.play(1), 'seek test replay should initialize');
R.seek(300);
assert.strictEqual(OSU.S.replay.i, 301, 'seek reconstructs all 301 events through target, beyond the normal 200-event frame cap');
assert.strictEqual(hits, 301, 'seek rebuild applies every pre-target judgement exactly once');
assert.strictEqual(toasts.length, 0, 'valid v2 replays should not show error toasts: ' + toasts.join(' / '));
console.log('osu-replay-clock: PASS (frame drops, stall recovery, hold, rate, visibility, full seek reconstruction)');
