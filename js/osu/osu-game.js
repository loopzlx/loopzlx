/* osu-game.js —— 主循环 / 开始 / 暂停 / 结算 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;

  var cv = null, ctx = null, dpr = 1, attaching = false;
  var wrapEl = null, hudEl = null, hud = {};
  var bgCanvas = null, bgKey = '';
  var fpsEl = null, fpsFrames = 0, fpsT0 = 0;
  var fpsValEl = null, fpsMsEl = null, fpsGraph = null, fpsGctx = null;
  var fpsTimes = [], fpsLastRenderAt = 0, fpsPrevAt = 0;

  /* 不要用 {} 覆盖：别的模块（osu-replay 等）可能先跑并挂了自己的引用，
     覆盖会把它们的对象变成孤儿，也让两个 OSU.game 各持一份 ctx */
  var G = OSU.game = OSU.game || {};

  G.attach = function () {
    /* attach 内部会调 resize，resize 发现没有 ctx 又会回调 attach：
       没有这个闸就是无限递归（getContext 真失败的时候直接炸栈） */
    if (attaching) return;
    attaching = true;
    try { attachNow(); } finally { attaching = false; }
  };

  function attachNow() {
    cv = document.getElementById('osu-cv');
    wrapEl = document.getElementById('osu-board-wrap');
    hudEl = document.getElementById('osu-hud');
    if (!cv) return;
    ctx = cv.getContext('2d');
    fpsEl = document.getElementById('osu-hud-fps');
    fpsValEl = document.getElementById('osu-fps-val');
    fpsMsEl = document.getElementById('osu-fps-ms');
    fpsGraph = document.getElementById('osu-fps-graph');
    if (fpsGraph) fpsGctx = fpsGraph.getContext('2d');
    hud = {
      score: hudEl && hudEl.querySelector('[data-hud="score"]'),
      combo: hudEl && hudEl.querySelector('[data-hud="combo"]'),
      acc: hudEl && hudEl.querySelector('[data-hud="acc"]'),
      prog: hudEl && hudEl.querySelector('[data-hud="prog"]'),
      hp: hudEl && hudEl.querySelector('[data-hud="hp"]'),
      tcur: hudEl && hudEl.querySelector('[data-hud="tcur"]'),
      tend: hudEl && hudEl.querySelector('[data-hud="tend"]'),
      accbar: hudEl && hudEl.querySelector('[data-hud="accbar"]'),
      pp: hudEl && hudEl.querySelector('[data-hud="pp"]'),
      ppd: hudEl && hudEl.querySelector('[data-hud="ppd"]'),
      hits: hudEl && hudEl.querySelector('[data-hud="hits"]'),
      rank: hudEl && hudEl.querySelector('[data-hud="rank"]')
    };
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    /* play-skip 那张图在画布里，点它就等于按空格跳过开场（原版也是点图跳过）。
       自愈式 attach 可能跑多次，监听只挂一次，否则一次点击会连跳好几次 */
    if (!cv.__osuPtrBound) {
      cv.__osuPtrBound = 1;
      cv.addEventListener('pointerdown', function (e) {
        var r = S.skipRect;
        if (!r || !G.canSkipIntro()) return;
        var b = cv.getBoundingClientRect();
        var x = (e.clientX - b.left) * (G.view.w / Math.max(1, b.width));
        var y = (e.clientY - b.top) * (G.view.h / Math.max(1, b.height));
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { G.skipIntro(); e.preventDefault(); }
      }, { passive: false });
    }
    G.resize();
    if (!cv.__osuResizeBound) {
      cv.__osuResizeBound = 1;
      window.addEventListener('resize', function () { G.resize(); });
    }
  }

  /* 游玩背景图：谱面的 bgUrl，没有就用模式底图；换图后让背景缓存失效重画。
     谱面图加载失败（blob 过期 / 图坏了）也回落到模式底图，不要留一块纯渐变 */
  var bgImg = null, bgImgUrl = '', bgFallbackUrl = '';
  function loadBg(url) {
    if (!url || url === bgImgUrl) return;
    bgImgUrl = url;
    var im = new Image();
    im.onload = function () { bgKey = ''; };
    im.onerror = function () {
      if (bgFallbackUrl && bgFallbackUrl !== url) { bgImgUrl = ''; loadBg(bgFallbackUrl); return; }
      bgImg = null; bgImgUrl = ''; bgKey = '';
    };
    im.src = url;
    bgImg = im;
  }
  G.setPlayBg = function (url, fallback) {
    bgFallbackUrl = fallback || '';
    loadBg(url);
  };

  /* 背景视频：谱面 [Events] 里的 Video 事件。原版有视频就放视频（静音、跟谱面时间走），
     帧直接画进画布，暗度和背景图走同一套。 */
  var bgVideo = null, bgVideoUrl = '';
  G.setPlayVideo = function (url, offset) {
    S.videoOffset = (offset || 0) / 1000;
    if (!url) {
      if (bgVideo) { try { bgVideo.pause(); } catch (e) {} }
      bgVideo = null; bgVideoUrl = '';
      return;
    }
    if (url === bgVideoUrl && bgVideo) return;
    if (bgVideo) {
      try { bgVideo.pause(); } catch (e) {}
      if (bgVideo.parentNode) bgVideo.parentNode.removeChild(bgVideo);
    }
    bgVideoUrl = url;
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = false;
    /* 必须挂在 DOM 里 Chrome 才稳定解码，但只占 1px、完全透明 */
    v.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    v.src = url;
    (wrapEl || document.body).appendChild(v);
    bgVideo = v;
  };
  /* 每帧对一次表：差超过 0.35s 才 seek，免得不停抖动 */
  function tickVideo(playing) {
    if (!bgVideo) return;
    var want = (S.songTime || 0) - (S.videoOffset || 0);
    if (want < 0) want = 0;
    try {
      if (Math.abs(bgVideo.playbackRate - (S.speed || 1)) > 0.01) bgVideo.playbackRate = S.speed || 1;
      if (bgVideo.readyState >= 1 && Math.abs(bgVideo.currentTime - want) > 0.35 && !bgVideo.seeking) {
        bgVideo.currentTime = want;
      }
      if (playing && bgVideo.paused && bgVideo.readyState >= 2) bgVideo.play().catch(function () {});
      if (!playing && !bgVideo.paused) bgVideo.pause();
    } catch (e) {}
  }

  G.resize = function () {
    var impl = OSU.modes[S.mode] || OSU.modes.mania;
    var base = impl.canvas;
    var boxW = wrapEl ? wrapEl.clientWidth : 860;
    var boxH = wrapEl ? wrapEl.clientHeight : 520;
    var ratio = base.w / base.h;
    var w, h;
    if (S.full === false) {                 /* 旧版「画布留边」模式，保留给设置里关掉全屏时用 */
      w = boxW; h = boxW / ratio;
      if (h > boxH) { h = boxH; w = boxH * ratio; }
    } else {
      /* 全屏：画布铺满可用区域（和 osu! 一样，playfield 自己按比例居中，四周是背景）。
         mania 的轨道宽度按高度算，避免超宽屏把四列拉成四根柱子。 */
      w = boxW; h = boxH;   /* 所有模式都铺满：背景要能盖住整屏，轨道宽度由模式自己算 */
    }
    G.view = { w: w, h: h };
    /* 上下文没抓到（脚本重复加载 / 画布被重建 / 首次 attach 时还没插入 DOM）：
       自己补一次，别让每一帧都在 ctx.drawImage 上崩掉 —— 崩一次就是整块画面空白 */
    if ((!cv || !ctx) && !attaching) G.attach();
    if (!cv) return;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = Math.round(w) + 'px';
    cv.style.height = Math.round(h) + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* 屏幕按键对齐画布宽度（mania 的轨道是居中的窄条，鼓键不该铺满整屏） */
    try {
      document.documentElement.style.setProperty('--osu-cv-w', Math.round(w) + 'px');
      /* 鼓键现在占独立一行，HUD 要贴着它上沿 */
      var padEl = document.getElementById('osu-pads');
      document.documentElement.style.setProperty('--osu-pads-h', (padEl ? padEl.offsetHeight : 0) + 'px');
    } catch (e) {}
    bgKey = '';   /* 尺寸变了，背景缓存失效 */
  };

  /* 逻辑坐标 ←→ 画布像素 */
  G.toCanvas = function (e) {
    if (!cv || !cv.getBoundingClientRect) return { x: 0, y: 0 };
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (G.view.w / r.width), y: (e.clientY - r.top) * (G.view.h / r.height) };
  };

  /* ---------- 防熄屏：游玩时锁住屏幕，暂停/结算/退出立即释放 ---------- */
  var trailPts = [];
  var wakeLock = null;
  function wakeOn() {
    if (!OSU.settings || !OSU.settings.on('wake')) return;
    if (!navigator.wakeLock || wakeLock) return;
    try {
      navigator.wakeLock.request('screen').then(function (w) {
        wakeLock = w;
        w.addEventListener('release', function () { if (wakeLock === w) wakeLock = null; });
      }, function () {});
    } catch (e) {}
  }
  function wakeOff() {
    if (!wakeLock) return;
    try { wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }

  /* 当前是否在 kiai 段（timing point 的 effects bit0） */
  function kiaiAt(t) {
    var ks = S.kiai || [];
    var on = false;
    for (var i = 0; i < ks.length; i++) {
      if (ks[i].time <= t) on = !!ks[i].kiai; else break;
    }
    return on;
  }

  G.start = function (chart, modeKey, opts) {
    /* 画布上下文没抓到就现在补：渲染每帧都要用它，缺了就是整场空白 */
    if (!ctx && !attaching) G.attach();
    S.mode = modeKey;
    S.chart = chart;
    /* 各模式的底部按键区高度不同（mania 4 键、taiko 4 区、catch 左右），给 CSS 一个钩子挪开判定行 */
    try { document.body.setAttribute('data-osu-mode', modeKey); } catch (e) {}
    S.kiai = chart.kiai || [];
    if (OSU.skinpack && OSU.skinpack.applyUi) OSU.skinpack.applyUi();
    S.demo = !!chart.demo;
    /* 谱面自带的背景视频 / 故事板（同一次导入里才有 URL；库里恢复的谱面靠 UI.itemFor 查） */
    var it = OSU.ui && OSU.ui.itemFor ? OSU.ui.itemFor(chart) : null;
    /* 游戏背景：谱面自己的 bg → 所属谱面集的 bg → 模式底图（加载失败也回落到模式底图）。
       以前只读 chart.bgUrl，而导入时背景图是挂在条目（item）上的，于是每张谱都显示默认底图 */
    var modeBg = 'img/osu/mode-' + modeKey + '.jpg';
    var bgUrl = chart.bgUrl || (it && it.bgUrl) || modeBg;
    G.setPlayBg(bgUrl, modeBg);
    var vUrl = chart.videoUrl || (it && it.videoUrl) || null;
    G.setPlayVideo(vUrl, chart.videoOffset || 0);
    if (OSU.sb) {
      var sbSprites = (chart.sb && chart.sb.sprites) ? chart.sb.sprites.slice() : [];
      if (it && it.osbText && OSU.sb.parse) {
        var extra = OSU.sb.parse(it.osbText);
        sbSprites = sbSprites.concat(extra.sprites || []);
      }
      OSU.sb.load({ sprites: sbSprites }, (it && it.sbUrls) || null);
    }
    S.view = 'play';
    if (OSU.ui && OSU.ui.showView) OSU.ui.showView('play');   /* 极慢设备上 ui 模块可能还没挂上，别让开局整场抛错 */
    /* 站内的成就提示条会盖住右上角分数，进局内先收掉 */
    if (window.LZXAch && window.LZXAch.hideAll) { try { window.LZXAch.hideAll(); } catch (e) {} }
    OSU.game.resize();

    if (OSU.applySkin) OSU.applySkin();
    var impl = OSU.modes[modeKey];
    impl.reset();
    /* reset 后才定下 S.keys / S.held，键位提示要在这之后再排一次 */
    if (OSU.skinpack && OSU.skinpack.layoutInput) OSU.skinpack.layoutInput();
    S.notes = OSU.bm.buildNotes(chart, modeKey);
    S.od = chart.od || 5;
    S.cs = chart.cs || 4;
    S.hp = chart.hp || 5;
    S.bpm = chart.bpm || 0;

    S.practice = (opts && opts.practice) ? opts.practice : null;
    S.practiceMode = !!S.practice;
    if (S.practice) {
      S.practice.a = Number(S.practice.a) || 0;
      S.practice.b = Number(S.practice.b) || 0;
    }
    /* 速度 = 练习倍速 / DT·HT × 设置里的播放速度阶梯 */
    var rmul = ((OSU.settings && OSU.settings.num && OSU.settings.num('rate', 100)) || 100) / 100;
    S.speed = ((S.practice ? (S.practice.speed || 1) : (S.mods && S.mods.DT ? 1.5 : (S.mods && S.mods.HT ? 0.75 : 1)))) * rmul;
    S.combo = 0; S.maxCombo = 0; S.score = 0; S.judged = 0; S.counts = {};
    S.comboParams = 0; S.accSum = 0; S.vSum = 0; S.scoreV1 = 0; S.scoreCatchBonus = 0; S.catchBonusCounts = {};
    S.maxComboParams = OSU.maxComboParams(Math.max(1, Math.round(OSU.totalObjects())));
    S.countdown = 0;
    S.hitErrors = []; S.accSeq = []; S.health = 100; S.displayHealth = 100; S.failed = false; S.paused = false; S.heartAt = -9;
    S.songTime = 0;
    if (G.view) { S.cursor.x = G.view.w / 2; S.cursor.y = G.view.h * 0.45; }
    fpsFrames = 0; fpsT0 = 0; fpsTimes = []; fpsLastRenderAt = 0; fpsPrevAt = 0;
    G.drawFpsGraph();
    if (fpsEl) fpsEl.style.display = (OSU.settings && OSU.settings.on('showFps')) ? 'block' : 'none';
    hudCache = { score: -1, combo: -1, acc: -1, prog: -1, hp: -1, pp: -1, tkey: '', rank: '', hits: '' };
    OSU.resetFx && OSU.resetFx();

    var last = 0;
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      last = Math.max(last, n.endTime || n.time);
    }
    /* 按官方拟合出这条谱的每秒掉血率（完美打完刚好落到 HP 对应下限） */
    S.drainRate = OSU.drainRateFor ? OSU.drainRateFor(S.notes, S.hp) : 0;
    S.drainFrom = S.notes.length ? S.notes[0].time : 0;
    S.songEnd = last + 2.2;
    S.lastEnd = last;
    /* 开局不再数 3-2-1（原版进谱面会数，这里按用户要求全部去掉：选曲进谱、retry、reset 都不数），
       直接让音符按 AR 自己淡入。cdFirst 恒为 0，tickCountdown() 自然整段跳过。 */
    S.cdFirst = 0;
    S.cdShown = 0;
    if (OSU.ui && OSU.ui.showCountdown) OSU.ui.showCountdown(0);

    var lead = chart.demo ? 0.8 : 0.9;   /* 只留一段很短的音频前导：不再有 3-2-1，进图几乎立刻开始 */
    OSU.audio.init();
    S.songStartAt = OSU.audio.now() + lead;
    OSU.audio.resetDemoSynth();

    /* 播放伴奏 */
    OSU.audio.stopBuffer();
    if (chart.song && chart.song.bufferRef) {
      OSU.audio.playBuffer(chart.song.bufferRef, S.speed, 0, S.songStartAt);
    }
    /* 时钟：优先音频时钟，音频被挂起时用墙钟推进（否则谱面停在原地不动） */
    S.clockMode = '';
    S.clockSkew = 0;
    S.songTime = -lead;

    /* pad 提示 + 模式标签 */
    OSU.ui.buildPads(modeKey);
    var label = document.getElementById('osu-play-mode');
    if (label) label.textContent = (OSU.C.MODE_CN[modeKey] || modeKey) + ' · ' + (chart.version || '');

    S.replay = null;
    S.replayMode = false;
    S.wasReplay = false;
    S.replayStamp = 0;
    if (OSU.replay && OSU.replay.syncBar) OSU.replay.syncBar();
    if (OSU.replay) {
      /* 演示曲同样录：以前把 demo 排除在外，结果四个模式的默认曲打完都没有 REPLAY 按钮 */
      if (!chart.replay) OSU.replay.begin(chart, modeKey);
      else OSU.replay.abort();
    }
    S.running = true;
    S.lastFrame = performance.now();
    S.loopId++;
    wakeOn();
    requestAnimationFrame(G.loop);
    OSU.log('START // ' + (chart.title || 'untitled') + ' [' + modeKey.toUpperCase() + ']');
  };

  /* 练习循环：回到 A 点重来这一小段，分数与判定重新计（只服务练习，不进成绩） */
  G.loopTo = function (t) {
    if (!S.chart) return;
    t = Math.max(0, Math.min(t, (S.songEnd || t)));
    OSU.audio.stopBuffer();
    S.notes = OSU.bm.buildNotes(S.chart, S.mode);
    if (OSU.modes[S.mode] && OSU.modes[S.mode].reset) OSU.modes[S.mode].reset();
    S.combo = 0; S.maxCombo = 0; S.score = 0; S.judged = 0; S.counts = {};
    S.comboParams = 0; S.accSum = 0; S.vSum = 0; S.scoreV1 = 0; S.scoreCatchBonus = 0; S.catchBonusCounts = {};
    S.maxComboParams = OSU.maxComboParams(Math.max(1, Math.round(OSU.totalObjects())));
    S.hitErrors = []; S.accSeq = []; S.health = 100; S.displayHealth = 100; S.failed = false;
    S.songTime = t; S.clockMode = ''; S.clockSkew = 0;
    var buf = S.chart.song && S.chart.song.bufferRef;
    var at = OSU.audio.now() + 0.02;
    if (buf) OSU.audio.playBuffer(buf, S.speed, t, at);
    S.songStartAt = at - t / (S.speed || 1);
    if (OSU.resetFx) OSU.resetFx();
    OSU.log('PRACTICE // loop ' + t.toFixed(1) + 's');
  };

  /* 跳过前奏：进图后到第一颗音符之前，空格直接跳过去（和原版一样） */
  G.canSkipIntro = function () {
    if (!S.running || S.paused || S.failed || S.replay || S.practiceMode) return false;
    if (!S.notes || !S.notes.length) return false;
    return S.songTime > -3 && S.songTime < S.notes[0].time - 0.4;
  };
  G.seek = function (t) {
    if (!S.chart) return;
    t = Math.max(0, Math.min(t, S.songEnd || t));
    OSU.audio.stopBuffer();
    var buf = S.chart.song && S.chart.song.bufferRef;
    var at = OSU.audio.now();
    if (buf) OSU.audio.playBuffer(buf, S.speed, t, at);
    S.songStartAt = at - t / (S.speed || 1);
    S.clockSkew = 0; S.clockMode = ''; S.songTime = t;
  };
  G.skipIntro = function () {
    if (!G.canSkipIntro()) return;
    G.seek(Math.max(0, S.notes[0].time - 0.35));
  };

  G.songTime = function () {
    if (S.replay && OSU.replay && OSU.replay.clock) { S.songTime = OSU.replay.clock(); return S.songTime; }   /* 回放用自己的时钟：可倍速、可拖动 */
    var speed = S.speed || 1;
    var live = OSU.audio.isLive ? OSU.audio.isLive() : false;
    if (live) {
      var raw = (OSU.audio.now() - S.songStartAt) * speed;
      if (S.clockMode !== 'audio') {            /* 从墙钟切回音频：记下偏移，避免跳帧 */
        S.clockSkew = (S.songTime || 0) - raw;
        S.clockMode = 'audio';
      }
      var next = raw + (S.clockSkew || 0);
      /* 时钟同步：音频上下文被系统挂起 / 切后台回来时，raw 会突然跳一大段。
         与其让音符整块跳过（判定全乱），不如把这一帧当作「刚恢复」，重新锚定后接着走。 */
      var prev = S.songTime || 0;
      if (S.lastFrame && Math.abs(next - prev) > 0.35) {
        var step = Math.min(0.05, Math.max(0, (performance.now() - S.lastFrame) / 1000));
        S.clockSkew = (prev + step) - raw;
        next = prev + step;
      }
      S.songTime = next;
    } else {
      /* 音频上下文未运行：墙钟回退使用绝对锚点，而非每次调用累加。
         G.songTime 可能在一帧内被 HUD / 输入多次读取；增量累加会重复计时。 */
      var wallNow = performance.now();
      if (S.clockMode !== 'wall' || typeof S.wallClockAnchor !== 'number') {
        S.wallClockAnchor = wallNow;
        S.wallSongAnchor = S.songTime || 0;
      }
      var elapsed = Math.max(0, (wallNow - S.wallClockAnchor) / 1000);
      S.songTime = S.wallSongAnchor + elapsed * speed;
      S.clockMode = 'wall';
    }
    return S.songTime;
  };

  /* 按键瞬间的歌曲时间：直接读音频时钟，并扣掉事件到本帧的排队延迟。
     之前判定用 S.songTime（上一帧刷的值），60fps 下误差最多 16.7ms、33fps 下 30ms，
     足够把准点的 PERFECT 打成 GREAT —— 这就是「判定偏移」的根源。 */
  G.timeAtPerf = function (perfTs) {
    var speed = S.speed || 1;
    var now = (typeof perfTs === 'number' && perfTs > 0) ? perfTs : performance.now();
    var lag = Math.max(0, Math.min(0.1, (performance.now() - now) / 1000));
    var live = OSU.audio.isLive ? OSU.audio.isLive() : false;
    if (live) {
      var raw = (OSU.audio.now() - lag) - (S.songStartAt || 0);
      return raw * speed + (S.clockSkew || 0);
    }
    return (S.songTime || 0) - lag * speed;
  };

  G.timeNow = function () { return G.songTime(); };

  /* 和音频时钟重新对齐（切回标签页 / 音频恢复后调用）：保持当前歌曲时间，不跳、不倒退 */
  G.resync = function () {
    S.clockMode = '';
    S.clockSkew = 0;
    S.lastFrame = performance.now();
  };

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && S.running) G.resync();
  });

  G.loop = function () {
    if (!S.running || S.paused) return;
    if (document.hidden) {            /* 后台标签页不推谱面，省电；回来不跳时间 */
      S.fpsLastFrameAt = 0;
      /* Do not accumulate a giant movement delta while the tab is backgrounded. */
      S.lastFrame = performance.now();
      var hid = S.loopId;
      requestAnimationFrame(function () { if (S.loopId === hid) G.loop(); });
      return;
    }
    var id = S.loopId;
    requestAnimationFrame(function () { if (S.loopId === id) G.loop(); });

    var now = performance.now();

    /* ---- 帧率上限（osu!lazer 的 Frame limiter）---- */
    var limit = OSU.settings ? OSU.settings.num('fpsLimit', 0) : 0;
    if (limit > 0) {
      var interval = 1000 / limit;
      if (now - fpsLastRenderAt < interval - 1.2) return;   // 本帧丢弃，下一帧再来
      fpsLastRenderAt = now;
    }

    /* Use elapsed wall time for movement, capped only against long stalls. A 50ms cap
       caused catch movement to lose distance below ~20fps and drift from song time. */
    var dt = S.lastFrame ? Math.min(0.25, Math.max(0, (now - S.lastFrame) / 1000)) : 0.016;

    S.songTime = G.songTime();
    S.lastFrame = now;
    var impl = OSU.modes[S.mode];

    /* ---- 被动掉血（官方 DrainingHealthProcessor.Update）----
       每秒按拟合出的 drainRate 掉，判定回血由 addHit 负责；NF 不掉死。 */
    if (S.drainRate > 0 && !S.failed && S.songTime > (S.drainFrom || 0) && !OSU.inBreak(S.songTime)) {
      S.health = U.clamp(S.health - S.drainRate * dt, 0, 100);
      if (S.health <= 0 && !S.mods.NF && !(S.practice && S.practice.noFail)) S.failed = true;
    }

    /* ---- FPS 统计：数值 + 帧时间 + 波形 ---- */
    if (fpsPrevAt) {
      var ft = now - fpsPrevAt;
      if (ft < 200) { fpsTimes.push(ft); if (fpsTimes.length > 90) fpsTimes.shift(); }
    }
    fpsPrevAt = now;
    if (fpsEl) {
      fpsFrames++;
      if (!fpsT0) fpsT0 = now;
      if (now - fpsT0 > 500) {
        var avg = fpsFrames * 1000 / (now - fpsT0);
        if (fpsValEl) fpsValEl.textContent = String(Math.round(avg));
        if (fpsMsEl) fpsMsEl.textContent = (1000 / Math.max(1, avg)).toFixed(1) + ' ms';
        else fpsEl.textContent = Math.round(avg) + ' FPS';
        var target = limit > 0 ? limit : 60;
        fpsEl.classList.toggle('is-low', avg < target * 0.9);
        G.drawFpsGraph();
        fpsFrames = 0; fpsT0 = now;
      }
      fpsEl.style.display = (OSU.settings && OSU.settings.on('showFps')) ? 'block' : 'none';
    }

    /* ---- 回放：判定由录制事件驱动，输入不接管 ---- */
    if (S.replay) {
      OSU.replay.tick(S.songTime);
      S.displayHealth += (S.health - S.displayHealth) * Math.min(1, dt * 10);
      safeRender();
      G.updateHud();
      if (S.songTime > S.songEnd) {
        /* 回放播完要进结算页（和真打一样看成绩），以前直接 quit 回主菜单了 */
        OSU.replay.endCleanup();
        G.finish(false);
      }
      return;
    }

    if (S.demo) OSU.audio.demoSynth(S.songTime, S.speed);
    if (S.mods.AT && !S.paused) impl.autoPlay(S.songTime);
    if (impl.tick) impl.tick(dt);
    if (!S.mods.AT) impl.update(S.songTime);
    else if (impl.update) impl.update(S.songTime);
    OSU.updateFx(dt);

    if (S.health <= 0 && !S.mods.NF && !(S.practice && S.practice.noFail)) S.failed = true;   /* 血条见底就是失败，不是"还能继续" */
    if (S.failed && !S.mods.NF && !(S.practice && S.practice.noFail)) { G.finish(true); return; }
    S.displayHealth += (S.health - S.displayHealth) * Math.min(1, dt * 10);

    safeRender();
    G.updateHud();

    if (S.practice && S.practice.b > 0 && S.songTime >= S.practice.b) { G.loopTo(S.practice.a || 0); return; }
    /* 低血心跳：30% 以下每 0.9s 一下，NF / 练习不吓人 */
    if (!S.paused && !S.failed && S.health < 30 && !S.mods.NF && !(S.practice && S.practice.noFail)) {
      if (typeof S.heartAt !== 'number' || S.songTime - S.heartAt > 0.9) { S.heartAt = S.songTime; if (OSU.audio.heart) OSU.audio.heart(); }
    }
    /* 尾奏自动跳过：最后一颗打完后再等 0.6s 就收，不用干等 2 秒 */
    if (!S.practice && S.lastEnd && S.songTime > S.lastEnd + 0.6) { G.finish(false); return; }
    if (S.songTime > S.songEnd) G.finish(false);
  };

  /* FPS 波形：最近 90 帧的帧时间（越低越好），带 16.7ms 基准线 */
  G.drawFpsGraph = function () {
    if (!fpsGraph || !fpsGctx) return;
    var w = fpsGraph.width, h = fpsGraph.height;
    var c = fpsGctx;
    c.clearRect(0, 0, w, h);
    var pal = OSU.pal();
    c.fillStyle = U.rgba(pal.text, .06);
    c.fillRect(0, 0, w, h);
    /* 16.7ms / 33.3ms 参考线 */
    var maxMs = 40;
    [16.7, 33.3].forEach(function (ms) {
      var y = h - (ms / maxMs) * h;
      c.fillStyle = U.rgba(pal.text, ms === 16.7 ? .35 : .16);
      c.fillRect(0, Math.round(y) + .5, w, 1);
    });
    if (!fpsTimes.length) return;
    var step = w / Math.max(1, fpsTimes.length - 1);
    c.beginPath();
    for (var i = 0; i < fpsTimes.length; i++) {
      var v = Math.min(maxMs, fpsTimes[i]);
      var x = i * step, y = h - (v / maxMs) * h;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = pal.secondary;
    c.lineWidth = 1.4;
    c.stroke();
  };

  /* 暂停层里按下 Continue/Retry/Back 时，原版会给按钮一点点缩放反馈并播放 menuhit 音效。
     这里只做视觉，不动暂停逻辑。 */
  G.skinBtnFeedback = function () {};

  /* 单帧渲染异常（缺贴图、画布被回收、上下文丢失）不能把整块画面打死：
     以前一次 throw 就让之后每一帧都停在同一行，玩家看到的就是"什么都没有" */
  function safeRender() {
    try { G.render(); } catch (e) {
      if (!safeRender.warned) {
        safeRender.warned = 1;
        try { console.warn('[osu] render:', e && e.message); } catch (x) {}
      }
    }
  }

  G.render = function () {
    var impl = OSU.modes[S.mode];
    var l = G.view;
    if (!ctx) {
      if (!attaching) G.attach();
      /* 还是抓不到就先跳过本帧：HUD 照常更新，下一帧再试，绝不整屏空白 */
      if (!ctx) return;
    }
    var pal = OSU.pal();
    /* 清一帧：bgCanvas 本身是半透明的，不清的话旧帧会一层层叠成残影（皮肤贴图下特别明显） */
    if (ctx && l.w > 0 && l.h > 0) ctx.clearRect(0, 0, l.w, l.h);
    /* 背景（渐变 + 网格）只在尺寸/主题变化时重画一次，每帧只 drawImage */
    var blurOn = OSU.settings ? OSU.settings.on('bgBlur') : 0;
    var light = pal.light;
    var key = Math.round(l.w) + 'x' + Math.round(l.h) + '|' + pal.primary + '|' + (blurOn ? 'b' : '-') + (light ? '|L' : '|D');
    if (l.w > 0 && l.h > 0 && (bgKey !== key || !bgCanvas)) {
      bgKey = key;
      var pm = (window.devicePixelRatio || 1) > 1 ? Math.min(2, window.devicePixelRatio) : 1;
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = Math.round(l.w * pm);
      bgCanvas.height = Math.round(l.h * pm);
      var b = bgCanvas.getContext('2d');
      b.setTransform(pm, 0, 0, pm, 0, 0);
      if (blurOn && 'filter' in b) b.filter = 'blur(9px)';
        /* 谱面背景图（原版进图后的那张 bg）：cover 铺满，后面再叠一层暗度 */
      if (bgImg && bgImg.complete && bgImg.width) {
        var s2 = Math.max(l.w / bgImg.width, l.h / bgImg.height);
        var dw = bgImg.width * s2, dh = bgImg.height * s2;
        b.drawImage(bgImg, (l.w - dw) / 2, (l.h - dh) / 2, dw, dh);
        b.fillStyle = light ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)';
        b.fillRect(0, 0, l.w, l.h);
      }
      var bg = b.createLinearGradient(0, 0, 0, l.h);
      if (light) {
        /* 浅色主题：游玩底色跟着页面走（纸色/白），音符用深描边，不再一块黑 */
        bg.addColorStop(0, U.rgba(pal.primary, .03));
        bg.addColorStop(.55, U.rgba(pal.bg, .99));
        bg.addColorStop(1, U.rgba(pal.bg, 1));
      } else if (bgImg && bgImg.complete) {
        /* 有谱面背景时只用一层很淡的压暗，渐变不能盖死图 */
        bg.addColorStop(0, 'rgba(0,0,0,.20)');
        bg.addColorStop(1, 'rgba(0,0,0,.52)');
      } else {
        bg.addColorStop(0, U.rgba(pal.primary, .10));
        bg.addColorStop(1, 'rgba(0,0,0,.55)');
      }
      b.fillStyle = bg;
      b.fillRect(0, 0, l.w, l.h);
      b.strokeStyle = U.rgba(pal.primary, .10);
      b.lineWidth = 1;
      var step = 48;
      b.beginPath();
      for (var gx = 0; gx < l.w; gx += step) { b.moveTo(gx, 0); b.lineTo(gx, l.h); }
      for (var gy = 0; gy < l.h; gy += step) { b.moveTo(0, gy); b.lineTo(l.w, gy); }
      b.stroke();
    }
    if (bgCanvas && bgCanvas.width && bgCanvas.height && l.w > 0 && l.h > 0) ctx.drawImage(bgCanvas, 0, 0, l.w, l.h);
    /* 视频帧盖在背景图/渐变之上、暗度之下（暗度是下一段统一叠的） */
    var videoOn = !OSU.settings || !!OSU.settings.num('bgVideo', 1);
    if (bgVideo && !videoOn && !bgVideo.paused) { try { bgVideo.pause(); } catch (e) {} }
    if (videoOn && bgVideo && bgVideo.readyState >= 2 && bgVideo.videoWidth) {
      var vsc = Math.max(l.w / bgVideo.videoWidth, l.h / bgVideo.videoHeight);
      var vw = bgVideo.videoWidth * vsc, vh = bgVideo.videoHeight * vsc;
      try { ctx.drawImage(bgVideo, (l.w - vw) / 2, (l.h - vh) / 2, vw, vh); } catch (e) {}
      tickVideo(!S.paused && S.running && !S.finishedOnce);
    }

    /* 故事板：Background / Pass / Fail 层在音符之下、暗度之上（暗度也会压故事板，所以放它前面） */
    if (OSU.sb) { OSU.sb.setFailed(!!S.failed); OSU.sb.draw(ctx, l, S.songTime || 0, 'below'); }

    /* 背景暗度（lazer 的 background dim） */
    var dim = OSU.settings ? OSU.settings.num('bgDim', 50) / 100 : 0.5;
    if (dim > 0.01) {
      ctx.fillStyle = light
        ? 'rgba(255,255,255,' + Math.min(1, dim * 0.35) + ')'
        : 'rgba(0,0,0,' + Math.min(1, dim) + ')';
      ctx.fillRect(0, 0, l.w, l.h);
    }

        /* kiai 段的 background lighting（皮肤 lighting.png），在物件下方叠一层脉动 */
    if (S.kiai && S.kiai.length && OSU.skinpack && OSU.skinpack.has('lighting') && kiaiAt(S.songTime || 0)) {
      var ka = .26 + .08 * Math.sin((S.songTime || 0) * 7.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, ka);
      OSU.skinpack.draw(ctx, 'lighting', 0, 0, l.w, l.h, 1);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    impl.draw(ctx, S.songTime, l);
    OSU.drawSparks(ctx);
    /* Foreground / Overlay 层压在所有音符之上；按暗度比例压一下亮度，跟原版一样受 background dim 影响 */
    if (OSU.sb) OSU.sb.draw(ctx, l, S.songTime || 0, 'above', Math.max(0.05, 1 - dim));

    /* Flashlight：原版只留光标周围一圈能看见，其余压到几乎全黑 */
    if (S.mods.FL && l.w > 0) {
      var fxr = Math.max(64, Math.min(l.w, l.h) * 0.2);
      var fg = ctx.createRadialGradient(S.cursor.x, S.cursor.y, fxr * 0.28, S.cursor.x, S.cursor.y, fxr);
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(.62, 'rgba(0,0,0,.62)');
      fg.addColorStop(1, 'rgba(0,0,0,.95)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, l.w, l.h);
    }

    /* Break 段：原版在这里整块甩出 section-pass / section-fail 提示 */
    var brk = OSU.breakAt && OSU.breakAt(S.songTime);
    if (brk && OSU.skinpack && !S.paused && !S.finishedOnce) {
      var bkey = (S.failed ? 'sectionFail' : 'sectionPass');
      if (OSU.skinpack.img(bkey)) {
        var bA = Math.max(0, Math.min(1, Math.min((S.songTime - brk.a / 1000) / 0.45, (brk.b / 1000 - S.songTime) / 0.45)));
        var bSide = Math.min(l.w, l.h) * 0.6;
        ctx.globalAlpha = bA * 0.95;
        OSU.skinpack.draw(ctx, bkey, (l.w - bSide) / 2, (l.h - bSide) / 2, bSide, bSide, 1);
        ctx.globalAlpha = 1;
      }
    }

    /* 开场跳过：原版右下角一张 play-skip，点一下直接从第一个音符开始 */
    S.skipRect = null;
    if (!S.paused && !S.finishedOnce && G.canSkipIntro() && OSU.skinpack && OSU.skinpack.img('playSkip')) {
      var psIm = OSU.skinpack.img('playSkip');
      var psh = Math.min(l.h * 0.13, 112);
      var psw = psh * (psIm.width / Math.max(1, psIm.height));
      var psx = l.w - psw - l.w * 0.015, psy = l.h - psh - l.h * 0.04;
      S.skipRect = { x: psx, y: psy, w: psw, h: psh };
      OSU.skinpack.draw(ctx, 'playSkip', psx, psy, psw, psh, 0.9);
    }

    /* 光标（std / catch 可视化） */
    if ((S.mode === 'std' || S.mode === 'catch') && OSU.settings && OSU.settings.on('trail') && !S.paused) {
      trailPts.push({ x: S.cursor.x, y: S.cursor.y });
      if (trailPts.length > 16) trailPts.shift();
    } else {
      /* 关掉拖尾 / 暂停 / 切模式时清空，避免残留一串旧点 */
      trailPts.length = 0;
    }
    if ((S.mode === 'std' || S.mode === 'catch') && trailPts.length > 1) {
      /* 有 cursortrail 皮肤图就贴图（原版拖尾就是这张图沿光标路径一路铺），没有才用光点 */
      var trIm = OSU.skinpack && OSU.skinpack.img('cursortrail');
      var trSz = Math.max(9, l.h * 0.085);
      /* 皮肤自己在 cursortrail 上放 1px 占位 = 作者不想要拖尾，这时原版就是什么都不画，
         别拿站点默认的光点顶上（有图的皮肤才贴图） */
      var trHidden = !!(OSU.skinpack && OSU.skinpack.ready && (!trIm || !trIm.width || trIm.width <= 1));
      for (var ti = 0; !trHidden && ti < trailPts.length; ti++) {
        var tp = trailPts[ti], k = (ti + 1) / trailPts.length;
        if (trIm && trIm.width > 1) {
          var ts = trSz * (0.5 + 0.5 * k);
          ctx.globalAlpha = 0.04 + 0.42 * k;
          ctx.drawImage(trIm, tp.x - ts / 2, tp.y - ts / 2, ts, ts);
          ctx.globalAlpha = 1;
        } else {
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, 1.5 + 5 * k, 0, 6.283);
          ctx.fillStyle = U.rgba(pal.secondary, 0.03 + 0.14 * k);
          ctx.fill();
        }
      }
    }
    if (S.mode === 'std' || S.mode === 'catch') {
      var csz = (OSU.settings ? OSU.settings.num('cursorSize', 100) : 100) / 100;
      if (OSU.skinpack && OSU.skinpack.cursorSize) csz *= OSU.skinpack.cursorSize;
      var ci = OSU.skinpack && OSU.skinpack.img('cursor');
      if (ci && ci.width) {
        /* 原版皮肤光标：按屏幕高度等比缩放，跟 cursorSize 联动 */
        var cs = Math.max(18, l.h * 0.14) * csz;
        /* CursorExpand：按住时整体放大（原版是 1.0 → 1.2 左右来回压一下） */
        if (OSU.skinpack.cursorExpand && S.cursor.down) cs *= 1.18;
        /* CursorCentre:0 的老皮肤把光标图锚在左上角，要补半个身位 */
        var ccx = OSU.skinpack.cursorCentre === false ? 0 : cs / 2;
        var ccy = OSU.skinpack.cursorCentre === false ? 0 : cs / 2;
        ctx.drawImage(ci, S.cursor.x - ccx, S.cursor.y - ccy, cs, cs);
        /* 原版光标 = cursor + cursormiddle（中心那层，半尺寸叠在正中） */
        var cmImg = OSU.skinpack.img('cursormiddle');
        if (cmImg && cmImg.width) ctx.drawImage(cmImg, S.cursor.x - cs * .25, S.cursor.y - cs * .25, cs * .5, cs * .5);
        else { ctx.beginPath(); ctx.arc(S.cursor.x, S.cursor.y, 3 * csz, 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); }
      } else {
        /* 无皮肤：原版 default 光标是一个带柔光的白色圆环 + 中心小点 */
        var rr = 9 * csz;
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,.85)';
        ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(S.cursor.x, S.cursor.y, rr, 0, 6.283);
        ctx.strokeStyle = 'rgba(255,255,255,.95)';
        ctx.lineWidth = 2.6 * Math.max(.7, csz); ctx.stroke();
        ctx.restore();
        ctx.beginPath(); ctx.arc(S.cursor.x, S.cursor.y, rr * .78, 0, 6.283);
        ctx.strokeStyle = 'rgba(30,26,40,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(S.cursor.x, S.cursor.y, 1.8 * csz, 0, 6.283);
        ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      }
    }

    /* 打击误差条（lazer 的 hit error meter） */
    if (OSU.settings && OSU.settings.on('hitError')) G.drawHitError(ctx, l, pal);

    /* 命中光斑（皮肤 hitlighting）：贴在击打点，快速放大淡出 */
    if (OSU.fxFlashes && OSU.skinpack && OSU.skinpack.has('hitlighting')) {
      var fl = OSU.fxFlashes();
      var plane = Math.min(l.w, l.h);
      for (var fi = 0; fi < fl.length; fi++) {
        var f = fl[fi], fa = (performance.now() - f.t) / 520;
        if (fa >= 1) continue;
        var fs = plane * (0.34 + 0.22 * fa);
        ctx.globalAlpha = Math.max(0, 1 - fa) * 0.95;
        OSU.skinpack.draw(ctx, 'hitlighting', f.x - fs / 2, f.y - fs / 2, fs, fs, 1);
      }
      ctx.globalAlpha = 1;
    }

    /* 判定弹窗 */
    var pw = performance.now();
    for (var i = 0; i < 6; i++) { }
    ctx.textAlign = 'center';
    ctx.font = '700 20px "Share Tech Mono", monospace';
    /* 由 core 的 popups 队列绘制（最近 3 条） */
    if (OSU.fxPopups && (!OSU.settings || OSU.settings.on('judgeText'))) {
      var list = OSU.fxPopups();
      var it = list[list.length - 1];
      if (it) {
        var age = (pw - it.t) / 620;
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.fillStyle = it.color;
        if (pal.light) {
          /* 浅色主题：判定字加一层深色描边才看得清（粉色字压米白几乎看不见） */
          ctx.shadowBlur = 0;
          ctx.lineWidth = 3.4;
          ctx.strokeStyle = 'rgba(24,14,6,.8)';
        } else {
          ctx.shadowColor = it.color; ctx.shadowBlur = 16;
          ctx.lineWidth = 0;
        }
        /* 判定文字跟随击打点（osu 的判定贴在音符附近），无坐标时才落回底部中央 */
        var px = (it.x != null && isFinite(it.x) && it.x > 0) ? it.x : l.w / 2;
        var py = (it.y != null && isFinite(it.y) && it.y > 0) ? it.y - 46 : l.h * 0.70;
        /* 有皮肤判定图（hit300/hit100/hit50/hit0、mania-hit*）就画图，没有才回退文字 */
        var jk = null, P = OSU.skinpack;
        if (P) {
          /* mania 的判定图是六档：300g(320/MAX) / 300 / 200 / 100 / 50 / 0，
             std、taiko、catch 才是 hit300/hit100/hit50/hit0 那四张 */
          var jm = { PERFECT: 'hit300', GREAT: 'hit300', OK: 'hit100', GOOD: 'hit100', MEH: 'hit50', MISS: 'hit0', BREAK: 'hit0' };
          var jmMania = { PERFECT: 'mania-hit300g', GREAT: 'mania-hit300', GOOD: 'mania-hit200', OK: 'mania-hit100', MEH: 'mania-hit50', MISS: 'mania-hit0', BREAK: 'mania-hit0' };
          var nm = String(it.name || '').toUpperCase();
          var cand = S.mode === 'mania' ? (P.has(jmMania[nm]) ? jmMania[nm] : null) : jm[nm];
          if (cand && S.mode === 'taiko') {
            /* 太鼓有自己的一套判定图（入库存成 taikoHit300 这种 key）：
               taiko-hit300g 是大音符满判，taiko-hit300 是普通 300 */
            var tk = 'taikoHit' + cand.replace(/^hit/, '');
            if (nm === 'PERFECT' && P.has('taikoHit300g')) tk = 'taikoHit300g';
            if (P.has(tk)) cand = tk;
          }
          if (cand) {
            /* kiai 段用带 k 的版本（hit300k / hit100k / taiko-hit300k），这是原版皮肤的惯例 */
            if (S.kiai && P.has(cand + 'k')) cand = cand + 'k';
            if (P.has(cand)) jk = cand;
          }
        }
        if (jk) {
          var im = P.img(jk);
          /* hit300-0 / -1 / -2 这类是命中动画帧：按 age 顺序播，没有帧就画单张 */
          /* hit300-0 / -1 / -2 这类是命中动画帧：加载时存在 key#帧号 上，按 age 顺序播 */
          var fn = P.frameCount(jk), frames = [], fi;
          if (fn > 1) for (fi = 0; fi < Math.min(24, fn); fi++) frames.push(P.frame(jk, fi));
          if (frames.length) im = frames[Math.min(frames.length - 1, Math.floor(age * frames.length * 1.15))];
          if (im && im.width) {
            /* 目标「看得见的字」高度：太鼓的判定图比音符明显大一圈，std/catch 也压在音符附近 */
            var wantH = (S.mode === 'taiko' ? l.h * 0.155 : l.h * 0.125) * (1 - age * 0.12);
            /* 皮肤常把图留一大圈透明边，按可见框（alpha 扫描）反推整块要贴多大 */
            var bb = P.bbox(jk, im);
            var jh = wantH / Math.max(0.08, bb.h);
            var jwd = jh * (im.width / im.height);
            /* 可见框中心对齐击打点，这样文字正好压在音符上，不会因透明边偏出去 */
            var jx = px - jwd * (bb.x + bb.w / 2);
            var jy = py + 10 - age * 22 - jh * (bb.y + bb.h / 2);
            ctx.shadowBlur = 0;
            var a00j = ctx.globalAlpha;
            ctx.globalAlpha = a00j * Math.min(1, 0.25 + 0.75 * (1 - age) * 1.6);
            if (frames.length) ctx.drawImage(im, jx, jy, jwd, jh);
            else P.draw(ctx, jk, jx, jy, jwd, jh, 1);
            ctx.globalAlpha = a00j;
          }
        } else {
          /* 没有判定图（皮肤把 hit300 之类藏着）时回退文字，字号按画面高度走，别缩成小字；
             文案按原版的数值档位（320/300/200/100/50/X）而不是 PERFECT/GREAT 这类自拟名 */
          var LAB = { PERFECT: '320', GREAT: '300', GOOD: '200', OK: '100', MEH: '50', MISS: 'X', BREAK: 'X' };
          var LABSTD = { PERFECT: '300', GREAT: '300', GOOD: '100', OK: '100', MEH: '50', MISS: 'X', BREAK: 'X' };
          var lab = (S.mode === 'mania' ? LAB : LABSTD)[nm] || it.name;
          var fj = Math.round(Math.max(26, l.h * 0.075) * (1 - age * 0.16));
          ctx.font = '800 ' + fj + 'px "Share Tech Mono", monospace';
          if (pal.light) ctx.strokeText(lab, px, py - age * 22);
          ctx.fillText(lab, px, py - age * 22);
          ctx.font = '700 20px "Share Tech Mono", monospace';
        }
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  };

  /* 底部中央的打击误差条：左早右晚，±200ms 满量程 */
  G.drawHitError = function (ctx, l, pal) {
    var errs = S.hitErrors || [];
    if (!errs.length) return;
    var w = Math.min(400, l.w * 0.56), h = 18;
    var cx = l.w / 2, y = l.h - h - 10, max = 200;
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = U.rgba(pal.text, .05);
    ctx.fillRect(cx - w / 2, y, w, h);
    /* ±100 / ±200 刻度 */
    ctx.fillStyle = U.rgba(pal.text, .18);
    [0.5, 1].forEach(function (f) {
      ctx.fillRect(cx - w / 2 * f, y, 1, h);
      ctx.fillRect(cx + w / 2 * f, y, 1, h);
    });
    /* 中线 */
    ctx.fillStyle = U.rgba(pal.text, .4);
    ctx.fillRect(cx - 0.5, y - 3, 1, h + 6);
    /* 最近 10 次判定点，越新越亮 */
    var n = Math.min(errs.length, 10);
    for (var i = 0; i < n; i++) {
      var v = errs[errs.length - n + i];
      var px = cx + U.clamp(v / max, -1, 1) * (w / 2 - 5);
      var fresh = (i + 1) / n;
      ctx.globalAlpha = 0.25 + 0.75 * fresh;
      ctx.fillStyle = Math.abs(v) < 40 ? '#6ee7a7' : (Math.abs(v) < 100 ? '#ffd166' : '#ff6b81');
      ctx.beginPath();
      ctx.arc(px, y + h / 2, 3.1, 0, 6.283);
      ctx.fill();
    }
    /* 平均偏差指示 */
    var sum = 0;
    for (var k = 0; k < n; k++) sum += errs[errs.length - n + k];
    var avg = sum / n;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = U.rgba(pal.secondary, .9);
    ctx.fillRect(cx + U.clamp(avg / max, -1, 1) * (w / 2 - 5) - 1, y - 4, 2, h + 8);
    ctx.globalAlpha = 1;
  };

  var hudCache = { score: -1, combo: -1, acc: -1, prog: -1, hp: -1, tsec: -1, tkey: '', pp: -1, sHtml: '', cHtml: '', aHtml: '', skinBar: 0, skinBarName: null };
  /* 皮肤自带的数字图（score-N / default-N）→ DOM <img> 片段；缺图返回空串走文字回退 */
  function skinDigits(txt, kind) {
    var P = OSU.skinpack;
    if (!P) return '';
    /* 走 skin.ini 的 ScorePrefix / ComboPrefix（default 前缀 = default-N 那套） */
    var base = P.digitBase ? P.digitBase(kind === 'combo' ? 'combo' : 'score') : '';
    if (!base) return '';
    var ov = (P.fonts && P.fonts.scoreOverlap) ? Math.max(0, Math.min(10, P.fonts.scoreOverlap)) : 0;
    var ovStyle = ov ? ' style="margin-right:-' + (ov * 0.5).toFixed(1) + 'px"' : '';
    var out = '', i, ch, k;
    for (i = 0; i < txt.length; i++) {
      ch = txt.charAt(i);
      if (ch >= '0' && ch <= '9') k = base + ch;
      else if (ch === ',') k = base + 'Comma';
      else if (ch === '.') k = base + 'Dot';
      else if (ch === '%') k = base + 'Percent';
      else if (ch === 'x' || ch === 'X') k = base + 'X';
      else return '';
      if (!P.img(k)) return '';
      out += '<img alt="" src="' + P.url(k) + '"' + ovStyle + '>';
    }
    return out;
  }
  /* 给 UI 层复用（结算页分数也走皮肤数字） */
  OSU.skinDigits = skinDigits;
  /* 皮肤 scorebar-bg / scorebar-colour：把 HTML 血条换成皮肤图（只在换皮后做一次） */
  function skinHpBar() {
    var P = OSU.skinpack;
    if (!P || !P.img('scorebarBg') || !hud.hp) return false;
    var bar = hud.hp.parentNode;
    if (!bar || bar._skinBar === P.name) return true;
    bar.style.background = 'transparent';
    bar.style.boxShadow = 'none';
    bar.style.backgroundImage = 'url(' + P.url('scorebarBg') + ')';
    bar.style.backgroundSize = '100% 100%';
    bar.style.backgroundRepeat = 'no-repeat';
    /* 高度别写死：scorebar-bg 的宽高比就是原版那根条的比例（unko 是 695×44），
       宽度由 CSS 给 min(42vw,380px)，高度靠 aspect-ratio 跟着走 */
    var bgIm = P.img('scorebarBg');
    if (bgIm && bgIm.width) { bar.style.aspectRatio = bgIm.width + ' / ' + bgIm.height; bar.style.height = 'auto'; }
    else bar.style.height = '9px';
    /* scorebar-marker：血条上的滑块（原版是那个小方块），跟着填充右边缘走 */
    if (P.img('scorebarMarker')) {
      var mk = bar.querySelector('.hud-mark');
      if (!mk) { mk = document.createElement('img'); mk.className = 'hud-mark'; bar.appendChild(mk); }
      if (mk.getAttribute('src') !== P.url('scorebarMarker')) mk.src = P.url('scorebarMarker');
    }
    /* osu 的 ScoreBar 是把 scorebar-colour / scorebar-ki 都按 scorebar-bg 的缩放比铺满整条高度，
       再沿横向裁切。unko 的 colour 是 645×10 的白色渐变、ki 是 2500×44 的青色渐变、
       bg 是全透明（所以看不到底框），拉伸到整条高才是这个皮肤本来的样子。 */
    /* 原版 ScoreBar 的真实几何：colour / ki 都按 scorebar-bg 的缩放比画，
       所以填充条高度 = colour高 ÷ bg高、宽度 = colour宽 ÷ bg宽，垂直居中，横向再按血量裁切。
       unko：645×10 / 695×44 → 高 23%、宽 93%；firstus：650×30 / 757×72 → 高 42%、宽 86%。
       之前写 auto 100% 是把渐变拉满整条高度，条会变粗，这才是"不像原版"的地方。 */
    var bgI = P.img('scorebarBg'), c0 = P.img('scorebarColour');
    var fw = 1, fh = 1;
    if (c0 && bgI && bgI.width && bgI.height && c0.width && c0.height) {
      fw = c0.width / bgI.width; fh = c0.height / bgI.height;
      if (!(fh > 0.05)) fh = 1;
      if (!(fw > 0.1)) fw = 1;
      fw = Math.min(fw, 1.6);
      fh = Math.min(fh, 1);
    }
    hudCache.fillW = fw; hudCache.fillH = fh;
    bar._fillW = fw; bar._fillH = fh;      /* 缓一份在 DOM 上：hudCache 会被 G.start 整个重建 */
    var cIm = c0;
    if (cIm) {
      hud.hp.style.backgroundImage = 'url(' + P.url(cIm) + ')';
      hud.hp.style.backgroundSize = '100% 100%';
      hud.hp.style.backgroundPosition = 'left center';
      hud.hp.style.backgroundRepeat = 'no-repeat';
      hud.hp.style.top = '50%';
      hud.hp.style.transform = 'translateY(-50%)';
      hud.hp.style.height = (fh * 100).toFixed(2) + '%';
    }
    /* scorebar-ki：掉血时残留的那截"刚掉掉的血"，osu 里是一道红边慢慢退回去 */
    var kiKey = P.img('scorebarKi') ? 'scorebarKi' : (P.img('scorebarKiDanger') ? 'scorebarKiDanger' : '');
    if (kiKey) {
      var ki = bar.querySelector('.hud-ki');
      if (!ki) { ki = document.createElement('i'); ki.className = 'hud-ki'; bar.insertBefore(ki, hud.hp); }
      ki.style.backgroundImage = 'url(' + P.url(kiKey) + ')';
      ki.style.backgroundSize = '100% 100%';
      ki.style.backgroundRepeat = 'no-repeat';
      ki.style.backgroundPosition = 'left center';
      ki.style.top = '50%';
      ki.style.transform = 'translateY(-50%)';
      ki.style.height = (fh * 100).toFixed(2) + '%';
      hudCache.kiW = hudCache.kiW || 0;
    }
    bar._skinBar = P.name;
    return !!P.img('scorebarColour');
  }
  function mmss(sec) {                     /* songTime / songEnd 都是秒 */
    var t = Math.max(0, Math.round(sec));
    var m = Math.floor(t / 60), ss = t % 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss;
  }
  /* 开局 3-2-1-GO（原版进谱面就数，不是只有暂停回来才数）。
     数字/GO 都走皮肤 count1..3 / go 贴图，没有贴图回退文字。 */
  function tickCountdown() {
    if (!S.running || S.paused || S.countdown) return;   /* 暂停那段 3-2-1 由 G.resume 自己管 */
    if (!S.cdFirst) return;
    var d = S.cdFirst - (S.songTime || 0);
    var show = 0;
    if (d > 0 && d <= 3.05) show = Math.min(3, Math.ceil(d));
    else if (d <= 0 && d > -0.75) show = 'GO';
    if (show === S.cdShown) return;
    S.cdShown = show;
    /* 开局倒计时没有 RESUME 那行小字，也不压暗画面 */
    OSU.ui.showCountdown(show, '');
  }

  G.updateHud = function () {
    if (OSU.skinpack && OSU.skinpack.updateInput) OSU.skinpack.updateInput(S.held);
    tickCountdown();
    if (!hudEl) return;
    var acc = OSU.acc();
    if (hud.score && hudCache.score !== S.score) {
      /* 原版分数是皮肤数字拼的（skin.ini 的 ScorePrefix），没数字图才退回文本。
         ScoreV1（stable 默认）是 8 位定宽补零：00012345；V2 才用千分位 */
      /* V1 是 8 位，比 V2 的千分位长得多，字号要压一档才不撞边 */
      hud.score.classList.toggle('is-v1', OSU.scoreMode() === 'v1');
      var sTxt = OSU.scoreMode() === 'v1'
        ? String(Math.max(0, Math.round(S.score))).padStart(8, '0')
        : U.fmt(S.score);
      var sHtml = skinDigits(sTxt);
      if (sHtml) { if (hudCache.sHtml !== sHtml) { hud.score.innerHTML = sHtml; hudCache.sHtml = sHtml; } }
      else hud.score.textContent = sTxt;
      hudCache.score = S.score;
    }
    if (hud.combo && hudCache.combo !== S.combo) {
      var cHtml = skinDigits(String(S.combo), 'combo');
      if (cHtml) { if (hudCache.cHtml !== cHtml) { hud.combo.innerHTML = cHtml; hudCache.cHtml = cHtml; } }
      else hud.combo.textContent = S.combo;
      if (hud.combo.parentNode) hud.combo.parentNode.classList.toggle('is-zero', !S.combo);
      hudCache.combo = S.combo;
    }
    if (hud.acc && Math.abs(hudCache.acc - acc) > 0.005) {
      /* 原版精度也是皮肤数字拼的：xx.xx% 全走 score-N / percent 图，缺图回退文本 */
      var accStr = acc.toFixed(2) + '%';
      var aHtml = skinDigits(accStr);
      if (aHtml) { if (hudCache.aHtml !== aHtml) { hud.acc.innerHTML = aHtml; hudCache.aHtml = aHtml; } }
      else hud.acc.textContent = accStr;
      /* 准度条：120ms 内 acc>97 绿、90–97 青、<90 转黄；宽度就是准度 */
      if (hud.accbar) {
        hud.accbar.style.width = acc.toFixed(2) + '%';
        hud.accbar.style.background = 'hsl(' + Math.round(acc < 85 ? 38 : 20 + (acc - 85) * 5.6) + ', 70%, 58%)';
      }
      hudCache.acc = acc;
      if (hud.rank && OSU.rankOf) {
        var rk = OSU.rankOf(acc, S.failed);
        if (hudCache.rank !== rk) {
          hud.rank.textContent = rk; hud.rank.setAttribute('data-rank', rk);
          hud.rank.classList.toggle('is-off', !(S.judged > 0));
          hudCache.rank = rk;
        }
      }
      if (hud.hits) {
        var c = S.counts || {};
        var order = S.mode === 'mania' ? ['PERFECT', 'GREAT', 'GOOD', 'OK', 'MEH', 'MISS'] : ['GREAT', 'OK', 'MEH', 'MISS'];
        var cls = { PERFECT: 'h-great', GREAT: 'h-great', GOOD: 'h-ok', OK: 'h-ok', MEH: 'h-meh', MISS: 'h-miss' };
        var hk = order.map(function (k) { return (c[k] || 0); }).join('|');
        if (hudCache.hits !== hk) {
          hud.hits.innerHTML = order.map(function (k) {
            return '<span class="' + cls[k] + '"><b>' + (c[k] || 0) + '</b>' + k + '</span>';
          }).join('');
          hud.hits.classList.toggle('is-off', !(S.judged > 0));
          hudCache.hits = hk;
        }
      }
    }
    /* 实时 pp：osu! 玩家最看重的那个数，用当前 acc/combo 估算（MOD 已计入） */
    if (hud.pp && OSU.pp && S.chart) {
      var pv = OSU.livePp ? OSU.livePp(S.chart) : OSU.pp(S.chart);
      if (hudCache.pp !== pv) {
        if (hudCache.pp >= 0 && hud.ppd) {
          var d = pv - hudCache.pp;
          if (Math.abs(d) >= 1) {
            hud.ppd.textContent = (d > 0 ? '+' : '') + d + 'pp';
            hud.ppd.className = d > 0 ? 'up' : 'down';
            clearTimeout(hud.ppd._t);
            hud.ppd._t = setTimeout(function () { if (hud.ppd) hud.ppd.className = ''; }, 900);
          }
        }
        hud.pp.textContent = pv;
        hudCache.pp = pv;
      }
    }
    var frac = S.songEnd ? U.clamp(S.songTime / S.songEnd, 0, 1) : 0;
    if (hud.prog && Math.abs(hudCache.prog - frac) > 0.002) { hud.prog.style.width = (frac * 100).toFixed(2) + '%'; hudCache.prog = frac; }
    var hpf = U.clamp(S.displayHealth, 0, 100);
    /* 换皮后重算一次：2 = 用皮肤血条，1 = 原渐变 */
    var skName = OSU.skinpack ? (OSU.skinpack.name || '') : '';
    if (hud.hp && hud.hp.parentNode && !hudCache.fillW && hud.hp.parentNode._fillW) hudCache.fillW = hud.hp.parentNode._fillW;
    if (hud.hp && hudCache.skinBarName !== skName) {
      hudCache.skinBarName = skName;
      hudCache.skinBar = skinHpBar() ? 2 : 1;
    }
    if (hud.hp && Math.abs(hudCache.hp - hpf) > 0.6) {
      var fW = hudCache.fillW || (hud.hp.parentNode && hud.hp.parentNode._fillW) || 1;
      hud.hp.style.width = (hpf * fW).toFixed(1) + '%';
      var mkEl = hud.hp.parentNode && hud.hp.parentNode.querySelector('.hud-mark');
      if (mkEl) mkEl.style.left = hpf.toFixed(1) + '%';
      /* 有皮肤血条就用图；没有才走"越低越红"的渐变 */
      if (hudCache.skinBar === 2) {
        var PP = OSU.skinpack;
        var dk = hpf < 10 ? 'scorebarKiDanger2' : (hpf < 30 ? 'scorebarKiDanger' : '');
        var fillKey = (dk && PP.img(dk)) ? dk : 'scorebarColour';
        if (PP.img(fillKey)) {
          if (hudCache.hpFillKey !== fillKey) {
            hud.hp.style.backgroundColor = 'transparent';
            hud.hp.style.backgroundImage = 'url(' + PP.url(fillKey) + ')';
            hud.hp.style.backgroundSize = '100% 100%';
            hud.hp.style.backgroundPosition = 'left center';
            hud.hp.style.backgroundRepeat = 'no-repeat';
            hudCache.hpFillKey = fillKey;
          }
          /* 危险血量：原版是发红 + 闪 */
          hud.hp.style.opacity = fillKey === 'scorebarKiDanger2'
            ? String(0.45 + 0.55 * Math.abs(Math.sin(S.songTime * 3.2)))
            : '1';
        }
      } else hud.hp.style.background = 'hsl(' + Math.round(2 + hpf * 1.18) + ', 62%, 56%)';
      var kiEl = hud.hp.parentNode && hud.hp.parentNode.querySelector('.hud-ki');
      if (kiEl) {
        if (hudCache.kiW == null || hpf > hudCache.kiW) hudCache.kiW = hpf;
        else hudCache.kiW = Math.max(hpf, hudCache.kiW - 0.9);
        kiEl.style.width = (hudCache.kiW * fW).toFixed(1) + '%';
        kiEl.style.opacity = (hudCache.kiW - hpf > 0.3) ? '.85' : '0';
      }
      hudCache.hp = hpf;
    }
    var cur = U.clamp(S.songTime, 0, S.songEnd || 0);
    var tkey = Math.floor(cur) + '|' + Math.round(S.songEnd || 0);
    if (hudCache.tkey !== tkey) {
      hudCache.tkey = tkey;
      /* 鼓键高度可能随模式变化，HUD 得贴着它上沿 */
      try {
        var pe = document.getElementById('osu-pads');
        var ph = pe ? pe.offsetHeight : 0;
        if (ph && hudCache.ph !== ph) { hudCache.ph = ph; document.documentElement.style.setProperty('--osu-pads-h', ph + 'px'); }
      } catch (e) {}
      if (hud.tcur) hud.tcur.textContent = mmss(cur);
      if (hud.tend) hud.tend.textContent = '-' + mmss(Math.max(0, (S.songEnd || 0) - cur));
    }
  };

  /* 切到后台自动暂停：回来时停在 PAUSED，点继续仍走 3-2-1，不会白吃一串 miss */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && S.running && !S.paused) { G.pause(true); return; }
    /* 切回来时浏览器会释放 wake lock，还在玩就重新申请 */
    if (!document.hidden && S.running && !S.paused) wakeOn();
  });

  var resumeTimer = 0;

  G.pause = function (force) {
    if (!S.running) return;
    /* 回放：暂停就是停回放时钟，不弹暂停菜单。
       回放条上本来就有 ❚❚，再弹一层 PAUSED 面板就是两个暂停键叠在一起 */
    if (S.replay) {
      if (OSU.replay && OSU.replay.setHold) OSU.replay.setHold(!S.replay.hold);
      return;
    }
    if (S.paused && !force) return G.resume();
    if (resumeTimer) { clearInterval(resumeTimer); resumeTimer = 0; }
    S.countdown = 0;
    OSU.ui.showCountdown(0);
    S.paused = true;
    if (bgVideo) { try { bgVideo.pause(); } catch (e) {} }
    if (OSU.dropTouches) OSU.dropTouches();   /* 暂停时松开所有触点，免得住手卡键 */
    OSU.audio.suspend();
    wakeOff();
    OSU.ui.showPause(true);
  };

  /* 继续：原版是秒接（只有从选曲进谱面才数 3-2-1），暂停后继续再数一遍纯属添乱 */
  G.resume = function () {
    if (!S.running) return;
    if (resumeTimer) { clearInterval(resumeTimer); resumeTimer = 0; }
    S.countdown = 0;
    OSU.ui.showCountdown(0);
    OSU.ui.showPause(false);
    S.paused = false;
    if (bgVideo) { try { bgVideo.play().catch(function () {}); } catch (e) {} }
    OSU.audio.resume();
    wakeOn();
    S.lastFrame = performance.now();
    /* 暂停期间墙钟/音频都没走，重新锚定，避免继续那一帧跳一大段 */
    if (S.clockMode === 'wall') {
      S.wallClockAnchor = S.lastFrame;
      S.wallSongAnchor = S.songTime || 0;
    }
    requestAnimationFrame(G.loop);
  };

  G.quit = function () {
    if (resumeTimer) { clearInterval(resumeTimer); resumeTimer = 0; }
    S.countdown = 0;
    OSU.ui.showCountdown(0);
    S.running = false;
    S.paused = false;
    if (bgVideo) { try { bgVideo.pause(); } catch (e) {} }
    if (OSU.audio && OSU.audio.slideOn) OSU.audio.slideOn(false);
    if (OSU.dropTouches) OSU.dropTouches();
    S.loopId++;
    wakeOff();
    OSU.audio.stopBuffer();
    OSU.ui.showPause(false);
    /* 从编辑器发起的试玩，退出后回到编辑器继续编，而不是被丢回主菜单 */
    if (S.chart && S.chart.from === 'editor' && window.Osu && Osu.editor) Osu.editor.open();
    else OSU.ui.showView('menu');
  };

  G.finish = function (isFailed) {
    if (!S.running) return;
    if (resumeTimer) { clearInterval(resumeTimer); resumeTimer = 0; }
    S.running = false;
    if (bgVideo) { try { bgVideo.pause(); } catch (e) {} }
    S.loopId++;
    wakeOff();
    OSU.audio.stopBuffer();
    OSU.audio.suspend();
    /* 未判定的对象补 miss —— 必须在 save 之前，
       这样这些 MISS 也会被录进事件流，回放才和原局一模一样 */
    if (!S.replayMode && !S.wasReplay) {
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.judged) continue;
        n.judged = true;
        if (n.headJudged && n.holding) { n.holding = false; continue; }
        OSU.addMiss(0, 0);
      }
    }
    /* 回放本身不再补 miss：事件流里已经带着原局补的那些，补第二遍判定数就翻倍 */
    if (OSU.replay && OSU.replay.active()) {
      OSU.replay.save(S.chart, { score: S.score, acc: OSU.acc(), maxCombo: S.maxCombo, failed: isFailed });
      /* 记下"这局确实存进回放了"：写失败（配额满）时 stamp=0，结算页就不亮 REPLAY，
         免得点进去放的是上一次的旧记录 —— 那就是一片空场 */
      S.replayStamp = OSU.replay.stamp || 0;
    }
    OSU.ui.showResult(isFailed);
  };

})();
