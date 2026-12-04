const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const hits = [];
const S = { keys: [], labels: [], held: [], notes: [], cursor: {x:256,y:192,down:false}, mods:{AT:false}, od:5 };
const OSU = { S, util:{ clamp:(v,a,b)=>Math.max(a,Math.min(b,v)), lerp:(a,b,t)=>a+(b-a)*t, win:()=>0.18, judge:()=> 'PERFECT', bisect:()=>0 }, modes:{}, audio:{sliderTick(){},hitSfx(){}}, addHit:(r)=>hits.push(r), addMiss:()=>hits.push('MISS'), recordHit(){}, pal:()=>({primary:'#a0f',secondary:'#f0a',text:'#fff'}), settings:{num:()=>100,on:()=>false}, mods:{} };
const ctx={window:{Osu:OSU},performance:{now:()=>0},Math,console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-standard.js','utf8'),ctx);
const M=OSU.modes.std; M.build({objects:[{type:'spinner',time:0,endTime:2}]}); S.notes=M.build({objects:[{type:'spinner',time:0,endTime:2}]}); M.layout({w:512,h:384});
const n=S.notes[0]; S.cursor.down=true;
// Sweep 4.2 turns over spinner duration in increments below the teleport filter.
for(let i=0;i<=42;i++){ const t=i/21; const a=i*(Math.PI*2*4.2/42); S.cursor.x=256+100*Math.cos(a); S.cursor.y=192+100*Math.sin(a); M.update(t); }
assert(n.spins>4 && n.rotation>Math.PI*8,'rotation should be measured from cursor angular movement');
assert(n.requiredSpins>=1.15,'required rotations should be initialized from duration and OD');
S.cursor.down=false; M.update(2.1);
assert(n.judged,'spinner should judge after end time');
assert(hits.includes('PERFECT'),'rotations meeting target should give perfect');
console.log('spinner angular tracking, required rotation, completion: PASS');
