/* tests/celeste-entities.js —— 九套实体机制自测（node，无浏览器）
   跑法：node tests/celeste-entities.js
   覆盖：Lift(升降台/LiftBoost)、DreamBlock(梦境冲刺)、SwapBlock(开关块)、WallBooster(电梯墙)、
        Conveyor(传送带)、Wind(风区)、Water(游泳)、StarFly(羽毛)、Holding(搬箱子) */
const fs = require('fs'), vm = require('vm');
const ROOT = require('path').join(__dirname, '..', '..', 'js', 'celeste') + '/';

const sandbox = {
  console, Math, Object, Array, JSON, Uint8Array, isNaN, parseInt, parseFloat,
  window: {}, document: { addEventListener() { }, createElement() { return { style: {} }; }, head: { appendChild() { } }, documentElement: {} }
};
sandbox.window.window = sandbox.window;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
sandbox.window.addEventListener = () => { };
for (const f of ['celeste-core.js', 'celeste-entities.js', 'celeste-player.js', 'celeste-level.js'])
  vm.runInContext(fs.readFileSync(ROOT + f, 'utf8'), sandbox);

const Celeste = sandbox.window.Celeste, C = Celeste.C;
const particles = { burst() { }, spawn() { return null; }, update() { } };
const DT = 1 / 60;

function level(data) {
  const lv = new Celeste.Level(data);
  return lv;
}
function player(lv, x, y) {
  const pl = new Celeste.Player(lv.map, particles);
  if (x != null) { pl.x = x; pl.y = y; }
  return pl;
}
/* 一帧：玩家先算，关卡后算（和 boot 里的顺序一致） */
function step(lv, pl, input) {
  const inp = Object.assign({ x: 0, y: 0, jump: false, jumpPressed: false, dashPressed: false, grab: false }, input || {});
  pl.update(DT, inp);
  lv.time += DT;
  return lv.update(DT, pl, particles);
}
function sim(lv, pl, frames, fn) {
  const all = [];
  for (let i = 0; i < frames; i++) {
    const ev = step(lv, pl, typeof fn === 'function' ? fn(i, pl) : fn);
    if (ev && ev.length) all.push(...ev);
    if (pl.dead) break;
  }
  return all;
}

const out = [];
function t(name, fn) { let r; try { r = fn(); } catch (e) { r = '异常 ' + e.message; } out.push([name, r]); }

/* ---------- 1 升降台：站上去会被带走，并记 LiftSpeed ---------- */
t('升降台把人搬走(px)', () => {
  const lv = level({ name: 'x', w: 30, h: 30, spawn: [40, 380 - 11], rects: [[0, 20, 30, 10]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18], lifts: [[4, 18, 3, 1, 'h', 6, 40]] });
  const pl = player(lv, 4 * 8 + 4, 18 * 8 - 11);
  sim(lv, pl, 5, {});
  const x0 = pl.x, y0 = pl.y;
  sim(lv, pl, 60, {});
  return `起点x=${x0.toFixed(0)} → 1s后x=${pl.x.toFixed(0)}，Δx=${(pl.x - x0).toFixed(0)}，LiftSpeed.x=${pl.liftSpeed.x.toFixed(0)}，onGround=${pl.onGround}`;
});

/* ---------- 2 LiftBoost：踩平台起跳，垂直速度被夹到 LiftYCap 内 ---------- */
t('LiftBoost 夹取(上行)', () => {
  const pl = player(level({ name: 'x', w: 20, h: 20, spawn: [40, 100], rects: [[0, 18, 20, 2]], spikes: [], springs: [], crystals: [], berries: [], goal: [18, 16] }), 40, 18 * 8 - 11);
  pl.liftSpeed = { x: 400, y: -400 };
  const b = pl.liftBoost();
  return `输入(400,-400) → 输出 x=${b.x} y=${b.y}（上限 ${C.LiftXCap} / ${C.LiftYCap}）`;
});

/* ---------- 3 梦境块：普通碰撞实心，冲刺穿过去且补满 ---------- */
t('梦境块 阻挡→冲刺穿越', () => {
  const lv = level({
    name: 'x', w: 30, h: 24, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 2]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    dream: [[12, 17, 3, 3]]
  });
  const pl = player(lv, 10 * 8, 20 * 8 - 11);
  pl.Dashes = 0; pl.dashCooldownTimer = 0;
  sim(lv, pl, 30, { x: 1 });
  const blockedX = pl.x;
  pl.Dashes = 1;
  sim(lv, pl, 2, { x: 1, dashPressed: true });
  const st = pl.State;
  sim(lv, pl, 30, {});
  return `撞块后x=${blockedX.toFixed(0)}（块左边${12 * 8}），冲刺后state=${st}，结束x=${pl.x.toFixed(0)}，Dashes=${pl.Dashes}，state=${pl.State}`;
});

/* ---------- 4 开关块：冲刺触发平移 ---------- */
t('开关块 冲刺触发平移', () => {
  const lv = level({
    name: 'x', w: 30, h: 24, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 2]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    swap: [[14, 18, 3, 1, 'v', 1]]
  });
  const pl = player(lv, 10 * 8, 20 * 8 - 11);
  pl.Dashes = 1;
  const sw = lv.entities.find(e => e.type === 'swap');
  const y0 = sw.y;
  sim(lv, pl, 2, { x: 1, dashPressed: true });
  sim(lv, pl, 12, {});
  const y1 = sw.y;
  pl.Dashes = 1; pl.dashCooldownTimer = 0;
  sim(lv, pl, 2, { x: -1, dashPressed: true });
  sim(lv, pl, 12, {});
  return `第1次冲刺 y ${y0}→${y1}（应 -8px），第2次冲刺回到 y=${sw.y}`;
});

