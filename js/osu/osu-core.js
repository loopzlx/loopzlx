/* osu-core.js —— 命名空间 / 常量 / 共享状态 / 判定与计分
   所有 osu 模块都挂在 window.Osu 上；各文件内部用 IIFE，避免污染站点全局。 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';

  OSU.modes = OSU.modes || {};   /* 模式注册表：各 osu-mode-*.js 往里挂 */

  var C = OSU.C = {
    MODES: ['std', 'taiko', 'catch', 'mania'],
    MODE_CN: { std: 'osu!', taiko: 'osu!taiko', catch: 'osu!catch', mania: 'osu!mania' },
    MODE_ICON: { std: '◯', taiko: '◐', catch: '❥', mania: '▤' },
    MODE_COLOR: { std: '#ff66aa', taiko: '#ffcc22', catch: '#66ccff', mania: '#b066ff' },
    /* 五档判定（基于 OD=5），随 OD 缩放 */
    /* v = ScoreV2 的判定数值（300 / 100 / 50 体系），与 osu! 一致 */
    /* hp = 官方 Judgement.HealthIncreaseFor × 100（血条 0–100）：Great .05 → 5、Ok .025 → 2.5、
       Meh .0025 → 0.25、Miss −.1 → −10。以前用的 1.2 / −1.2 是自拟比例，血条随连击乱跳。 */
    JUDGE: [
      { key: 'PERFECT', ms: 40, color: '#ff66aa', hp: 5.25, v: 320 },
      { key: 'GREAT', ms: 80, color: '#b066ff', hp: 5, v: 300 },
      { key: 'GOOD', ms: 130, color: '#33ff66', hp: 3.75, v: 200 },
      { key: 'OK', ms: 190, color: '#a78bcc', hp: 2.5, v: 100 },
      { key: 'MEH', ms: 240, color: '#888888', hp: 0.25, v: 50 }
    ],
    /* std / catch 用 3 档判定（对应 osu! 的 300 / 100 / 50）：最高是 GREAT，没有 PERFECT */
    JUDGE_STD: [
      { key: 'GREAT', ms: 40, color: '#ff66aa', hp: 5, v: 300 },
      { key: 'OK', ms: 130, color: '#ffd166', hp: 2.5, v: 100 },
      { key: 'MEH', ms: 200, color: '#8a8a8a', hp: 0.25, v: 50 }
    ],
    /* 模式内部档位 → std 判定名的映射（std/catch 的 addHit 传的是老档名） */
    STD_MAP: { PERFECT: 'GREAT', GREAT: 'OK', GOOD: 'MEH' },
    MISS_COLOR: '#ff3355',
    ICON: { PERFECT: '★', GREAT: '◆', GOOD: '●', OK: '▲', MEH: '·', MISS: '×', BREAK: '⨯' },
    TOTAL_SCORE: 1000000,
    MODS: [
      { id: 'EZ', name: 'Easy', mult: .5, cat: 'reduce', desc: '扩大判定窗口' },
      { id: 'NF', name: 'No Fail', mult: .5, cat: 'reduce', desc: '不会失败' },
      { id: 'HT', name: 'Half Time', mult: .5, cat: 'reduce', desc: '0.75× 速度' },
      { id: 'HR', name: 'Hard Rock', mult: 1, cat: 'increase', desc: 'OD×1.4' },
      { id: 'HD', name: 'Hidden', mult: 1, cat: 'increase', desc: '音符提前淡出' },
      { id: 'FL', name: 'Flashlight', mult: 1, cat: 'increase', desc: '视野受限' },
      { id: 'DT', name: 'Double Time', mult: 1, cat: 'increase', desc: '1.5× 速度' },
      { id: 'SD', name: 'Sudden Death', mult: 1, cat: 'increase', desc: 'Miss 即失败' },
      { id: 'AT', name: 'Auto', mult: 1, cat: 'auto', desc: '自动游玩' }
    ],
    MOD_EXCLUSIVE: [['EZ', 'HR'], ['HT', 'DT'], ['HD', 'FL'], ['SD', 'AT']]
  };

  var S = OSU.S = {
    view: 'menu',      // menu | select | play | result | settings | download | calib
    mode: 'mania',     // std | taiko | catch | mania
    running: false, paused: false, failed: false, demo: true,
    songTime: 0, songEnd: 0, songStartAt: 0,
    notes: [], judged: 0, combo: 0, maxCombo: 0, score: 0,
    counts: {}, health: 70, displayHealth: 70,
    od: 5, cs: 4, hp: 5, bpm: 0,
    mods: {}, speed: 1,
    song: null, chart: null,
    hitErrors: [], accSeq: [], lastFrame: 0, loopId: 0,
    keys: [], labels: [], held: [], pointerAt: -1,
    cursor: { x: 0, y: 0, down: false, inside: false },
    plateX: 0.5,
    previewBlobUrl: null
  };

  /* ---------- 主题色：读取站点 CSS 变量，让 osu 界面跟随 loopzlx 主题 ---------- */
  function cssVar(name, fb) {
    try {
      var v = getComputedStyle(document.body || document.documentElement).getPropertyValue(name);
      v = (v || '').trim();
      return v || fb;
    } catch (e) { return fb; }
  }
  /* 每个模式自己的主题色：std 紫、taiko 橙、catch 青、mania 蓝（游玩画面按模式换色） */
  var MODE_ACCENT = {
    std: ['#ff66aa', '#ff2e88'],
    taiko: ['#ffcc22', '#ff9d00'],
    catch: ['#66ccff', '#00a8e8'],
    mania: ['#b066ff', '#8a3dff']
  };
  /* ---------- 皮肤包：覆盖强调色与判定色，不随站点主题漂移 ---------- */
  var DEFAULT_JUDGE = C.JUDGE.map(function (j) { return j.color; });
  var SKINS = OSU.SKINS = {
    auto: { id: 'auto', name: 'AUTO', cn: '跟随主题', accent: null, judge: null },
    frost: {
      id: 'frost', name: 'FROST', cn: '霜蓝', accent: ['#5ec8ff', '#2b8dff'],
      judge: { PERFECT: '#d6f7ff', GREAT: '#5ec8ff', GOOD: '#3fd0a5', OK: '#8fb8ce', MEH: '#6d8595' }
    },
    ember: {
      id: 'ember', name: 'EMBER', cn: '余烬', accent: ['#ffa53d', '#ff4b2b'],
      judge: { PERFECT: '#ffd9a8', GREAT: '#ffa53d', GOOD: '#ff7a59', OK: '#c8956a', MEH: '#8a6a5a' }
    },
    neon: {
      id: 'neon', name: 'NEON', cn: '霓虹', accent: ['#7dffb0', '#18e0a8'],
      judge: { PERFECT: '#eaffd6', GREAT: '#7dffb0', GOOD: '#4fe3ff', OK: '#66d9c2', MEH: '#5c8a80' }
    },
    sakura: {
      id: 'sakura', name: 'SAKURA', cn: '樱粉', accent: ['#ffb3d1', '#ff5c9e'],
      judge: { PERFECT: '#fff0f6', GREAT: '#ffb3d1', GOOD: '#ff8fb8', OK: '#d98aa6', MEH: '#a87a8c' }
    },
    vapor: {
      id: 'vapor', name: 'VAPOR', cn: '蒸汽波', accent: ['#8ef0ff', '#7b6bff'],
      judge: { PERFECT: '#eafcff', GREAT: '#8ef0ff', GOOD: '#b48cff', OK: '#8f9ec4', MEH: '#6f7a94' }
    },
    mono: {
      id: 'mono', name: 'MONO', cn: '单色', accent: ['#e8e8e8', '#8a8a8a'],
      judge: { PERFECT: '#ffffff', GREAT: '#dcdcdc', GOOD: '#b8b8b8', OK: '#909090', MEH: '#6a6a6a' }
    }
  };
  /* 导入的 .osk：只取 Combo 配色与光标大小，存成额外一套 CUSTOM 皮肤 */
  var CUSTOM_KEY = 'osu.skin_custom';
  try {
    var _cs = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null');
    if (_cs && _cs.combo && _cs.combo.length >= 2) {
      SKINS.custom = { id: 'custom', name: (_cs.name || 'CUSTOM').slice(0, 12), cn: '导入皮肤',
        accent: [_cs.combo[0], _cs.combo[1]], combo: _cs.combo, judge: null };
    }
  } catch (e) {}
  OSU.setOskSkin = function (name, combo) {
    var c = (combo || []).filter(function (v) { return /^#[0-9a-f]{6}$/i.test(v); }).slice(0, 4);
    if (c.length < 2) c = [c[0] || '#ff66aa', '#8a2be2'];
    SKINS.custom = { id: 'custom', name: (name || 'CUSTOM').slice(0, 12).toUpperCase(), cn: '导入皮肤',
      accent: [c[0], c[1]], combo: c, judge: null };
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify({ name: SKINS.custom.name, combo: c })); } catch (e) {}
    OSU.setSkin('custom');
    OSU.resetPal();
    return SKINS.custom;
  };

  var SKIN_KEY = 'osu.skin';

  OSU.skinId = function () {
    try {
      var id = localStorage.getItem(SKIN_KEY) || 'auto';
      return SKINS[id] ? id : 'auto';
    } catch (e) { return 'auto'; }
  };
  OSU.skin = function () { return SKINS[OSU.skinId()] || SKINS.auto; };
  OSU.setSkin = function (id) {
    if (!SKINS[id]) id = 'auto';
    try { localStorage.setItem(SKIN_KEY, id); } catch (e) {}
    OSU.applySkin();
    paletteCache = {};
    OSU.log && OSU.log('SKIN // ' + (SKINS[id].name || id));
  };
  OSU.applySkin = function () {
    var sk = OSU.skin();
    C.JUDGE.forEach(function (j, i) {
      j.color = (sk.judge && sk.judge[j.key]) || DEFAULT_JUDGE[i];
    });
    var app = document.getElementById('osu-app');
    if (app) app.setAttribute('data-skin', sk.id);
  };

  var paletteCache = {};

  OSU.isLight = function () {
    var cl = (document.documentElement.className || '') + ' ' + ((document.body && document.body.className) || '');
    return /theme-paper|theme-sneaker/.test(cl);
  };

  OSU.pal = function (force) {
    var mode = (OSU.S && OSU.S.running) ? OSU.S.mode : '';
    var light = OSU.isLight();
    var key = (mode || '-') + (light ? '|L' : '|D');
    if (paletteCache[key] && !force) return paletteCache[key];
    var base = {
      primary: cssVar('--primary', '#8a2be2'),
      secondary: cssVar('--secondary', '#ff69b4'),
      bg: cssVar('--bg-base', '#050208'),
      text: cssVar('--text-main', '#f0f4f8'),
      dim: cssVar('--text-muted', '#a78bcc'),
      glass: cssVar('--glass-bg', 'rgba(15,8,25,.75)'),
      line: cssVar('--glass-border', 'rgba(138,43,226,.35)'),
      light: light
    };
    var acc = MODE_ACCENT[mode];
    if (acc) { base.primary = acc[0]; base.secondary = acc[1]; }
    var skin = OSU.skin();
    if (skin && skin.accent) { base.primary = skin.accent[0]; base.secondary = skin.accent[1]; }
    /* 浅色主题：游玩底色走主题亮底，文字/描边用深色，避免"白字压在米白上" */
    if (light) {
      base.text = cssVar('--text-main', '#2c1e12');
      base.dim = cssVar('--text-muted', '#8c6a4f');
      base.bg = cssVar('--bg-base', '#f4ebd9');
    }
    paletteCache[key] = base;
    return base;
  };
  OSU.resetPal = function () { paletteCache = {}; };

  /* ---------- 工具 ---------- */
  var U = OSU.util = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    fmt: function (n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); },
    time: function (sec) {
      sec = Math.max(0, sec);
      var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      return m + ':' + (s < 10 ? '0' : '') + s;
    },
    /* 颜色字符串缓存：避免每帧重复解析 hex（std/taiko 每帧会调用上百次） */
    rgbaCache: {},
    rgba: function (hex, a) {
      var key = hex + '|' + a;
      var hit = U.rgbaCache[key];
      if (hit) return hit;
      var h = (hex || '#fff').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      var out = 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
      var keys = U._rgbaN || 0;
      if (++keys > 400) { U.rgbaCache = {}; U._rgbaN = 0; } else { U._rgbaN = keys; }
      U.rgbaCache[key] = out;
      return out;
    },

    /* 二分：返回第一个 time >= t 的下标（notes 已按时间排序） */
    bisect: function (list, t) {
      var lo = 0, hi = list.length - 1, ans = list.length;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (list[mid].time >= t) { ans = mid; hi = mid - 1; } else { lo = mid + 1; }
      }
      return ans;
    },
    /** 判定窗口（毫秒，单边/半径；判定处直接 |diff| ≤ win，不要再除 2）
        全部走 osu! 官方 difficultyRange 插值再向下取整减 0.5（与 lazer / suwebo 的 difficultyRanges.ts 完全一致）：
          std   GREAT (80,50,20) / OK (140,100,60) / MEH (200,150,100)
          taiko GREAT (50,35,20) / OK (120,80,50)  / MISS (135,95,70)
          mania GREAT (64,49,34) / GOOD (97,82,67) / OK (127,112,97) / MEH (151,136,121)，PERFECT 固定 16
        OD5 基准：std 49.5 / 99.5 / 149.5；taiko 34.5 / 79.5 / 94.5；mania 49 / 82 / 112 / 136。
        EZ 让 OD 减半、HR 让 OD ×1.4（封顶 10）；DT/HT 不改变真实毫秒窗口。 */
    difficultyRange: function (od, min, mid, max) {
      if (od > 5) return mid + (max - mid) * (od - 5) / 5;
      if (od < 5) return mid - (mid - min) * (5 - od) / 5;
      return mid;
    },
    win: function (res) {
      var ov = (OSU.settings && OSU.settings.num) ? OSU.settings.num('odOverride', -1) : -1;
      var od = (ov >= 0) ? ov : ((typeof S.od === 'number' && S.od >= 0) ? S.od : 5);   /* OD0 是合法值，不能被 || 吃掉 */
      if (S.mods.EZ) od = od * 0.5;
      if (S.mods.HR) od = Math.min(10, od * 1.4);
      var DR = U.difficultyRange, a, b, c, d;
      if (S.mode === 'mania') {
        a = Math.floor(DR(od, 64, 49, 34)) - 0.5;
        b = Math.floor(DR(od, 97, 82, 67)) - 0.5;
        c = Math.floor(DR(od, 127, 112, 97)) - 0.5;
        d = Math.floor(DR(od, 151, 136, 121)) - 0.5;
      } else if (S.mode === 'taiko') {
        a = Math.floor(DR(od, 50, 35, 20)) - 0.5;
        b = Math.floor(DR(od, 120, 80, 50)) - 0.5;
        c = Math.floor(DR(od, 135, 95, 70)) - 0.5;
        d = c;
      } else {
        a = Math.floor(DR(od, 80, 50, 20)) - 0.5;
        b = Math.floor(DR(od, 140, 100, 60)) - 0.5;
        c = Math.floor(DR(od, 200, 150, 100)) - 0.5;
        d = c;
      }
      a = Math.max(6, a); b = Math.max(a + 3, b); c = Math.max(b + 4, c); d = Math.max(c + 2, d);
      var w;
      if (S.mode === 'std' || S.mode === 'catch') {
        /* std/catch 只有 3 档，U.judge 按 C.JUDGE 的档名走：PERFECT=300 / GREAT=100 / GOOD=50 */
        w = { PERFECT: a, GREAT: b, GOOD: c, OK: c, MEH: c, MISS: c };
      } else if (S.mode === 'taiko') {
        /* taiko 只有 2 档：PERFECT(=300) / GOOD(=100)，再外面就是 MISS */
        w = { PERFECT: a, GREAT: a, GOOD: b, OK: c, MEH: c, MISS: c };
      } else {
        w = { PERFECT: 16, GREAT: a, GOOD: b, OK: c, MEH: d, MISS: d };   /* mania 320 固定 16ms */
      }
      var v = w[res];
      return v != null ? v : d;
    },
    judge: function (diffMs) {
      /* 校准偏移：玩家整体偏早/偏晚多少 ms，判定前统一补偿（设置 → 音频 → 校准） */
      var off = 0;
      if (OSU.settings && OSU.settings.num) {
        off = OSU.settings.num('hitOffset', 0) + OSU.settings.num('inputOffset', 0);   /* 音频偏移 + 输入延迟，分开存、一起扣 */
      }
      if (off) diffMs = diffMs - off;
      var a = Math.abs(diffMs);
      for (var i = 0; i < C.JUDGE.length; i++) {
        if (a <= OSU.util.win(C.JUDGE[i].key)) return C.JUDGE[i].key;
      }
      return 'MISS';
    },
    judgeOf: function (res) {
      var table = U.judgeTable();
      for (var i = 0; i < table.length; i++) if (table[i].key === res) return table[i];
      return null;
    },
    judgeTable: function () {
      return OSU.usesStdJudge() ? C.JUDGE_STD : C.JUDGE;
    }
  };

  /* ---------- 计分（osu! ScoreV2）/ 血条 / 弹窗 / 粒子 ---------- */

  /* ScoreV2：单条的连击参数 = 判定值 × f(combo)
     f: combo<=1 → .5；2..400 → log4(combo)；>400 → log4(400)。满分里 combo 部分占 20%，acc 占 80%。 */
  /* 判定档位的得分权重（0–1，以 320 为基准）：分数与 acc 共用这一张表，
     全 PERFECT 时 comboPart/accPart 都正好吃满，总分 = 1,000,000 */
  OSU.weightOf = function (key) {
    var w = OSU.usesStdJudge()
      ? { GREAT: 1, OK: 1 / 3, MEH: 1 / 6 }
      : { PERFECT: 1, GREAT: 300 / 320, GOOD: 200 / 320, OK: 100 / 320, MEH: 50 / 320 };
    var v = w[key];
    return v == null ? 0 : v;
  };

  function comboF(c) {
    if (c <= 1) return 0.5;
    var v = Math.log(Math.min(c, 400)) / Math.log(4);
    return v;
  }
  OSU.comboF = comboF;

  OSU.maxComboParams = function (n) {
    var sum = 0;
    for (var i = 1; i <= n; i++) sum += comboF(i);
    return Math.max(1, 320 * sum);
  };

  var MOD_MULT = { HR: 1.10, DT: 1.20, FL: 1.12, HD: 1.06, EZ: 0.5, HT: 0.5 };

  OSU.modMult = function () {
    var m = 1;
    for (var k in S.mods) if (S.mods[k] && MOD_MULT[k]) m *= MOD_MULT[k];
    return m;
  };

  /* ScoreV2 当前总分 = 20% 连击分 + 80% 准度分，再乘模组倍率。
     两个分量都按「全谱」归一，所以分数从 0 随判定累积，SS 恰好 1,000,000。
     之前的 accPart 用「已判定部分的准确率」（开局就是 100%），一进图分数直接 80 万、
     打一个 miss 又断崖式掉，和官方行为不符。 */
  OSU.scoreMode = function () { return (localStorage.getItem('osu_score_mode') || 'v2').toLowerCase() === 'v1' ? 'v1' : 'v2'; };
  OSU.setScoreMode = function (mode) { localStorage.setItem('osu_score_mode', mode === 'v1' ? 'v1' : 'v2'); S.score = OSU.scoreNow(); return OSU.scoreMode(); };
  OSU.scoreNow = function () {
    if (OSU.scoreMode() === 'v1') return Math.round((S.scoreV1 || 0) + (S.scoreCatchBonus || 0));
    var total = OSU.totalObjects ? Math.max(1, OSU.totalObjects()) : 1;
    var cSum = S.comboParams || 0;
    var maxCP = S.maxComboParams || 1;
    var comboPart = 200000 * Math.min(1, cSum / maxCP);
    var accPart = 800000 * Math.min(1, (S.accSum || 0) / total);
    return Math.round((comboPart + accPart) * OSU.modMult() + (S.scoreCatchBonus || 0) + (S.scoreBonus || 0));
  };

  /* ---- 星级：osu!stable 的 legacy strain（aim / speed 两条曲线，400ms 分段取峰值加权） ---- */
  var STRAIN_SPACING = [[125, 2.5], [110, 2.4], [90, 2.2], [70, 2.0], [45, 1.8], [25, 1.4]];
  function spacingWeight(d) {
    for (var i = 0; i < STRAIN_SPACING.length; i++) if (d > STRAIN_SPACING[i][0]) return STRAIN_SPACING[i][1];
    return 1.0;
  }
  function strainCurve(objs, decay, rate) {
    var cur = 0, peak = 0, sectionEnd = -1, peaks = [], prev = null;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.type === 'spinner') continue;                 /* 转盘不计 strain（原版也不算） */
      var x = o.x, y = o.y;
      if (o.type === 'slider' && o.endX != null) {
        /* 折返偶数次停在末端、奇数次回到起点：稳定态的简化取法，不追滑条路径 */
        if (((o.slides || 1) % 2) === 0) { x = o.endX; y = o.endY; }
      }
      var tMs = o.time * 1000;
      if (!prev) { prev = { t: tMs, x: x, y: y }; sectionEnd = tMs + 400; continue; }
      var dt = Math.max(0, (tMs - prev.t) / rate);
      var dist = Math.hypot(x - prev.x, y - prev.y);
      /* strain 递推：上一段按 decay 衰减 + 这一段的间距权重 */
      cur = Math.pow(decay, dt / 1000) * cur + spacingWeight(dist);
      if (tMs > sectionEnd) { peaks.push(peak); peak = 0; sectionEnd = tMs + 400; }
      if (cur > peak) peak = cur;
      prev = { t: tMs, x: x, y: y };
    }
    peaks.push(peak);
    peaks.sort(function (a, b) { return b - a; });
    var sum = 0, w = 1;
    for (var k = 0; k < peaks.length; k++) { sum += peaks[k] * w; w *= 0.9; }
    return sum;                                           /* 先给加权峰值和，标定在 strainOf 里做 */
  }
  /* 标定系数：osu! 的 star_scaling_factor 是 0.0675×sqrt(峰值和)，
     但本地没法逐位复刻那套峰值定义，这里改用线性标定 —— 取 K 让内置 demo（EASY，36 物件 ≈1.6★）
     落在原来密度模型给的值附近，进而让 4–5★ 谱面落在社区常识区间。 */
  var STRAIN_K = 0.018;
  /* aim / speed 分别算；总星级 = aim + speed + |aim-speed| * 0.5（extreme_scaling_factor） */
  OSU.strainOf = function (chart, rate) {
    if (!chart || !chart.objects || !chart.objects.length) return { rate: 1, aim: 0, speed: 0, stars: 1 };
    var r = rate || 1;
    var c = chart._strain;
    if (c && c.rate === r) return c;
    var aim = strainCurve(chart.objects, 0.15, r) * STRAIN_K;
    var speed = strainCurve(chart.objects, 0.3, r) * STRAIN_K;
    c = chart._strain = { rate: r, aim: aim, speed: speed, stars: aim + speed + Math.abs(speed - aim) * 0.5 };
    return c;
  };

  /* ---- taiko / catch / mania 的 strain：结构同 std（400ms 分段取峰值、0.9 衰减加权），
     权重按各自玩法定，只是不做逐位复刻 ---- */
  function strainSections(items, decay, rate, weightFn) {
    var cur = 0, peak = 0, sectionEnd = -1, peaks = [], prev = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i], tMs = it.t * 1000;
      if (!prev) { prev = it; sectionEnd = tMs + 400; continue; }
      var dt = Math.max(0, (tMs - prev.t * 1000) / rate);
      if (dt > 2000) cur = 0;                       /* 长空档等于重新开始积累 */
      cur = Math.pow(decay, dt / 1000) * cur + weightFn(it, prev, dt);
      if (tMs > sectionEnd) { peaks.push(peak); peak = 0; sectionEnd = tMs + 400; }
      if (cur > peak) peak = cur;
      prev = it;
    }
    peaks.push(peak);
    peaks.sort(function (a, b) { return b - a; });
    var sum = 0, w = 1;
    for (var k = 0; k < peaks.length; k++) { sum += peaks[k] * w; w *= 0.9; }
    return sum;
  }

  /* taiko：dt 越紧越难，单色长串（体力）与换色（手）都加成，大音符更重 */
  function taikoItems(chart, rate) {
    var objs = chart.objects || [], out = [], r = rate || 1;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.type === 'spinner') continue;
      out.push({ t: o.time / r, kat: (o.hitSound & 10) !== 0, big: (o.hitSound & 4) !== 0, roll: o.type === 'slider' });
    }
    return out;
  }
  function taikoWeight(n, p, dt) {
    var w;
    if (dt <= 60) w = 2.0; else if (dt <= 90) w = 1.7; else if (dt <= 120) w = 1.45;
    else if (dt <= 170) w = 1.15; else if (dt <= 240) w = 0.95; else if (dt <= 340) w = 0.8; else w = 0.55;
    if (dt <= 170 && n.kat === p.kat) w += 0.3;     /* 单色串：纯体力 */
    if (dt <= 130 && n.kat !== p.kat) w += 0.4;     /* 换色：最难的一类 */
    if (n.big) w += 0.5;
    if (n.roll) w *= 0.6;
    return w;
  }

  /* catch：横向位移速度决定难度（dx/dt），大幅位移再补一点 */
  function catchItems(chart, rate) {
    var objs = chart.objects || [], out = [], r = rate || 1;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.type === 'spinner') continue;
      out.push({ t: o.time / r, x: o.x || 0 });
    }
    return out;
  }
  function catchWeight(n, p, dt) {
    var dx = Math.abs((n.x || 0) - (p.x || 0));
    var v = dx / Math.max(1, dt);
    return 1 + Math.min(3.2, v * 2.4) + (dx > 160 ? 0.5 : 0);
  }

  /* mania：同列时间差（连打密度）+ 和弦宽度（同时按几个键） */
  function maniaItems(chart, rate) {
    var objs = chart.objects || [], r = rate || 1, out = [], i;
    for (i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.type === 'spinner') continue;
      out.push({ t: o.time / r, col: Math.max(0, (o.x | 0)) });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    var last = {}, groups = [], cur = null;
    for (i = 0; i < out.length; i++) {
      var n = out[i];
      if (!cur || Math.abs(n.t - cur.t) * 1000 > 8) { cur = { t: n.t, cols: [n.col] }; groups.push(cur); }
      else cur.cols.push(n.col);
    }
    for (i = 0; i < groups.length; i++) {
      var g = groups[i];
      g.size = g.cols.length;
      g.dtCols = g.cols.map(function (c) {
        var prev = last[c], dtc = prev == null ? 999 : (g.t - prev) * 1000;
        last[c] = g.t;
        return dtc;
      });
    }
    return groups;
  }
  function maniaWeight(g) {
    var w = 0;
    for (var i = 0; i < g.cols.length; i++) {
      var dtc = g.dtCols[i];
      w += 1 + Math.min(3, 220 / Math.max(20, dtc));
    }
    return w + 0.35 * Math.max(0, g.size - 1) * 2;
  }

  /* 标定：三个模式都取「加权峰值和」的幂函数，系数让常见谱面落在社区常识区间 */
  var MODE_K = { taiko: 0.46, catch: 0.42, mania: 3.03 };
  var MODE_P = { taiko: 0.62, catch: 0.62, mania: 0.664 };
  function modeStars(mode, chart, rate) {
    var r = rate || 1, key = '_strain_' + mode + '_' + r;
    if (chart[key] != null) return chart[key];
    var sum;
    if (mode === 'taiko') sum = strainSections(taikoItems(chart, r), 0.9, r, taikoWeight);
    else if (mode === 'catch') sum = strainSections(catchItems(chart, r), 0.88, r, catchWeight);
    else {
      /* mania 用和弦列表：相邻和弦的 dt 自带在 t 上，权重用列内密度算 */
      var groups = maniaItems(chart, r);
      var cur = 0, peak = 0, sectionEnd = -1, peaks = [], prevT = null;
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i], tMs = g.t * 1000;
        if (prevT != null) {
          var dt = Math.max(0, (tMs - prevT) / r);
          if (dt > 2000) cur = 0;
          cur = Math.pow(0.86, dt / 1000) * cur + maniaWeight(g);
        }
        if (tMs > sectionEnd) { peaks.push(peak); peak = 0; sectionEnd = tMs + 400; }
        if (cur > peak) peak = cur;
        prevT = g.t;
      }
      peaks.push(peak);
      peaks.sort(function (a, b) { return b - a; });
      var s2 = 0, w2 = 1;
      for (var k = 0; k < peaks.length; k++) { s2 += peaks[k] * w2; w2 *= 0.9; }
      sum = s2;
    }
    var dur = Math.max(1, (chart.length || 30));
    var stars = 0.75 + MODE_K[mode] * Math.pow(Math.max(0, sum) / dur, MODE_P[mode]);
    chart[key] = stars;
    chart['_sum_' + mode] = sum / dur;
    return stars;
  }

  /* 星级：std 走上面的真 strain；taiko / catch / mania 仍是密度模型（各自的 difficulty 模型没实现） */
  OSU.starRating = function (chart) {
    if (!chart || !chart.objects) return 1;
    var objs = chart.objects, n = objs.length || 1;
    var dur = Math.max(1, chart.length || 30);
    var nps = n / dur;
    var od = chart.od || 5;
    var mode = chart.mode || 'std';
    var stars;
    if (mode === 'std') stars = OSU.strainOf(chart, 1).stars;
    else stars = modeStars(mode, chart, 1);
    return U.clamp(Math.round(stars * 100) / 100, 1, 9.9);
  };
  /* 该谱面的星级是不是真 strain（std 才有 aim/speed） */
  OSU.hasRealStar = function (chart) { return (((chart && chart.mode) || 'std') === 'std'); };

  /* pp：std 走 osu! ppv2（aim / speed / accuracy 三块 1.1 次幂合成），
     taiko/catch/mania 仍是经验估算（各自公式没实现），界面按 hasRealStar 决定标不标 EST。 */
  OSU.pp = function (chart) {
    var mode = (chart && chart.mode) || S.mode || 'std';
    var total = Math.max(1, Math.round(OSU.totalObjects()));
    var acc = OSU.acc() / 100;
    var combo = S.maxCombo || 0;
    var misses = (S.counts && (S.counts.MISS || 0)) || 0;
    if (mode !== 'std') return Math.max(0, Math.round(OSU.ppFor(mode, chart)));

    var md = S.mods || {};
    var od = chart.od || 5, ar = chart.ar != null ? chart.ar : od;
    if (md.HR) { od = Math.min(10, od * 1.4); ar = Math.min(10, ar * 1.4); }
    if (md.EZ) { od = od * 0.5; ar = ar * 0.5; }
    var st = OSU.strainOf(chart, (S && S.speed) || 1);
    var aimV = Math.pow(5 * Math.max(1, st.aim / 0.0675) - 4, 3) / 100000;
    var spdV = Math.pow(5 * Math.max(1, st.speed / 0.0675) - 4, 3) / 100000;
    var lenB = 0.95 + 0.4 * Math.min(1, total / 2000) + (total > 2000 ? Math.log(total / 2000) / Math.LN10 * 0.5 : 0);
    aimV *= lenB; spdV *= lenB;
    var missP = Math.pow(0.97, misses);
    aimV *= missP; spdV *= missP;
    var comboSc = Math.min(1, Math.pow(combo, 0.8) / Math.pow(total, 0.8));
    aimV *= comboSc; spdV *= comboSc;
    var arB = 0.95;
    if (ar > 10.33) arB += 0.3 * (ar - 10.33);
    else if (ar < 8) arB += 0.01 * (8 - ar);
    var odB = 0.98 + Math.pow(od, 2) / 2500;
    aimV *= arB * odB; spdV *= odB;
    var accV = Math.pow(1.52163, od) * Math.pow(acc, 24) * 2.83;
    accV *= Math.min(1.15, Math.pow(total / 1000, 0.3));
    accV *= comboSc * missP;
    var mult = 1.12;
    if (md.NF) mult *= 0.9;
    if (md.SO) mult *= 0.95;
    var pp = Math.pow(Math.pow(aimV, 1.1) + Math.pow(spdV, 1.1) + Math.pow(accV, 1.1), 1 / 1.1) * mult;
    if (S.failed) pp = 0;
    return Math.max(0, Math.round(pp));
  };

  /* 分模式 pp：mania / catch 直接照 osu!lazer 的 PerformanceCalculator，
     taiko 用 ppv2 经典式（lazer 主线现在改成 UR 估计 + 节奏惩罚，需要的属性本地算不出来，硬凑反而不准）。
     三者都建立在本地的星级上，星级本身是近似值，结算仍标 EST。 */
  OSU.ppFor = function (mode, chart) {
    var md = S.mods || {};
    var stars = OSU.starRating(chart);
    var c = S.counts || {};
    var miss = (c.MISS || 0) + (mode === 'catch' ? (c.BREAK || 0) : 0);
    var total = Math.max(1, Math.round(OSU.totalObjects()));
    var acc = OSU.acc() / 100;
    var combo = S.maxCombo || 0;
    var maxCombo = Math.max(1, total);   /* 本地没有单独统计「理论最大 combo」，用物件数近似 */
    var pp = 0;

    if (mode === 'mania') {
      /* lazer: 8 × (SR-0.15)^2.2 × max(0, 5×acc-4) × (1 + 0.1×min(1, total/1500)) */
      pp = 8 * Math.pow(Math.max(stars - 0.15, 0.05), 2.2) * Math.max(0, 5 * acc - 4);
      pp *= 1 + 0.1 * Math.min(1, total / 1500);
      if (md.NF) pp *= 0.75;
      if (md.EZ) pp *= 0.5;
    } else if (mode === 'catch') {
      /* lazer CatchPerformanceCalculator：aim 为主，长度、miss、combo、AR、acc^5.5 */
      var v = Math.pow(5 * Math.max(1, stars / 0.0049) - 4, 2) / 100000;
      var comboHits = miss + (c.OK || 0) + (c.GREAT || 0);
      var lenB = 0.95 + 0.3 * Math.min(1, comboHits / 2500) + (comboHits > 2500 ? Math.log(comboHits / 2500) / Math.LN10 * 0.475 : 0);
      v *= lenB;
      v *= Math.pow(0.97, miss);
      if (maxCombo > 0) v *= Math.min(Math.pow(combo, 0.35) / Math.pow(maxCombo, 0.35), 1);
      var od0 = chart.od || 5, ar0 = chart.ar != null ? chart.ar : od0;
      if (md.HR) ar0 = Math.min(10, ar0 * 1.4);
      if (md.EZ) ar0 = ar0 * 0.5;
      var preempt = (ar0 < 5 ? 1800 - 120 * ar0 : 1200 - 150 * (ar0 - 5)) / ((S && S.speed) || 1);
      var ar = preempt > 1200 ? -(preempt - 1800) / 120 : -(preempt - 1200) / 150 + 5;
      var arF = 1;
      if (ar > 9) arF += 0.1 * (ar - 9);
      if (ar > 10) arF += 0.1 * (ar - 10);
      else if (ar < 8) arF += 0.025 * (8 - ar);
      v *= arF;
      if (md.HD) v *= ar <= 10 ? 1.05 + 0.075 * (10 - ar) : 1.01 + 0.04 * (11 - Math.min(11, ar));
      if (md.FL) v *= 1.35 * lenB;
      v *= Math.pow(acc, 5.5);
      if (md.NF) v *= Math.max(0.9, 1 - 0.02 * miss);
      pp = v;
    } else {
      /* taiko：难度（stars/0.0075 的 5 次幂曲线）+ 准度两块 1.1 次幂合成。
         lazer 主线现在改成「UR 估计 + 节奏惩罚 + 单色体力」，那几属性本地算不出来，这里用 ppv2 的结构近似 */
      var dv = Math.pow(5 * Math.max(1, stars / 0.0075) - 4, 2) / 100000;
      dv *= 1 + 0.1 * Math.min(1, total / 1500);
      dv *= Math.pow(0.985, miss);
      if (maxCombo > 0 && combo < maxCombo) dv *= Math.pow(combo / maxCombo, 0.5);
      dv *= acc;
      var accV = 70 * Math.pow(acc, 10) * Math.min(1.15, Math.pow(total / 1500, 0.3));
      pp = Math.pow(Math.pow(Math.max(0, dv), 1.1) + Math.pow(Math.max(0, accV), 1.1), 1 / 1.1) * 1.1;
      if (md.HD) pp *= 1.075;
      if (md.NF) pp *= 0.9;
    }
    if (S.failed) pp = 0;
    return pp;
  };

  /* 游玩中显示用的 pp：按已打音符比例放出来，开局是 0，越打越接近结算值
     （直接显示 OSU.pp 的话，0 个音符时 acc 默认 100%、combo 权重已经占 60%，一进图就是「满 pp」） */
  OSU.livePp = function (chart) {
    if (OSU.hasRealStar(chart)) return OSU.pp(chart);
    var full = OSU.pp(chart);
    var total = Math.max(1, Math.round(OSU.totalObjects()));
    var done = Math.max(0, Math.min(1, (S.judged || 0) / total));
    return Math.round(full * done);
  };

  /* std / catch：把 PERFECT→GREAT、GREAT→OK、GOOD→MEH，让最高档就叫 GREAT */
  OSU.usesStdJudge = function () {
    return S.mode === 'std' || S.mode === 'catch';
  };
  OSU.normJudge = function (res) {
    if (!OSU.usesStdJudge()) return res;
    return C.STD_MAP[res] || res;
  };

  /* 原版 Break 段：不掉血、不打物件（谱面 Events 里的 2,start,end，单位毫秒） */
  OSU.inBreak = function (sec) {
    var bs = S.chart && S.chart.breaks;
    if (!bs || !bs.length) return false;
    var ms = (sec || 0) * 1000;
    for (var i = 0; i < bs.length; i++) if (ms >= bs[i].a && ms <= bs[i].b) return true;
    return false;
  };

  /* 额外分（转盘多余旋转、香蕉雨之类）：不参与 acc，只加分 */
  OSU.addBonusScore = function (pts) {
    pts = Math.max(0, Math.round(Number(pts) || 0));
    if (!pts) return;
    S.scoreBonus = (S.scoreBonus || 0) + pts * OSU.modMult();
    S.score = OSU.scoreNow();
  };

  /* Catch bonus score: banana rain and tiny droplets do not alter combo or accuracy. */
  OSU.addCatchBonus = function (points, kind) {
    if (S.mode !== 'catch') return;
    points = Math.max(0, Math.floor(Number(points) || 0));
    S.scoreCatchBonus = (S.scoreCatchBonus || 0) + points;
    S.catchBonusCounts = S.catchBonusCounts || {};
    S.catchBonusCounts[kind || 'bonus'] = (S.catchBonusCounts[kind || 'bonus'] || 0) + 1;
    S.score = OSU.scoreNow();
  };

  /* ---------- 血条（官方 DrainingHealthProcessor） ----------
     完美打完一条谱，血条应当刚好落在 difficultyRange(hp, 0.99, 0.9, 0.4) 附近；
     官方做法是二分拟合出「每秒掉血率」，而不是写死一个常数。
     这里把官方 0–1 的血量换算到 0–100（×100），拟合循环逐行照 ComputeDrainRate。 */
  OSU.healthTarget = function (hpSetting) {
    return 100 * U.difficultyRange(hpSetting == null ? 5 : hpSetting, 0.99, 0.9, 0.4);
  };

  OSU.fitDrainRate = function (increases, startTime, target) {
    if (!increases || increases.length <= 1) return 0;
    var adjustment = 1, result = 1, MAX = 31;
    for (var iter = 0; iter < MAX && adjustment > 0; iter++) {
      var h = 100, lowest = 100;
      for (var i = 0; i < increases.length; i++) {
        var t = increases[i].time;
        var last = i > 0 ? increases[i - 1].time : startTime;
        h -= (t - last) * result;
        if (h < lowest) lowest = h;
        h = Math.min(100, h + increases[i].amount);
        if (lowest < 0) break;
      }
      if (Math.abs(lowest - target) <= 1) break;            /* 0–1 刻度下的 0.01 = 这里的 1 */
      adjustment *= 2;
      result += (1 / adjustment) * Math.sign(lowest - target);
    }
    return Math.max(0, result);
  };

  /* 完美谱面的回血序列：圆 = 一次 Great(5)，滑条 = 头 + 每个 tick/repeat + 尾，转盘 = 结束一次 */
  OSU.drainRateFor = function (notes, hpSetting) {
    var inc = [], i, n;
    for (i = 0; i < notes.length; i++) {
      n = notes[i];
      if (!n) continue;
      if (n.type === 'spinner') {
        inc.push({ time: n.endTime || n.time, amount: 5 });
      } else if (n.type === 'slider') {
        inc.push({ time: n.time, amount: 5 });
        if (n.events) for (var k = 0; k < n.events.length; k++) inc.push({ time: n.events[k].time, amount: 5 });
        inc.push({ time: n.endTime || n.time, amount: 5 });
      } else if (n.type === 'hold' || n.type === 'roll') {
        inc.push({ time: n.time, amount: 5 });
        inc.push({ time: n.endTime || n.time, amount: 5 });
      } else {
        inc.push({ time: n.time, amount: 5 });
      }
    }
    if (!inc.length) return 0;
    inc.sort(function (a, b) { return a.time - b.time; });
    return OSU.fitDrainRate(inc, inc[0].time, OSU.healthTarget(hpSetting));
  };

  OSU.addHit = function (res, x, y) {
    res = OSU.normJudge(res);
    var j = U.judgeOf(res);
    if (!j) return;
    S.combo++; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    S.counts[res] = (S.counts[res] || 0) + 1;
    S.judged++;
    var hwv = OSU.weightOf(j.key);
    S.comboParams = (S.comboParams || 0) + hwv * 320 * comboF(S.combo);
    /* V1-style base judgement + combo bonus. Approximation; special slider/spinner bonuses not yet modeled. */
    var baseV1 = j.v || (j.key === 'GREAT' ? 300 : j.key === 'OK' ? 100 : 50);
    var diffMult = Math.max(0.1, (S.cs || 4) + (S.hp || 5) + (S.od || 5));
    S.scoreV1 = (S.scoreV1 || 0) + Math.round(baseV1 * (1 + Math.max(0, S.combo - 1) * diffMult / 100) * OSU.modMult());
    S.accSum = (S.accSum || 0) + hwv;
    S.accSeq.push([S.songTime || 0, OSU.acc()]);
    if (S.accSeq.length > 600) S.accSeq.shift();
    S.score = OSU.scoreNow();
    S.health = U.clamp(S.health + j.hp, 0, 100);
    OSU.popup(res, j.color, x, y);
    OSU.spark(x, y, j.color);
    OSU.flash(x, y);
    OSU.audio.hitSfx(res);
    if (S.combo > 0 && S.combo % 50 === 0 && OSU.audio.milestone) OSU.audio.milestone(S.combo);
    OSU.buzz(j.key === 'MEH' || j.key === 'OK' ? 12 : 7);
    if (OSU.replay && OSU.replay.active()) {
      var ji = C.JUDGE.indexOf(j);
      OSU.replay.record(ji < 0 ? 0 : ji, x, y, S.songTime);
    }
  };

  /* 滑条 tick / 折返 / 尾：原版里这些只加 combo 和一点点分，
     不进判定统计、不进 accuracy、不回血（之前每个 tick 都当 GREAT 记一次，
     滑条一多就凭空刷出一堆 GREAT，acc 和判定表全歪）。 */
  OSU.addSliderPart = function (kind) {
    S.combo = (S.combo || 0) + 1;
    if (S.combo > (S.maxCombo || 0)) S.maxCombo = S.combo;
    var diffMult = Math.max(0.1, (S.cs || 4) + (S.hp || 5) + (S.od || 5));
    var base = kind === 'tick' ? 10 : 10;         /* 原版 tick / 折返 / 尾都是 10 分底 */
    S.scoreV1 = (S.scoreV1 || 0) + Math.round(base * (1 + Math.max(0, S.combo - 1) * diffMult / 100) * OSU.modMult());
    S.score = OSU.scoreNow();
    return S.score;
  };

  /* 当前时刻的采样集与 addition 位：timing point 定 set，最近的物件定 whistle/finish/clap 与音量。
     判定时刻和物件时间是同一帧对齐的，所以 ±60ms 内取最近一个物件足够。 */
  OSU.sampleAt = function (ms) {
    var ch = S.chart || {};
    var SET = { 1: 'normal', 2: 'soft', 3: 'drum' };
    var set = 'normal', tp = ch.timingPoints || [];
    for (var i = 0; i < tp.length && tp[i].time <= ms; i++) {
      if (tp[i].sampleSet && SET[tp[i].sampleSet]) set = SET[tp[i].sampleSet];
    }
    var objs = ch.objects || [], best = null, bestD = 60;
    /* 物件按 time 升序，二分到最近再往两边看一格 */
    var lo = 0, hi = objs.length - 1, at = -1;
    while (lo <= hi) { var mid = (lo + hi) >> 1; var t = objs[mid].time * 1000; if (t <= ms) { at = mid; lo = mid + 1; } else hi = mid - 1; }
    [at, at + 1].forEach(function (k) {
      var o = objs[k]; if (!o) return;
      var d = Math.abs(o.time * 1000 - ms);
      if (d <= bestD) { bestD = d; best = o; }
    });
    var info = { set: set, add: 0, volume: 0 };
    if (best) {
      if (best.sampleSet && SET[best.sampleSet]) info.set = SET[best.sampleSet];
      info.add = best.hitSound || 0;
      info.volume = best.volume || 0;
    }
    return info;
  };

  OSU.addMiss = function (x, y, isBreak) {
    /* 断连音：combo 已经攒起来过才响，开局连掉不吵 */
    if (!isBreak && S.combo >= 10 && OSU.audio && OSU.audio.comboBreak) OSU.audio.comboBreak();
    S.combo = 0;
    S.counts[isBreak ? 'BREAK' : 'MISS'] = (S.counts[isBreak ? 'BREAK' : 'MISS'] || 0) + 1;
    /* Slider break 只断 combo/扣血，不作为 accuracy 的一个 Miss 判定。 */
    if (!isBreak) S.judged++;
    /* 官方：Miss −0.1（血条 0–100 即 −10），滑条断连按 LargeTickMiss −5 */
    S.health = U.clamp(S.health - (isBreak ? 5 : 10), 0, 100);
    S.score = OSU.scoreNow();
    OSU.popup(isBreak ? 'BREAK' : 'MISS', C.MISS_COLOR, x, y);
    OSU.spark(x, y, C.MISS_COLOR);
    if (!isBreak) OSU.buzz(28);
    if (S.mods.SD && !S.mods.NF) S.failed = true;
    if (S.health <= 0 && !S.mods.NF) S.failed = true;   /* 血条见底 → 判定失败 */
    if (OSU.replay && OSU.replay.active()) OSU.replay.record(isBreak ? 6 : 5, x, y, S.songTime);
  };

  /* 准确率按 osu! 的 300/100/50 权重：300=1、100=1/3、50=1/6、25=1/12，Miss=0 */
  /* Accuracy 权重按模式区分：std/catch 与 taiko 使用 300 基准，mania 使用 320 基准。
     旧实现把 taiko 也套进 320 分母，导致全 GREAT 只有 93.75% 的明显错误。 */
  OSU.accWeightOf = function (key) {
    if (OSU.usesStdJudge() || S.mode === 'taiko') {
      return ({ GREAT: 1, OK: 1 / 3, MEH: 1 / 6 })[key] || 0;
    }
    return ({ PERFECT: 1, GREAT: 300 / 320, GOOD: 200 / 320, OK: 100 / 320, MEH: 50 / 320 })[key] || 0;
  };
  OSU.acc = function () {
    var num = 0;
    for (var k in S.counts) if (S.counts[k]) num += S.counts[k] * OSU.accWeightOf(k);
    return S.judged > 0 ? num / S.judged * 100 : 100;
  };
  /* Rank 模拟规则：除 accuracy 外，加入失误与低判定限制。
     仍非官方完整 rank 算法（mods、各模式特殊对象及具体规则尚未完全复刻）。 */
  OSU.rankOf = function (acc, failed) {
    if (failed || S.failed) return 'F';
    acc = U.clamp(Number(acc) || 0, 0, 100);
    var c = S.counts || {}, total = Math.max(1, S.judged || OSU.totalObjects && OSU.totalObjects() || 1);
    var misses = (c.MISS || 0) + (S.mode === 'catch' ? (c.BREAK || 0) : 0);
    var meh = c.MEH || 0;
    var missRate = misses / total, mehRate = meh / total;
    if (acc >= 100 && misses === 0 && (c.BREAK || 0) === 0 && meh === 0) return 'SS';
    /* S：高准确率且失误/最低判定比例很低；各模式通过 accWeightOf 采用不同基准。 */
    if (acc >= 95 && missRate <= 0.01 && mehRate <= 0.01) return 'S';
    if (acc >= 90) return 'A';
    if (acc >= 80) return 'B';
    if (acc >= 70) return 'C';
    return 'D';
  };
  OSU.rankColor = function (r) {
    return { SS: '#f5f5f5', S: '#ffcc22', A: '#33ff66', B: '#66ccff', C: '#b066ff', D: '#ff3355', F: '#ff3355' }[r] || '#fff';
  };

  var popups = [], sparks = [];
  OSU.popup = function (name, color, x, y) {
    popups.push({ name: name, color: color, t: performance.now(), x: x, y: y });
    if (popups.length > 6) popups.shift();
  };
  /* Break 段（谱面 Events 里的 2,start,end）：section-pass / section-fail 就挂在这上面 */
  OSU.breakAt = function (t) {
    var bs = OSU.S && OSU.S.chart && OSU.S.chart.breaks;
    if (!bs || !bs.length || t == null) return null;
    var ms = t * 1000;
    for (var i = 0; i < bs.length; i++) if (ms >= bs[i].a && ms <= bs[i].b) return bs[i];
    return null;
  };
  OSU.fxPopups = function () { return popups.slice(-3); };
  /* 命中光斑（皮肤 hitlighting）：只在有贴图且开着命中光效时记录 */
  var flashes = [];
  OSU.flash = function (x, y) {
    if (OSU.settings && !OSU.settings.on('hitLight')) return;
    if (!OSU.skinpack || !OSU.skinpack.img('hitlighting')) return;
    if (x == null || !isFinite(x) || x <= 0) return;
    flashes.push({ x: x, y: y, t: performance.now() });
    if (flashes.length > 8) flashes.shift();
  };
  OSU.fxFlashes = function () { return flashes.slice(-6); };
  OSU.resetFx = function () { popups = []; sparks = []; flashes = []; };
  OSU.updateFx = function (dt) {
    for (var i = popups.length - 1; i >= 0; i--) {
      if (performance.now() - popups[i].t > 620) popups.splice(i, 1);
    }
    for (var k = flashes.length - 1; k >= 0; k--) {
      if (performance.now() - flashes[k].t > 520) flashes.splice(k, 1);
    }
    for (var j = sparks.length - 1; j >= 0; j--) {
      var p = sparks[j];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 780 * dt; p.life -= dt * 2.4;
      if (p.life <= 0) sparks.splice(j, 1);
    }
  };
  OSU.spark = function (x, y, color) {
    if (OSU.settings && !OSU.settings.on('hitLight')) return;
    for (var i = 0; i < 5; i++) {
      sparks.push({ x: x, y: y, vx: (Math.random() - .5) * 300, vy: -Math.random() * 200 - 60, life: 1, color: color });
    }
  };
  OSU.drawSparks = function (ctx) {
    for (var i = 0; i < sparks.length; i++) {
      var p = sparks[i];
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 * p.life + 1, 0, 6.284); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- 目标（音符）通用操作 ---------- */
  OSU.totalObjects = function () {
    var t = 0;
    for (var i = 0; i < S.notes.length; i++) t += (S.notes[i].weight || 1);
    return t;
  };

  /* 记录点（用于 replay / UR） */
  OSU.recordHit = function (diffMs) {
    if (!isFinite(diffMs)) return;
    S.hitErrors.push(diffMs);
    if (S.hitErrors.length > 240) S.hitErrors.shift();
  };

  /* 不稳定度：osu! 的 UR = 判定偏差标准差 × 10；样本太少时不报 */
  OSU.ur = function () {
    var e = S.hitErrors || [];
    if (e.length < 5) return null;
    var sum = 0, i;
    for (i = 0; i < e.length; i++) sum += e[i];
    var mean = sum / e.length, sq = 0;
    for (i = 0; i < e.length; i++) sq += (e[i] - mean) * (e[i] - mean);
    var sd = Math.sqrt(sq / e.length);
    return { ur: sd * 10, mean: mean, sd: sd, n: e.length };
  };

  /* 触感反馈：命中短震一下，miss 稍长；节流避免连打时震成蜂鸣 */
  var lastBuzz = 0;
  OSU.buzz = function (ms) {
    if (!OSU.settings || !OSU.settings.on('haptic')) return;
    var lvl = OSU.settings.num('haptic', 1);
    if (!lvl || !navigator.vibrate) return;
    ms = Math.round(ms * (lvl >= 2 ? 1.7 : 1));
    if (!navigator.vibrate) return;
    var now = performance.now();
    if (now - lastBuzz < 45) return;
    lastBuzz = now;
    try { navigator.vibrate(ms); } catch (e) {}
  };

  /* 曲库存储 */
  OSU.store = {
    load: function (key, fb) {
      try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
    },
    save: function (key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  };

  /* 内置演示谱（每种模式一条，无需导入即可玩） */
  OSU.DEMO = (function () {
    var LIMIT = 2.0;                 /* 前导 */
    var BPM = 120, BEAT = 60 / BPM, BAR = BEAT * 4, BARS = 12;

    /* mania 4K：四分音符为主，个别小节八分（比原版慢一档） */
    var mania = [];
    var pattern = ["x...x...", "x...x...", "x..x....", "x..x....", "x.x.x...", "x...x.x.", "x.x.x...", "x.x.x.x."];
    var laneSeq = [0, 2, 1, 3, 2, 0, 3, 1];
    var li = 0;
    for (var b = 0; b < BARS; b++) {
      var pat = pattern[b % pattern.length];
      for (var s = 0; s < 8; s++) {
        if (pat[s] === '.') continue;
        mania.push({ lane: laneSeq[li++ % laneSeq.length], time: LIMIT + b * BAR + s * (BEAT / 2), type: 'tap' });
      }
    }
    /* taiko：每拍一下，don/kat 按小节型交替；每 4 小节一个连打 */
    var taiko = [];
    var tpat = [[0, 1, 0, 1], [1, 0, 1, 1], [0, 1, 1, 0], [1, 1, 0, 0]];
    for (var b2 = 0; b2 < BARS; b2++) {
      var row = tpat[b2 % tpat.length];
      for (var s2 = 0; s2 < 4; s2++) {
        taiko.push({ time: LIMIT + b2 * BAR + s2 * BEAT, kat: row[s2] === 1, type: 'circle', x: 256, y: 192, hitSound: row[s2] === 1 ? 2 : 0 });
      }
      if (b2 % 4 === 3) {
        /* 鼓奏（drumroll）：1.25 秒长条，按住即可连续出货 */
        taiko.push({ time: LIMIT + b2 * BAR + 3 * BEAT + BEAT * 0.5, endTime: LIMIT + b2 * BAR + 6 * BEAT, kat: false, type: 'slider', x: 256, y: 192, hitSound: 0 });
      }
    }

    /* catch：每拍一个水果，左右来回；每 4 小节一串果汁 */
    var cth = [];
    var xs = [0.5, 0.28, 0.72, 0.42, 0.62, 0.2, 0.8, 0.5];
    for (var b3 = 0; b3 < BARS; b3++) {
      for (var s3 = 0; s3 < 4; s3++) {
        cth.push({ time: LIMIT + b3 * BAR + s3 * BEAT, x: xs[(b3 * 4 + s3) % xs.length] * 512, y: 192, type: 'circle', hitSound: 0 });
      }
      if (b3 % 4 === 2) {
        cth.push({
          time: LIMIT + b3 * BAR + 4 * BEAT, x: 0.22 * 512, y: 192,
          type: 'slider', endX: 0.78 * 512, endY: 192,
          endTime: LIMIT + b3 * BAR + 4 * BEAT + BEAT * 1.2, hitSound: 0
        });
      }
    }

    /* std：每小节 3 个圆圈（0 / 1.5 / 3 拍），每 3 小节一条滑条 */
    var std = [];
    var SLOTS = [[104, 104], [256, 84], [408, 104], [180, 190], [332, 190], [92, 280], [256, 300], [420, 276]];
    var si = 0;
    for (var b4 = 0; b4 < BARS; b4++) {
      var hasSlider = (b4 % 3 === 2);
      for (var s4 = 0; s4 < 3; s4++) {
        if (hasSlider && s4 === 1) continue;      /* 滑条小节少放一个圆，避免叠在一起 */
        var sp = SLOTS[si++ % SLOTS.length];
        var tt = [0, 1.5, 3][s4];
        std.push({ time: LIMIT + b4 * BAR + tt * BEAT, type: 'circle', x: sp[0], y: sp[1] });
      }
      if (hasSlider) {
        std.push({ time: LIMIT + b4 * BAR + 2.0 * BEAT, type: 'slider', x: 150, y: 246, endX: 366, endY: 246, endTime: LIMIT + b4 * BAR + 3.6 * BEAT });
      }
    }

    var sortFn = function (a, c) { return a.time - c.time; };
    mania.sort(sortFn); taiko.sort(sortFn); cth.sort(sortFn); std.sort(sortFn);

    var LEN = BARS * BAR;
    return {
      bpm: BPM, limit: LIMIT, bars: BARS, steps: BARS * 16,
      std: { title: 'Neon Drift', artist: 'LOOPZLX Sound', version: 'Easy', objects: std, length: LEN + LIMIT, demo: true },
      taiko: { title: 'Taiko Pulse', artist: 'LOOPZLX Sound', version: 'Muzukashii', objects: taiko, length: LEN + LIMIT, demo: true },
      catch: { title: 'Fruit Cascade', artist: 'LOOPZLX Sound', version: 'Salad', objects: cth, length: LEN + LIMIT, demo: true },
      mania: { title: 'Four Lane Rush', artist: 'LOOPZLX Sound', version: '4K Easy', objects: mania, length: LEN + LIMIT, demo: true }
    };
  })();

})();
