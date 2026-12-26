/* Standalone regression test for osu slider path/timing parser. Run: node tests/osu-slider-parser.js */
const assert = require('node:assert/strict');
global.window = { Osu: { S: {} } };
require('../../js/osu/osu-beatmap.js');
const source = `osu file format v14
[General]
Mode:0
[Difficulty]
CircleSize:4
OverallDifficulty:5
SliderMultiplier:1.4
SliderTickRate:1
[TimingPoints]
0,500,4,2,1,100,1,1
1000,-50,4,2,1,100,0,0
[HitObjects]
100,100,2000,2,0,B|200:100|200:200,2,280
100,100,4000,2,0,L|300:100,1,200
100,100,5000,2,0,P|150:150|200:100,1,140
100,100,6000,2,0,C|150:100|200:100|250:100,1,150
`;
const chart = window.Osu.bm.parseOsu(source);
assert.equal(chart.objects.length, 4);
assert.equal(chart.bpm, 120);
assert.equal(chart.sliderMultiplier, 1.4);
for (const object of chart.objects) {
  assert.ok(object.path && object.path.points.length > 1, `${object.curveType} samples`);
  assert.ok(Math.abs(object.path.length - object.length) < .02, `${object.curveType} path clipped to declared length`);
  assert.ok(object.endTime > object.time);
}
assert.equal(chart.objects[0].sliderVelocity, 2);
assert.ok(Math.abs(chart.objects[0].endTime - 3) < .001, 'SV affects slider duration');
console.log('PASS: osu slider parser B/L/P/C paths, clipping, inherited timing and SV duration');
