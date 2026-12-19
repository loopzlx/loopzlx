/* osu-mode-catch.js —— 接水果模式 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  var APPROACH = 1.05;
  var PLATE_W = 0.13;      // 相对画宽
  var TRAVEL = 0.86;       // 判定线位置（相对高）

  var kbLeft = false, kbRight = false;
  var dashActive = false, dashDir = 0;
  var BASE_SPEED = 1.55, HYPERDASH_SPEED = 2.65, HYPERDASH_DISTANCE = 0.34;

  var M = OSU.modes.catch = {
    id: 'catch',
    canvas: { w: 860, h: 520 },
    keys: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'],
    labels: ['←', '→'],

    build: function (chart) {
      S.keys = M.keys; S.labels = M.labels; S.held = [false, false];
      S.plateX = 0.5;
      var out = [], ci = 0;
      for (var i = 0; i < chart.objects.length; i++) {
        var o = chart.objects[i];
        var nx = (o.x == null ? 256 : o.x) / 512;
        if (o.type === 'circle') {
          out.push({ time: o.time, x: U.clamp(nx, 0.02, 0.98), type: 'fruit', weight: 1, ci: ci++ });
        } else if (o.type === 'spinner') {
          /* Catch spinner = banana rain: create a timed cluster, rather than a single banana. */
          var bananaEnd = Math.max(o.time + 0.08, o.endTime || (o.time + 2));
          var bananaStep = 0.12, bananaCount = Math.max(2, Math.floor((bananaEnd - o.time) / bananaStep));
          for (var bi = 0; bi <= bananaCount; bi++) {
            var bt = Math.min(bananaEnd, o.time + bi * bananaStep);
            out.push({ time: bt, x: U.clamp(0.12 + ((bi * 0.6180339887) % 0.76), 0.04, 0.96), type: 'fruit', weight: 1, banana: true, ci: ci++ });
          }
        } else {
          var ex = (o.endX == null ? o.x : o.endX) / 512;
          var dur = Math.max(0.12, o.endTime - o.time);
          var steps = Math.max(2, Math.min(12, Math.round(dur / 0.09)));
          for (var k = 0; k <= steps; k++) {
            var f = k / steps;
            out.push({
              time: o.time + dur * f,
              x: U.clamp(U.lerp(nx, ex, f), 0.02, 0.98),
              type: k === 0 || k === steps ? 'fruit' : (k % 2 ? 'drop' : 'tiny'),
              stream: true,
              weight: k === 0 || k === steps ? 1 : (k % 2 ? 0.35 : 0.08),
              ci: k === 0 ? ci++ : (k === steps ? ci++ : -1)
            });
          }
        }
      }
      return out;
    },

    reset: function () { S.plateX = 0.5; kbLeft = kbRight = false; dashActive = false; dashDir = 0; M.missAt = 0; },

    press: function (lane) {
      if (lane === 0) kbLeft = true;
      if (lane === 1) kbRight = true;
    },
    release: function (lane) {
      if (lane === 0) kbLeft = false;
      if (lane === 1) kbRight = false;
    },

    tick: function (dt) {
      M.moveByTime(dt);
    },

    /* Deterministic time-based movement: equal elapsed time yields equal distance
       regardless of render cadence. */
    moveByTime: function (dt) {
      dt = Math.max(0, Math.min(0.25, Number(dt) || 0));
      var dir = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
      var target = M.nearestTarget(S.songTime || 0, 0.62);
      var distance = target ? Math.abs(target.x - S.plateX) : 0;
      var aligned = !!(dir && target && Math.sign(target.x - S.plateX) === dir);
      /* Integrate the Hyperdash threshold crossing inside this frame. Sampling
         only once per frame made acceleration last longer at low frame rates. */
      var dashTime = aligned && distance > HYPERDASH_DISTANCE
        ? Math.min(dt, (distance - HYPERDASH_DISTANCE) / HYPERDASH_SPEED) : 0;
      var baseTime = dt - dashTime;
      S.plateX += dir * (HYPERDASH_SPEED * dashTime + BASE_SPEED * baseTime);
      S.plateX = U.clamp(S.plateX, 0.02, 0.98);
      dashActive = !!(aligned && distance > HYPERDASH_DISTANCE && dashTime > 0);
      dashDir = dashActive ? dir : 0;
    },

    /* Hyperdash：朝近期水果方向移动且距离较远时加速；不改变自动/鼠标控制。 */
    nearestTarget: function (t, horizon) {
      var best = null, bestDt = Infinity;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged || n.type === 'drop' || n.time < t - 0.08) continue;
        var d = n.time - t;
        if (d <= horizon && d < bestDt) { best = n; bestDt = d; }
        if (d > horizon && best) break;
      }
      return best;
    },
    isHyperdash: function () { return dashActive; },

    isAuto: function () { return false; },

    autoPlay: function (t) {
      /* Auto：盘子跟随最近的音符 */
      var target = 0.5;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged) continue;
        if (n.time >= t - 0.5) { target = n.x; break; }
      }
      /* Auto：逐音符对齐落点后再判定，同帧多个水果也能全接 */
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged || t < n.time) continue;
        S.plateX = n.x;
        M.judgeOne(n);
      }
      if (S.notes.length) S.plateX = target;
    },

    /* 单音符判定（按当前接盘位置分档） */
    judgeOne: function (n) {
      n.judged = true;
      /* Catch specials: bananas award bonus only; tiny droplets are combo/accuracy-neutral. */
      if (n.banana) { if (OSU.addCatchBonus) OSU.addCatchBonus(1000, 'banana'); return; }
      var d = Math.abs(S.plateX - n.x);
      var plateHalf = PLATE_W * 0.5;
      /* Use the catcher half-width plus fruit radius for physical overlap; tiers are
         measured against the catcher center to avoid the previous oversized GOOD zone. */
      var fruitRadius = 17 / (M.lastLayout && M.lastLayout.w || M.canvas.w);
      var overlapLimit = plateHalf + fruitRadius;
      /* Droplets are score-only objects: catcher overlap collects them, misses are neutral. */
      if (n.type === 'drop' || n.type === 'tiny') {
        var specialRadius = n.type === 'tiny' ? plateHalf * 0.72 + (4 / (M.lastLayout && M.lastLayout.w || M.canvas.w)) : overlapLimit;
        if (d <= specialRadius && OSU.addCatchBonus) OSU.addCatchBonus(n.type === 'tiny' ? 10 : 10, n.type);
        return;
      }
      var p = M.hitPoint(n);
      /* 原版 osu!catch 不吃分档：接到就是 300（PERFECT），没接到就是 MISS。
         以前按接盘中心分了 PERFECT/GREAT/GOOD 三档，±3.5% 画宽才算 PERFECT，
         键盘几乎打不出来——简单难度也永远拿不到 PERFECT。 */
      if (d <= overlapLimit) { OSU.addHit('PERFECT', p.x, p.y); OSU.audio.catchFruit(d <= plateHalf ? 1 : 0); }
      else { OSU.addMiss(p.x, p.y); M.missAt = performance.now(); }
    },

    /* 逐音符判定：到点即接 */
    catchCheck: function (t) {
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged || t < n.time) continue;
        M.judgeOne(n);
      }
    },

    update: function (t) {
      if (S.mods.AT) return;
      M.catchCheck(t);
    },

    hitPoint: function (n) {
      var l = M.lastLayout || { w: M.canvas.w, h: M.canvas.h };
      return { x: n.x * l.w, y: l.h * TRAVEL };
    },

    draw: function (ctx, t, l) {
      M.lastLayout = l;
      var pal = OSU.pal();
      var jy = l.h * TRAVEL;
      var pps = (jy + 40) / APPROACH;

      /* 判定带：osu!catch 就是接盘上沿一条细亮线，不要整条厚色块 */
      var bandG = ctx.createLinearGradient(0, jy - 10, 0, jy + 2);
      bandG.addColorStop(0, U.rgba(pal.secondary, 0));
      bandG.addColorStop(1, U.rgba(pal.secondary, pal.light ? .16 : .22));
      ctx.fillStyle = bandG;
      ctx.fillRect(0, jy - 10, l.w, 12);
      ctx.strokeStyle = pal.light ? 'rgba(30,20,12,.45)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, jy); ctx.lineTo(l.w, jy); ctx.stroke();

      /* 水果（只画进入屏幕的） */
      var from = OSU.util.bisect(S.notes, t - 0.6);
      for (var i = from; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.time - t > APPROACH + 0.4) break;
        if (n.judged) continue;
        var y = jy - (n.time - t) * pps;
        if (y > l.h + 30) continue;
        var x = n.x * l.w;
        var rad = n.banana ? 9 : (n.type === 'tiny' ? 4 : (n.type === 'drop' ? 10 : 17));
        var CI = ['#ff4d6d', '#ff9f43', '#ffe14d', '#5ddc7b', '#4db8ff', '#c266ff'];
        var hue = n.banana ? '#ffd24d' : (n.type === 'tiny' ? '#e5fbff' : (n.type === 'drop' ? '#9ce8ff' : CI[(n.ci || 0) % CI.length]));
        var CP = OSU.skinpack;
        /* hyperdash 拖尾：与下一个可接水果的水平距离超过接盘宽度就必冲刺，画一段虚线 */
        if (!n.banana && n.type !== 'drop' && n.type !== 'tiny') {
          var nx2 = null;
          for (var j2 = i + 1; j2 < S.notes.length; j2++) {
            var m2 = S.notes[j2];
            if (m2.judged || m2.banana || m2.type === 'drop' || m2.type === 'tiny') continue;
            nx2 = m2; break;
          }
          if (nx2 && Math.abs(nx2.x - n.x) > 0.34) {
            var my2 = jy + 6;   /* 拖尾指向接盘要去的落点，而不是下一个水果本体 */
            var dcol = ['#ff4d6d', '#ff9f43', '#ffe14d', '#5ddc7b', '#4db8ff', '#c266ff'][(nx2.ci || 0) % 6];
            ctx.save();
            ctx.setLineDash([6, 7]);
            ctx.strokeStyle = U.rgba(dcol, pal.light ? .3 : .42);
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(nx2.x * l.w, my2); ctx.stroke();
            ctx.restore();
          }
        }
        var fruitKey = n.banana ? 'fruit-banana'
          : (n.type === 'tiny' ? 'fruit-drop'
            : ['fruit-apple', 'fruit-orange', 'fruit-grapes', 'fruit-pear'][(n.ci || 0) % 4]);
        if (CP && CP.img(fruitKey)) {
          /* 原版水果：贴图按判定半径放大，保留一点发光让暗背景能看清 */
          var fsz = rad * 3.4;
          ctx.save();
          ctx.shadowColor = hue; ctx.shadowBlur = pal.light ? 0 : 10;
          ctx.drawImage(CP.img(fruitKey), x - fsz / 2, y - fsz / 2, fsz, fsz);
          ctx.restore();
        } else {
          ctx.save();
          ctx.shadowColor = hue; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283);
          ctx.fillStyle = hue; ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = pal.light ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.75)';
          ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(x - rad * .3, y - rad * .32, rad * .28, 0, 6.283);
          ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
          ctx.restore();
        }
      }

      /* 接盘 */
      var pw = l.w * PLATE_W;
      var px = S.plateX * l.w;
      var py = jy + 24;   /* 接盘上沿贴在判定带上，水果落到带子正好进碗 */
      ctx.save();
      var missAge = (performance.now() - (M.missAt || 0)) / 380;
      var hot = missAge >= 0 && missAge < 1;
      ctx.shadowColor = hot ? '#ff3355' : (dashActive ? '#ffffff' : pal.primary);
      ctx.shadowBlur = dashActive ? 26 : 18;
      if (dashActive) {
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px - dashDir * pw * .65, py - 8); ctx.lineTo(px - dashDir * pw * 1.25, py - 8); ctx.stroke();
      }
      var CAP = OSU.skinpack;
      var cimg = CAP && (hot && CAP.img('catcherFail') ? CAP.img('catcherFail')
        : (dashActive && CAP.img('catcherKiai') ? CAP.img('catcherKiai') : CAP.img('catcher')));
      if (cimg && cimg.width) {
        ctx.restore();
        /* 原版接盘：按碗宽等比放大，底边贴着判定带 */
        var ratio = cimg.width / Math.max(1, cimg.height);
        var chh = Math.min(l.h * 0.18, 62);
        var cw = Math.min(pw * 1.8, chh * ratio);
        ctx.drawImage(cimg, px - cw / 2, py + 18 - chh, cw, chh);
      } else {
        var pg = ctx.createLinearGradient(0, py - 14, 0, py + 8);
        pg.addColorStop(0, hot ? 'rgba(255,90,110,.95)' : U.rgba(pal.secondary, .95));
        pg.addColorStop(1, hot ? 'rgba(240,40,70,.95)' : U.rgba(pal.primary, .95));
        ctx.fillStyle = pg;
        ctx.beginPath();
        M.platePath(ctx, px, py, pw);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); M.platePath(ctx, px, py, pw); ctx.stroke();
      }

      /* combo 数字（设置里的「连击数字跟随光标」对 catch 也生效） */
      if (S.combo >= 2 && (!OSU.settings || OSU.settings.on('comboNum'))) {
        ctx.textAlign = 'center';
        ctx.font = '700 20px "Share Tech Mono", monospace';
        ctx.fillStyle = U.rgba(pal.text, pal.light ? .7 : .55);
        ctx.fillText(S.combo + 'x', px, py - 32);
      }

      ctx.textAlign = 'center';
      ctx.font = '600 12px "Share Tech Mono", monospace';
      ctx.fillStyle = U.rgba(pal.text, .4);
      ctx.fillText(dashActive ? 'HYPERDASH  ×1.7' : '← → ARROWS  /  MOUSE', l.w / 2, l.h - 6);
      ctx.textAlign = 'left';
    },

    /* 接盘：碗形（上沿平、底部收成弧，接近 osu 的 catcher） */
    platePath: function (ctx, px, py, pw) {
      var hw = pw / 2, top = py - 14;
      ctx.moveTo(px - hw, top);
      ctx.lineTo(px + hw, top);
      ctx.quadraticCurveTo(px + hw * 0.88, py + 12, px, py + 18);
      ctx.quadraticCurveTo(px - hw * 0.88, py + 12, px - hw, top);
      ctx.closePath();
    }
  };
})();
