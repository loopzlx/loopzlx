/* osu-replay.js —— 成绩回放（录制判定事件流，回放时只重演判定、不接管输入）
 * 录制：osu-core 的 addHit / addMiss 会调 OSU.replay.record()
 * 回放：game loop 检测 S.replay，走 OSU.replay.tick()，判定事件由录制驱动
 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var KEY = 'osu.replay.v2';
  var MAX_KEEP = 2;
  var S = OSU.S;
  var live = null;

  var R = OSU.replay = {};
  var CODE = ['PERFECT', 'GREAT', 'GOOD', 'OK', 'MEH', 'MISS', 'BREAK'];

  /* ---------------- 录制 ---------------- */
  R.begin = function (chart, mode) {
    R.stamp = 0;   /* 新一局开始先清掉上一局的回放戳，别让旧记录冒充这一局 */
    live = {
      events: [], mode: mode,
      title: (chart && chart.title) || 'untitled',
      version: (chart && chart.version) || '',
      startedAt: Date.now()
    };
  };
  R.record = function (code, x, y, t) {
    if (!live) return;
    if (live.events.length > 6000) return;
    /* 时间存毫秒：以前四舍五入到整数秒，0.5s 内的连打全挤在同一时刻，
       回放判定、音符配对全歪（markNote 只认 ±0.3s） */
    var tt = Math.round((t != null ? t : (S.songTime || 0)) * 1000);
    /* 新记录存判定名（'GREAT' / 'MISS' …）；旧记录存的是数字下标，读取时兼容 */
    var c = (typeof code === 'string') ? code : (CODE[code] || 'PERFECT');
    live.events.push([tt, c, Math.round(x || 0), Math.round(y || 0)]);
  };
  R.active = function () { return !!live; };
  R.abort = function () { live = null; };

  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return []; } }

  /* 音符上的运行时字段（judged / fadeOut / holding …）不该进存档：
     它们占地方、也是"回放里音符一开局就全消失"的来源 */
  var RUNTIME = ['judged', 'judgeKey', 'fadeOut', 'holding', 'broken', 'hits', 'spins', 'headJudged', 'active', 'lastAngle', 'bonusRotations', 'peakSpeed', 'eventIndex', 'events', 'rotation'];
  function cleanObjects(list) {
    var out = clone(list || []);
    for (var i = 0; i < out.length; i++) {
      var o = out[i];
      if (!o || typeof o !== 'object') continue;
      for (var k = 0; k < RUNTIME.length; k++) { try { delete o[RUNTIME[k]]; } catch (e) {} }
    }
    return out;
  }

  function itemIdOf(chart) {
    if (!chart) return null;
    return (chart.itemId != null ? chart.itemId : (chart.__itemId != null ? chart.__itemId : null));
  }

  function slimChart(chart) {
    if (!chart) return null;
    var id = itemIdOf(chart);
    /* 音符一律写进记录：以前曲库谱面只存 itemId、回放时再按 id 回查，
       曲库没恢复完 / 难度名对不上 / 条目被重导入换了 id 都会查不到，
       结果就是能点进去但场上一颗音符都没有（用户反复反馈的"回放什么也没有"）。
       一条 4 分钟谱面 ~100KB，留两条没问题；但滑条极多的硬谱能到 1MB+，
       超了才退回"只存 itemId"，回放时照旧回曲库查（查不到会明确提示，不会放空场）。 */
    var objs = cleanObjects(chart.objects);
    if (id != null && objs.length && JSON.stringify(objs).length > 700000) objs = [];
    return {
      title: chart.title, artist: chart.artist, version: chart.version,
      bpm: chart.bpm, length: chart.length, od: chart.od, cs: chart.cs, hp: chart.hp,
      objects: objs,
      demo: !!chart.demo, replay: 1,
      itemId: id
    };
  }
  function fullChart(sc) {
    if (!sc) return null;
    return {
      title: sc.title, artist: sc.artist, version: sc.version,
      bpm: sc.bpm, length: sc.length, od: sc.od, cs: sc.cs, hp: sc.hp,
      objects: cleanObjects(sc.objects), replay: 1, demo: !!sc.demo,
      itemId: (sc.itemId != null ? sc.itemId : null)
    };
  }

  /* 只认 v2：老记录（整秒时间戳 / 缺谱面对象 / 失败局只录到一两条）读出来就是一片空白，
     与其让 REPLAY 按钮亮着点进去放空气，不如当它不存在 */
  function read() {
    try {
      var arr = JSON.parse(localStorage.getItem(KEY) || '[]') || [];
      return arr.filter(function (r) {
        if (!r || r.v !== 2 || !r.chart || !(r.events || []).length) return false;
        /* 谱面数据必须能找回来：要么记录里带音符，要么有曲库 itemId 可回查。
           两者都没有的记录点进去只能放空气，直接在读取时丢掉 */
        if (!((r.chart.objects || []).length > 0 || r.chart.itemId != null || r.chart.demo)) return false;
        /* 事件稀得离谱的记录（开局就挂、只录到下几条 MISS）放出来同样是空场：
           音符数已知时要求至少 15% 的判定，老记录没有 noteCount 就跳过这条检查 */
        var n = r.noteCount || 0;
        if (n >= 20 && r.events.length < n * 0.15) return false;
        return true;
      });
    } catch (e) { return []; }
  }
  function write(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr)); } catch (e) {
      /* 配额满：只留最新一条，再不行就放弃存谱面 */
      try {
        var one = arr.slice(0, 1);
        localStorage.setItem(KEY, JSON.stringify(one));
      } catch (e2) {}
    }
  }

  R.save = function (chart, meta) {
    R.stamp = 0;
    if (!live || !live.events.length) return null;
    /* 失败局不存回放：录到的只有开局那一两条判定，放出来是一片空白，
       原版结算里失败也不给 replay（用户明确吐槽过） */
    if (meta && meta.failed) { live = null; return null; }
    var rec = {
      v: 2, at: live.startedAt, mode: live.mode,
      title: live.title, version: live.version,
      score: Math.round((meta && meta.score) || S.score || 0),
      acc: meta && meta.acc, maxCombo: (meta && meta.maxCombo) || S.maxCombo || 0,
      mods: S.mods || {}, speed: S.speed || 1,
      dur: Math.round(S.songTime || 0),
      /* 这一局场上到底有多少颗音符：回放前拿它核对，谱面没存全就直接说，不放空气 */
      noteCount: (S.notes || []).length,
      events: live.events,
      chart: slimChart(chart)
    };
    var arr = read();
    arr.unshift(rec);
    write(arr.slice(0, MAX_KEEP));
    live = null;
    /* 写完读回来核对：配额满时 setItem 是静默失败的，记录没落盘就不能让 REPLAY 亮着 */
    var back = read();
    R.stamp = (back[0] && back[0].at === rec.at) ? rec.at : 0;
    return R.stamp ? rec : null;
  };

  /* 本次结算对应的回放戳：只有它就是刚才这一局，REPLAY 才有意义 */
  R.stamp = 0;

  R.list = function () { return read(); };
  R.latest = function () { return read()[0] || null; };
  R.clear = function () { try { localStorage.removeItem(KEY); } catch (e) {} };

  /* ---------------- 回放 ---------------- */
  /* 谱面只有对象数据，音频 / 背景要按导入时的库条目找回来，否则回放是无声的 */
  function itemOf(chart) {
    var id = chart && chart.itemId;
    if (id == null || !OSU.ui || !OSU.ui.itemById) return null;
    return OSU.ui.itemById(id);
  }
  function audioAt(t) {
    var buf = S.chart && S.chart.song && S.chart.song.bufferRef;
    if (!buf) return;
    OSU.audio.playBuffer(buf, S.speed || 1, Math.max(0, t || 0), OSU.audio.now() + 0.02);
  }

  function toast(m) {
    if (OSU.ui && OSU.ui.toast) { try { OSU.ui.toast(m); return; } catch (e) {} }
    OSU.log && OSU.log('REPLAY // ' + m);
  }
  /* 记录里的谱面对象丢了（老记录 / 存盘被裁剪）：按 itemId 或 标题+版本 回曲库把音符找回来 */
  function recoverObjects(chart) {
    var it = itemOf(chart);
    var pool = [];
    if (it && it.charts) pool = it.charts;
    else {
      var lib = OSU.library || [];
      for (var i = 0; i < lib.length; i++) {
        var t = String(lib[i].title || '').toLowerCase();
        if (t === String(chart.title || '').toLowerCase()) { pool = lib[i].charts || []; break; }
      }
    }
    function take(c) {
      chart.objects = cleanObjects(c.objects);
      chart.bpm = c.bpm || chart.bpm;
      chart.length = c.length || chart.length;
      chart.timingPoints = c.timingPoints; chart.kiai = c.kiai; chart.breaks = c.breaks;
      chart.stackLeniency = c.stackLeniency; chart.colours = c.colours;
      chart.sliderMultiplier = c.sliderMultiplier;
      return true;
    }
    var k, c;
    /* 先按难度名精确对（同名谱面集里挑对那一张） */
    for (k = 0; k < pool.length; k++) {
      c = pool[k];
      if (!c || !(c.objects && c.objects.length)) continue;
      if (chart.version && c.version && c.version !== chart.version) continue;
      return take(c);
    }
    /* 难度名对不上（重导入改过版本名）：按音符数最接近的那张兜底，
       总比让人对着一场空气强 */
    var best = null, bestD = 1e9;
    for (k = 0; k < pool.length; k++) {
      c = pool[k];
      if (!c || !(c.objects && c.objects.length)) continue;
      var d = chart.noteCount ? Math.abs(c.objects.length - chart.noteCount) : 0;
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) return take(best);
    return false;
  }

  R.play = function (idx, opt) {
    opt = opt || {};
    var arr = read();
    var rec = arr[idx || 0];
    if (!rec || !rec.chart) { OSU.log && OSU.log('REPLAY // 没有可回放的记录'); return false; }
    /* 旧记录记的是整数秒，读出来乘 1000 就当毫秒用，别让老回放直接失效 */
    var evs = rec.events || [];
    if (evs.length && evs[evs.length - 1][0] < 900) {
      evs = evs.map(function (e) { var c = e.slice(); c[0] = Math.round(c[0] * 1000); return c; });
      rec.events = evs;
    }
    var chart = fullChart(rec.chart);
    chart.demo = !!rec.chart.demo;
    chart.replay = 1;
    /* 一条事件的"回放"等于一片空白，宁可说清楚也不放空气 */
    if ((rec.events || []).length < 2) {
      toast(OSU.i18n && OSU.i18n.lang() === 'en' ? 'That replay is incomplete' : '这段回放数据不完整');
      return false;
    }
    if (!chart.objects.length && !recoverObjects(chart)) {
      toast(OSU.i18n && OSU.i18n.lang() === 'en' ? 'Replay is missing its beatmap' : '回放缺少谱面数据');
      return false;
    }
    var it = itemOf(chart);
    if (it) {
      chart.bgUrl = it.bgUrl || chart.bgUrl;
      chart.bgBlob = it.bgBlob || null;
      if (it.bufferRef) chart.song = { bufferRef: it.bufferRef };
    }
    S.mods = rec.mods || {};
    /* 开局前先试建一遍音符：谱面存了一半 / 难度对不上的话，进去就是一整场空气，
       与其让人盯着空轨道，不如留在结算页说清楚 */
    var probe = [];
    try { probe = OSU.bm.buildNotes(chart, rec.mode) || []; } catch (e) { probe = []; }
    if (!probe.length) {
      toast(OSU.i18n && OSU.i18n.lang() === 'en' ? 'Replay is missing its beatmap' : '回放缺少谱面数据');
      return false;
    }
    /* 回放不数 3-2-1（拖动进度条时更不能每次都重数一遍） */
    OSU.game.start(chart, rec.mode, { skipCountdown: true });
    /* 回放按录制时的速度走，别被当前设置里的播放速度改掉 */
    S.speed = rec.speed || 1;
    if (!S.notes || !S.notes.length) {
      /* 兜底：start 之后仍然没有音符，直接退出，别停在空场景里 */
      if (OSU.game && OSU.game.quit) OSU.game.quit();
      toast(OSU.i18n && OSU.i18n.lang() === 'en' ? 'That replay has no notes' : '这段回放没有音符');
      OSU.log && OSU.log('REPLAY // no notes for ' + rec.title);
      return false;
    }
    if (chart.song && chart.song.bufferRef) audioAt(0);
    if (it && !it.bufferRef && it.audioBlob) {
      OSU.audio.decode(it.audioBlob).then(function (buf) {
        it.bufferRef = buf;
        if (S.chart === chart && S.replay) { chart.song = { bufferRef: buf }; audioAt(S.replay.t); }
      }).catch(function () {});
    }
    S.replay = { ev: rec.events, i: 0, rec: rec, idx: idx || 0, meta: { title: rec.title, version: rec.version },
                 t: S.songTime || 0, lastPerf: 0, rate: opt.rate || 1, hold: !!opt.hold };
    S.replayMode = true;
    S.wasReplay = true;
    R.syncBar();
    var lbl = document.getElementById('osu-play-mode');
    if (lbl) lbl.textContent = 'REPLAY · ' + (rec.title || '') + ' · ' + (rec.mode || '').toUpperCase();
    OSU.log && OSU.log('REPLAY // ' + (rec.title || '') + ' · ' + rec.events.length + ' 判定');
    return true;
  };

  /* 回放中把已判定的音符标记为 consumed，让画面正确消失 */
  function markNote(t, res, ex, ey) {
    var impl = OSU.modes[S.mode] || {};
    var best = null, bestS = 1e9, bestD = 1e9, i;
    for (i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.judged) continue;
      var d = Math.abs((n.time || 0) - t);
      /* 长条（taiko 鼓滚 / mania hold）：判定是在尾巴上记的，按起点比时间永远配不上，
         结果收尾时被当成漏掉补 MISS，回放的 acc 和判定数就比原局多出几条 */
      if (n.endTime && t >= (n.time || 0) - 0.1 && t <= n.endTime + 0.1) d = 0;
      if (d > 0.3) { if (best) break; continue; }
      /* 时间接近时用击打点横坐标挑：mania 同拍多列、taiko 连打都在同一瞬间，
         只按时间挑会认错音符，回放里就会出现"消失的是另一列" */
      var s = d;
      if (ex != null && impl.hitPoint) {
        try { s = d + Math.abs(impl.hitPoint(n).x - ex) / 700; } catch (e) {}
      }
      if (s < bestS) { bestS = s; bestD = d; best = n; }
    }
    if (best && bestD <= 0.3) { best.judged = true; best.judgeKey = res; }
    /* 同一时刻的长条（鼓滚 / hold）：事件可能只配到一个，剩下的同段长条也一并收掉，
       否则它会一直挂在画面上，直到结尾被当成漏打 */
    for (i = 0; i < S.notes.length; i++) {
      var m = S.notes[i];
      if (m.judged || !m.endTime) continue;
      if (t < (m.time || 0) - 0.1 || t > m.endTime + 0.1) continue;
      if (ex != null && impl.hitPoint) {
        try { if (Math.abs(impl.hitPoint(m).x - ex) > 90) continue; } catch (e) {}
      }
      m.judged = true; m.judgeKey = res;
    }
  }

  /* MISS 事件：按时间顺序收掉最早一个"已经过点"的未判音符。
     用按时间找最近的做法会漏（判定被拖到 0.3s 以外时找不到），
     漏下的音符会在收尾时再补一次 miss，判定数就翻倍了。 */
  function markMiss(t) {
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.judged) continue;
      if ((n.time || 0) <= t + 0.06) { n.judged = true; n.judgeKey = 'MISS'; return; }
      return;
    }
  }

  R.tick = function (t, drainAll) {
    var r = S.replay;
    if (!r) return;
    updateBar(false);
    var guard = 0, limit = drainAll ? 6000 : 200;
    /* Normal frames stay bounded; seek reconstruction must consume every event up to target.
       Saved recordings are capped at 6000 events, so this synchronous drain is finite. */
    var tms = t * 1000;
    while (r.i < r.ev.length && r.ev[r.i][0] <= tms && guard++ < limit) {
      var e = r.ev[r.i++];
      var et = e[0] / 1000;
      var raw = e[1];
      var res = (typeof raw === 'string') ? raw : (CODE[raw] || 'PERFECT');
      var miss = (res === 'MISS' || res === 'BREAK' || raw === 5 || raw === 6);
      /* 回放里接盘跟着录制到的击打位置走，不然水果全接住了接盘却纹丝不动 */
      var vw = OSU.game && OSU.game.view && OSU.game.view.w;
      if (S.mode === 'catch' && e[2] && vw) {
        S.plateX = Math.max(0, Math.min(1, e[2] / vw));
      }
      if (miss) {
        markMiss(et);
        OSU.addMiss(e[2], e[3], res === 'BREAK');
      } else {
        markNote(et, res, e[2], e[3]);
        OSU.addHit(res, e[2], e[3]);
      }
    }
  };

  R.inReplay = function () { return !!S.replay; };
  R.endCleanup = function () { S.replay = null; S.replayMode = false; R.syncBar(); };

  /* ---------------- 回放时钟 / 拖动 / 倍速 ---------------- */
  var RATES = [0.5, 1, 1.5, 2, 4];
  var bar = null, dragging = false, lastBarAt = 0;

  /* 回放时钟：正常掉帧按实际流逝推进；后台/长停顿不把休眠时间灌进回放。 */
  R.clock = function () {
    var r = S.replay;
    if (!r) return S.songTime || 0;
    var now = performance.now();
    var dt = 0;
    if (r.lastPerf) {
      var elapsed = Math.max(0, (now - r.lastPerf) / 1000);
      /* >500ms 视为后台暂停或页面挂起，恢复时只重锚，不跳播。 */
      dt = elapsed <= 0.5 ? elapsed : 0;
    }
    r.lastPerf = now;
    if (document.hidden) return r.t;
    if (!r.hold && !dragging) r.t += dt * (S.speed || 1) * (r.rate || 1);
    return r.t;
  };

  function noop() {}
  var saved = null;
  function quiet(on) {   /* 快进重演时不要出声 / 不要溅一屏粒子 */
    if (on) {
      saved = { h: OSU.audio.hitSfx, p: OSU.popup, s: OSU.spark };
      OSU.audio.hitSfx = noop; OSU.popup = noop; OSU.spark = noop;
    } else if (saved) {
      OSU.audio.hitSfx = saved.h; OSU.popup = saved.p; OSU.spark = saved.s; saved = null;
    }
  }

  /* 暂停 / 继续：回放时钟停住时音频也要停，否则画面停了歌还在放 */
  R.setHold = function (on) {
    var r = S.replay;
    if (!r) return;
    r.hold = !!on;
    if (r.hold) { try { OSU.audio.stopBuffer(); } catch (e) {} }
    else audioAt(r.t);
    updateBar(true);
  };

  /* 跳到 t 秒：往回跳要重建整局状态，所以统一重开 + 把 t 之前的录制事件静音重演一遍 */
  R.seek = function (t) {
    var r = S.replay;
    if (!r) return;
    var keep = { rate: r.rate, hold: r.hold }, idx = r.idx;
    var tgt = Math.max(-1.6, Math.min(t, S.songEnd || t));
    quiet(true);
    try {
      if (!R.play(idx, keep)) return;
      var n = S.replay;
      n.t = tgt; S.songTime = tgt; n.lastPerf = 0;
      R.tick(tgt, true);
      /* 音频跟着跳：不重放 buffer 的话，拖完进度条画面在 1:20，歌还在 0:00 */
      if (!n.hold) audioAt(tgt); else { try { OSU.audio.stopBuffer(); } catch (e) {} }
    } finally { quiet(false); }
    if (OSU.resetFx) OSU.resetFx();
    S.displayHealth = S.health;
    updateBar(true);
  };

  function fmt(sec) { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }

  function buildBar() {
    if (bar) return bar;
    var play = document.getElementById('osu-play');
    if (!play) return null;
    bar = document.createElement('div');
    bar.id = 'osu-replay-bar';
    bar.className = 'osu-replay-bar';
    bar.hidden = true;
    bar.innerHTML =
      '<button type="button" class="osu-btn ghost small" id="orp-toggle" aria-label="Pause / play replay">❚❚</button>' +
      '<input type="range" id="orp-seek" min="0" max="1000" step="1" value="0" aria-label="Replay position">' +
      '<span class="orp-time" id="orp-time">0:00 / 0:00</span>' +
      '<span class="orp-rates" id="orp-rates">' + RATES.map(function (v) {
        return '<button type="button" class="orp-rate" data-rate="' + v + '">' + v + '×</button>';
      }).join('') + '</span>';
    var wrap = document.getElementById('osu-board-wrap');
    play.insertBefore(bar, wrap || null);

    var seek = bar.querySelector('#orp-seek'), tog = bar.querySelector('#orp-toggle');
    function posToTime() { return (seek.value / 1000) * (S.songEnd || 0); }
    seek.addEventListener('input', function () {
      dragging = true;
      bar.querySelector('#orp-time').textContent = fmt(posToTime()) + ' / ' + fmt(S.songEnd || 0);
    });
    seek.addEventListener('change', function () { dragging = false; R.seek(posToTime()); seek.blur(); });
    tog.addEventListener('click', function () { if (S.replay) R.setHold(!S.replay.hold); });
    bar.querySelector('#orp-rates').addEventListener('click', function (e) {
      var b = e.target.closest('.orp-rate');
      if (b && S.replay) { S.replay.rate = parseFloat(b.dataset.rate) || 1; updateBar(true); }
    });
    /* ← → 快退 / 快进 5 秒，空格暂停（回放里不接管输入，这几个键不会和玩法冲突）；捕获阶段先于玩法的按键监听 */
    window.addEventListener('keydown', function (e) {
      if (!S.replay || !S.running) return;
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault(); e.stopImmediatePropagation();
        R.seek(S.replay.t + (e.code === 'ArrowLeft' ? -5 : 5));
      } else if (e.code === 'Space') {
        e.preventDefault(); e.stopImmediatePropagation();
        R.setHold(!S.replay.hold);
      }
    }, true);
    return bar;
  }

  function updateBar(force) {
    var r = S.replay;
    if (!bar || !r) return;
    var now = performance.now();
    if (!force && now - lastBarAt < 80) return;
    lastBarAt = now;
    var end = S.songEnd || 1;
    if (!dragging) {
      bar.querySelector('#orp-seek').value = String(Math.round(Math.max(0, Math.min(1, r.t / end)) * 1000));
      bar.querySelector('#orp-time').textContent = fmt(r.t) + ' / ' + fmt(end);
    }
    bar.querySelector('#orp-toggle').textContent = r.hold ? '▶' : '❚❚';
    var rs = bar.querySelectorAll('.orp-rate');
    for (var i = 0; i < rs.length; i++) rs[i].classList.toggle('is-on', parseFloat(rs[i].dataset.rate) === (r.rate || 1));
  }

  /* 有回放就显示控制条，没有就藏起来（G.start / endCleanup / play 都会调） */
  R.syncBar = function () {
    var b = buildBar();
    /* 回放里的暂停只有一个入口：控制条上的 ❚❚。
       HUD 那个按钮留着会变成"两个暂停键"，按下去还弹暂停菜单 */
    var pb = document.getElementById('osu-btn-pause');
    if (pb) pb.hidden = !!S.replay;
    if (!b) return;
    b.hidden = !S.replay;
    dragging = false;
    if (S.replay) updateBar(true);
  };

  /* 结果页用于判断"这次成绩是否有回放可看" */
  R.matches = function (score, title) {
    var rec = read()[0];
    if (!rec) return false;
    var rt = String(rec.title || '').trim(), ct = String(title || '').trim();
    return Math.abs((rec.score || 0) - (score || 0)) < 2 && (!ct || rt === ct);
  };
})();
