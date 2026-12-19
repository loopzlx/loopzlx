/* osu-mode-standard.js —— 圆圈点击 / 滑条 / 转盘 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  var APPROACH = 1.15;
  var OX = 0, OY = 0, SCALE = 1;
  var spinCount = 0, spinCur = null;
  var rings = [];   /* 命中涟漪（osu 的 hit explosion 简化版） */


  /* ---------------- 原版难度换算 ----------------
     CS → 半径（osu! 像素，512×384 场地）：54.4 − 4.48·CS
     AR → 预显示时间 preempt（毫秒）：<5 → 1200+600·(5−AR)/5；=5 → 1200；>5 → 1200−750·(AR−5)/5
     HR：CS×1.3、AR×1.4（封顶 10）并上下翻转；EZ：CS×0.5、AR×0.5 */
  function difficulty(chart, mods) {
    mods = mods || {};
    var cs = chart.cs == null ? 4 : chart.cs, ar = chart.ar == null ? (chart.od == null ? 5 : chart.od) : chart.ar;
    if (mods.HR) { cs = Math.min(10, cs * 1.3); ar = Math.min(10, ar * 1.4); }
    if (mods.EZ) { cs *= 0.5; ar *= 0.5; }
    var pre = ar < 5 ? 1200 + 600 * (5 - ar) / 5 : ar > 5 ? 1200 - 750 * (ar - 5) / 5 : 1200;
    return { cs: cs, ar: ar, preempt: pre / 1000, radius: 54.4 - 4.48 * cs };
  }

  /* 堆叠（stacking）：与 osu!lazer 的 applyStacking 同一套规则——重叠物件按时间倒序成链，每层向左上偏 6.4·scale 像素 */
  var STACK_DIST = 3;
  function endPos(o) { return o.type === 'slider' ? { x: o.ex, y: o.ey } : { x: o.x, y: o.y }; }
  function endT(o) { return o.type === 'circle' ? o.time : (o.endTime || o.time); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function applyStacking(objs, preempt, leniency, cs) {
    var thr = preempt / 1000 * (leniency == null ? 0.7 : leniency), h = [], i, n;
    for (i = 0; i < objs.length; i++) h[i] = 0;
    for (i = objs.length - 1; i > 0; i--) {
      n = i; var oi = objs[i], ci = i;
      if (h[i] !== 0 || oi.type === 'spinner') continue;
      if (oi.type === 'circle') {
        while (--n >= 0) {
          var on = objs[n];
          if (on.type === 'spinner') continue;
          if (oi.time - endT(on) > thr) break;
          if (on.type === 'slider' && dist(endPos(on), oi) < STACK_DIST) {
            var off = h[ci] - h[n] + 1;
            for (var j = n + 1; j <= i; j++) if (dist(endPos(on), objs[j]) < STACK_DIST) h[j] -= off;
            break;
          }
          if (dist(on, oi) < STACK_DIST) { h[n] = h[ci] + 1; oi = on; ci = n; }
        }
      } else if (oi.type === 'slider') {
        while (--n >= 0) {
          var on2 = objs[n];
          if (on2.type === 'spinner') continue;
          if (oi.time - endT(on2) > thr) break;
          if (dist(endPos(on2), oi) < STACK_DIST) { h[n] = h[ci] + 1; oi = on2; ci = n; }
        }
      }
    }
    var scale = (1 - 0.7 * (cs - 5) / 5) / 2, step = scale * -6.4;
    return { heights: h, offset: step };
  }
  function shiftObj(o, dx, dy) {
    if (!dx && !dy) return;
    o.x += dx; o.y += dy;
    if (o.type === 'slider') {
      o.ex += dx; o.ey += dy;
      if (o.path && o.path.points) o.path = { length: o.path.length, cumulative: o.path.cumulative, points: o.path.points.map(function (q) { return { x: q.x + dx, y: q.y + dy }; }) };
    }
  }
  function flipObj(o) {
    if (o.type === 'spinner') return;
    o.y = 384 - o.y;
    if (o.type === 'slider') {
      o.ey = 384 - o.ey;
      if (o.path && o.path.points) o.path = { length: o.path.length, cumulative: o.path.cumulative, points: o.path.points.map(function (q) { return { x: q.x, y: 384 - q.y }; }) };
    }
  }

  /* 圆体淡入（lazer：400ms × min(1, preempt/450)）；HD：淡入 40% preempt，随后 30% preempt 内淡出，且不画接近圈 */
  function bodyAlpha(dt, pre) {
    var fi = (S.mods && S.mods.HD) ? pre * 0.4 : 0.4 * Math.min(1, pre / 0.45);
    var a = Math.max(0, Math.min(1, (pre - dt) / fi));
    if (S.mods && S.mods.HD) a *= 1 - Math.max(0, Math.min(1, (pre - fi - dt) / (pre * 0.3)));
    return a;
  }
  function comboNumber(ctx, x, y, rad, idx, pal) {
    if (!idx) return;
    /* 原版皮肤的数字是图片：优先 [Fonts] HitCirclePrefix 指定那套（如 hitcircle-1.png），
       没有就退回 default-0..9，再没有才用等宽字体 */
    var P0 = sp();
    var pref = (P0 && P0.fonts && P0.fonts.hitCirclePrefix) ? String(P0.fonts.hitCirclePrefix).toLowerCase() : '';
    var useSet = !!(P0 && P0.hasNumSet && P0.hasNumSet(pref));
    var overlap = (P0 && P0.fonts && P0.fonts.hitCircleOverlap) || 0;
    function imgOf(ch) {
      if (useSet) { var a = P0.numFor(pref, ch); if (a && a.width) return { im: a, k: null }; }
      var b = P0 && P0.img('combo' + ch);
      return (b && b.width) ? { im: b, k: 'combo' + ch } : null;
    }
    if (P0 && (useSet || P0.img('combo0'))) {
      var str = String(idx), digs = [], i0, total = 0;
      for (i0 = 0; i0 < str.length; i0++) {
        var hit = imgOf(str.charAt(i0));
        if (!hit) { digs = []; break; }
        var dh = rad * 1.02, dw = dh * (hit.im.width / Math.max(1, hit.im.height));
        digs.push({ k: hit.k, im: hit.im, w: dw, h: dh });
        total += dw;
      }
      if (digs.length) {
        /* HitCircleOverlap 是 128px 基准下的像素重叠值，负值=字距更紧 */
        var gap = -(overlap / 128) * (rad * 1.02);
        total += gap * (digs.length - 1);
        var cx0 = x - total / 2, cy0 = y + rad * 0.02;
        var a00 = ctx.globalAlpha;
        for (i0 = 0; i0 < digs.length; i0++) {
          ctx.globalAlpha = a00;
          if (digs[i0].k) P0.draw(ctx, digs[i0].k, cx0, cy0 - digs[i0].h / 2, digs[i0].w, digs[i0].h, 1);
          else ctx.drawImage(digs[i0].im, cx0, cy0 - digs[i0].h / 2, digs[i0].w, digs[i0].h);
          cx0 += digs[i0].w + gap;
        }
        ctx.globalAlpha = a00;
        return;
      }
    }
    ctx.save();
    ctx.font = '700 ' + Math.round(rad * 0.82) + 'px "Share Tech Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, rad * 0.10); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.fillStyle = '#3a3546';
    ctx.strokeText(String(idx), x, y + rad * 0.04); ctx.fillText(String(idx), x, y + rad * 0.04);
    ctx.restore();
  }

  /* ---------------- 皮肤贴图辅助 ----------------
     有 .osk 贴图就画图，没有就回到原来的 arc 画法，不装皮时观感不变 */
  function sp() { return OSU.skinpack; }
  function hasSkin(k) { var P = sp(); return !!(P && P.img(k)); }
  /* 原版 sliderb0..9 是滑条球动画帧：有帧就按 8fps 轮播，只有一张就返回它 */
  function ballKey(t) {
    if (!hasSkin('sliderb0')) return 'sliderb';
    var n = 0;
    for (var i = 0; i < 10; i++) if (hasSkin('sliderb' + i)) n = i + 1;
    if (!n) return 'sliderb';
    var f = Math.floor((t || 0) * 8) % n;
    return hasSkin('sliderb' + f) ? 'sliderb' + f : 'sliderb';
  }
  function skinnedDisc(ctx, x, y, r, color, alpha, noOverlay) {
    var P = sp();
    if (!P || !P.img('hitcircle')) return false;
    var a0 = ctx.globalAlpha;
    if (alpha != null) ctx.globalAlpha = alpha;
    var base = P.tinted('hitcircle', U.rgba(color, 1), r * 2, r * 2);
    if (base) ctx.drawImage(base, x - r, y - r, r * 2, r * 2);
    else P.draw(ctx, 'hitcircle', x - r, y - r, r * 2, r * 2, 1);
    if (!noOverlay) P.draw(ctx, 'hitcircleoverlay', x - r, y - r, r * 2, r * 2, 1);
    ctx.globalAlpha = a0;
    return true;
  }
  /* 环单独一层：skin.ini 的 HitCircleOverlayAboveNumber 决定它在数字上还是下 */
  function skinnedOverlay(ctx, x, y, r) {
    var P = sp();
    if (!P || !P.img('hitcircleoverlay')) return false;
    P.draw(ctx, 'hitcircleoverlay', x - r, y - r, r * 2, r * 2, 1);
    return true;
  }
  function overlayAboveNumber() {
    var P = sp();
    return !!(P && P.overlayAboveNumber);
  }
  function approachRing(ctx, x, y, cr, alpha) {
    var P = sp();
    var a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (alpha == null ? 1 : alpha);
    if (P && P.draw(ctx, 'approachcircle', x - cr, y - cr, cr * 2, cr * 2, 1)) { ctx.globalAlpha = a0; return true; }
    ctx.globalAlpha = a0;
    return false;
  }
  /* 沿滑条路径按步长铺贴图（原版 sliderbody = 同一张 sliderb 首尾相接） */
  function tileAlong(ctx, pts, step, size, color, alpha, key) {
    var P = sp();
    if (!P || !pts || pts.length < 2) return;
    key = key || 'sliderb';
    var img = P.tinted(key, U.rgba(color, 1), size, size) || P.img(key);
    if (!img) return;
    var a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (alpha == null ? 1 : alpha);
    var acc = 0, next = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var ax = M.mx(pts[i].x), ay = M.my(pts[i].y), bx = M.mx(pts[i + 1].x), by = M.my(pts[i + 1].y);
      var seg = Math.hypot(bx - ax, by - ay);
      if (seg <= 0.001) continue;
      while (next <= acc + seg) {
        var f = (next - acc) / seg;
        ctx.drawImage(img, ax + (bx - ax) * f - size / 2, ay + (by - ay) * f - size / 2, size, size);
        next += step;
      }
      acc += seg;
    }
    ctx.globalAlpha = a0;
  }

  var M = OSU.modes.std = {
    id: 'std',
    canvas: { w: 860, h: 520 },
    keys: ['KeyZ', 'KeyX', 'Space'],
    labels: ['点击'],

    build: function (chart) {
      S.keys = M.keys; S.labels = M.labels; S.held = [false];
      spinCount = 0; spinCur = null;
      var out = [], seq = 0, colorIdx = -1, first = true;
      var df = M.diff = difficulty(chart, S.mods);
      for (var i = 0; i < chart.objects.length; i++) {
        var o = chart.objects[i];
        /* combo 序号：每个 New Combo 重置为 1，否则 +1；combo 颜色按 New Combo（含 combo skip）轮换 */
        if (o.type !== 'spinner') {
          if (o.newCombo || first) { seq = 1; colorIdx += 1 + (o.comboSkip || 0); } else seq++;
          first = false;
        } else { seq = 0; first = false; colorIdx += 1 + (o.comboSkip || 0); }
        var cc = null;
        if (chart.colours && chart.colours.length) cc = chart.colours[((colorIdx % chart.colours.length) + chart.colours.length) % chart.colours.length];
        else if (OSU.skinpack && OSU.skinpack.comboColor) cc = OSU.skinpack.comboColor(colorIdx);
        if (o.type === 'circle') {
          out.push({ time: o.time, x: o.x, y: o.y, type: 'circle', weight: 1, idx: seq, color: cc });
        } else if (o.type === 'spinner') {
          out.push({ time: o.time, endTime: Math.max(o.endTime, o.time + 0.6), type: 'spinner', weight: 1, spins: 0, rotation: 0, lastAngle: null, active: false, bonusRotations: 0, peakSpeed: 0 });
        } else {
          out.push({
            time: o.time, endTime: Math.max(o.endTime, o.time + 0.2),
            x: o.x, y: o.y, ex: (o.slides||1)%2===0 ? o.x : (o.endX == null ? o.x : o.endX), ey: (o.slides||1)%2===0 ? o.y : (o.endY == null ? o.y : o.endY), path: o.path || null, slides: o.slides || 1, tickDistance: o.tickDistance || 0,
            type: 'slider', weight: 1, events: [], eventIndex: 0, holding: false, idx: seq, color: cc
          });
          var plen=(o.path&&o.path.length)||o.length||0, td=Math.max(1,o.tickDistance||30), slides=Math.max(1,o.slides||1), ev=[];
          /* Build per-span tick events in distance space; repeat endpoints are separate combo events. */
          for(var span=0;span<slides;span++){
            for(var d=td;d<plen-10;d+=td){
              var frac=(span+d/plen)/slides;
              ev.push({time:o.time+(out[out.length-1].endTime-o.time)*frac,progress:frac,type:'tick'});
            }
            if(span<slides-1){var rf=(span+1)/slides;ev.push({time:o.time+(out[out.length-1].endTime-o.time)*rf,progress:rf,type:'repeat'});}
          }
          /* Tail is an explicit event; it is judged once at the scheduled end, not by early cleanup. */
          ev.push({time:out[out.length-1].endTime,progress:1,type:'tail'});
          ev.sort(function(a,b){return a.time-b.time||(a.type==='tail'?1:-1);});
          out[out.length-1].events=ev;
        }
      }
      /* HR 上下翻转 → 堆叠偏移（顺序与 osu! 一致：先 mod 几何，再 stacking） */
      if (S.mods && S.mods.HR) out.forEach(flipObj);
      var st = applyStacking(out, df.preempt * 1000, chart.stackLeniency, df.cs);
      for (var si = 0; si < out.length; si++) if (st.heights[si]) shiftObj(out[si], st.heights[si] * st.offset, st.heights[si] * st.offset);
      return out;
    },

    reset: function () { spinCount = 0; spinCur = null; rings = []; },

    /* 命中涟漪 */
    ring: function (x, y, col) {
      rings.push({ x: x, y: y, t: performance.now(), col: col || OSU.pal().secondary });
      if (rings.length > 14) rings.shift();
    },

    layout: function (l) {
      SCALE = Math.min(l.w / 512, l.h / 384) * 0.96;
      OX = (l.w - 512 * SCALE) / 2;
      OY = (l.h - 384 * SCALE) / 2;
      M.lastLayout = l;
    },

    mx: function (x) { return OX + x * SCALE; },
    my: function (y) { return OY + y * SCALE; },
    radius: function () { return (M.diff ? M.diff.radius : 54.4 - 4.48 * (S.cs || 4)) * SCALE; },
    difficulty: difficulty, applyStacking: applyStacking,
    /* 接近圈时间（秒）：由 AR 决定；设置里的「流速」仍可整体缩放（100 = 原版） */
    preempt: function () { return (M.diff ? M.diff.preempt : APPROACH) * (100 / Math.max(60, (OSU.settings ? OSU.settings.num('scroll', 100) : 100))); },

    hitPoint: function (n) {
      var l = M.lastLayout || { w: M.canvas.w, h: M.canvas.h };
      M.layout(l);
      if (n.type === 'spinner') return { x: l.w / 2, y: l.h / 2 };
      return { x: M.mx(n.x), y: M.my(n.y) };
    },

    /* 光标距音符中心的距离 */
    distTo: function (n) {
      return Math.hypot(S.cursor.x - M.mx(n.x), S.cursor.y - M.my(n.y));
    },
    pathPoint: function (n, progress) {
      var path=n.path, points=path&&path.points, cumulative=path&&path.cumulative;
      if(!points||points.length<2)return {x:U.lerp(n.x,n.ex,progress),y:U.lerp(n.y,n.ey,progress)};
      var target=path.length*U.clamp(progress,0,1), idx=1;
      while(idx<cumulative.length&&cumulative[idx]<target)idx++;
      var a=points[idx-1],b=points[Math.min(idx,points.length-1)],f=(target-cumulative[idx-1])/Math.max(.001,cumulative[idx]-cumulative[idx-1]);
      return {x:U.lerp(a.x,b.x,f),y:U.lerp(a.y,b.y,f)};
    },
    sliderProgress: function (n,t) {
      var duration=Math.max(.001,n.endTime-n.time), p=U.clamp((t-n.time)/duration,0,1), slides=Math.max(1,n.slides||1), phase=p*slides, rev=Math.min(slides-1,Math.floor(phase));
      var local=p>=1?1:phase-rev; return rev%2?1-local:local;
    },

    press: function (lane, t) {
      var rad = M.radius();
      /* 转盘优先 */
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.type !== 'spinner' || n.judged) continue;
        if (t >= n.time - U.win('MEH') / 1000 && t <= n.endTime) {
          if (!n.spinStart) n.spinStart = t;
          n.active = true;
          n.lastAngle = Math.atan2(S.cursor.y - M.lastLayout.h / 2, S.cursor.x - M.lastLayout.w / 2);
          return;
        }
      }

      var best = null, bd = 1e9;
      for (var k = 0; k < S.notes.length; k++) {
        var o = S.notes[k];
        if (o.judged) continue;
        if (o.type === 'spinner') continue;
        if (o.type === 'slider' && o.holding) continue;
        if (o.time < t - 0.6) continue;
        if (o.time > t + 0.6) break;
        if (M.distTo(o) > rad * 1.15) continue;
        var d = Math.abs(t - o.time);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) return;
      var diffMs = (t - best.time) * 1000;
      var res = U.judge(diffMs);
      if (res === 'MISS') return;
      var p = M.hitPoint(best);
      if (best.type === 'slider') {
        best.holding = true;
        best.headJudged = true;
        best.ticks=Math.max(1,Math.round((best.path&&best.path.length||best.length||100)/Math.max(1,best.tickDistance||30))*Math.max(1,best.slides||1));
        best.ticksDone = 0;
        best.hitAt = t;
        OSU.addHit(res, p.x, p.y);
        OSU.recordHit(diffMs);
        M.ring(p.x, p.y);
      } else {
        best.judged = true;
        best.hitAt = t;
        OSU.addHit(res, p.x, p.y);
        OSU.recordHit(diffMs);
        M.ring(p.x, p.y);
      }
    },

    /* 松手即结束当前滑条：按松手位置判尾（osu 里松手就不再跟随，尾判按距离） */
    release: function () {
      /* Slider must continue to its scheduled tail; releasing early is a tracking break, not an early tail judgement. */
      for (var i=0;i<S.notes.length;i++) { var n=S.notes[i]; if(n.type==='slider'&&n.holding){n.released=true;return;} }
    },

    endSlider: function (n) {
      n.holding = false;
      n.judged = true;
      if(n.tailJudged)return; n.tailJudged=true;
      var rad = M.radius();
      var ex = M.mx(n.ex), ey = M.my(n.ey);
      /* Auto：滑条尾判直接满档，不按光标距离降级 */
      if (S.mods.AT) { OSU.addSliderPart('tail'); M.ring(ex, ey); return; }
      var db = Math.hypot(S.cursor.x - ex, S.cursor.y - ey);
      /* 原版滑条尾只判「接住 / 断连」，不会再多出一次 GREAT/GOOD 判定 */
      if (db < rad * 2.2) { OSU.addSliderPart('tail'); M.ring(ex, ey); }
      else OSU.addMiss(ex, ey, true);
    },

    autoPlay: function (t) {
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged) continue;
        var p = { x: 0, y: 0 };
        if (n.type === 'circle' && t >= n.time) {
          n.judged = true;
          p = M.hitPoint(n);
          S.cursor.x = p.x; S.cursor.y = p.y;
          OSU.addHit('PERFECT', p.x, p.y);
          M.ring(p.x, p.y);
        } else if (n.type === 'slider') {
          if (!n.holding && t >= n.time) {
            n.holding = true; n.headJudged = true;
            n.eventIndex = 0;
            p = M.hitPoint(n);
            S.cursor.x = p.x; S.cursor.y = p.y;
            OSU.addHit('PERFECT', p.x, p.y);
            M.ring(p.x, p.y);
          }
          if (n.holding) {
            var f=M.sliderProgress(n,t), sp=M.pathPoint(n,f);
            S.cursor.x=M.mx(sp.x); S.cursor.y=M.my(sp.y);
          }
        } else if (n.type === 'spinner' && t >= n.time - 0.1) {
          S.cursor.x = M.lastLayout.w / 2; S.cursor.y = M.lastLayout.h / 2;
        }
      }
    },

    update: function (t) {
      var mw = U.win('MISS') / 1000;
      var rad = M.radius();
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.time > t + Math.max(1.4, M.preempt())) break;
        if (n.judged) continue;
        var p = M.hitPoint(n);
        if (n.type === 'circle') {
          if (t > n.time + mw) { n.judged = true; OSU.addMiss(p.x, p.y); }
        } else if (n.type === 'slider') {
          if (!n.holding) {
            if (t > n.time + mw) { n.judged = true; OSU.addMiss(p.x, p.y); }
          } else {
            /* 判定按真实距离事件排程：每段 Tick + Repeat，末端 Tail 独立判定。 */
            while(n.eventIndex<n.events.length&&n.events[n.eventIndex].time<=t){
              var ev=n.events[n.eventIndex++], ep=M.pathPoint(n,M.sliderProgress(n,ev.progress)), cx=M.mx(ep.x), cy=M.my(ep.y);
              var dd=Math.hypot(S.cursor.x-cx,S.cursor.y-cy), held=!!S.cursor.down||!!(S.held&&S.held.some(function(v){return v;}));
              var tracked=!!S.mods.AT||(held&&dd<rad*1.25);
              if(ev.type==='tail'){
                n.tailJudged=true; n.holding=false; n.judged=true;
                if(tracked){OSU.addSliderPart('tail');M.ring(cx,cy);}
                else OSU.addMiss(cx,cy,true);
              }else{
                if(tracked){OSU.addSliderPart(ev.type);OSU.audio.sliderTick();if(ev.type==='tick')n.ticksDone=(n.ticksDone||0)+1;else n.repeatsDone=(n.repeatsDone||0)+1;}
                else{OSU.addMiss(cx,cy,true);n.breaks=(n.breaks||0)+1;}
              }
            }
            if (t >= n.endTime && !n.tailJudged) M.endSlider(n);
          }
        } else if (n.type === 'spinner') {
          var cx = M.lastLayout.w / 2, cy = M.lastLayout.h / 2;
          var duration = Math.max(.6, n.endTime - n.time);
          /* Spinner rotation is measured from cursor angular movement around the playfield centre. */
          if (t >= n.time && t <= n.endTime && S.cursor.down) {
            var dx = S.cursor.x - cx, dy = S.cursor.y - cy;
            if (Math.hypot(dx, dy) >= Math.max(18, rad * .45)) {
              var angle = Math.atan2(dy, dx);
              if (n.lastAngle != null) {
                var delta = angle - n.lastAngle;
                while (delta > Math.PI) delta -= Math.PI * 2;
                while (delta < -Math.PI) delta += Math.PI * 2;
                /* Ignore abrupt cursor teleportation, but retain ordinary fast circular movement. */
                if (Math.abs(delta) <= Math.PI * .82) {
                  n.rotation += Math.abs(delta);
                  n.spins = n.rotation / (Math.PI * 2);
                  var instant = Math.abs(delta) / Math.max(.001, (t - (n.lastMoveTime || t - .016)));
                  n.peakSpeed = Math.max(n.peakSpeed || 0, instant);
                }
              }
              n.lastAngle = angle; n.lastMoveTime = t; n.active = true;
            }
          } else if (!S.cursor.down) { n.lastAngle = null; }
          /* 官方 DrawableSpinner：minRps = difficultyRange(od, 90, 150, 225)/60，
             spinsRequired = trunc(minRps * 时长)；进度 = 累计角度/360 / spinsRequired。
             结束判定 progress ≥ 1 → 300；> 0.9 → 100；> 0.75 → 50；否则 Miss。 */
          var odW = S.od || 5;
          if (S.mods.EZ) odW = odW * 0.5;
          if (S.mods.HR) odW = Math.min(10, odW * 1.4);
          var minRps = U.difficultyRange(odW, 90, 150, 225) / 60;
          var rawDur = Math.max(0, n.endTime - n.time);
          n.requiredSpins = Math.max(1, Math.trunc(minRps * rawDur + 1e-4));
          n.spinsDone = n.rotation / (Math.PI * 2);
          var tickN = Math.floor(n.spinsDone);
          if (tickN > (n._tickN || 0)) { n._tickN = tickN; if (OSU.audio && OSU.audio.spinnerTick) OSU.audio.spinnerTick(); }
          n.progress = n.spinsDone / n.requiredSpins;
          n.bonusRotations = Math.max(0, Math.floor(n.spinsDone - n.requiredSpins));
          if (t > n.endTime) {
            n.judged = true;
            if (n.bonusRotations >= 1) {
              if (OSU.audio && OSU.audio.spinnerBonus) OSU.audio.spinnerBonus();
              /* 原版：转盘超出所需圈数后，每多一圈 +1000 分（不吃 mod 之外的影响） */
              if (OSU.addBonusScore) OSU.addBonusScore(1000 * n.bonusRotations);
            }
            var ratio = n.progress;
            if (S.mods.AT || ratio >= 1) OSU.addHit('PERFECT', p.x, p.y);
            else if (ratio > .9) OSU.addHit('GOOD', p.x, p.y);
            else if (ratio > .75) OSU.addHit('OK', p.x, p.y);
            else OSU.addMiss(p.x, p.y);
          }
        }
      }
    },

    draw: function (ctx, t, l) {
      M.layout(l);
      /* 布局还没量出来（l.w/l.h = 0）时 SCALE 会算成 0，圈半径变负数 → canvas arc 抛错，直接跳过这一帧 */
      if (!(l && l.w > 8 && l.h > 8) || !(SCALE > 0)) return;
      var pal = OSU.pal();
      var rad = M.radius();
      var ar = M.preempt();
      /* osu 皮肤的描边都是"白圈打底"，浅色主题反过来用深墨 */
      var ring = 'rgba(255,255,255,.95)';
      var ringDark = 'rgba(0,0,0,.34)';

      /* 只画时间窗内的音符（import 大谱面时避免每帧遍历几千个） */
      var from = OSU.util.bisect(S.notes, t - 0.45);
      /* 转盘 / 长滑条要一直画到自己的 endTime：只按 t-0.45 取窗口的话，
         转盘转半秒就消失，3 秒的滑条滑到 1 秒整条被抽掉（用户报的"音符中途消失"） */
      while (from > 0) {
        var pv = S.notes[from - 1];
        if (pv.type === 'spinner' && t <= pv.endTime) { from--; continue; }
        if (pv.type === 'slider' && t <= pv.endTime + 0.05) { from--; continue; }
        break;
      }
      var end = from;
      /* 本帧是否有滑条正在被跟随（用来开关皮肤 sliderslide 循环音） */
      var slideLive = false;
      while (end < S.notes.length && S.notes[end].time - t <= ar) end++;
      /* 倒序绘制：越早的物件越靠上（原版的叠放顺序，堆叠时 1 号压在 2 号上面） */
      for (var i = end - 1; i >= from; i--) {
        var n = S.notes[i];
        var dt = n.time - t;

        if (n.type === 'circle') {
          /* 命中后 0.2s 内做一个放大 + 淡出的收尾（原版点了就是"啪"地消失） */
          if (n.judged) {
            if (!n.hitAt || t - n.hitAt > .2) continue;
            var kk = U.clamp((t - n.hitAt) / .2, 0, 1);
            var hx = M.mx(n.x), hy = M.my(n.y);
            ctx.globalAlpha = 1 - kk;
            ctx.beginPath(); ctx.arc(hx, hy, rad * (1 + .45 * kk), 0, 6.283);
            ctx.fillStyle = U.rgba(pal.primary, .35); ctx.fill();
            ctx.strokeStyle = U.rgba(pal.text, .8); ctx.lineWidth = 2; ctx.stroke();
            ctx.globalAlpha = 1;
            continue;
          }
          if (dt < -0.35) continue;
          var x = M.mx(n.x), y = M.my(n.y);
          var a = U.clamp(1 - dt / ar, 0.18, 1), bodyA = bodyAlpha(dt, ar), body = n.color || pal.primary;
          /* 外圈：原版 approach circle 从 4 倍半径收到圆边缘 */
          var cr = rad * (1 + 3 * U.clamp(dt / ar, 0, 1));

          var SP = OSU.skinpack, skinned = !!(SP && SP.img('hitcircle'));
          ctx.globalAlpha = bodyA;
          if (skinned) {
            /* 原版皮肤：hitcircle 先上一层色相（combo 色）；overlay 的层级由 skin.ini 定 */
            var above = overlayAboveNumber();
            skinnedDisc(ctx, x, y, rad, body, bodyA, above);
            if (!above) skinnedOverlay(ctx, x, y, rad);
          } else {
            /* 原版 default 皮肤：浅色圆盘 + combo 色粗描边 + 一圈极细暗边 */
            ctx.beginPath(); ctx.arc(x, y, rad - 2, 0, 6.283);
            ctx.fillStyle = pal.light ? 'rgba(255,255,255,.94)' : 'rgba(248,248,250,.92)';
            ctx.fill();
            ctx.strokeStyle = U.rgba(body, 1);
            ctx.lineWidth = Math.max(3, rad * 0.17);
            ctx.stroke();
            ctx.beginPath(); ctx.arc(x, y, rad - 1, 0, 6.283);
            ctx.strokeStyle = 'rgba(20,16,28,.28)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          comboNumber(ctx, x, y, rad, n.idx, pal);

          if (skinned && overlayAboveNumber()) { ctx.globalAlpha = bodyA; skinnedOverlay(ctx, x, y, rad); ctx.globalAlpha = 1; }

          if (!S.mods.HD) {
            ctx.globalAlpha = a;
            if (!(skinned && approachRing(ctx, x, y, cr, a))) {
              ctx.beginPath(); ctx.arc(x, y, cr, 0, 6.283);
              ctx.strokeStyle = 'rgba(255,255,255,.92)';
              ctx.lineWidth = Math.max(2.6, rad * 0.11); ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
        } else if (n.type === 'slider') {
          /* 头已经过去但滑条还没结束（正在跟 / miss 了头）：原版照样把整条画到 endTime，
             以前 dt<-0.35 或 judged 就整块抽掉，看起来就是滑条突然消失 */
          var sAlive = t <= n.endTime + 0.02;
          if (!sAlive && (n.judged || dt < -0.35)) continue;
          var x1 = M.mx(n.x), y1 = M.my(n.y), x2 = M.mx(n.ex), y2 = M.my(n.ey);
          var ang = Math.atan2(y2 - y1, x2 - x1);
          var tr = rad * 0.8;     /* 原版滑条轨道宽度 = 圆直径 */
          /* 已经在滑（头过后）就别再走淡入曲线，HD 下淡出会把整条压成 0 透明 */
          var sa = (n.holding || sAlive) ? 1 : bodyAlpha(dt, ar), sbody = n.color || pal.primary;
          /* skin.ini [Colours]：SliderTrackOverride 改轨道色、SliderBorder 改描边色（unko 是黑轨白边） */
          var skc = (sp() && sp().colors) || {};
          var trackCol = skc.sliderTrack || sbody;
          var borderCol = skc.sliderBorder || 'rgba(255,255,255,.96)';
          if (n.holding && t >= n.time && t <= n.endTime) slideLive = true;
          ctx.globalAlpha = sa;
          /* 只有 sliderb 是"实心条"；sliderb0..9 是滑条球的动画帧（常是空心圆环，铺不出条） */
          var bKey = hasSkin('sliderb') ? 'sliderb' : '';
          var sSkin = !!bKey;
          function strokePath(){ctx.beginPath();var pts=n.path&&n.path.points;if(pts&&pts.length){ctx.moveTo(M.mx(pts[0].x),M.my(pts[0].y));for(var pi=1;pi<pts.length;pi++)ctx.lineTo(M.mx(pts[pi].x),M.my(pts[pi].y));}else{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);}ctx.stroke();}
          if (sSkin) {
            /* 原版滑条体：sliderb 沿路径首尾相接铺过去，宽度 = 圆直径 */
            var pts0 = n.path && n.path.points;
            var bodyPts = pts0 && pts0.length ? pts0 : [{ x: n.x, y: n.y }, { x: n.ex, y: n.ey }];
            var bsize = rad * 2;
            tileAlong(ctx, bodyPts, bsize * 0.45, bsize, trackCol, n.holding ? 1 : .92, bKey);
          } else {
            /* 轨道：外描边 + 内层，接近 osu 的细长滑条 */
            ctx.strokeStyle = ringDark; ctx.lineWidth = tr * 2.5;
            ctx.lineCap = 'round';
            strokePath();
            ctx.strokeStyle=borderCol;ctx.lineWidth=tr*2.2;strokePath();
            ctx.strokeStyle=U.rgba(trackCol,n.holding?.95:.82);ctx.lineWidth=tr*1.5;strokePath();
          }
          /* 已跟随的进度用亮色盖一层，滑条走到哪儿一眼能看出来 */
          if (n.holding) {
            var pr=M.sliderProgress(n,t);
            ctx.strokeStyle = U.rgba('#ffffff', .55); ctx.lineWidth = tr * .9;
            ctx.beginPath();var pp=n.path&&n.path.points;if(pp&&pp.length){var progressLen=n.path.length*pr,accLen=0;ctx.moveTo(M.mx(pp[0].x),M.my(pp[0].y));for(var qi=1;qi<pp.length;qi++){var segLen=Math.hypot(pp[qi].x-pp[qi-1].x,pp[qi].y-pp[qi-1].y);if(accLen+segLen<=progressLen){ctx.lineTo(M.mx(pp[qi].x),M.my(pp[qi].y));accLen+=segLen;}else{var qf=U.clamp((progressLen-accLen)/Math.max(.001,segLen),0,1);ctx.lineTo(M.mx(U.lerp(pp[qi-1].x,pp[qi].x,qf)),M.my(U.lerp(pp[qi-1].y,pp[qi].y,qf)));break;}}}else{ctx.moveTo(x1,y1);ctx.lineTo(U.lerp(x1,x2,pr),U.lerp(y1,y2,pr));}ctx.stroke();
          }

          /* 头：原版滑条头是 sliderstartcircle（+ overlay），没有才退回 hitcircle */
          var hp0 = sp();
          if (hp0 && hp0.img('sliderStart')) {
            var hs = hp0.tinted('sliderStart', U.rgba(sbody, 1), Math.round(rad * 2), Math.round(rad * 2));
            if (hs) ctx.drawImage(hs, x1 - rad, y1 - rad, rad * 2, rad * 2);
            else hp0.draw(ctx, 'sliderStart', x1 - rad, y1 - rad, rad * 2, rad * 2, 1);
            if (hp0.img('sliderStartOverlay')) hp0.draw(ctx, 'sliderStartOverlay', x1 - rad, y1 - rad, rad * 2, rad * 2, 1);
          } else if (!(sSkin && skinnedDisc(ctx, x1, y1, rad, sbody, null))) {
            /* 原版 default：与圆圈同款浅盘 + combo 色粗环 */
            ctx.beginPath(); ctx.arc(x1, y1, rad - 2, 0, 6.283);
            ctx.fillStyle = 'rgba(248,248,250,.92)'; ctx.fill();
            ctx.strokeStyle = U.rgba(sbody, 1); ctx.lineWidth = Math.max(3, rad * 0.17); ctx.stroke();
            ctx.beginPath(); ctx.arc(x1, y1, rad - 1, 0, 6.283);
            ctx.strokeStyle = 'rgba(20,16,28,.28)'; ctx.lineWidth = 1.4; ctx.stroke();
          }
          if (!n.holding) comboNumber(ctx, x1, y1, rad, n.idx, pal);
          /* 尾：皮肤有 sliderendcircle 就按原版尺寸（和圆一样大）铺上去，否则收成小圆头 */
          var tailP = sp();
          if (tailP && tailP.img('sliderEnd')) {
            var te = tailP.tinted('sliderEnd', U.rgba(sbody, 1), Math.round(rad * 2), Math.round(rad * 2));
            if (te) ctx.drawImage(te, x2 - rad, y2 - rad, rad * 2, rad * 2);
            else tailP.draw(ctx, 'sliderEnd', x2 - rad, y2 - rad, rad * 2, rad * 2, .95);
          } else if (!(tailP && tailP.declared && tailP.declared('sliderEnd'))) {
            /* 皮肤声明了 1×1 的 sliderendcircle 就是要隐藏尾圈，这时什么都不画 */
            ctx.beginPath(); ctx.arc(x2, y2, rad * .62, 0, 6.283);
            ctx.fillStyle = U.rgba(trackCol, .9); ctx.fill();
            ctx.strokeStyle = borderCol; ctx.lineWidth = Math.max(2, rad * .09); ctx.stroke();
          }

          /* 原版重复箭头：每个 repeat 点上画一个 reversearrow（皮肤有就染色铺图，没有画白三角） */
          if (n.events && n.events.length) {
            var rp = sp(), rKey = (rp && rp.img('reverseArrow')) ? 'reverseArrow' : '';
            for (var rvi = 0; rvi < n.events.length; rvi++) {
              var rev0 = n.events[rvi];
              if (rev0.type !== 'repeat' || rev0.progress >= 1) continue;
              var rp0 = M.pathPoint(n, rev0.progress), rp1 = M.pathPoint(n, Math.min(1, rev0.progress + 0.02));
              var rang = Math.atan2(rp1.y - rp0.y, rp1.x - rp0.x) + Math.PI;
              ctx.save();
              ctx.translate(M.mx(rp0.x), M.my(rp0.y));
              ctx.rotate(rang);
              if (rKey) {
                var rim = rp.img(rKey), rw = rad * 1.5, rh = rw * (rim.height / Math.max(1, rim.width));
                var rt = rp.tinted(rKey, U.rgba(sbody, 1), Math.round(rw), Math.round(rh));
                if (rt) ctx.drawImage(rt, -rw / 2, -rh / 2, rw, rh);
                else rp.draw(ctx, rKey, -rw / 2, -rh / 2, rw, rh, 1);
              } else {
                ctx.beginPath();
                ctx.moveTo(rad * .5, 0); ctx.lineTo(-rad * .34, rad * .42); ctx.lineTo(-rad * .34, -rad * .42);
                ctx.closePath();
                ctx.fillStyle = U.rgba(sbody, .95); ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
              }
              ctx.restore();
            }
          }

          /* 原版 followpoint：滑条尾巴到下一个物件之间的一串引导点 */
          var nxt = S.notes[i + 1];
          if (nxt && !nxt.judged && nxt.type !== 'spinner') {
            var FP = sp(), fpKey = '';
            if (FP) {
              if (FP.img('follow0')) fpKey = 'follow' + (Math.floor(t * 8) % 4);
              else if (FP.img('followpoint')) fpKey = 'followpoint';
              if (fpKey && !FP.img(fpKey)) fpKey = FP.img('followpoint') ? 'followpoint' : 'follow0';
            }
            var gx = M.mx(nxt.x) - x2, gy = M.my(nxt.y) - y2, gl = Math.hypot(gx, gy);
            if (fpKey && gl > rad * 3.2) {
              var ux = gx / gl, uy = gy / gl, stepF = rad * 1.55;
              var s0 = rad * 1.35, s1 = gl - rad * 1.55;
              var fa = n.holding ? .95 : U.clamp((ar - dt) / (ar * .55), 0, 1);
              if (fa > .02) {
                for (var fp = s0; fp <= s1; fp += stepF) {
                  var fs2 = rad * .58;
                  FP.draw(ctx, fpKey, x2 + ux * fp - fs2, y2 + uy * fp - fs2, fs2 * 2, fs2 * 2, fa * .85);
                }
              }
            }
          }

          ctx.globalAlpha = 1;
          /* 接近环也画在滑条头（头已经过去的滑条不再画环，免得在轨迹上留一个假圈） */
          if (!n.holding && !S.mods.HD && dt > -0.2) {
            var sCr = rad * (1 + 3 * U.clamp(dt / ar, 0, 1));
            var aNow = U.clamp(1 - dt / ar, .2, 1);
            if (!(sSkin && approachRing(ctx, x1, y1, sCr, aNow))) {
              ctx.globalAlpha = aNow;
              ctx.beginPath(); ctx.arc(x1, y1, sCr, 0, 6.283);
              ctx.strokeStyle = 'rgba(255,255,255,.92)';
              ctx.lineWidth = Math.max(2.4, rad * 0.1); ctx.stroke();
              ctx.globalAlpha = 1;
            }
          }

          /* 滑条球（跟随时） */
          if (n.holding) {
            var f=M.sliderProgress(n,t),bp=M.pathPoint(n,f),bx=M.mx(bp.x),by=M.my(bp.y);
            var P2 = sp();
            if (P2 && (P2.img('sliderb') || P2.img('sliderb0'))) {
              /* 原版：滑条球就是 sliderb 本身，外面再套一层跟圈 */
              var bSize = rad * 1.6;
              var bk = ballKey(t);
              var tb2 = P2.tinted(bk, U.rgba('#ffffff', 1), Math.round(bSize), Math.round(bSize));
              if (tb2) ctx.drawImage(tb2, bx - bSize / 2, by - bSize / 2, bSize, bSize);
              else P2.draw(ctx, bk, bx - bSize / 2, by - bSize / 2, bSize, bSize, 1);
              if (P2.img('sliderfollowcircle')) {
                var fs = rad * 2.6;
                P2.draw(ctx, 'sliderfollowcircle', bx - fs / 2, by - fs / 2, fs, fs, .85);
              }
            } else {
              ctx.beginPath(); ctx.arc(bx, by, rad * .34, 0, 6.283);
              ctx.fillStyle = '#fff'; ctx.fill();
              ctx.strokeStyle = U.rgba(pal.secondary, .8); ctx.lineWidth = 2; ctx.stroke();
            }
          }
        } else {
          /* spinner */
          if (n.judged || dt > ar || t > n.endTime) continue;
          var cx = l.w / 2, cy = l.h / 2;
          /* 原版 spinner：background 打底、circle 圈住判定区、spin 随转动角旋转、metre 提示进度 */
          var PS = sp();
          if (PS && (PS.img('spinnerBg') || PS.img('spinnerCircle') || PS.img('spinnerSpin'))) {
            var ssz = Math.min(l.w, l.h) * 1.02;
            if (PS.img('spinnerBg')) PS.draw(ctx, 'spinnerBg', cx - ssz / 2, cy - ssz / 2, ssz, ssz, .95);
            if (PS.img('spinnerCircle')) PS.draw(ctx, 'spinnerCircle', cx - ssz * .34, cy - ssz * .34, ssz * .68, ssz * .68, 1);
            if (PS.img('spinnerGlow')) {
              PS.draw(ctx, 'spinnerGlow', cx - ssz * .5, cy - ssz * .5, ssz, ssz, .30 * (0.7 + 0.3 * Math.sin(t * 4)));
            }
            if (PS.img('spinnerTop')) PS.draw(ctx, 'spinnerTop', cx - ssz * .45, cy - ssz * .45, ssz * .9, ssz * .9, .85);
            if (PS.img('spinnerBottom')) PS.draw(ctx, 'spinnerBottom', cx - ssz * .45, cy - ssz * .45, ssz * .9, ssz * .9, .85);
            if (PS.img('spinnerOsu')) {
              /* 中心那个 osu! logo，跟转盘一起慢慢转 */
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(t * 0.8);
              var osz = ssz * .30;
              PS.draw(ctx, 'spinnerOsu', -osz / 2, -osz / 2, osz, osz, .92);
              ctx.restore();
            }
            if (PS.img('spinnerSpin')) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate((n.rotation || 0) * (n.requiredSpins ? -1 : 1) * 0.6 + t * 1.5);
              var ps2 = ssz * .5;
              PS.draw(ctx, 'spinnerSpin', -ps2 / 2, -ps2 / 2, ps2, ps2, .9);
              ctx.restore();
            }
          }
            ctx.save();
            /* 原版转盘的瞄准圈是 spinner-approachcircle，会从外向内收 */
            if (PS && PS.img('spinnerApproach')) {
              var sap = Math.round(rad * 4.2 * (1 + 0.5 * U.clamp(dt / Math.max(0.001, ar), 0, 1)));
              PS.draw(ctx, 'spinnerApproach', cx - sap / 2, cy - sap / 2, sap, sap, .9);
            } else {
              ctx.strokeStyle = U.rgba(pal.secondary, .8);
              ctx.lineWidth = 6;
              ctx.beginPath(); ctx.arc(cx, cy, rad * 2.1, 0, 6.283); ctx.stroke();
            }
            if (!(PS && PS.img('spinnerCircle'))) {
              ctx.setLineDash([12, 10]);
              ctx.lineDashOffset = -t * 90;
              ctx.strokeStyle = U.rgba(pal.text, .5);
              ctx.lineWidth = 3;
              ctx.beginPath(); ctx.arc(cx, cy, rad * 2.4, 0, 6.283); ctx.stroke();
            }
            ctx.restore();
            ctx.fillStyle = pal.text;
            ctx.font = '700 15px "Share Tech Mono", monospace';
            ctx.textAlign = 'center';
            /* 旋转进度：按需要圈数（4 圈算满）画一段填充弧，跟上手了会有反馈 */
            var spinProg = U.clamp((n.spins || 0) / Math.max(1, n.requiredSpins || 1), 0, 1);
            /* spinner-metre：右侧竖条，从下往上按进度填充（原版就是这条仪表） */
            if (PS && PS.img('spinnerMetre')) {
              var mhi = PS.img('spinnerMetre');
              var mH = Math.min(l.w, l.h) * 0.62;
              var mW = mH * (mhi.width / Math.max(1, mhi.height));
              var mX = cx + Math.min(l.w, l.h) * 0.30, mY = cy - mH / 2;
              PS.draw(ctx, 'spinnerMetre', mX, mY, mW, mH, .20);
              if (spinProg > 0.005) {
                ctx.save();
                ctx.beginPath();
                ctx.rect(mX, mY + mH * (1 - spinProg), mW, mH * spinProg);
                ctx.clip();
                PS.draw(ctx, 'spinnerMetre', mX, mY, mW, mH, .95);
                ctx.restore();
              }
            }
            /* 快结束了还没转够：原版 spinner-warning 那种红字警告 */
            var leftS = n.endTime - t;
            if (leftS < 1.2 && spinProg < 0.995) {
              var wa = Math.min(1, (1.2 - leftS) * 2.2);
              if (PS && PS.img('spinnerWarn')) {
                var whi = PS.img('spinnerWarn');
                var wh = Math.min(l.h * 0.18, 56), ww = wh * (whi.width / Math.max(1, whi.height));
                PS.draw(ctx, 'spinnerWarn', cx - ww / 2, cy + rad * 2.1 + 8, ww, wh, wa);
              } else {
                ctx.save();
                ctx.globalAlpha = wa;
                ctx.fillStyle = '#ff5566';
                ctx.font = '700 14px "Share Tech Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText('SPIN!', cx, cy + rad * 2.1 + 22);
                ctx.restore();
              }
            }
            if (spinProg > 0.02) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(cx, cy, rad * 2.1, -Math.PI / 2, -Math.PI / 2 + 6.283 * spinProg);
              ctx.strokeStyle = U.rgba(pal.primary, .95);
              ctx.lineWidth = 6;
              ctx.stroke();
              /* 剩余时间：外圈随结束时间收缩 */
              var rem = U.clamp((n.endTime - t) / Math.max(.001, n.endTime - n.time), 0, 1);
              ctx.beginPath();
              ctx.arc(cx, cy, rad * (2.4 + 0.5 * rem), 0, 6.283);
              ctx.strokeStyle = U.rgba(pal.secondary, .45);
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.restore();
            }
            ctx.fillText('SPIN  ' + (n.spins || 0).toFixed(1) + ' / ' + (n.requiredSpins || 0).toFixed(1), cx, cy - rad * 2.7);
        }
      }

      if (OSU.audio && OSU.audio.slideOn) OSU.audio.slideOn(slideLive);

      /* 命中涟漪（淡出后清除） */
      var now = performance.now();
      for (var j = rings.length - 1; j >= 0; j--) {
        var rg = rings[j];
        var age = (now - rg.t) / 300;
        if (age >= 1) { rings.splice(j, 1); continue; }
        ctx.globalAlpha = 1 - age;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rad * (1 + age * 0.55), 0, 6.283);
        ctx.strokeStyle = rg.col; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rad * (0.9 - age * 0.5), 0, 6.283);
        ctx.fillStyle = U.rgba(rg.col, .18 - age * .12); ctx.fill();
        ctx.globalAlpha = 1;
      }

      /* combo 数字由底部 HUD 统一显示，这里不再跟着光标重复画一遍 */
    }
  };
})();
