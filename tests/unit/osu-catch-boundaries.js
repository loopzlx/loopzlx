const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const OSU = {
 S:{notes:[],plateX:.5,songTime:0,mods:{},combo:0},
 util:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,rgba:()=>'',bisect:()=>0},
 modes:{},pal:()=>({secondary:'#fff',primary:'#fff',light:false,text:'#fff'}),
 hits:[],misses:[],bonuses:[],addHit:(r)=>OSU.hits.push(r),addMiss:()=>OSU.misses.push(1),
 audio:{catchFruit:()=>{}},addCatchBonus:(p,k)=>OSU.bonuses.push({p,k}),settings:{on:()=>false}
};
const ctx={window:{Osu:OSU},performance:{now:()=>1},Math,console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-catch.js','utf8'),ctx);
const M=OSU.modes.catch;
const judge=(type,x)=>M.judgeOne({time:0,x,type});
OSU.S.plateX=.5;
judge('fruit',.5); assert.strictEqual(OSU.hits.at(-1),'PERFECT','center should be perfect');
judge('fruit',.5+.13*.35); assert.strictEqual(OSU.hits.at(-1),'PERFECT','inside overlap zone is still 300 (catch has no tiers)');
judge('fruit',.5+.13*.48); assert.strictEqual(OSU.hits.at(-1),'PERFECT','near overlap edge is still 300');
judge('fruit',.5+.13*.75); assert.strictEqual(OSU.misses.length,1,'outside physical overlap should miss and break combo');
const hitCount=OSU.hits.length, missCount=OSU.misses.length;
judge('drop',.5+.13*.48); assert.strictEqual(OSU.bonuses.at(-1).k,'drop','droplet caught within catcher overlap');
judge('drop',.5+.13*.75); assert.strictEqual(OSU.bonuses.length,1,'missed droplet is neutral');
judge('tiny',.5+.13*.35); assert.strictEqual(OSU.bonuses.at(-1).k,'tiny','tiny caught in tighter radius');
judge('tiny',.5+.13*.75); assert.strictEqual(OSU.bonuses.length,2,'tiny miss is neutral');
assert.strictEqual(OSU.hits.length,hitCount,'droplets do not affect judgement counts');
assert.strictEqual(OSU.misses.length,missCount,'droplets do not break combo or add misses');
console.log('osu-catch-boundaries: PASS');
