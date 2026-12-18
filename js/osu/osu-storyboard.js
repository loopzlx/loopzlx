/* js/osu/osu-storyboard.js —— 谱面故事板（.osb / [Events] 里的 Sprite、Animation）
   只做稳定版会做的那部分：Sprite / Animation + F / M / MX / MY / S / V / R / C / P + Loop / Trigger，
   坐标按 640×480 的 osu! 像素空间，随屏幕高度等比缩放；叠在背景之上、音符之下（Background/Pass/Fail），
   Foreground/Overlay 层叠在音符之上。 */
(function () {
  'use strict';

  var OSU = window.OSU || (window.OSU = {});
  var SB = OSU.sb = {};

  /* ---------------- 缓动：osu 的 33 种 ---------------- */
  function p2(p) { return p * p; }
  function pOut(p, n) { return 1 - Math.pow(1 - p, n); }
  function pIn(p, n) { return Math.pow(p, n); }
  function pInOut(p, n) { return p < .5 ? Math.pow(p * 2, n) / 2 : 1 - Math.pow((1 - p) * 2, n) / 2; }
  function bounceOut(p) {
    if (p < 1 / 2.75) return 7.5625 * p * p;
    if (p < 2 / 2.75) { p -= 1.5 / 2.75; return 7.5625 * p * p + .75; }
    if (p < 2.5 / 2.75) { p -= 2.25 / 2.75; return 7.5625 * p * p + .9375; }
    p -= 2.625 / 2.75; return 7.5625 * p * p + .984375;
  }
  function ease(k, p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    switch (k | 0) {
      case 1: return pOut(p, 2);
      case 2: return pIn(p, 2);
      case 3: return pIn(p, 2);
      case 4: return pOut(p, 2);
      case 5: return pInOut(p, 2);
      case 6: return pIn(p, 3);
      case 7: return pOut(p, 3);
      case 8: return pInOut(p, 3);
      case 9: return pIn(p, 4);
      case 10: return pOut(p, 4);
      case 11: return pInOut(p, 4);
      case 12: return pIn(p, 5);
      case 13: return pOut(p, 5);
      case 14: return pInOut(p, 5);
      case 15: return 1 - Math.cos(p * Math.PI / 2);
      case 16: return Math.sin(p * Math.PI / 2);
      case 17: return -(Math.cos(Math.PI * p) - 1) / 2;
      case 18: return p2(Math.pow(2, 10 * (p - 1))) || 0;
      case 19: return p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
      case 20: return p < .5 ? Math.pow(2, 10 * (p * 2 - 1)) / 2 : (2 - Math.pow(2, -10 * (p * 2 - 1))) / 2;
      case 21: return 1 - Math.sqrt(1 - p * p);
      case 22: return Math.sqrt(1 - (p - 1) * (p - 1));
      case 23: return p < .5 ? (1 - Math.sqrt(1 - 4 * p * p)) / 2 : (Math.sqrt(1 - Math.pow(-2 * p + 2, 2)) + 1) / 2;
      case 24: return p === 0 ? 0 : -Math.pow(2, 10 * p - 10) * Math.sin((p * 10 - 10.75) * (2 * Math.PI / 3));
      case 25: return p === 1 ? 1 : Math.pow(2, -10 * p) * Math.sin((p * 10 - .75) * (2 * Math.PI / 3)) + 1;
      case 26: return p < .5
        ? -(Math.pow(2, 20 * p - 10) * Math.sin((20 * p - 11.125) * (2 * Math.PI / 4.5))) / 2
        : (Math.pow(2, -20 * p + 10) * Math.sin((20 * p - 11.125) * (2 * Math.PI / 4.5))) / 2 + 1;
      case 27: return p * p * (2.70158 * p - 1.70158);
      case 28: return 1 + (p - 1) * (p - 1) * (2.70158 * (p - 1) + .70158);
      case 29: return p < .5
        ? (Math.pow(2 * p, 2) * (3.5949 * 2 * p - 2.5949)) / 2
        : (Math.pow(2 * p - 2, 2) * (3.5949 * (2 * p - 2) + 2.5949) + 2) / 2;
      case 30: return 1 - bounceOut(1 - p);
      case 31: return bounceOut(p);
      case 32: return p < .5 ? (1 - bounceOut(1 - 2 * p)) / 2 : (1 + bounceOut(2 * p - 1)) / 2;
      default: return p;
    }
  }

  /* ---------------- 解析 ---------------- */
  function num(s) { var v = parseFloat(s); return isNaN(v) ? 0 : v; }
  function unq(s) {
    s = String(s == null ? '' : s).trim();
    if (s.charAt(0) === '"') { var e = s.lastIndexOf('"'); s = s.slice(1, e > 0 ? e : s.length); }
    return s;
  }
  function normPath(p) { return String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase(); }
  SB.normPath = normPath;

  /* 逗号分隔但引号内不切 */
  function splitLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (ch === '"') { q = !q; cur += ch; continue; }
      if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  var CMD_RE = /^(F|M|MX|MY|S|V|R|C|P|T|L)\s*,/;
  var LAYERS = { background: 0, fail: 1, pass: 2, foreground: 3, overlay: 4 };
  function layerOf(v) {
    var s = String(v || '').trim().toLowerCase();
    if (LAYERS[s] !== undefined) return LAYERS[s];
    return num(s) | 0;
  }

  /* 解析一段 beatmap / .osb 全文里的 [Events] */
  SB.parse = function (text) {
    var sprites = [];
    if (!text) return { sprites: sprites };
    var i = text.indexOf('[Events]');
    if (i < 0) return { sprites: sprites };
    var block = text.slice(i + 8);
    var j = block.search(/\r?\n\s*\[/);
    if (j >= 0) block = block.slice(0, j);
    var lines = block.split(/\r?\n/);
    var cur = null, grp = null;
    for (var li = 0; li < lines.length; li++) {
      var raw = lines[li];
      if (!raw || !raw.trim()) continue;
      var line = raw.trim();
      var anim = /^Animation\s*,/i.test(line);
      if (anim || /^Sprite\s*,/i.test(line)) {
        var f = splitLine(line);
        cur = {
          type: anim ? 'anim' : 'sprite', layer: layerOf(f[1]), origin: num(f[2]) | 0,
          file: normPath(unq(f[3])), x: num(f[4]), y: num(f[5]),
          frames: anim ? Math.max(1, num(f[6]) | 0) : 1,
          delay: anim ? Math.max(0, num(f[7]) | 0) : 0,
          loopType: anim ? (num(f[8]) | 0) : 0,
          cmds: [], groups: []
        };
        sprites.push(cur); grp = null;
        if (sprites.length > 600) break;         /* 病态谱面兜底 */
        continue;
      }
      if (!cur) continue;
      if (!CMD_RE.test(line)) continue;           /* Sample / 0,0,"bg" / 2,1000,2000 等跳过 */
      var cf = splitLine(line);
      var head = cf[0].toUpperCase();
      if (head === 'T') {
        grp = { kind: 'tr', cond: String(cf[1] || '').toLowerCase(), start: num(cf[2]), end: num(cf[3]), cmds: [] };
        cur.groups.push(grp); continue;
      }
      if (head === 'L') {
        grp = { kind: 'loop', start: num(cf[1]), count: Math.max(0, num(cf[2]) | 0), cmds: [] };
        cur.groups.push(grp); continue;
      }
      var c = { t0: num(cf[1]), t1: num(cf[2]), k: num(cf[3]) | 0, type: head, vals: cf.slice(4) };
      if (grp) grp.cmds.push(c); else cur.cmds.push(c);
    }
    return { sprites: sprites };
  };

  /* 把多个来源（各难度内联 + .osb）合成一份 */
  SB.merge = function (texts) {
    var all = [], i;
    for (i = 0; i < (texts || []).length; i++) {
      var one = SB.parse(texts[i]);
      for (var k = 0; k < one.sprites.length; k++) all.push(one.sprites[k]);
    }
    return { sprites: all };
  };

  /* 故事板引用到的图片文件名（供 .osz 里精确取文件） */
  SB.files = function (sb) {
    var seen = {}, out = [], i, k;
    for (i = 0; i < sb.sprites.length; i++) {
      var sp = sb.sprites[i], f = sp.file;
      if (!f) continue;
      if (sp.type === 'anim') {
        /* 动画是 foo0.png / foo1.png…，得把每一帧都取出来，只取 foo.png 会一张都找不到 */
        for (k = 0; k < Math.min(sp.frames, 240); k++) {
          var fn = frameName(f, k);
          if (!seen[fn]) { seen[fn] = 1; out.push(fn); }
        }
      } else if (!seen[f]) { seen[f] = 1; out.push(f); }
    }
    return out;
  };

  /* ---------------- 指令实例化（展开 Loop / Trigger、多段值） ---------------- */
  function pushCmd(out, c, off) {
    var vals = c.vals;
    var step = c.type === 'C' ? 3 : 2;
    if (c.type === 'P') {
      out.push({ t0: c.t0 + off, t1: c.t1 + off, k: c.k, type: 'P', vals: [vals[0]], tr: c.tr });
      return;
    }
    for (var i = 0; i + 1 < vals.length; i += step) {
      out.push({
        t0: c.t0 + off, t1: c.t1 + off, k: c.k, type: c.type,
        vals: c.type === 'C' ? [vals[i], vals[i + 1], vals[i + 2]] : [vals[i], vals[i + 1]],
        tr: c.tr
      });
    }
    if (vals.length < 2 && c.type !== 'P' && vals.length === 1) {
      out.push({ t0: c.t0 + off, t1: c.t1 + off, k: c.k, type: c.type, vals: [vals[0], vals[0]], tr: c.tr });
    }
  }

  function instances(sp) {
    if (sp._inst) return sp._inst;
    var out = [], i, k;
    for (i = 0; i < sp.cmds.length; i++) pushCmd(out, sp.cmds[i], 0);
    for (i = 0; i < sp.groups.length; i++) {
      var g = sp.groups[i];
      if (!g.cmds.length) continue;
      if (g.kind === 'loop') {
        var mn = Infinity, mx = -Infinity;
        for (k = 0; k < g.cmds.length; k++) {
          if (g.cmds[k].t0 < mn) mn = g.cmds[k].t0;
          if (g.cmds[k].t1 > mx) mx = g.cmds[k].t1;
        }
        var period = Math.max(1, mx - mn);
        var count = g.count || Math.min(60, Math.ceil(600000 / period));   /* count 0 = 无限，按 10 分钟截断 */
        if (count > 400) count = 400;
        for (var n = 0; n < count; n++) {
          var off = g.start + n * period - mn;
          for (k = 0; k < g.cmds.length; k++) pushCmd(out, g.cmds[k], off);
        }
      } else {
        for (k = 0; k < g.cmds.length; k++) { g.cmds[k].tr = g; pushCmd(out, g.cmds[k], 0); }
      }
    }
    out.sort(function (a, b) { return a.t0 - b.t0; });
    sp._inst = out;
    return out;
  }

  /* ---------------- 图片与染色缓存 ---------------- */
  var tintCache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  function tinted(img, r, g, b) {
    if (r >= 254 && g >= 254 && b >= 254) return img;
    if (!tintCache) return img;
    var m = tintCache.get(img);
    if (!m) { m = {}; tintCache.set(img, m); }
    var key = (r | 0) + ',' + (g | 0) + ',' + (b | 0);
    if (m[key]) return m[key];
    var cv = document.createElement('canvas');
    cv.width = img.naturalWidth || img.width || 1;
    cv.height = img.naturalHeight || img.height || 1;
    var c = cv.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(img, 0, 0);
    m[key] = cv;
    return cv;
  }

  function frameName(file, i) {
    var m = /^(.*?)(\d*)(\.[^.\/]+)$/.exec(file);
    if (!m) return file;
    return m[1] + i + m[3];
  }

  /* ---------------- 运行时 ---------------- */
  var cur = null;   /* {sprites, urls, imgs, failed, w, h} */

  SB.load = function (sb, urls) {
    if (!sb || !sb.sprites || !sb.sprites.length || !urls) { cur = null; return; }
    var imgs = Object.create(null);
    var sprites = sb.sprites;
    for (var i = 0; i < sprites.length; i++) {
      var sp = sprites[i];
      var names = [];
      if (sp.type === 'anim') {
        for (var f = 0; f < Math.min(sp.frames, 240); f++) names.push(frameName(sp.file, f));
      } else names.push(sp.file);
      for (var k = 0; k < names.length; k++) {
        var nm = names[k];
        if (imgs[nm] !== undefined) continue;
        var url = urls[nm];
        if (!url && sp.type === 'anim') url = urls[sp.file];
        if (!url) { imgs[nm] = null; continue; }
        var im = new Image();
        im.decoding = 'async';
        im.src = url;
        imgs[nm] = im;
      }
    }
    cur = { sprites: sprites, imgs: imgs, failed: false, t0: 0 };
  };

  SB.setFailed = function (v) { if (cur) cur.failed = !!v; };
  SB.has = function () { return !!(cur && cur.sprites.length); };
  SB.clear = function () { cur = null; };

  function spriteImage(sp, t) {
    if (sp.type !== 'anim') {
      var im = cur.imgs[sp.file];
      return (im && im.complete && im.naturalWidth) ? im : null;
    }
    var n = Math.min(sp.frames, 240);
    if (!n) return null;
    var idx;
    if (sp.loopType === 2) {           /* 只播一次，停在最后一帧 */
      idx = Math.min(n - 1, Math.floor(Math.max(0, t) / (sp.delay || 100)));
    } else {
      idx = Math.floor(Math.max(0, t) / (sp.delay || 100)) % n;
    }
    var img = cur.imgs[frameName(sp.file, idx)];
    return (img && img.complete && img.naturalWidth) ? img : null;
  }

  /* 原点 → 锚点比例 */
  var AX = [0, .5, .5, 1, 0, 1, 0, .5, 1];
  var AY = [0, .5, 0, 0, .5, .5, 1, 1, 1];

  function drawSprite(ctx, sp, t, l, s, ox, mul) {
    var ins = instances(sp);
    var st = { x: sp.x, y: sp.y, sx: 1, sy: 1, rot: 0, a: 1, cr: 255, cg: 255, cb: 255, add: false, flip: false };
    for (var i = 0; i < ins.length; i++) {
      var c = ins[i];
      if (c.t0 > t) break;
      if (c.tr) {
        if (c.tr.cond === 'pass' && cur.failed) continue;
        if (c.tr.cond === 'fail' && !cur.failed) continue;
        if (c.tr.cond !== 'pass' && c.tr.cond !== 'fail') continue;
      }
      var d = c.t1 - c.t0;
      var p = d <= 0 ? 1 : Math.min(1, Math.max(0, (t - c.t0) / d));
      var e = ease(c.k, p);
      var v = c.vals, a0, a1;
      switch (c.type) {
        case 'F': a0 = num(v[0]); a1 = num(v[1]); st.a = a0 + (a1 - a0) * e; break;
        case 'S': a0 = num(v[0]); a1 = num(v[1]); st.sx = st.sy = a0 + (a1 - a0) * e; break;
        case 'V': a0 = num(v[0]); a1 = num(v[1]); st.sx = a0 + (a1 - a0) * e;
                  a0 = num(v.length > 2 ? v[2] : v[0]); a1 = num(v.length > 2 ? v[3] : v[1]);
                  st.sy = a0 + (a1 - a0) * e; break;
        case 'M': a0 = num(v[0]); a1 = num(v[1]); st.x = a0 + (a1 - a0) * e;
                  a0 = num(v.length > 2 ? v[2] : v[0]); a1 = num(v.length > 2 ? v[3] : v[1]);
                  st.y = a0 + (a1 - a0) * e; break;
        case 'MX': a0 = num(v[0]); a1 = num(v[1]); st.x = sp.x + a0 + (a1 - a0) * e; break;
        case 'MY': a0 = num(v[0]); a1 = num(v[1]); st.y = sp.y + a0 + (a1 - a0) * e; break;
        case 'R': a0 = num(v[0]); a1 = num(v[1]); st.rot = a0 + (a1 - a0) * e; break;
        case 'C': st.cr = num(v[0]); st.cg = num(v[1]); st.cb = num(v[2]); break;
        case 'P':
          var pv = String(v[0] || '').toUpperCase();
          if (pv.charAt(0) === 'H') st.flip = true;
          else if (pv.charAt(0) === 'A') st.add = true;
          break;
      }
    }
    if (st.a <= .003) return;
    var img = spriteImage(sp, t);
    if (!img) return;
    var dw = img.width * s, dh = img.height * s;
    var px = st.x * s + ox, py = st.y * s;
    var ax = AX[sp.origin] === undefined ? .5 : AX[sp.origin];
    var ay = AY[sp.origin] === undefined ? .5 : AY[sp.origin];
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, st.a * (mul == null ? 1 : mul)));
    if (st.add) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(px, py);
    if (st.rot) ctx.rotate(st.rot * Math.PI / 180);
    ctx.scale(st.sx * (st.flip ? -1 : 1), st.sy);
    var src = tinted(img, st.cr, st.cg, st.cb);
    ctx.drawImage(src, -dw * ax, -dh * ay, dw, dh);
    ctx.restore();
  }

  /* 调试用：拿到某张 sprite 展开后的指令实例（Loop / Trigger 已摊平） */
  SB.debugInstances = function (sp) { return instances(sp); };

  /* layer: 'below' = Background/Pass/Fail（音符下方），'above' = Foreground/Overlay（音符上方） */
  SB.draw = function (ctx, l, t, layer, mul) {
    if (!cur || !cur.sprites.length || !l || !(l.w > 0)) return;
    if (OSU.settings && !OSU.settings.num('storyboard', 1)) return;
    /* 游戏里的 songTime 是秒，故事板的 F/M/S/R 时间轴是毫秒，这里统一换算 */
    t = (t || 0) * 1000;
    var s = l.h / 480, ox = (l.w - 640 * s) / 2;
    var want = layer === 'above' ? [3, 4] : [0, 1, 2];
    for (var i = 0; i < cur.sprites.length; i++) {
      var sp = cur.sprites[i];
      if (want.indexOf(sp.layer) < 0) continue;
      drawSprite(ctx, sp, t, l, s, ox, mul);
    }
  };
})();
