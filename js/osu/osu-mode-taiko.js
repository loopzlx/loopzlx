/* osu-mode-taiko.js —— 鼓点模式（don / kat / drumroll） */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  var APPROACH = 1.1;
  var rolls = [];

  /* 滚奏单次命中：按住键时由 update 自动续打（连打会更快） */
  function rollHit(n, t, manual) {
    if (!n || n.judged) return;
    var gap = manual ? 0.04 : 0.09;
    if (t - (n.lastHit || -1e9) < gap) return;
    n.lastHit = t;
    n.hits = (n.hits || 0) + 1;
    if (manual && M.flash) M.flash(n.kat);
    if (n.kat) OSU.audio.kat(); else OSU.audio.don();
  }

  var M = OSU.modes.taiko = {
    id: 'taiko',
    canvas: { w: 860, h: 520 },
    /* lane 0 = don（红），lane 1 = kat（蓝）；与 osu taiko 的双色键一致 */
    keys: ['KeyZ', 'KeyX', 'KeyC', 'KeyV'],
    labels: ['DON-L', 'KAT-L', 'DON-R', 'KAT-R'],

    build: function (chart) {
      S.keys = M.keys; S.labels = M.labels; S.held = [false, false];
      var out = [];
      for (var i = 0; i < chart.objects.length; i++) {
        var o = chart.objects[i];
        var kat = (o.hitSound & 10) !== 0;   // whistle(2) / clap(8) → kat
        var big = (o.hitSound & 4) !== 0; // finish → big note
        if (o.type === 'circle') {
          out.push({ time: o.time, kat: kat, big: big, type: 'hit', weight: 1, bigFirst: null });
        } else {
          out.push({ time: o.time, endTime: o.endTime, kat: kat, type: 'roll', weight: 1, hits: 0 });
        }
      }
      return out;
    },

    reset: function () { rolls = []; M.flashDon = 0; M.flashKat = 0; },

    rollHit: function (n, t, manual) { rollHit(n, t, manual); },

    /* 判定圈命中闪光 */
    flash: function (isKat) { if (isKat) M.flashKat = performance.now(); else M.flashDon = performance.now(); },

    /* 官方只有 2 档：300 = GREAT / 100 = OK，超出 OK 窗口即 MISS（U.win 里 4 档按半径展开） */
    tierUp: function (res) {
      if (res === 'PERFECT') return 'GREAT';
      if (res === 'GOOD') return 'OK';
      if (res === 'OK' || res === 'MEH') return 'MISS';
      return res;
    },

    press: function (lane, t, fromPad) {
      var color = (lane === 1 || lane === 3) ? 1 : 0;
      /* 进行中的 drumroll：取最近的一段记一次命中，但不再 return —— 滚奏期间照样能打普通音符 */
      var targetRoll = null, rollGap = 1e9;
      for (var r = 0; r < S.notes.length; r++) {
        var rn = S.notes[r];
        if (rn.type !== 'roll' || rn.judged || ((rn.kat ? 1 : 0) !== color)) continue;
        if (rn.time > t + 0.4) break;
        if (t >= rn.time - 0.08 && t <= rn.endTime) {
          var gap = Math.abs(t - rn.time);
          if (gap < rollGap) { rollGap = gap; targetRoll = rn; }
        }
      }
      if (targetRoll && ((targetRoll.kat ? 1 : 0) === color)) rollHit(targetRoll, t, true);

      var best = null, bd = 1e9;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged || n.type !== 'hit') continue;
        if (n.time < t - 0.7) continue;
        if (n.time > t + 0.7) break;
        if ((n.kat ? 1 : 0) !== color) continue;
        var d = Math.abs(t - n.time);
        if (d < bd) { bd = d; best = n; }
      }
      if (!best) return;
      var diffMs = (t - best.time) * 1000;
      var res = M.tierUp(U.judge(diffMs));
      if (res === 'MISS') return;
      if (best.big) {
        /* 官方 TaikoHitObject.SECOND_HIT_WINDOW_MS = 30：第二击须落在第一击 ±30ms 内，
           且第一击那个键此时仍按着（两指同时 / 键位按住）。触屏（fromPad）不要求按住，
           否则手机上没法打大音符。单击只暂存，不误算成绩。 */
        var side = (lane >= 2) ? 1 : 0;
        if (best.bigFirst == null) { best.bigFirst = { side: side, lane: lane, time: t, diff: diffMs }; return; }
        var tooLate = Math.abs(t - best.bigFirst.time) > 0.030;
        var firstHeld = !!fromPad || !!S.held[best.bigFirst.lane];
        if (best.bigFirst.side === side || tooLate || !firstHeld) {
          best.bigFirst = { side: side, lane: lane, time: t, diff: diffMs }; return;
        }
        diffMs = (best.bigFirst.diff + diffMs) / 2;
        res = M.tierUp(U.judge(diffMs));
        if (res === 'MISS') return;
      }
      best.judged = true;
      var p = M.hitPoint(best);
      OSU.addHit(res, p.x, p.y);
      OSU.recordHit(diffMs);
      M.flash(best.kat);
      if (best.kat) OSU.audio.kat(); else OSU.audio.don();
    },

    release: function () {},

    autoPlay: function (t) {
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged) continue;
        if (n.type === 'hit' && t >= n.time) {
          n.judged = true;
          M.flash(n.kat);
          OSU.addHit('PERFECT', M.hitPoint(n).x, M.hitPoint(n).y);
        } else if (n.type === 'roll') {
          if (t >= n.time && t <= n.endTime) rollHit(n, t, false);
          else if (t > n.endTime) {
            n.judged = true;
            OSU.addHit('PERFECT', M.hitPoint(n).x, M.hitPoint(n).y);
          }
        }
      }
    },

    update: function (t) {
      var mw = U.win('MISS') / 1000;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.time > t + 1.6) break;
        if (n.judged) continue;
        var p = M.hitPoint(n);
        if (n.type === 'hit') {
          if (t > n.time + mw) { n.judged = true; OSU.addMiss(p.x, p.y); }
        } else {
          if (!n.started && t >= n.time) { n.started = true; }
          /* 长条进行中：对应颜色的键按住就持续出货（osu 里按住 / 连打都可） */
          if (t >= n.time && t <= n.endTime) {
            var held = S.held[n.kat ? 1 : 0] || S.held[0] || S.held[1];
            if (held) rollHit(n, t, false);
          }
          if (t > n.endTime + mw) {
            n.judged = true;
            n.fadeOut = t;
            var need = Math.max(2, Math.round((n.endTime - n.time) * 6));
            if (!n.hits) OSU.addMiss(p.x, p.y, true);
            else if (n.hits >= need) OSU.addHit('PERFECT', p.x, p.y);
            else OSU.addHit('GOOD', p.x, p.y);
          }
        }
      }
    },

    /* 长条的圆角胶囊路径（左右都为半圆封口） */
    rollPath: function (ctx, x, y, w, h, strokeOnly) {
      var rr = h / 2;
      if (w < h) w = h;
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(x, y, w, h, rr); return; }
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.arc(x + w - rr, y + rr, rr, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x + rr, y + h);
      ctx.arc(x + rr, y + rr, rr, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
    },

    hitPoint: function (n) {
      var l = M.lastLayout || { w: M.canvas.w, h: M.canvas.h };
      /* osu!taiko 是单行轨道：don / kat 都在同一条线上，只有颜色和内圈不同 */
      return { x: l.w * 0.17, y: l.h * 0.52 };
    },

    /* 左下角吉祥物 pippidon：原版 taiko 的皮肤件，idle / kiai / clear / fail 四套帧 */
    drawPippi: function (ctx, t, l) {
      var P = OSU.skinpack;
      if (!P || !P.img) return;
      var key = '', fps = 8;
      var done = S.lastEnd != null && (S.songTime || 0) > S.lastEnd;
      if (S.failed) { key = 'pippidonFail'; fps = 6; }
      else if (done) { key = 'pippidonClear'; fps = 10; }
      else {
        var kiai = false, ks = S.kiai || [];
        for (var i = 0; i < ks.length; i++) { if (ks[i].time <= (S.songTime || 0)) kiai = !!ks[i].kiai; else break; }
        key = kiai ? 'pippidonKiai' : 'pippidonIdle';
        fps = kiai ? 10 : 8;
      }
      if (!P.img(key)) return;
      var n = P.frameCount(key) || 1;
      var idx = Math.floor((t || 0) * fps) % n;
      var im = P.frame(key, idx) || P.img(key);
      if (!im) return;
      var hh = Math.max(54, Math.min(l.h * 0.15, 132));
      var ww = hh * (im.width / Math.max(1, im.height));
      /* 左下角是 combo + 血条，原版那个角本站已经占满，吉祥物挪到血条右边那段空位 */
      var x = Math.round(l.w * 0.245), y = Math.round(l.h - hh - Math.max(6, l.h * 0.012));
      /* fail 帧原版是压扁在地上、带一点抖动 */
      if (key === 'pippidonFail') { hh *= 0.82; ww *= 0.82; y = Math.round(l.h - hh - 4); }
      ctx.globalAlpha = .9;
      ctx.drawImage(im, x, y, ww, hh);
      ctx.globalAlpha = 1;
    },

    draw: function (ctx, t, l) {
      M.lastLayout = l;
      var pal = OSU.pal();
      var jx = l.w * 0.17;
      var yLine = l.h * 0.52;

      var pps = (l.w - jx) / APPROACH;
      /* 判定圈/音符半径：比之前小一档，轨道带上下更紧凑（接近 osu!taiko 那条窄带的比例） */
      var r = Math.min(l.h * 0.055, 32);
      var bandH = r * 2.9;

      /* 判定圈（don 红 / kat 蓝，命中后向外扩散一圈） */
      /* 轨道带：osu!taiko 的游玩区就是一条横贯全宽的窄深带，音符只在带子里走 */
      ctx.fillStyle = pal.light ? 'rgba(46,34,24,.82)' : 'rgba(8,6,16,.82)';
      ctx.fillRect(0, yLine - bandH / 2, l.w, bandH);
      ctx.strokeStyle = pal.light ? 'rgba(0,0,0,.35)' : U.rgba(pal.primary, .35);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, yLine - bandH / 2); ctx.lineTo(l.w, yLine - bandH / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, yLine + bandH / 2); ctx.lineTo(l.w, yLine + bandH / 2); ctx.stroke();

      /* 皮肤轨道：taiko-bar-left 是判定圈那块底板，taiko-bar-right 是往右铺的条 */
      var TKP = OSU.skinpack;
      if (TKP && TKP.img('taikoBarRight')) {
        var brIm = TKP.img('taikoBarRight');
        var brH = Math.min(r * 1.55, l.h * 0.5);
        var brW = brH * (brIm.width / Math.max(1, brIm.height));
        var bx = jx + r * 0.6;
        while (bx < l.w) {
          var seg = Math.min(brW, l.w - bx);
          TKP.draw(ctx, 'taikoBarRight', bx, yLine - brH / 2, seg, brH, 1);
          bx += brW;
        }
      }
      if (TKP && TKP.img('taikoBarLeft')) {
        var blIm = TKP.img('taikoBarLeft');
        var blH = r * 3.1;
        var blW = blH * (blIm.width / Math.max(1, blIm.height));
        TKP.draw(ctx, 'taikoBarLeft', jx - blW / 2, yLine - blH / 2, blW, blH, 1);
      }

      /* kiai：原版轨道右段会亮成红光（taiko-bar-right-glow 就是那条发光条），跟着音乐脉动 */
      var kiaiNow = false;
      for (var ki = 0; ki < (S.kiai || []).length; ki++) {
        if (S.kiai[ki].time <= (t || 0)) kiaiNow = !!S.kiai[ki].kiai; else break;
      }
      if (kiaiNow && TKP && TKP.img('taikoBarRightGlow')) {
        var glIm = TKP.img('taikoBarRightGlow');
        var glH = Math.min(r * 2.2, l.h * 0.5);
        var glW = glH * (glIm.width / Math.max(1, glIm.height));
        var ga = 0.22 + 0.12 * Math.sin((t || 0) * 9);
        var gx = jx + r * 0.6;
        ctx.globalCompositeOperation = 'lighter';
        while (gx < l.w) {
          var gseg = Math.min(glW, l.w - gx);
          TKP.draw(ctx, 'taikoBarRightGlow', gx, yLine - glH / 2, gseg, glH, ga);
          gx += glW;
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      /* 小节线：按 timing point 的 beatLength 每 4 拍一根（taiko-barline 是根细竖条，撑满轨道带） */
      if (TKP && TKP.img('taikoBarline')) {
        var tps = (S.chart && S.chart.timingPoints) || [];
        var curBeat = 500, curStart = 0, ti2;
        for (ti2 = 0; ti2 < tps.length; ti2++) {
          if (tps[ti2].time <= (t || 0) * 1000 && tps[ti2].uninherited) { curBeat = tps[ti2].beatLength; curStart = tps[ti2].time; }
        }
        if (!curStart && tps.length && tps[0].uninherited) curStart = tps[0].time;
        if (curBeat > 40) {
          var barMs = curBeat * 4;
          var span = APPROACH * 1000;   /* 屏幕上能看到的时长窗口 */
          var nowMs = (t || 0) * 1000;
          var k0 = Math.ceil((nowMs - curStart) / barMs);
          var blineH = bandH * 0.94;
          for (var bi2 = k0; bi2 <= k0 + span / barMs + 1; bi2++) {
            var bms = curStart + bi2 * barMs;
            var bxp = jx + (bms / 1000 - (t || 0)) * pps;
            if (bxp < jx - 4 || bxp > l.w + 4) continue;
            var blIm2 = TKP.img('taikoBarline');
            var bw2 = Math.max(1, blineH * (blIm2.width / Math.max(1, blIm2.height)));
            ctx.globalAlpha = 0.55;
            TKP.draw(ctx, 'taikoBarline', bxp - bw2 / 2, yLine - blineH / 2, bw2, blineH, 1);
            ctx.globalAlpha = 1;
          }
        }
      }

      /* 吉祥物跟在轨道带后面画，音符压在上面 */
      M.drawPippi(ctx, t, l);

      var now = performance.now();
      /* 判定圈：单圈，最近一次命中是 don 就红、kat 就蓝 */
      var lastDon = M.flashDon || 0, lastKat = M.flashKat || 0;
      var ringCol = lastKat > lastDon ? '#44aaff' : '#ff5566';
      var ringFlash = Math.max(lastDon, lastKat);
      ctx.beginPath(); ctx.arc(jx, yLine, r, 0, 6.283);
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 4.5; ctx.stroke();  /* 白圈打底，几乎就是 osu!taiko 皮肤的判定圈 */
      ctx.beginPath(); ctx.arc(jx, yLine, r, 0, 6.283);
      ctx.strokeStyle = U.rgba(ringCol, .95); ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(jx, yLine, r * .74, 0, 6.283);
      ctx.fillStyle = U.rgba(ringCol, .14); ctx.fill();
      var age = (now - ringFlash) / 420;
      if (age >= 0 && age < 1) {
        ctx.globalAlpha = 1 - age;
        ctx.beginPath(); ctx.arc(jx, yLine, r * (1 + age * 0.9), 0, 6.283);
        ctx.strokeStyle = U.rgba(ringCol, .8); ctx.lineWidth = 3; ctx.stroke();
        ctx.globalAlpha = 1;
      }

      /* combo 数字由底部 HUD 统一显示 */

      /* 轨道参考线（单行） */
      ctx.strokeStyle = U.rgba(pal.primary, .28);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(jx + r, yLine); ctx.lineTo(l.w, yLine); ctx.stroke();

      /* 音符 */
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.time - t > 2.6) break;
        if (n.judged) continue;
        var yy = yLine;
        var x = jx + (n.time - t) * pps;
        if (n.type === 'roll') {
          /* drumroll：粗胶囊 + 两端圆头，整条连续不断，越过判定圈的部分自然被吃掉 */
          var xHead = jx + (n.time - t) * pps;
          var xEnd = jx + (n.endTime - t) * pps;
          var rightCap = l.w + 70;
          if (xEnd < jx - 6 || xHead > rightCap) continue;
          if (n.judged && n.fadeOut != null && t - n.fadeOut > 0.45) continue;

          var rollH = r * 1.18;
          var left = Math.max(jx - rollH / 2, Math.min(xHead, rightCap));
          var right = Math.min(rightCap, Math.max(xEnd, jx + 2));
          if (right < left) right = left;
          var fade = (n.judged && n.fadeOut != null) ? Math.max(0, 1 - (t - n.fadeOut) / 0.45) : 1;
          var col = n.kat ? '#66ccff' : '#ffcc22';

          ctx.globalAlpha = fade;
          var rollMid = TKP && TKP.img('taikoRollMid'), rollEnd = TKP && TKP.img('taikoRollEnd');
          if (rollMid) {
            var rmH = rollH * 1.06, rmW = rmH * (rollMid.width / Math.max(1, rollMid.height));
            var rx = left;
            while (rx < right - 1) {
              var rseg = Math.min(rmW, right - rx);
              TKP.draw(ctx, 'taikoRollMid', rx, yy - rmH / 2, rseg, rmH, .92);
              rx += rmW;
            }
            if (rollEnd && right < rightCap) {
              var reH = rmH * 1.1, reW = reH * (rollEnd.width / Math.max(1, rollEnd.height));
              TKP.draw(ctx, 'taikoRollEnd', right - reW * 0.5, yy - reH / 2, reW, reH, 1);
            }
            /* 连打计数仍然画在最上面 */
            if (n.hits) {
              ctx.fillStyle = '#fff';
              ctx.font = '700 12px "Share Tech Mono", monospace';
              ctx.fillText(String(n.hits), jx + 6, yy - rollH / 2 - 6);
            }
            ctx.globalAlpha = 1;
            continue;
          }
          /* 未打部分 */
          ctx.fillStyle = U.rgba(col, .26);
          M.rollPath(ctx, left, yy - rollH / 2, right - left, rollH);
          ctx.fill();
          /* 已完成部分（按住 / 连打推进） */
          var prog = Math.min(1, Math.max(0, (t - n.time) / Math.max(0.001, n.endTime - n.time)));
          var fillW = (right - left) * prog;
          if (fillW > 0.5) {
            ctx.fillStyle = U.rgba(col, .82);
            M.rollPath(ctx, left, yy - rollH / 2, fillW, rollH);
            ctx.fill();
          }
          /* 描边 + 右端封口圆（左端由判定圈遮住） */
          ctx.strokeStyle = 'rgba(255,255,255,.55)';
          ctx.lineWidth = 2;
          M.rollPath(ctx, left, yy - rollH / 2, Math.max(2, right - left), rollH);
          ctx.stroke();
          if (right < rightCap) {
            ctx.beginPath();
            ctx.arc(right - rollH / 2, yy, rollH / 2, 0, 6.283);
            ctx.strokeStyle = 'rgba(255,255,255,.55)';
            ctx.stroke();
          }
          /* 点阵（osu 的 drumroll 内点） */
          ctx.fillStyle = 'rgba(255,255,255,.45)';
          var dotStep = Math.max(13, r * 0.55);
          for (var dx = left + rollH / 2; dx < right - rollH / 2; dx += dotStep) {
            ctx.beginPath(); ctx.arc(dx, yy, 2, 0, 6.283); ctx.fill();
          }
          if (n.hits) {
            ctx.fillStyle = '#fff';
            ctx.font = '700 12px "Share Tech Mono", monospace';
            ctx.fillText(String(n.hits), jx + 6, yy - rollH / 2 - 6);
          }
          ctx.globalAlpha = 1;
          continue;
        }
        if (x < -r || x > l.w + r) continue;
        var rad = r * 0.92 * (n.big ? 1.18 : 1);
        var SKP = OSU.skinpack;
        /* 大音符在 osu! 里是另一套图（taikobigcircle / taikobigcircleoverlay），
           没有才靠把普通图放大，别拿小图硬撑 */
        var bigSet = !!(n.big && SKP && SKP.img('taikobigcircle'));
        var circK = bigSet ? 'taikobigcircle' : 'taikohitcircle';
        var ovlK = (bigSet && SKP.img('taikobigcircleoverlay')) ? 'taikobigcircleoverlay' : 'taikohitcircleoverlay';
        if (SKP && SKP.img(circK)) {
          /* 原版 taiko 皮：don 红 / kat 蓝染在 taikohitcircle 上，再叠 overlay */
          var tcol = n.kat ? U.rgba('#3fb6f2', 1) : U.rgba('#f25361', 1);
          var timg = SKP.tinted(circK, tcol, Math.round(rad * 2), Math.round(rad * 2));
          if (timg) ctx.drawImage(timg, x - rad, yy - rad, rad * 2, rad * 2);
          else SKP.draw(ctx, circK, x - rad, yy - rad, rad * 2, rad * 2, 1);
          SKP.draw(ctx, ovlK, x - rad, yy - rad, rad * 2, rad * 2, 1);
          /* 大音符命中：皮肤那张 taiko-flower-group 在落点炸开（原版大音符才有的花） */
          if (n.big && n.judged && n.fadeOut != null && SKP.img('taikoFlower')) {
            var fa2 = (t - n.fadeOut) / 0.4;
            if (fa2 >= 0 && fa2 < 1) {
              var fh2 = rad * (3.4 + 5.2 * fa2);
              var fw2 = fh2 * (SKP.img('taikoFlower').width / Math.max(1, SKP.img('taikoFlower').height));
              ctx.globalAlpha = Math.max(0, 0.95 * (1 - fa2));
              SKP.draw(ctx, 'taikoFlower', x - fw2 / 2, yy - fh2 / 2, fw2, fh2, 1);
              ctx.globalAlpha = 1;
            }
          }
          /* 命中瞬间把 overlay 放大淡出一下（原版打击的高光爆开） */
          if (n.judged && n.fadeOut != null) {
            var pa = (t - n.fadeOut) / 0.12;
            if (pa >= 0 && pa < 1 && SKP.img(ovlK)) {
              var pr0 = rad * (1 + 1.5 * pa);
              SKP.draw(ctx, ovlK, x - pr0, yy - pr0, pr0 * 2, pr0 * 2, 1 - pa);
            }
          }
        } else {
          ctx.beginPath();
          ctx.arc(x, yy, rad, 0, 6.283);
          ctx.fillStyle = n.kat ? '#3fb6f2' : '#f25361';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.9)';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          if (n.kat) {  /* kat：内侧白圈 */
            ctx.beginPath(); ctx.arc(x, yy, rad * 0.5, 0, 6.283);
            ctx.strokeStyle = 'rgba(255,255,255,.62)'; ctx.lineWidth = 2; ctx.stroke();
          } else {      /* don：内侧小实心圆（osu 原版 hitcircle 的同心圆感） */
            ctx.beginPath(); ctx.arc(x, yy, rad * 0.42, 0, 6.283);
            ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.fill();
          }
        }
      }

      /* 敲击那一瞬间：taiko-glow 打底 + drum-outer / drum-inner 两片鼓（原版击中就是这套） */
      var SKD = OSU.skinpack;
      var fxq = OSU.fxPopups && OSU.fxPopups();
      var lp = fxq && fxq[fxq.length - 1];
      if (SKD && lp && lp.x != null && isFinite(lp.x)) {
        var hAge = (performance.now() - lp.t) / 1000;
        if (hAge >= 0 && hAge < 0.18) {
          var hx = Math.max(jx, Math.min(l.w, lp.x));
          var k = 1 - hAge / 0.18;
          if (SKD.img('taikoGlow')) {
            var gw = r * 5.2 * (0.85 + 0.3 * (1 - k));
            ctx.globalAlpha = 0.35 * k;
            ctx.globalCompositeOperation = 'lighter';
            SKD.draw(ctx, 'taikoGlow', hx - gw / 2, yLine - gw / 2, gw, gw, 1);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
          }
          var oIm = SKD.img('taikoDrumOuter'), iIm = SKD.img('taikoDrumInner');
          if (oIm) {
            var oh = r * 3.0 * (1 + 0.10 * (1 - k));
            var ow = oh * (oIm.width / Math.max(1, oIm.height));
            ctx.globalAlpha = 0.9 * k;
            SKD.draw(ctx, 'taikoDrumOuter', hx - ow / 2, yLine - oh / 2, ow, oh, 1);
          }
          if (iIm) {
            var ih = r * 2.1 * (1 + 0.14 * (1 - k));
            var iw = ih * (iIm.width / Math.max(1, iIm.height));
            ctx.globalAlpha = 0.95 * k;
            SKD.draw(ctx, 'taikoDrumInner', hx - iw / 2, yLine - ih / 2, iw, ih, 1);
          }
          ctx.globalAlpha = 1;
        }
      }
      /* 键位提示改到下方 pads，画布内不再重复 */
    }
  };
})();
