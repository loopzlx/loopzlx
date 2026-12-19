/* osu-mode-mania.js —— 4K~9K 竖直下落模式 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  var KEYMAP = {
    1: ['Space'],
    2: ['KeyF', 'KeyJ'],
    3: ['KeyD', 'KeyF', 'KeyJ'],
    4: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
    5: ['KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK'],
    6: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'],
    7: ['KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL'],
    8: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
    9: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
    10: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon']
  };
  var LABELS = {
    1: ['⌴'], 2: ['F', 'J'], 3: ['D', 'F', 'J'], 4: ['D', 'F', 'J', 'K'],
    5: ['D', 'F', '⌴', 'J', 'K'], 6: ['S', 'D', 'F', 'J', 'K', 'L'],
    7: ['S', 'D', 'F', '⌴', 'J', 'K', 'L'], 8: ['A', 'S', 'D', 'F', 'J', 'K', 'L', ';'],
    9: ['A', 'S', 'D', 'F', '⌴', 'J', 'K', 'L', ';'],
    10: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';']
  };

  function labelOf(k) {
    if (!k) return '?';
    if (k === 'Space') return '⌴';
    if (/^Digit/.test(k)) return k.replace('Digit', '');
    if (/^Numpad/.test(k)) return 'N' + k.replace('Numpad', '');
    return k.replace('Key', '').replace('Semicolon', ';').replace('Comma', ',').replace('Period', '.');
  }

  var JUDGE_Y_RATE = 0.86;
  var APPROACH = 1.15;      // 秒：音符走完全屏的时间

  var holds = [];           // 当前按住的 note（按 lane）

  var M = OSU.modes.mania = {
    id: 'mania',
    canvas: { w: 512, h: 680 },
    cols: 4,
    keys: KEYMAP[4],
    labels: LABELS[4],

    setCols: function (cols, custom) {
      var c = U.clamp(Math.round(cols || 4), 1, 10);
      M.cols = c;
      M.keys = (custom && custom[c] && custom[c].length === c) ? custom[c] : KEYMAP[c].slice();
      M.labels = M.keys.map(function (k) { return labelOf(k); });
      /* 1–4K 保持窄屏友好宽度，5K 以上按每列约 118px 放宽 */
      M.canvas.w = c <= 4 ? 512 : c * 118;
      S.keys = M.keys; S.labels = M.labels; S.held = new Array(c).fill(false);
      holds = new Array(c).fill(null).map(function () { return []; });
      return M;
    },

    build: function (chart) {
      var want = chart.mode === 'mania' && chart.cs ? chart.cs : (OSU.settings ? OSU.settings.num('maniaKeys', 4) : 4);
      M.setCols(want, OSU.store.load('osu_keybinds', {}));
      var w = 512 / M.cols;
      var out = [];
      for (var i = 0; i < chart.objects.length; i++) {
        var o = chart.objects[i];
        var lane = (o.lane != null) ? U.clamp(o.lane, 0, M.cols - 1) : U.clamp(Math.floor(o.x / w), 0, M.cols - 1);
        if (o.type === 'hold') out.push({ lane: lane, time: o.time, endTime: o.endTime, type: 'hold', weight: 2 });
        else if (o.type === 'slider') out.push({ lane: lane, time: o.time, endTime: o.endTime, type: 'hold', weight: 2 });
        else if (o.type === 'spinner') out.push({ lane: lane, time: o.time, endTime: o.endTime, type: 'hold', weight: 2 });
        else out.push({ lane: lane, time: o.time, type: 'tap', weight: 1 });
      }
      return out;
    },

    reset: function () {
      holds = new Array(M.cols).fill(null).map(function () { return []; });
    },

    /* ---- 输入 ---- */
    press: function (lane, t) {
      M.litAt = M.litAt || [];
      M.litAt[lane] = performance.now();
      var best = null, bestDiff = 1e9;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged || n.lane !== lane) continue;
        if (n.time < t - 0.6) continue;
        if (n.time > t + 0.6) break;
        if (n.type === 'hold' && n.headJudged) continue;
        var d = Math.abs(t - n.time);
        if (d < bestDiff) { bestDiff = d; best = n; }
      }
      if (!best) return;
      var diffMs = (t - best.time) * 1000;
      var res = U.judge(diffMs);
      if (Math.abs(diffMs) > U.win('MEH')) return;
      if (res === 'MISS') return;

      var p = M.hitPoint(best);
      if (best.type === 'tap') {
        best.judged = true;
        OSU.addHit(res, p.x, p.y);
        OSU.recordHit(diffMs);
      } else {
        if (Math.abs(diffMs) > U.win('MEH')) return;
        best.headJudged = true; best.holding = true;
        holds[lane].push(best);
        OSU.addHit(res, p.x, p.y);
      }
    },

    release: function (lane, t) {
      var arr = holds[lane];
      if (!arr || !arr.length) return;
      var snap = arr.slice();
      for (var i = 0; i < snap.length; i++) {
        var n = snap[i];
        if (!n.holding) continue;
        var p = M.hitPoint(n);
        var tailDiff = (t - n.endTime) * 1000;
        /* 只有"放早了"才罚：早于尾巴超过 MEH 窗口 = 断掉；
           晚放（甚至按住过了尾巴）按原版就是 300，不能算 MISS */
        if (tailDiff < -U.win('MEH')) {
          n.holding = false; n.judged = true; n.broken = true;
          OSU.addMiss(p.x, p.y, true);
        } else {
          var tailJudge = tailDiff <= 0 ? U.judge(tailDiff) : 'PERFECT';
          if (tailJudge === 'MISS') tailJudge = 'PERFECT';
          n.holding = false; n.judged = true; n.fadeOut = t;
          OSU.addHit(tailJudge, p.x, p.y);
          OSU.recordHit(Math.min(tailDiff, 0));
        }
      }
      holds[lane] = [];
    },

    autoPlay: function (t) {
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged && (!n.holding || t < n.endTime)) { if (n.holding && t >= n.endTime) { n.holding = false; n.judged = true; n.fadeOut = t; OSU.addHit('PERFECT', 0, 0); } continue; }
        if (n.judged) continue;
        if (n.type === 'tap') {
          if (t >= n.time) { n.judged = true; OSU.addHit('PERFECT', M.hitPoint(n).x, M.hitPoint(n).y); }
        } else if (!n.headJudged && t >= n.time) {
          n.headJudged = true; n.holding = true;
          holds[n.lane].push(n);
          OSU.addHit('PERFECT', M.hitPoint(n).x, M.hitPoint(n).y);
        }
      }
    },

    update: function (t) {
      var mw = U.win('MISS') / 1000;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged) continue;
        var p = M.hitPoint(n);
        if (n.type === 'tap') {
          if (t > n.time + mw) { n.judged = true; OSU.addMiss(p.x, p.y); }
        } else if (!n.headJudged) {
          if (t > n.time + mw) { n.headJudged = true; n.judged = true; n.broken = true; OSU.addMiss(p.x, p.y); }
        } else if (n.holding && t >= n.endTime + 0.35) {
          /* 以前一到 endTime 就立刻判 300 并消失，手上还按着也照收 ——
             看起来就是"长按一会儿直接没了"。现在按住不动就继续留着，
             等松手（release）或确实过尾 0.35s 才收 */
          n.holding = false; n.judged = true; n.fadeOut = t;
          if (holds[n.lane]) { var hi = holds[n.lane].indexOf(n); if (hi >= 0) holds[n.lane].splice(hi, 1); }
          OSU.addHit('PERFECT', p.x, p.y);
        }
      }
    },

    /* 列布局：skin.ini 的 [Mania] 段给了 ColumnWidth / ColumnStart / ColumnSpacing 就照它排，
       没给（或数量对不上键数）就走等分。坐标以 512 宽为基准换算。 */
    layout: function (l) {
      var cols = M.cols, i, out = { x0: 0, w: [], gap: 0 };
      var P = OSU.skinpack, cfg = P && P.maniaFor ? P.maniaFor(cols) : null;
      /* 舞台宽：原版 mania 的舞台是 4:3 区里的 512 宽一段，画布铺满后不能再拿 l.w 当 512 用，
         否则超宽屏会把四列拉成四根柱子。舞台居中，列在舞台里按 ini 摆。 */
      var stageW = Math.min(l.w, l.h * 1.34);
      var total = stageW;
      if (cfg && cfg.columnWidth && cfg.columnWidth.length === cols) {
        var scale = total / 512;
        var ws = cfg.columnWidth.map(function (v) { return Math.max(4, v * scale); });
        var start = (isFinite(cfg.columnStart) ? cfg.columnStart : 0) * scale + (l.w - stageW) / 2;
        var gap = (cfg.columnSpacing && cfg.columnSpacing.length) ? Math.max(0, cfg.columnSpacing[0] * scale * 0.5) : 0;
        var sum = ws.reduce(function (a, b) { return a + b; }, 0) + gap * (cols - 1);
        if (sum > total) { var k = total / sum; ws = ws.map(function (v) { return v * k; }); gap *= k; sum = total; }
        var off = (l.w - stageW) / 2;
        out.x0 = Math.max(off, Math.min(start, off + total - sum));
        out.w = ws; out.gap = gap;
        /* ColumnLineWidth：原版用它决定列分隔线粗细，全 0 就是"不要分隔线"（Tom94 这套就是） */
        out.lineW = (cfg.columnLineWidth && cfg.columnLineWidth.length)
          ? cfg.columnLineWidth.map(function (v) { return Math.max(0, v * scale); })
          : null;
        out.hasSkinCfg = true;
      } else {
        /* 没皮肤配置就等分舞台，并且必须把舞台摆到画面正中 ——
           以前 x0 恒为 0，宽窗口下四列全挤在左边（用户看到的"往左偏移"） */
        for (i = 0; i < cols; i++) out.w.push(total / cols);
        out.x0 = (l.w - stageW) / 2;
      }
      return out;
    },

    laneBox: function (l, c) {
      var L = M._layout && M._layoutFor === l ? M._layout : (M._layout = M.layout(l), M._layoutFor = l, M._layout);
      var x = L.x0;
      for (var i = 0; i < c; i++) x += L.w[i] + L.gap;
      return { x: x, w: L.w[c] };
    },

    hitPoint: function (n) {
      var l = M.lastLayout || { w: M.canvas.w, h: M.canvas.h };
      var b = M.laneBox(l, n.lane);
      return { x: b.x + b.w / 2, y: l.h * JUDGE_Y_RATE };
    },

    /* ---- 绘制 ---- */
    roundRect: function (ctx, x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); }
      else {
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      }
      ctx.closePath();
    },

    draw: function (ctx, t, l) {
      M.lastLayout = l;
      var jy = l.h * JUDGE_Y_RATE;
      var lw = l.w / M.cols;   /* 名义列宽：只用于跟尺寸相关的比例（hint 宽度等） */
      M._layout = null;
      var pal = OSU.pal();
      var ap = APPROACH * (100 / Math.max(60, (OSU.settings ? OSU.settings.num('scroll', 100) : 100)));
      var pps = (jy - 0) / ap;

      /* 键列整体的横向跨度：判定线 / 提示条 / 底部键帽都以它为界 */
      var LB0 = M.laneBox(l, 0), LBlast = M.laneBox(l, M.cols - 1);
      var spanX = LB0.x, spanW = (LBlast.x + LBlast.w) - LB0.x;
      /* 轨道（皮肤自带键盘列图时不铺自家底色，否则两层叠一起会发灰） */
      var skKeys = OSU.skinpack && (OSU.skinpack.has('maniakey1') || OSU.skinpack.has('maniakey2') || OSU.skinpack.has('maniakeyS'));
      for (var c = 0; c < M.cols; c++) {
        if (skKeys) break;
        ctx.fillStyle = c % 2 ? U.rgba(pal.primary, .07) : (pal.light ? U.rgba(pal.text, .03) : 'rgba(255,255,255,.02)');
        var lb0 = M.laneBox(l, c); ctx.fillRect(lb0.x, 0, lb0.w, l.h);
      }
      /* 皮肤键盘列：mania-key1 / key2 交替铺满整列（8 列两侧是 keyS），按下换 keyxD 态。
         原版就是这么叠的：轨道底色 → 键图 → 按下高亮 → 音符 */
      var SPk = OSU.skinpack;
      if (SPk && (SPk.has('maniakey1') || SPk.has('maniakey2') || SPk.has('maniakeyS'))) {
        var special = M.cols >= 8 ? [0, M.cols - 1] : [];
        for (var ck = 0; ck < M.cols; ck++) {
          var isSp = special.indexOf(ck) >= 0;
          var base = isSp ? 'maniakeyS' : ((M.cols > 4 && ck % 2 === 1) ? 'maniakey2' : 'maniakey1');
          if (!SPk.has(base)) base = SPk.has('maniakey1') ? 'maniakey1' : 'maniakey2';
          var held = !!(S.held && S.held[ck]);
          var dKey = base + 'D';
          var drawKey = (held && SPk.has(dKey)) ? dKey : base;
          var lbq = M.laneBox(l, ck);
          if (SPk.has(drawKey)) SPk.draw(ctx, drawKey, lbq.x, 0, lbq.w, l.h, 1);
        }
      }
      /* 按下高亮 */
      for (var c2 = 0; c2 < M.cols; c2++) {
        if (!S.held[c2]) continue;
        var g = ctx.createLinearGradient(0, 0, 0, jy);
        g.addColorStop(0, U.rgba(pal.secondary, 0));
        g.addColorStop(1, U.rgba(pal.secondary, .28));
        ctx.fillStyle = g;
        var lb1 = M.laneBox(l, c2); ctx.fillRect(lb1.x, 0, lb1.w, jy);
      }
      /* 分隔线：皮肤给了 ColumnLineWidth 就按它画（全 0 = 不画），没皮肤才用默认细线 */
      var LB2 = M._layout || M.layout(l);
      if (LB2.lineW) {
        ctx.strokeStyle = U.rgba(pal.primary, .45);
        for (var c3 = 1; c3 < M.cols; c3++) {
          var ww = LB2.lineW[c3 - 1] || 0;
          if (!(ww > 0.15)) continue;
          ctx.lineWidth = ww;
          var lbr = M.laneBox(l, c3);
          ctx.beginPath(); ctx.moveTo(lbr.x - (LB2.gap || 0) / 2, 0); ctx.lineTo(lbr.x - (LB2.gap || 0) / 2, l.h); ctx.stroke();
        }
      } else {
        ctx.strokeStyle = U.rgba(pal.primary, .25);
        ctx.lineWidth = 1;
        for (var c4 = 1; c4 < M.cols; c4++) {
          var lbr2 = M.laneBox(l, c4); ctx.beginPath(); ctx.moveTo(lbr2.x, 0); ctx.lineTo(lbr2.x, l.h); ctx.stroke();
        }
      }

      /* ---- 原版 mania 舞台（stage-left / right / bottom / light） ---- */
      var SPm = OSU.skinpack;
      if (SPm && l.w > 0) {
        var nowMs = performance.now();
        /* 按键光柱：按住时满亮，松开后 180ms 淡出，从判定线往上铺满整列 */
        for (var lc = 0; lc < M.cols; lc++) {
          var heldNow = S.held && S.held[lc];
          var litA = heldNow ? 1 : 0;
          if (!litA && M.litAt && M.litAt[lc]) litA = Math.max(0, 1 - (nowMs - M.litAt[lc]) / 180);
          if (litA <= 0.02) continue;
          var lightKey = 'stageLight' + lc;
          if (!SPm.has(lightKey)) lightKey = 'stageLight';
          if (!SPm.has(lightKey)) continue;
          var lbk = M.laneBox(l, lc); SPm.draw(ctx, lightKey, lbk.x, 0, lbk.w, jy, litA * 0.95);
        }
        /* 两侧立柱：等比缩到轨道边缘 */
        ['stageLeft', 'stageRight'].forEach(function (k) {
          var im = SPm.img(k);
          if (!im || !im.width) return;
          var sw = Math.min(lw * 1.2, l.h * (im.width / Math.max(1, im.height)) * 0.5);
          SPm.draw(ctx, k, k === 'stageLeft' ? 0 : l.w - sw, 0, sw, l.h, 1);
        });
        /* 底部舞台：按判定线宽度铺，太高就按比例缩 */
        var bim = SPm.img('stageBottom');
        if (bim && bim.width) {
          var bh = (l.w) * (bim.height / bim.width);
          var bh2 = Math.min(bh, l.h * 0.22);
          var bw2 = bh2 * (bim.width / bim.height);
          SPm.draw(ctx, 'stageBottom', (l.w - bw2) / 2, jy, bw2, bh2, 1);
        }
        /* mania-stage-light：每列一根垂直光柱，按住时更亮（原版按键高光） */
        if (SPm.img('stageLight')) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (var lc = 0; lc < M.cols; lc++) {
            var hheld = !!(S.held && S.held[lc]);
            var lxs = M.laneBox(l, lc), lx0 = lxs.x;
            var al = hheld ? .55 : .16;
            SPm.draw(ctx, 'stageLight', lx0, 0, lxs.w, jy, al);
          }
          ctx.restore();
        }
        /* stage-hint：判定线那条细条，宽度跟键列总宽走（原版就是压在这几列上的） */
        var him = SPm.img('stageHint');
        if (him && him.width) {
          var hW = spanW * 1.04, hH = hW * (him.height / him.width);
          SPm.draw(ctx, 'stageHint', spanX + spanW / 2 - hW / 2, jy - hH / 2, hW, hH, .9);
        }
      }
      /* 判定线：只横跨键列，不是整块画面（原版判定线就是键列宽那一条） */
      ctx.save();
      ctx.shadowColor = pal.primary; ctx.shadowBlur = pal.light ? 0 : 10;
      var jg = ctx.createLinearGradient(spanX, 0, spanX + spanW, 0);
      jg.addColorStop(0, U.rgba(pal.secondary, .5));
      jg.addColorStop(.5, pal.primary);
      jg.addColorStop(1, U.rgba(pal.secondary, .5));
      ctx.fillStyle = jg;
      ctx.fillRect(spanX, jy - 2, spanW, 4);
      ctx.restore();

      /* 判定线光：命中后 0.14s 内在该列判定线上打一道光（有 hitlighting 贴图就用贴图） */
      for (var li = OSU.util.bisect(S.notes, t - 1.4); li < S.notes.length; li++) {
        var ln = S.notes[li];
        if (ln.time - t > 0.4) break;
        if (!ln.judged || ln.fadeOut == null || ln.broken) continue;
        var la = 1 - (t - ln.fadeOut) / 0.14;
        if (la <= 0) continue;
        var lbf = M.laneBox(l, ln.lane);
        var lcx = lbf.x + lbf.w / 2, lhw = lbf.w * 1.15, lhh = Math.min(48, l.h * 0.12);
        if (OSU.skinpack && OSU.skinpack.img('hitlighting')) {
          OSU.skinpack.draw(ctx, 'hitlighting', lcx - lhw, jy - lhh, lhw * 2, lhh * 2, la * .9);
        } else {
          var lg = ctx.createRadialGradient(lcx, jy, 2, lcx, jy, lhw);
          lg.addColorStop(0, U.rgba('#ffffff', .55 * la));
          lg.addColorStop(.5, U.rgba(pal.primary, .3 * la));
          lg.addColorStop(1, U.rgba(pal.primary, 0));
          ctx.fillStyle = lg;
          ctx.fillRect(lcx - lhw, jy - lhh, lhw * 2, lhh * 2);
        }
      }

      /* 音符（只画进入视野的，import 大谱面时省掉大量绘制） */
      var nh = Math.min(26, Math.max(14, (jy / ap) * 0.11));
      var from = OSU.util.bisect(S.notes, t - 0.35);

      /* 长条按住时，音符头早就越过判定线（索引 < from），按 from 起画会把整条漏掉 ——
         用户看到的就是"长按一会儿长键自己消失"。所以把 still holding 的长条单独补画。 */
      function drawHold(n, yHead, x0, w0, lbn) {
          var yEnd = jy - (n.endTime - t) * pps;
          /* 按住时音符头早就过了判定线：判定线以下的部分算"已吃掉"，别画成一条盖满整屏的长条 */
          var yh = Math.min(yHead, jy), tb = Math.max(yHead, jy);
          var top = Math.min(yh, yEnd), bot = Math.max(yh, yEnd);
          if (bot < -60 || top > l.h + 60) return;
          var SPH = OSU.skinpack;
          /* 8K 两侧是特殊列（mania-noteS 一套），4–7K 交替 note1/note2 */
          var isSp = M.cols >= 8 && (n.lane === 0 || n.lane === M.cols - 1);
          var hKey = isSp ? 'mania-noteSH' : (M.cols > 4 && SPH && SPH.has('mania-note2h') ? 'mania-note2h' : 'mania-note1h');
          var bKey = isSp ? 'mania-noteSL' : (M.cols > 4 ? 'mania-note2L' : 'mania-note1L');
          var hA = n.broken ? .5 : 1;
          if (SPH && SPH.has(bKey) && SPH.img(bKey)) {
            /* 长条本体：note1L/2L 是按自身比例纵向平铺（原版就是平铺，不是拉扁） */
            var bim = SPH.img(bKey), th = Math.max(4, w0 * (bim.height / Math.max(1, bim.width)));
            for (var ty = top; ty < bot; ty += th) SPH.draw(ctx, bKey, x0, ty, w0, Math.min(th, bot - ty), hA);
            if (SPH.has(hKey) && SPH.img(hKey)) SPH.draw(ctx, hKey, x0, yHead - nh, w0, nh, hA);
          } else if (SPH && SPH.has(hKey) && SPH.img(hKey)) {
            /* 没有本体图就退回老办法：note1h/2h 直接纵向拉伸 */
            SPH.draw(ctx, hKey, x0, top, w0, Math.max(4, bot - top), hA);
          } else {
            var hg = ctx.createLinearGradient(0, top, 0, bot);
            hg.addColorStop(0, U.rgba(pal.secondary, .85));
            hg.addColorStop(1, U.rgba(pal.primary, .85));
            ctx.fillStyle = n.broken ? 'rgba(90,30,50,.8)' : hg;
            M.roundRect(ctx, x0, top, w0, Math.max(4, bot - top), 6);
            ctx.fill();
          }
          if (yHead < jy + nh) {
            ctx.fillStyle = n.holding ? '#ffffff' : pal.secondary;
            M.roundRect(ctx, x0, yHead - nh, w0, nh, 5);
            ctx.fill();
          }
          /* 尾端 */
          ctx.fillStyle = pal.primary;
          M.roundRect(ctx, x0, yEnd - 3, w0, 6, 3);
          ctx.fill();
      }

      for (var i = from; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.time - t > ap + 0.6) break;
        if (n.judged && n.fadeOut == null && n.broken == null) continue;
        var yHead = jy - (n.time - t) * pps;
        var lbn = M.laneBox(l, n.lane), x0 = lbn.x + 2, w0 = lbn.w - 4;

        if (n.type === 'hold') {
          drawHold(n, yHead, x0, w0, lbn);
        } else {
          if (yHead < -nh || yHead > l.h + nh) continue;
          var ng = ctx.createLinearGradient(0, yHead - nh / 2, 0, yHead + nh / 2);
          if (pal.light) {
            /* 浅色主题下白→紫会整块发白，改成模式色深 → 亮，并压一圈深边 */
            ng.addColorStop(0, pal.primary);
            ng.addColorStop(1, pal.secondary);
          } else {
            ng.addColorStop(0, '#ffffff');
            ng.addColorStop(1, pal.secondary);
          }
          var SP = OSU.skinpack;
          if (SP && SP.has('mania-note1')) {
            /* 原版 mania 皮：整条按轨道宽铺图 */
            var spNote = (M.cols >= 8 && (n.lane === 0 || n.lane === M.cols - 1)) && SP.has('mania-noteS');
            var ni = spNote ? 'mania-noteS' : (M.cols > 4 && SP.has('mania-note2') ? 'mania-note2' : 'mania-note1');
            var im = SP.img(ni);
            var hh = Math.max(nh, w0 * (im.height / Math.max(1, im.width)));
            SP.draw(ctx, ni, x0, yHead - hh, w0, hh, 1);
          } else {
            ctx.fillStyle = ng;
            /* 之前每个音符都带 shadowBlur=12 + 判定线拖尾，一堆音符同时掉落时会互相叠成"重影"；
               这里改成只用一条高光边，不加阴影、不画拖尾 */
            M.roundRect(ctx, x0, yHead - nh, w0, nh, 5);
            ctx.fill();
            ctx.strokeStyle = pal.light ? U.rgba(pal.text, .5) : 'rgba(255,255,255,.55)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.globalAlpha = .9;
            ctx.fillStyle = pal.light ? U.rgba('#ffffff', .35) : 'rgba(255,255,255,.5)';
            ctx.fillRect(x0 + 1, yHead - nh + 1, w0 - 2, 2);
            ctx.globalAlpha = 1;
          }
        }
      }

      /* 补画：已经在按、但音符头已越过 from 的长条（否则长条会在按下后瞬间整条消失） */
      for (var hi2 = 0; hi2 < holds.length; hi2++) {
        var harr = holds[hi2];
        if (!harr || !harr.length) continue;
        for (var hj = 0; hj < harr.length; hj++) {
          var hn = harr[hj];
          if (!hn || hn.judged) continue;
          var hidx = S.notes.indexOf(hn);
          if (hidx < 0 || hidx >= from) continue;
          var hy = jy - (hn.time - t) * pps;
          var hb = M.laneBox(l, hn.lane);
          drawHold(hn, hy, hb.x + 2, hb.w - 4, hb);
        }
      }

      /* 画布内不再画键位字母：页脚下方的 pad 已经标了键，画布里重复一层会跟 FPS 计数叠在一起 */
    }
  };

  M.setCols(4);
})();
