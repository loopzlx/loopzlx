/* osu-boot.js —— 输入、指针、初始化，对外暴露 window.OsuApp */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  /* ---------------- 统一输入 ---------------- */
  var I = OSU.input = {};

  function canPlay() { return S.running && !S.paused && !S.replay; }   /* 回放中不接管输入，否则按键会和录制事件叠加判定 */

  /* Auto（AT）mod：判定由 autoPlay 全自动驱动，此时彻底忽略真人按键 / 触屏 / 指针，
     否则误触会在已有 PERFECT 的谱面上打出 GOOD/MEH/MISS，把 100% 拉下来。 */
  function isAuto() { return !!S.mods.AT; }

  function tAt(perfTs) {
    return (OSU.game && OSU.game.timeAtPerf) ? OSU.game.timeAtPerf(perfTs) : S.songTime;
  }

  /* 左右手镜像：视觉顺序翻过来 + 输入索引跟着翻，键盘与触屏才一致 */
  function mlane(lane) {
    if (!OSU.settings || !OSU.settings.on('mirror')) return lane;
    var impl = OSU.modes[S.mode];
    var n = (impl && impl.cols) ? impl.cols : (S.mode === 'taiko' ? 4 : (S.mode === 'catch' ? 2 : 1));
    if (n < 2) return lane;
    return n - 1 - lane;
  }

  I.press = function (lane, fromPad, perfTs) {
    if (!canPlay() || isAuto()) return;
    lane = mlane(lane);
    var impl = OSU.modes[S.mode];
    if (!impl) return;
    S.held[lane] = true;
    /* 用事件真实时间戳换算歌曲时间，不再用上一帧的缓存值；fromPad=触屏/屏幕按键（taiko 大音符靠它放宽按住要求） */
    impl.press(lane, tAt(perfTs), !!fromPad);
  };

  I.release = function (lane, perfTs) {
    lane = mlane(lane);
    S.held[lane] = false;
    if (!S.running || isAuto()) return;
    var impl = OSU.modes[S.mode];
    if (impl && impl.release) impl.release(lane, tAt(perfTs));
  };

  I.pointer = function (x, y) {
    /* Auto 下光标 / 接盘位置由 autoPlay 接管，真人指针不再覆盖，避免接住位置偏移 */
    if (isAuto()) return;
    S.cursor.x = x; S.cursor.y = y;
    if (S.mode === 'catch') {
      var l = OSU.game.view;
      S.plateX = l ? U.clamp(x / l.w, 0.02, 0.98) : 0.5;
    }
  };

  I.tap = function () {
    if (!canPlay() || isAuto()) return;
    var impl = OSU.modes[S.mode];
    if (impl && impl.press) impl.press(0, S.songTime);
  };

  /* ---------------- 键位映射 ---------------- */
  var KB = {
    mania: null,        // 用 S.keys（可自定义）
    taiko: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyF', 'KeyJ', 'ArrowLeft', 'ArrowRight'],
    catch: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'],
    std: ['KeyZ', 'KeyX', 'Space', 'KeyF', 'KeyJ']
  };

  function userKeys() {
    return (OSU.settings && OSU.settings.keys) ? OSU.settings.keys() : null;
  }

  function laneOf(code) {
    if (S.view !== 'play') return -1;
    if (S.mode === 'mania') {
      for (var i = 0; i < S.keys.length; i++) if (S.keys[i] === code) return i;
      return -1;
    }
    if (S.mode === 'catch') {
      if (code === 'ArrowLeft' || code === 'KeyA') return 0;
      if (code === 'ArrowRight' || code === 'KeyD') return 1;
      return -1;
    }
    var uk = userKeys();
    if (S.mode === 'std') {
      if (KB.std.indexOf(code) >= 0) return 0;
      if (uk && uk.std && uk.std.indexOf(code) >= 0) return 0;
      return -1;
    }
    if (S.mode === 'taiko') {
      /* 四侧输入：Z/C=左/右 DON，X/V=左/右 KAT；旧的两键自定义仍兼容。 */
      if (uk && uk.taiko) { for (var ti = 0; ti < uk.taiko.length; ti++) if (uk.taiko[ti] === code) return ti; }
      if (code === 'KeyZ' || code === 'KeyF' || code === 'ArrowLeft' || code === 'Space') return 0;
      if (code === 'KeyX' || code === 'KeyJ' || code === 'ArrowRight' || code === 'KeyD') return 1;
      if (code === 'KeyC') return 2;
      if (code === 'KeyV') return 3;
      return -1;
    }
    return -1;
  }

  function bindKeys() {
    window.addEventListener('keydown', function (e) {
      if (!OSU.isOpen || !OSU.isOpen()) return;
      /* 设置页抓键 */
      if (S.view === 'settings') {
        if (OSU.ui.onKeyCapture && OSU.ui.onKeyCapture(e)) { e.preventDefault(); }
        if (e.code === 'Escape') { OSU.ui.showView('menu'); }
        return;
      }
      if (e.code === 'Escape') {
        if (S.view === 'play') { e.preventDefault(); OSU.game.pause(); return; }
        if (S.view === 'settings') { OSU.ui.showView('menu'); return; }
        if (S.view === 'download') { OSU.ui.showView('menu'); return; }
        return;
      }
      if (e.code === 'Space' && S.view === 'calib') { OSU.ui.calibTap(); return; }
      if (e.code === 'Space' && S.view === 'play' && OSU.game.canSkipIntro && OSU.game.canSkipIntro()) {
        e.preventDefault(); OSU.game.skipIntro(); return;
      }
      var lane = laneOf(e.code);
      if (lane < 0) return;
      e.preventDefault();
      if (e.repeat) return;
      I.press(lane, false, e.timeStamp);
    });

    window.addEventListener('keyup', function (e) {
      if (!OSU.isOpen || !OSU.isOpen()) return;
      var lane = laneOf(e.code);
      if (lane < 0) return;
      e.preventDefault();
      I.release(lane, e.timeStamp);
    });

    window.addEventListener('blur', function () {
      for (var i = 0; i < 9; i++) { if (S.held[i]) I.release(i); }
    });
  }

  /* std：触点是否落在「现在还能判定的圈」上（官方 OsuTouchInputMapper 的直接触点判定） */
  function isDirectTouch(x, y) {
    if (S.mode !== 'std' || !S.notes || !S.notes.length) return false;
    var M = OSU.modes.std;
    if (!M || !M.radius) return false;
    var rad = M.radius() * 1.1;
    var t = S.songTime, meh = U.win('MEH') / 1000;
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.judged || n.type === 'spinner') continue;
      if (n.time > t + meh * 0.5 || n.time < t - meh) { if (n.time > t + meh * 0.5) break; else continue; }
      var nx = M.mx(n.x), ny = M.my(n.y);
      var dx = x - nx, dy = y - ny;
      if (dx * dx + dy * dy <= rad * rad) return true;
    }
    return false;
  }

  function applyTouch(evs, perfTs) {
    if (!evs || !evs.length) return;
    for (var i = 0; i < evs.length; i++) {
      var v = evs[i];
      if (v.k === 'move') {
        I.pointer(v.x, v.y);
      } else if (v.k === 'down') {
        S.cursor.down = true;
        I.press(v.lane, true, perfTs);
      } else if (v.k === 'up') {
        I.release(v.lane, perfTs);
        if (!OSU.touch || !OSU.touch.map || !OSU.touch.map.touches || !OSU.touch.map.touches.length) S.cursor.down = false;
      }
    }
  }

  function bindCanvas() {
    var cv = document.getElementById('osu-cv');
    if (!cv) return;

    function pos(e) { return OSU.game.toCanvas(e); }

    function geo(p) {
      var l = OSU.game.view || { w: cv.width || cv.clientWidth, h: cv.height || cv.clientHeight };
      var impl = OSU.modes[S.mode];
      return {
        mode: S.mode, w: l.w, h: l.h,
        cols: (impl && impl.cols) ? impl.cols : 4,
        direct: isDirectTouch,
        x: p ? p.x : 0, y: p ? p.y : 0
      };
    }

    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var p = pos(e);
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      /* catch：盘子直接跟手，不需要按下 */
      if (S.mode === 'catch') { I.pointer(p.x, p.y); S.cursor.down = true; return; }
      applyTouch(OSU.touch.down(e.pointerId, p.x, p.y, geo(p)), e.timeStamp);
    });

    cv.addEventListener('pointermove', function (e) {
      var p = pos(e);
      if (S.mode === 'catch') { I.pointer(p.x, p.y); return; }
      var evs = OSU.touch.move(e.pointerId, p.x, p.y, geo(p));
      if (!evs || !evs.length) {
        /* 鼠标/没有跟踪的指针：光标照常跟随（std 靠它瞄准） */
        if (e.pointerType === 'mouse') I.pointer(p.x, p.y);
        return;
      }
      applyTouch(evs, e.timeStamp);
    });

    function endPointer(e) {
      try { cv.releasePointerCapture(e.pointerId); } catch (err) {}
      if (S.mode === 'catch') { S.cursor.down = false; return; }
      applyTouch(OSU.touch.up(e.pointerId), e.timeStamp);
    }
    cv.addEventListener('pointerup', endPointer);
    cv.addEventListener('pointercancel', endPointer);

    /* 失焦 / 切后台：把所有手指松开，避免卡键 */
    function dropAll() { applyTouch(OSU.touch.releaseAll()); S.cursor.down = false; }
    window.addEventListener('blur', dropAll);
    document.addEventListener('visibilitychange', function () { if (document.hidden) dropAll(); });
    OSU.dropTouches = dropAll;
  }

  /* ---------------- 初始化 ---------------- */
  OSU.isOpen = function () { return !!(window.OsuWarp && window.OsuWarp.isOpen()); };

  OSU.boot = function () {
    OSU.game.attach();
    OSU.ui.init();
    if (OSU.applySkin) OSU.applySkin();
    bindKeys();
    bindCanvas();
    if (OSU.i18n) OSU.i18n.load();
    var langSw = document.getElementById('osu-lang-switch');
    if (langSw) langSw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-olang]');
      if (b && OSU.i18n) OSU.i18n.set(b.getAttribute('data-olang'));
    });
    OSU.log('BOOT // powered by anonymous LZ kernel');
    OSU.log('ENGINE // modes: std / taiko / catch / mania');
  };

  /* loader 通过这些接口控制打开 / 关闭 / 重开 */
  window.OsuApp = {
    boot: OSU.boot,
    onOpen: function () {
      S.view = 'menu';
      if (OSU.i18n && OSU.i18n.apply) OSU.i18n.apply();
      if (OSU.settings && OSU.settings.apply) OSU.settings.apply();
      OSU.game.resize();
      setTimeout(function () { OSU.game.resize(); OSU.ui.renderMenu(); }, 60);
      /* 每次打开都再看一眼有没有谱面深链（首屏载入时曲库可能还没读完） */
      setTimeout(function () { try { if (OSU.ui && OSU.ui.applyDeepLink) OSU.ui.applyDeepLink(); } catch (e) {} }, 120);
      OSU.audio.init();
    },
    onClose: function () {
      if (S.running) OSU.game.quit();
      OSU.audio.stopBuffer();
      OSU.audio.suspend();
    },
    startDemo: function (mode) { OSU.game.start(OSU.bm.demoChart(mode || 'mania'), mode || 'mania'); }
  };

})();
