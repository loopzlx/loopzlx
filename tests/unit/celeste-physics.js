const fs=require('fs'),vm=require('vm');
const ROOT=require("path").join(__dirname, '..', '..', 'js',"celeste")+"/";
const sandbox={console,Math,Object,Array,JSON,Uint8Array,isNaN,parseInt,parseFloat,window:{},document:{addEventListener(){},createElement(){return{style:{}}},head:{appendChild(){}},documentElement:{}}};
sandbox.window.window=sandbox.window;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
sandbox.window.addEventListener=()=>{};
vm.runInContext(fs.readFileSync(ROOT+"celeste-core.js","utf8"),sandbox);
vm.runInContext(fs.readFileSync(ROOT+"celeste-entities.js","utf8"),sandbox);
vm.runInContext(fs.readFileSync(ROOT+"celeste-player.js","utf8"),sandbox);
const Celeste=sandbox.window.Celeste, C=Celeste.C;

function makeMap(cols,rows,fill){
  const m=new Celeste.Tilemap(cols,rows);
  m.outSolid=false;
  if(fill) fill(m);
  return m;
}
function sim(pl,map,frames,ctrl){
  const dt=1/60;
  for(let i=0;i<frames;i++){
    const inp=ctrl(i,pl)||{};
    const input={x:inp.x|0,y:inp.y|0,jump:!!inp.jump,jumpPressed:!!inp.jumpPressed,
      dashPressed:!!inp.dashPressed,grab:!!inp.grab,demoPressed:!!inp.demoPressed};
    pl.update(dt,input);
    if(pl.dead) break;
  }
}
function floorMap(){
  return makeMap(60,30,(m)=>{ m.setRect(0,20,60,10,1); m.spawn={x:40,y:20*8-11}; });
}
function p(map){ return new Celeste.Player(map,{spawn(){},burst(){}}); }
const out=[];
function t(name,fn){ let r; try{ r=fn(); }catch(e){ r="异常 "+e.message; } out.push([name,r]); }

// 1 地面最大速度
t("地面跑速上限≈90",()=>{ const m=floorMap(); const pl=p(m); sim(pl,m,120,i=>({x:1})); return pl.Speed.x.toFixed(1); });
// 2 起跳高度（按住跳，从站立点起）
t("满跳高度(px)",()=>{ const m=floorMap(); const pl=p(m); const y0=pl.y; sim(pl,m,1,i=>({jumpPressed:true,jump:true}));
  let minY=pl.y; sim(pl,m,40,i=>{minY=Math.min(minY,pl.y); return {jump:true};}); return (y0-minY).toFixed(1); });
// 3 撞墙冲刺是否停下
t("冲刺撞墙后 Speed.x",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(20,10,1,10,1); mm.spawn={x:20*8-11,y:20*8-11};});
  const pl=p(m); sim(pl,m,1,i=>({dashPressed:true,x:1})); const bx=pl.x; sim(pl,m,20,i=>({x:1}));
  return "撞墙位置x="+bx.toFixed(1)+" 之后x="+pl.x.toFixed(1)+" Speed.x="+pl.Speed.x.toFixed(1); });
// 4 爬墙体力下降
t("爬墙体力(静止/上爬)",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(20,0,1,20,1); mm.spawn={x:20*8-8,y:12*8};});
  const pl=p(m); pl.x=20*8-8; pl.y=12*8; pl.Facing=1;
  sim(pl,m,60,i=>({grab:true,x:0,y:0})); const s1=pl.Stamina;
  sim(pl,m,60,i=>({grab:true,x:0,y:-1})); const s2=pl.Stamina;
  return "静止1s后="+s1.toFixed(1)+" 上爬1s后="+s2.toFixed(1)+" state="+pl.state; });