/* ---------- 5 电梯墙：贴墙被持续上推 ---------- */
t('电梯墙 WallBooster 上行速度', () => {
  const lv = level({
    name: 'x', w: 30, h: 30, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 10], [12, 8, 1, 12]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    boosters: [[13, 10, 10, 1]]
  });
  const pl = player(lv, 13 * 8 + 1, 18 * 8);
  sim(lv, pl, 30, { grab: true, x: -1 });
  return `贴墙0.5s后 Speed.y=${pl.Speed.y.toFixed(0)}（目标 -130），y=${pl.y.toFixed(0)}，体力=${pl.Stamina.toFixed(0)}`;
});

/* ---------- 6 传送带：站着不动也会被推 ---------- */
t('传送带 无输入位移', () => {
  const lv = level({
    name: 'x', w: 30, h: 24, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 4]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    conveyors: [[6, 19, 8, 1, 60]]
  });
  const pl = player(lv, 6 * 8 + 4, 20 * 8 - 11);
  sim(lv, pl, 5, {});
  const x0 = pl.x;
  sim(lv, pl, 60, {});
  return `1s 位移 Δx=${(pl.x - x0).toFixed(1)}（60px/s 的理论值）`;
});

/* ---------- 7 风区：上升气流把人抬起来 ---------- */
t('风区 上升气流', () => {
  const lv = level({
    name: 'x', w: 30, h: 30, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 10]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    wind: [[8, 6, 3, 12, 0, -1.4]]
  });
  const pl = player(lv, 9 * 8, 16 * 8);
  pl.Dashes = 0;
  const y0 = pl.y;
  sim(lv, pl, 60, {});
  return `1s 内 Δy=${(pl.y - y0).toFixed(0)}（负数=上升），Speed.y=${pl.Speed.y.toFixed(0)}`;
});

/* ---------- 8 水面：进水切游泳态，不按键会浮起来 ---------- */
t('水面 游泳态+上浮', () => {
  const lv = level({
    name: 'x', w: 30, h: 30, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 12, 10], [18, 20, 12, 10], [12, 27, 6, 3]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    water: [[12, 21, 6, 6]]
  });
  const pl = player(lv, 14 * 8, 24 * 8);
  pl.Speed.y = 0;
  sim(lv, pl, 6, {});
  const st = pl.State;
  const y0 = pl.y;
  sim(lv, pl, 45, {});
  return `state=${st}(${st === 3 ? 'swim' : '?'})，0.75s 内 Δy=${(pl.y - y0).toFixed(0)}（负数=上浮）`;
});

/* ---------- 9 羽毛：进 StarFly 态，能飞 ---------- */
t('羽毛 StarFly', () => {
  const lv = level({
    name: 'x', w: 30, h: 30, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 10]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    feathers: [[10, 16]]
  });
  const pl = player(lv, 10 * 8, 16 * 8);
  const ev = sim(lv, pl, 3, {});
  const st = pl.State;
  const y0 = pl.y;
  sim(lv, pl, 30, { x: 1, y: -1 });
  return `事件=${ev.join(',') || '无'}，state=${st}(${st === 19 ? 'fly' : '?'})，0.5s 位移 dx=${(pl.x - 10 * 8).toFixed(0)} dy=${(pl.y - y0).toFixed(0)}`;
});

/* ---------- 10 箱子：抓起来 → 跟着走 → 松手抛出去落地 ---------- */
t('箱子 抓取/携带/抛出', () => {
  const lv = level({
    name: 'x', w: 30, h: 24, spawn: [40, 20 * 8 - 11],
    rects: [[0, 20, 30, 4]], spikes: [], springs: [], crystals: [], berries: [], goal: [28, 18],
    boxes: [[10, 18]]
  });
  const pl = player(lv, 10 * 8, 20 * 8 - 11);
  const box = lv.entities.find(e => e.type === 'box');
  sim(lv, pl, 6, { grab: true });
  const held = !!pl.holding;
  const bx0 = box.x;
  sim(lv, pl, 20, { grab: true, x: 1 });
  const carried = box.x - bx0;
  sim(lv, pl, 4, { grab: false });
  const airborne = box.vy < 0 || Math.abs(box.vx) > 0;
  sim(lv, pl, 60, {});
  return `抓住=${held}，携带位移=${carried.toFixed(0)}，抛出=${airborne}，落地后 y=${box.y.toFixed(0)}、vx=${box.vx.toFixed(0)}`;
});

/* ---------- 11 演示关能构建、能跑 3 秒不崩 ---------- */
t('MECHANISM LAB 构建+3s 运行', () => {
  const lab = Celeste.LEVELS.find(l => l.id === 'lab');
  const lv = level(lab.data);
  const pl = player(lv);
  sim(lv, pl, 180, {});
  return `实体数=${lv.entities.length}（${[...new Set(lv.entities.map(e => e.type))].join('/')}），3s 后 y=${pl.y.toFixed(0)}，未崩溃`;
});

let bad = 0;
for (const [n, r] of out) {
  const fail = typeof r === 'string' && r.startsWith('异常');
  if (fail) bad++;
  console.log((fail ? '✗ ' : '· ') + n + ' → ' + r);
}
console.log('\n' + (bad ? bad + ' 项异常' : '全部用例跑通（' + out.length + ' 项）'));
process.exit(bad ? 1 : 0);