/* tests/celeste-level-1a.js —— 校验「1A 原版」地图：数据完整 + 单向薄板能踩不能挡
   跑法：node tests/celeste-level-1a.js */
const fs = require('fs'), vm = require('vm');
const ROOT = require("path").join(__dirname, '..', '..', 'js', "celeste") + "/";
const sandbox = { console, Math, Object, Array, JSON, Uint8Array, isNaN, parseInt, parseFloat,
    window: {}, document: { addEventListener() {}, createElement() { return { style: {} }; }, head: { appendChild() {} }, documentElement: {} } };
sandbox.window.window = sandbox.window;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
sandbox.window.addEventListener = () => {};
['celeste-core.js', 'celeste-entities.js', 'celeste-player.js', 'celeste-level.js', 'celeste-level-1a.js']
    .forEach(f => vm.runInContext(fs.readFileSync(ROOT + f, "utf8"), sandbox));

const Celeste = sandbox.window.Celeste, C = Celeste.C;
const out = [];
function t(name, fn) { let r; try { r = fn(); } catch (e) { r = "异常 " + e.message; } out.push([name, r]); }

const lvItem = (Celeste.LEVELS || []).filter(l => l.id === '1a-orig')[0];
const level = new Celeste.Level(lvItem.data);

t("关卡已注册进 LEVELS", () => (Celeste.LEVELS || []).map(l => l.id).join(','));
t("地图尺寸", () => level.map.pw + "×" + level.map.ph);
t("出生点站在实地上", () => level.map.solidAt(level.map.spawn.x + 4, level.map.spawn.y + 12));
t("终点落在实地上", () => level.map.solidAt(level.goal.x + 4, level.goal.y + 33));
t("终点本身不在墙里", () => !level.map.overlaps(level.goal.x, level.goal.y, 8, 30));
t("尖刺/弹簧/草莓数量", () => level.spikes.length + "/" + level.springs.length + "/" + level.berries.length);

/* 单向薄板：从下面往上穿过去，落下来能踩住 */
t("单向板可以从下面穿过", () => {
    const m = new Celeste.Tilemap(20, 20);
    m.outSolid = false;
    m.oneway = [{ x: 40, y: 100, w: 64, h: 8 }];
    m.spawn = { x: 56, y: 110 };            // 板子正下方
    const pl = new Celeste.Player(m, { spawn() {}, burst() {} });
    pl.Speed.y = -200;
    const hit = pl.moveV(-96);              // 一步跨过板子
    return "y=" + pl.y.toFixed(1) + " 撞到=" + hit;
});
t("单向板落上去会站住", () => {
    const m = new Celeste.Tilemap(20, 20);
    m.outSolid = false;
    m.oneway = [{ x: 40, y: 100, w: 64, h: 8 }];
    m.spawn = { x: 56, y: 40 };
    const pl = new Celeste.Player(m, { spawn() {}, burst() {} });
    for (let i = 0; i < 90; i++) {
        pl.update(1 / 60, { x: 0, y: 0, jump: false, jumpPressed: false, dashPressed: false, grab: false, demoPressed: false });
    }
    return "y=" + pl.y.toFixed(1) + " onGround=" + pl.onGround + " vy=" + pl.Speed.y.toFixed(1);
});

out.forEach(([k, v]) => console.log(k.padEnd(24, ' '), v));