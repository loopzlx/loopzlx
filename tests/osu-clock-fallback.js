const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
let perf = 1000;
const OSU = {
 S:{songTime:2,songStartAt:0,speed:1,clockMode:'audio',clockSkew:0,lastFrame:perf,paused:false,running:false,mods:{}},
 util:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))}, modes:{},
 audio:{isLive:()=>false,now:()=>0,resume:()=>{},suspend:()=>{},stopBuffer:()=>{}},
 ui:{showPause:()=>{},showCountdown:()=>{},showView:()=>{}},
 settings:{num:()=>0,on:()=>false},
};
const context={performance:{now:()=>perf},document:{hidden:false,getElementById:()=>null,addEventListener:()=>{},removeEventListener:()=>{},querySelectorAll:()=>[]},window:{Osu:OSU,addEventListener:()=>{},removeEventListener:()=>{}},requestAnimationFrame:()=>{},setInterval:()=>1,clearInterval:()=>{},Math,console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-game.js','utf8'),context);
const G=OSU.game;
// Transition audio -> wall: establishes anchor at current song time.
assert.strictEqual(G.songTime(),2);
perf += 100;
const first=G.songTime();
const second=G.songTime();
assert.strictEqual(first,second,'multiple reads in same frame must not accumulate elapsed time');
assert(Math.abs(first-2.1)<1e-9,'wall fallback advances by elapsed real time');
perf += 500;
assert(Math.abs(G.songTime()-2.6)<1e-9,'fallback time tracks wall-clock anchor');
// Pause gap: simulate resume anchor reset, no countdown gap added.
OSU.S.songTime=2.6; OSU.S.wallClockAnchor=perf; OSU.S.wallSongAnchor=2.6;
perf += 3000;
OSU.S.wallClockAnchor=perf; OSU.S.wallSongAnchor=OSU.S.songTime;
perf += 50;
assert(Math.abs(G.songTime()-2.65)<1e-9,'resume re-anchor excludes pause countdown');
console.log('osu-clock-fallback: PASS (single-read stability, wall-clock progression, resume anchor)');
