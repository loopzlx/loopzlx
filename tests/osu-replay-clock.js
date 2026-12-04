const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
let perf = 1000;
const seekEvents = Array.from({ length: 350 }, (_, i) => [i, 0, 0, 0]);
const saved = [{ chart: { title: 'Clock Test', objects: [] }, events: [], mode: 'std', speed: 1, mods: {} },
  { chart: { title: 'Seek Drain Test', objects: [] }, events: seekEvents, mode: 'std', speed: 1, mods: {} }];
let hits = 0;
const OSU = { S: { songTime: 0, speed: 1, notes: [], score: 0, maxCombo: 0, health: 1 },
  game: { start(chart) { OSU.S.songTime = -100; OSU.S.songEnd = 500; OSU.S.running = true; OSU.S.replay = null; OSU.S.notes = []; } },
  audio: {}, ui: { showView() {}, }, log() {}, addMiss() {}, addHit() { hits++; },
  util: {}, popup() {}, spark() {} };
const context = { window: { Osu: OSU }, performance: { now: () => perf }, Date, Math, JSON,
  document: { hidden: false, getElementById: () => null, createElement: () => ({ style: {}, appendChild() {}, addEventListener() {} }), body: { appendChild() {} } },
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
context.document.hidden = true; perf += 100; assert(Math.abs(R.clock() - 0.841) < 1e-9, 'hidden document freezes replay');
context.document.hidden = false; perf += 100; assert(Math.abs(R.clock() - 1.041) < 1e-9, 'visible resume continues from fresh anchor');
assert(R.play(1), 'seek test replay should initialize');
R.seek(300);
assert.strictEqual(OSU.S.replay.i, 301, 'seek reconstructs all 301 events through target, beyond the normal 200-event frame cap');
assert.strictEqual(hits, 301, 'seek rebuild applies every pre-target judgement exactly once');
console.log('osu-replay-clock: PASS (frame drops, stall recovery, hold, rate, visibility, full seek reconstruction)');
