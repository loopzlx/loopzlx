const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const OSU = {
 S:{notes:[],plateX:.2,songTime:0,mods:{},combo:0,held:[]},
 util:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,rgba:()=>'',bisect:()=>0},
 modes:{},pal:()=>({secondary:'#fff',primary:'#fff',light:false,text:'#fff'}),
 addHit:()=>{},addMiss:()=>{},audio:{catchFruit:()=>{}},settings:{on:()=>false}
};
const ctx={window:{Osu:OSU},performance:{now:()=>1},Math,console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-catch.js','utf8'),ctx);
const M=OSU.modes.catch;
function simulate(parts, start=.2, target=.8, dir=1){
 M.reset(); OSU.S.plateX=start; OSU.S.songTime=0;
 OSU.S.notes=[{x:target,time:.3,judged:false,type:'fruit'}];
 M.press(dir===1?1:0); parts.forEach(dt=>M.moveByTime(dt)); M.release(dir===1?1:0);
 return {x:OSU.S.plateX,dash:M.isHyperdash()};
}
const total=.2;
const a=simulate([total]);
const b=simulate(Array(4).fill(total/4));
const c=simulate(Array(12).fill(total/12));
const d=simulate(Array(60).fill(total/60));
assert(Math.abs(a.x-b.x)<1e-10,'single-frame and 20fps movement should match');
assert(Math.abs(a.x-c.x)<1e-10,'single-frame and 60fps movement should match');
assert(Math.abs(a.x-d.x)<1e-10,'single-frame and 300fps movement should match');
assert(a.x>.2,'movement should progress');
assert(a.x<=.98,'catcher remains within bounds');

/* This duration crosses the Hyperdash distance threshold during a frame.
   The integration should split the frame at that threshold, independent of cadence. */
const cross=.11;
const crossing1=simulate([cross],.2,.8);
const crossing20=simulate(Array(20).fill(cross/20),.2,.8);
const crossing60=simulate(Array(60).fill(cross/60),.2,.8);
assert(Math.abs(crossing1.x-crossing20.x)<1e-10,'Hyperdash threshold crossing should be cadence-independent at 20fps');
assert(Math.abs(crossing1.x-crossing60.x)<1e-10,'Hyperdash threshold crossing should be cadence-independent at 60fps');
assert(crossing1.x>.2,'Hyperdash crossing advances catcher');

const left=simulate(Array(12).fill(.2/12),.8,.2,-1);
assert(left.x<.8,'left input should move catcher left');
const edge=simulate([.25,.25,.25],.9,.1,1);
assert.strictEqual(edge.x,.98,'movement clamps at right edge even across multiple frames');
/* Long-stall policy: movement intentionally bounds a single update to 250ms. */
const stall=simulate([.5],.2,.8);
const bounded=simulate([.25],.2,.8);
assert(Math.abs(stall.x-bounded.x)<1e-10,'single update is capped at 250ms to avoid huge stall jumps');
console.log('osu-catch-framerate: PASS (cadence, hyperdash threshold, direction, bounds, stall cap)');