// 5 爬跳 WallBoost
t("爬跳后朝墙推 WallBoost",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(20,5,1,15,1); mm.spawn={x:20*8-11,y:20*8-11};});
  const pl=p(m); pl.x=20*8-8; pl.Facing=1;
  sim(pl,m,10,i=>({grab:true}));
  sim(pl,m,1,i=>({grab:true,jumpPressed:true}));
  const st1=pl.Stamina;
  sim(pl,m,3,i=>({grab:true,x:pl.wallBoostDir}));
  return "跳后体力="+st1.toFixed(1)+" 推墙3帧后="+pl.Stamina.toFixed(1)+" Speed.x="+pl.Speed.x.toFixed(0); });
// 6 上冲撞墙 SuperWallJump（窄井里）
t("上冲贴墙跳 SuperWallJump",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(30,4,1,16,1); mm.spawn={x:30*8-11,y:20*8-11};});
  const pl=p(m); pl.x=30*8-8; pl.Facing=1;
  sim(pl,m,1,i=>({dashPressed:true,y:-1})); sim(pl,m,6,i=>({}));
  sim(pl,m,1,i=>({jumpPressed:true}));
  return "state="+pl.state+" vy="+pl.Speed.y.toFixed(0)+" vx="+pl.Speed.x.toFixed(0)+" 事件="+pl.events.join(","); });
// 7 水平冲刺吸地(台阶缺口)
t("水平冲刺贴地吸地",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(0,19,30,1,1); mm.spawn={x:10*8,y:19*8-12};});
  const pl=p(m); pl.y=19*8-13; pl.Speed.y=0; pl.onGround=false;
  sim(pl,m,1,i=>({dashPressed:true,x:1})); const y1=pl.y; sim(pl,m,6,i=>({}));
  return "起手y="+y1.toFixed(1)+" 6帧后y="+pl.y.toFixed(1)+" onGround="+pl.onGround; });

// 8 爬顶翻越
t("爬到墙顶自动翻上",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(20,10,1,10,1); mm.spawn={x:19*8,y:10*8-12};});
  const pl=p(m); pl.x=19*8; pl.Facing=1;
  sim(pl,m,90,i=>({grab:true,y:-1}));
  return "y="+pl.y.toFixed(1)+"(墙顶80) x="+pl.x.toFixed(1)+" 事件="+pl.events.join(",")+" state="+pl.state; });
// 9 贴墙滑降速度上限
t("贴墙滑降 1s 后 vy",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,20,60,10,1); mm.setRect(21,0,1,20,1); mm.spawn={x:20*8,y:2*8};});
  const pl=p(m); pl.x=21*8-8; pl.Facing=1; pl.y=16; 
  sim(pl,m,60,i=>({x:1}));
  return "vy="+pl.Speed.y.toFixed(1)+" wallSlideTimer="+pl.wallSlideTimer.toFixed(2); });
// 10 蹲下钻低洞
t("蹲下 hitbox 与起身判定",()=>{ const m=floorMap(); const pl=p(m);
  sim(pl,m,1,i=>({y:1}));
  const duckH=pl.h; sim(pl,m,1,i=>({y:0}));
  return "蹲时h="+duckH+" 起身后h="+pl.h; });
// 11 弹簧
t("弹簧起跳与补冲刺",()=>{ const m=floorMap(); m.springs=[]; const pl=p(m); pl.Dashes=0;
  pl.bounce(C.SpringSpeed); return "vy="+pl.Speed.y.toFixed(0)+" Dashes="+pl.Dashes+" Stamina="+pl.Stamina.toFixed(0)+" autoJump="+pl.autoJump; });
// 12 天花板钻角
t("撞天花板横移钻角",()=>{ const m=makeMap(60,30,(mm)=>{mm.setRect(0,0,60,10,1); mm.setRect(0,20,60,10,1); mm.setRect(10,10,2,1,1);});
  const pl=p(m); pl.x=10*8+13; pl.y=10*8+8; pl.Speed.y=-200; pl.State=0;
  const y0=pl.y; pl.moveV(-2);
  return "上升2px后 y="+pl.y.toFixed(1)+"(起"+(y0)+") x="+pl.x.toFixed(1)+" vy="+pl.Speed.y.toFixed(0); });

out.forEach(([a,b])=>console.log(a.padEnd(28),b));

