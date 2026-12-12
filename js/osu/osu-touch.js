/* osu-touch.js —— 手机触屏（多指）→ 光标 / 按键
   规则照 osu! 官方移植（只借算法与常数，参考实现：osu!lazer / LingXuanYin/suwebo 的 TS 版）

   - std  ：OsuTouchInputMapper —— 左/右键按「已有手指按着就换另一个」分配；直接触点（落在还能判定的圈上）
            永远接管光标；没有直接触点时，若原持有者累计移动 < 100 单位就让新手指接手，否则原持有者松键后
            不再算按键（这样两指可以交替打串）；先挪光标再按键。
   - mania：ManiaTouchInputArea —— 按下即定列并锁定（不随手指滑动换列）；同列多指只在第一根按下时按、
            最后一根抬起时松。
   - taiko：DrumTouchInputArea —— 中心圆内 = don，两侧 = ka，左右各半；默认 KDDK 布局，
            即 [边左, 中左, 中右, 边右] → lane [1, 0, 2, 3]（我们 taiko 里 lane 1/3 是 ka）。

   对外输出一串事件，由 osu-boot 应用：
     { k:'move', x, y }      光标移动（画布像素）
     { k:'down', lane }      按下
     { k:'up',   lane }      抬起
*/
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';

  var LOCK_IN_DISTANCE = 100;    /* 官方 OSU_TOUCH_LOCK_IN_DISTANCE_UNITS */
  var CENTRE_REGION = 0.8;       /* 官方 DrumTouchInputArea 的中心块缩放 */

  function len(dx, dy) { return Math.sqrt(dx * dx + dy * dy); }

  /* ============ osu!standard ============ */
  function StdMap() { this.reset(); }

  StdMap.prototype.reset = function () {
    this.touches = [];        /* 按按下顺序排列，旧 → 新 */
    this.owner = null;        /* 正在带光标的那根手指 */
  };

  StdMap.prototype._has = function (action) {
    for (var i = 0; i < this.touches.length; i++) if (this.touches[i].action === action) return true;
    return false;
  };

  StdMap.prototype._find = function (id) {
    for (var i = 0; i < this.touches.length; i++) if (this.touches[i].id === id) return this.touches[i];
    return null;
  };

  /* 谁带光标 */
  StdMap.prototype._takeOver = function (t, out) {
    var cur = this.owner;
    if (t.direct) { this.owner = t; return; }          /* 直接触点总是接管 */
    if (!cur) { this.owner = t; return; }              /* 没人带，归新手指 */
    if (!cur.direct && cur.dist < LOCK_IN_DISTANCE) { this.owner = t; return; }
    /* 新手指不带光标：原持有者若还按着键，把键让出来 */
    if (cur.action) { out.push({ k: 'up', lane: 0 }); cur.action = null; }
  };

  StdMap.prototype.down = function (id, x, y, direct, out) {
    this.up(id);                                        /* 同 id 重复按下：先清掉旧的 */
    var action = this._has('left') ? 'right' : 'left';  /* 左键已被按住就按右键 */
    var press = !this._has(action);
    var t = { id: id, action: press ? action : null, direct: !!direct, dist: 0, lastX: x, lastY: y };
    this._takeOver(t, out);
    this.touches.push(t);
    if (this.owner === t) out.push({ k: 'move', x: x, y: y });   /* 先挪光标 */
    if (press) out.push({ k: 'down', lane: 0 });                 /* 再按键 */
  };

  StdMap.prototype.move = function (id, x, y, out) {
    var t = this._find(id);
    if (!t) return;
    t.dist += len(x - t.lastX, y - t.lastY);
    t.lastX = x; t.lastY = y;
    if (this.owner === t) out.push({ k: 'move', x: x, y: y });
  };

  StdMap.prototype.up = function (id, out) {
    out = out || [];
    for (var i = 0; i < this.touches.length; i++) {
      if (this.touches[i].id !== id) continue;
      var t = this.touches[i];
      if (t.action) out.push({ k: 'up', lane: 0 });
      if (this.owner === t) this.owner = null;
      this.touches.splice(i, 1);
      break;
    }
    return out;
  };

  /* ============ osu!mania ============ */
  function ManiaMap() { this.reset(); }

  ManiaMap.prototype.reset = function () { this.touches = []; this.count = {}; };

  ManiaMap.prototype.colAt = function (x, w, cols) {
    if (!(w > 0) || !(cols > 0)) return 0;
    var c = Math.floor(x / (w / cols));
    return Math.max(0, Math.min(cols - 1, c));
  };

  ManiaMap.prototype.down = function (id, x, y, geo, out) {
    var col = this.colAt(x, geo.w, geo.cols);
    this.touches.push({ id: id, col: col });
    this.count[col] = (this.count[col] || 0) + 1;
    if (this.count[col] === 1) out.push({ k: 'down', lane: col });   /* 同列第一根才按 */
  };

  ManiaMap.prototype.move = function () { /* 定列锁定，滑动不换列 */ };

  ManiaMap.prototype.up = function (id, out) {
    out = out || [];
    for (var i = 0; i < this.touches.length; i++) {
      if (this.touches[i].id !== id) continue;
      var col = this.touches[i].col;
      this.touches.splice(i, 1);
      this.count[col] = Math.max(0, (this.count[col] || 0) - 1);
      if (this.count[col] === 0) out.push({ k: 'up', lane: col });   /* 同列最后一根才松 */
      break;
    }
    return out;
  };

  /* ============ osu!taiko ============ */
  function TaikoMap() { this.reset(); }

  TaikoMap.prototype.reset = function () { this.touches = []; this.count = {}; };

  /* 中心圆内判 don，其余按左右半边判 ka；左右各占一半 */
  TaikoMap.prototype.laneAt = function (x, y, geo) {
    var cx = geo.w / 2, cy = geo.h / 2;
    var r = Math.min(geo.w * 0.5, geo.h * 0.5) * 0.45 * CENTRE_REGION;
    var inCentre = len(x - cx, (y - cy) * 0.75) <= r;
    var left = x < cx;
    if (inCentre) return left ? 0 : 2;      /* 内圈：don */
    return left ? 1 : 3;                    /* 外圈：ka */
  };

  TaikoMap.prototype.down = function (id, x, y, geo, out) {
    var lane = this.laneAt(x, y, geo);
    this.touches.push({ id: id, lane: lane });
    this.count[lane] = (this.count[lane] || 0) + 1;
    if (this.count[lane] === 1) out.push({ k: 'down', lane: lane });
  };

  TaikoMap.prototype.move = function () {};

  TaikoMap.prototype.up = function (id, out) {
    out = out || [];
    for (var i = 0; i < this.touches.length; i++) {
      if (this.touches[i].id !== id) continue;
      var lane = this.touches[i].lane;
      this.touches.splice(i, 1);
      this.count[lane] = Math.max(0, (this.count[lane] || 0) - 1);
      if (this.count[lane] === 0) out.push({ k: 'up', lane: lane });
      break;
    }
    return out;
  };

  /* ============ 路由 ============ */
  var MAPS = { std: StdMap, catch: StdMap, mania: ManiaMap, taiko: TaikoMap };

  var T = OSU.touch = {
    LOCK_IN_DISTANCE: LOCK_IN_DISTANCE,
    map: null,

    mode: function (m) { return MAPS[m] || StdMap; },

    ensure: function (m) {
      var Ctor = T.mode(m);
      if (!T.map || !(T.map instanceof Ctor)) { T.map = new Ctor(); T._mode = m; }
      return T.map;
    },

    reset: function (m) {
      var evs = [];
      if (T.map) {
        if (T.map.touches) for (var i = 0; i < T.map.touches.length; i++) {
          var t = T.map.touches[i];
          if (T.map instanceof StdMap) { if (t.action) evs.push({ k: 'up', lane: 0 }); }
          else evs.push({ k: 'up', lane: t.lane != null ? t.lane : t.col });
        }
      }
      T.map = new (T.mode(m || T._mode || 'std'))();
      T._mode = m || T._mode || 'std';
      return evs;
    },

    down: function (id, x, y, geo) {
      var map = T.ensure(geo.mode), out = [];
      if (map instanceof StdMap) map.down(id, x, y, geo.direct ? geo.direct(x, y) : false, out);
      else map.down(id, x, y, geo, out);
      return out;
    },

    move: function (id, x, y, geo) {
      var map = T.ensure(geo && geo.mode), out = [];
      if (map instanceof StdMap) map.move(id, x, y, out);
      else if (map.move) map.move(id, x, y, geo || {}, out);
      return out;
    },

    up: function (id) {
      if (!T.map) return [];
      return T.map.up(id, []) || [];
    },

    /* 暂停 / 失焦 / 切模式：全部松开 */
    releaseAll: function () {
      var evs = T.reset(T._mode || 'std');
      return evs;
    }
  };
})();