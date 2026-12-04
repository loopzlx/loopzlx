const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const OSU = {
 S:{notes:[],plateX:.5,songTime:0,mods:{},combo:0},
 util:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,rgba:()=>'',bisect:(arr,t)=>{let i=0;while(i<arr.length&&arr[i].time<t)i++;return i;}},
 modes:{},pal:()=>({secondary:'#fff',primary:'#fff',light:false,text:'#fff'}),addHit:()=>{},addMiss:()=>{},audio:{catchFruit:()=>{}},addCatchBonus:(pts,kind)=>{OSU.bonus=(OSU.bonus||0)+pts;OSU.bonusKinds=(OSU.bonusKinds||{});OSU.bonusKinds[kind]=(OSU.bonusKinds[kind]||0)+1;},settings:{on:()=>false}
};
const ctx={window:{Osu:OSU},performance:{now:()=>0},Math,console};
vm.runInNewContext(fs.readFileSync('js/osu/osu-mode-catch.js','utf8'),ctx);
const M=OSU.modes.catch;
const stream=M.build({objects:[{type:'slider',time:1,endTime:2,x:100,endX:400}]});
assert(stream.length>=3,'slider stream should expand to multiple catch objects');
assert.strictEqual(stream[0].type,'fruit','stream head is a combo fruit');
assert.strictEqual(stream[stream.length-1].type,'fruit','stream tail is a combo fruit');
assert(stream.slice(1,-1).every(n=>(n.type==='drop'||n.type==='tiny')&&n.stream),'middle ticks distinguish droplets and tiny droplets');
assert(stream.slice(1,-1).some(n=>n.type==='tiny'),'stream includes tiny droplets');
const bananas=M.build({objects:[{type:'spinner',time:3,endTime:4.2}]});
assert(bananas.length>=10,'catch spinner should become banana rain, not one banana');
assert(bananas.every(n=>n.banana&&n.type==='fruit'),'banana rain entries retain banana identity');
assert(bananas.some(n=>n.time>3.5)&&bananas.some(n=>n.time<=3.1),'banana rain spans spinner duration');
assert(bananas.every(n=>n.x>=.04&&n.x<=.96),'banana positions stay inside playfield');
OSU.S.plateX=0.5;
M.judgeOne({time:4,x:.5,type:'tiny'});
assert.strictEqual(OSU.bonusKinds.tiny,1,'tiny droplets award bonus without normal judgement');
M.judgeOne({time:4,x:.5,type:'fruit',banana:true});
assert.strictEqual(OSU.bonusKinds.banana,1,'banana rain awards bonus without combo judgement');
assert.strictEqual(OSU.bonus,1010,'tiny and banana bonus totals are tracked');
console.log('osu-catch-streams: PASS');
