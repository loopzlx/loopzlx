const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const OSU = {
  S: { notes: [], plateX: .5, songTime: 0, mods: {}, combo: 0 },
  util: { clamp: (v,a,b)=>Math.max(a,Math.min(b,v)), lerp:(a,b,t)=>a+(b-a)*t, rgba:()=>'', bisect:(arr,t)=>{let i=0;while(i<arr.length&&arr[i].time<t)i++;return i;} },
  modes: {}, pal:()=>({secondary:'#fff',primary:'#fff',light:false,text:'#fff'}),
  addHit:()=>{}, addMiss:()=>{}, audio:{catchFruit:()=>{}}, settings:{on:()=>false}
};
const ctx={window:{Osu:OSU}, performance:{now:()=>0}, Math, console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-catch.js','utf8'),ctx);
const M=OSU.modes.catch; M.reset();
OSU.S.notes=[{time:.35,x:.9,type:'fruit',judged:false}]; OSU.S.songTime=0;
M.press(1); M.tick(.1); assert(M.isHyperdash(),'moving toward far fruit should trigger dash');
assert(OSU.S.plateX>.5+1.55*.1,'dash speed should exceed base speed');
M.release(1); M.tick(.1); assert(!M.isHyperdash(),'released direction disables dash');
OSU.S.plateX=.5; M.press(0); M.tick(.1); assert(!M.isHyperdash(),'wrong direction should not hyperdash');
OSU.S.notes=[{time:.2,x:.62,type:'fruit',judged:false}]; OSU.S.plateX=.5; M.press(1); M.tick(.1); assert(!M.isHyperdash(),'near fruit should use normal movement');
OSU.S.notes=[{time:.1,x:.8,type:'fruit',judged:false},{time:.15,x:.1,type:'fruit',judged:false}]; assert.strictEqual(M.nearestTarget(0,.62).x,.8,'nearest upcoming target by time');
console.log('osu-catch-hyperdash: PASS');
