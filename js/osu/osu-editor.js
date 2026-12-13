/* osu-editor.js —— 简化谱面编辑器
   mania：4K/5K/7K 步进网格（16 小节 × 1/4 拍）
   std：512×384 判定区点位置放圈，时间游标决定落点时间
   试玩走 demo chart（合成节拍伴奏），导出标准 .osu（Mode 3 / Mode 0）。 */
var OSUE = window.Osu = window.Osu || {};

(function () {
  'use strict';

  var KEY = 'osu_editor_draft_v1';
  var ROWS = 64, DIV = 4, COLSETS = [4, 5, 7];
  var S = null;                     /* 当前草稿 */
  var els = {};
  var built = false;
  var hist = [], hi = -1;           /* 撤销栈：存 notes 快照 */
  var stdT = 0;                     /* std 时间游标（ms） */
  var cv, ctx2d;

  function $(id) { return document.getElementById(id); }
  function en() { return !!(window.OSU && OSU.i18n && OSU.i18n.lang() === 'en'); }
  function ja() { return !!(window.OSU && OSU.i18n && OSU.i18n.lang() === 'ja'); }
  function T(zh, e, j) { return en() ? e : (ja() ? (j || e) : zh); }
  function toast(m) { if (window.OSU && OSU.ui && OSU.ui.toast) OSU.ui.toast(m); }
  function key(r, l) { return r + ':' + l; }

  function fresh() {
    return { mode: 'mania', title: '', artist: '', bpm: 120, offset: 0, cols: 4, mania: {}, std: [] };
  }

  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    S = fresh();
    if (o && typeof o === 'object') {
      S.title = o.title || ''; S.artist = o.artist || '';
      S.bpm = +o.bpm || 120; S.offset = +o.offset || 0;
      S.cols = COLSETS.indexOf(+o.cols) >= 0 ? +o.cols : 4;
      S.mode = o.mode === 'std' ? 'std' : 'mania';
      /* 兼容 v7.60 的 notes 字段 */
      S.mania = o.mania || o.notes || {};
      S.std = Array.isArray(o.std) ? o.std.filter(function (n) {
        return n && isFinite(n.t) && isFinite(n.x) && isFinite(n.y);
      }) : [];
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  /* ---------------- 撤销 ---------------- */
  function snap() { return JSON.stringify(S.mode === 'std' ? S.std : S.mania); }
  function restore(str) {
    if (S.mode === 'std') S.std = JSON.parse(str);
    else S.mania = JSON.parse(str);
    renderAll();
    save();
  }
  function push() {
    var cur = snap();
    if (hi >= 0 && hist[hi] === cur) return;
    hist = hist.slice(0, hi + 1);
    hist.push(cur);
    if (hist.length > 80) hist.shift();
    hi = hist.length - 1;
    syncUndo();
  }
  function undo() { if (hi > 0) { hi--; restore(hist[hi]); syncUndo(); } }
  function redo() { if (hi >= 0 && hi < hist.length - 1) { hi++; restore(hist[hi]); syncUndo(); } }
  function syncUndo() {
    if (els.undo) els.undo.disabled = hi <= 0;
    if (els.redo) els.redo.disabled = hi < 0 || hi >= hist.length - 1;
  }

  /* ---------------- mania ---------------- */
  function timeOf(row) { return S.offset / 1000 + row * (60 / S.bpm) / DIV; }

  function noteCount() {
    return S.mode === 'std' ? S.std.length
      : Object.keys(S.mania).filter(function (k) { return S.mania[k]; }).length;
  }

  function buildGrid() {
    var g = els.grid;
    if (!g) return;
    g.innerHTML = '';
    g.style.setProperty('--ed-cols', S.cols);
    var corner = document.createElement('div');
    corner.className = 'ed-corner';
    g.appendChild(corner);
    for (var l = 0; l < S.cols; l++) {
      var h = document.createElement('div');
      h.className = 'ed-lane-head';
      h.textContent = 'K' + (l + 1);
      g.appendChild(h);
    }
    for (var r = 0; r < ROWS; r++) {
      var lab = document.createElement('div');
      lab.className = 'ed-row-lab' + (r % (DIV * 4) === 0 ? ' is-bar' : (r % DIV === 0 ? ' is-beat' : ''));
      lab.textContent = r % (DIV * 4) === 0 ? String(r / (DIV * 4) + 1) : (r % DIV === 0 ? '·' : '');
      g.appendChild(lab);
      for (var c = 0; c < S.cols; c++) {
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ed-cell' + (S.mania[key(r, c)] ? ' is-on' : '') +
          (r % DIV === 0 ? ' is-beat' : '') + (c % 2 ? ' odd' : '');
        cell.dataset.row = r; cell.dataset.lane = c;
        cell.setAttribute('aria-label', 'row ' + (r + 1) + ' lane ' + (c + 1));
        g.appendChild(cell);
      }
    }
  }

  /* ---------------- std ---------------- */
  function drawStd() {
    if (!cv) return;
    var w = cv.width, h = cv.height;
    ctx2d.clearRect(0, 0, w, h);
    /* 判定区底：淡网格 + 边框，和游戏内 512×384 逻辑坐标一致 */
    ctx2d.strokeStyle = 'rgba(255,255,255,.10)';
    ctx2d.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx2d.beginPath(); ctx2d.moveTo(w / 4 * i, 0); ctx2d.lineTo(w / 4 * i, h); ctx2d.stroke();
      ctx2d.beginPath(); ctx2d.moveTo(0, h / 4 * i); ctx2d.lineTo(w, h / 4 * i); ctx2d.stroke();
    }
    ctx2d.strokeStyle = 'rgba(255,102,170,.45)';
    ctx2d.strokeRect(.5, .5, w - 1, h - 1);
    /* 已放音符：不在当前时间的画淡，当前 ±120ms 高亮 */
    S.std.forEach(function (n) {
      var near = Math.abs(n.t - stdT) <= 120;
      ctx2d.beginPath();
      ctx2d.arc(n.x / 512 * w, n.y / 384 * h, near ? 11 : 8, 0, Math.PI * 2);
      ctx2d.fillStyle = near ? 'rgba(255,102,170,.85)' : 'rgba(255,255,255,.20)';
      ctx2d.fill();
      if (near) {
        ctx2d.strokeStyle = 'rgba(255,255,255,.9)';
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
      }
    });
  }

  function syncStdTime() {
    if (els.time) els.time.value = stdT;
    if (els.tlabel) els.tlabel.textContent = (stdT / 1000).toFixed(2) + 's';
    drawStd();
  }

  function stdClick(e) {
    var r = cv.getBoundingClientRect();
    var x = Math.round((e.clientX - r.left) / r.width * 512);
    var y = Math.round((e.clientY - r.top) / r.height * 384);
    x = Math.max(0, Math.min(512, x)); y = Math.max(0, Math.min(384, y));
    /* 同时间点已有圈且距离 < 28，视为删掉 */
    var hit = -1;
    S.std.forEach(function (n, i) {
      if (Math.abs(n.t - stdT) <= 120 && Math.hypot(n.x - x, n.y - y) < 28) hit = i;
    });
    if (hit >= 0) S.std.splice(hit, 1);
    else S.std.push({ t: stdT, x: x, y: y });
    S.std.sort(function (a, b) { return a.t - b.t; });
    push(); paintCount(); drawStd(); save();
  }

  /* ---------------- 公共 UI ---------------- */
  function paintCount() {
    if (els.count) els.count.textContent = noteCount() + T(' 个音符', ' notes', ' ノーツ');
  }

  function buildCols() {
    var box = els.cols;
    if (!box) return;
    box.innerHTML = '';
    COLSETS.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'osu-rate-btn' + (S.cols === n ? ' is-on' : '');
      b.textContent = n + 'K';
      b.addEventListener('click', function () {
        S.cols = n;
        Object.keys(S.mania).forEach(function (k) {
          if (+k.split(':')[1] >= n) delete S.mania[k];
        });
        buildCols(); buildGrid(); paintCount(); push(); save();
      });
      box.appendChild(b);
    });
  }

  function buildTabs() {
    var box = els.tabs;
    if (!box) return;
    box.innerHTML = '';
    [['mania', 'MANIA'], ['std', 'STD']].forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'osu-rate-btn' + (S.mode === t[0] ? ' is-on' : '');
      b.textContent = t[1];
      b.addEventListener('click', function () {
        if (S.mode === t[0]) return;
        S.mode = t[0];
        hist = []; hi = -1;
        buildTabs(); layout(); push(); save();
      });
      box.appendChild(b);
    });
  }

  /* 模式切换：显示网格或判定区，并同步头部可用的控件 */
  function layout() {
    var mania = S.mode === 'mania';
    if (els.gridWrap) els.gridWrap.hidden = !mania;
    if (els.stdWrap) els.stdWrap.hidden = mania;
    if (els.cols) els.cols.hidden = !mania;
    if (els.stdTimeBox) els.stdTimeBox.hidden = mania;
    var hint = $('ed-foot-hint');
    if (hint) hint.textContent = OSU.i18n ? OSU.i18n.t(mania ? 'ed.hint' : 'ed.stdHint') : hint.textContent;
    if (mania) buildGrid();
    else syncStdTime();
    paintCount();
  }

  function renderAll() {
    if (els.title) els.title.value = S.title;
    if (els.artist) els.artist.value = S.artist;
    if (els.bpm) els.bpm.value = S.bpm;
    if (els.offset) els.offset.value = S.offset;
    buildTabs(); buildCols(); layout();
  }

  function bind() {
    els.grid.addEventListener('click', function (e) {
      var cell = e.target.closest('.ed-cell');
      if (!cell) return;
      var k = key(+cell.dataset.row, +cell.dataset.lane);
      if (S.mania[k]) delete S.mania[k]; else S.mania[k] = 1;
      cell.classList.toggle('is-on');
      paintCount(); push(); save();
    });
    ['title', 'artist', 'bpm', 'offset'].forEach(function (f) {
      var el = $('ed-' + f);
      if (!el) return;
      el.addEventListener('input', function () {
        if (f === 'bpm') S.bpm = Math.max(60, Math.min(240, +el.value || 120));
        else if (f === 'offset') S.offset = Math.max(0, Math.min(10000, +el.value || 0));
        else S[f] = el.value;
        save();
      });
      el.addEventListener('change', function () { paintCount(); });
    });
    els.time.addEventListener('input', function () {
      stdT = +els.time.value || 0;
      syncStdTime();
    });
    cv.addEventListener('click', stdClick);
    $('ed-test').addEventListener('click', test);
    $('ed-export').addEventListener('click', exportOsu);
    $('ed-back').addEventListener('click', function () { if (OSU.ui) OSU.ui.showView('menu'); });
    if (els.undo) els.undo.addEventListener('click', undo);
    if (els.redo) els.redo.addEventListener('click', redo);
    document.addEventListener('keydown', function (e) {
      if (OSU.S && OSU.S.view !== 'editor') return;
      var tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA/.test(tag)) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      }
    });
  }

  function objects() {
    if (S.mode === 'std') {
      return S.std.slice().sort(function (a, b) { return a.t - b.t; }).map(function (n) {
        return { x: n.x, y: n.y, time: n.t / 1000, type: 'circle' };
      });
    }
    var out = [];
    Object.keys(S.mania).forEach(function (k) {
      if (!S.mania[k]) return;
      var p = k.split(':'), lane = +p[1];
      if (lane >= S.cols) return;
      out.push({ lane: lane, time: timeOf(+p[0]), type: 'tap' });
    });
    out.sort(function (a, b) { return a.time - b.time; });
    return out;
  }

  function test() {
    var objs = objects();
    if (!objs.length) { toast(T('先放一个音符再试玩', 'Place at least one note first', 'まずノーツを置いてください')); return; }
    var chart = {
      mode: S.mode,
      title: S.title || T('未命名', 'Untitled', '無題'),
      artist: S.artist || 'YOU',
      version: 'EDITOR', creator: 'YOU',
      cs: S.mode === 'mania' ? S.cols : 4,
      od: 5, hp: 6, bpm: S.bpm,
      objects: objs,
      length: objs[objs.length - 1].time + 2,
      demo: true
    };
    if (window.OSU && OSU.game && OSU.game.start) {
      OSU.game.start(chart, S.mode);
      toast(T('试玩中 · 合成节拍', 'Test play · synthesized beat', 'テスト再生 · 合成ビート'));
    }
  }

  function exportOsu() {
    var objs = objects();
    if (!objs.length) { toast(T('还没有音符可以导出', 'Nothing to export yet', '書き出せるノーツがありません')); return; }
    var beat = 60000 / S.bpm;
    var title = (S.title || 'Untitled').replace(/[\r\n]+/g, ' ');
    var artist = (S.artist || 'YOU').replace(/[\r\n]+/g, ' ');
    var modeNum = S.mode === 'std' ? 0 : 3;
    var lines = [
      'osu file format v14', '',
      '[General]', 'AudioFilename: audio.mp3', 'AudioLeadIn: 0', 'PreviewTime: -1',
      'Countdown: 0', 'SampleSet: Soft', 'StackLeniency: 0.7', 'Mode: ' + modeNum,
      'LetterboxInBreaks: 0', 'SpecialStyle: 0', 'WidescreenStoryboard: 0', '',
      '[Editor]', 'DistanceSpacing: 1', 'BeatDivisor: 4', 'GridSize: 4', 'TimelineZoom: 1', '',
      '[Metadata]', 'Title:' + title, 'TitleUnicode:' + title,
      'Artist:' + artist, 'ArtistUnicode:' + artist,
      'Creator:YOU', 'Version:EDITOR', 'Source:', 'Tags:loopzlx editor',
      'BeatmapID:0', 'BeatmapSetID:-1', '',
      '[Difficulty]', 'HPDrainRate:6',
      'CircleSize:' + (S.mode === 'mania' ? S.cols : 4),
      'OverallDifficulty:5', 'ApproachRate:5', 'SliderMultiplier:1.4', 'SliderTickRate:1', '',
      '[Events]', '//Background and Video events', '//Break Periods', '',
      '[TimingPoints]',
      Math.round(S.offset) + ',' + beat.toFixed(6) + ',4,2,1,60,1,0', '',
      '[HitObjects]'
    ];
    if (S.mode === 'std') {
      objs.forEach(function (n) {
        lines.push(n.x + ',' + n.y + ',' + Math.round(n.time * 1000) + ',1,0,0:0:0:0:');
      });
    } else {
      objs.forEach(function (n) {
        var x = Math.floor((n.lane + 0.5) * 512 / S.cols);
        lines.push(x + ',192,' + Math.round(n.time * 1000) + ',1,0,0:0:0:0:');
      });
    }
    var text = lines.join('\n') + '\n';
    var name = ((S.artist || 'YOU') + ' - ' + (S.title || 'Untitled') + ' [EDITOR].osu')
      .replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    toast(T('已导出 ', 'Exported ', '書き出しました ') + name);
  }

  var ED = OSUE.editor = {};

  ED.open = function () {
    load();
    hist = []; hi = -1;
    if (!built) {
      els = {
        grid: $('ed-grid'), gridWrap: $('ed-grid-wrap'), stdWrap: $('ed-std'),
        cols: $('ed-cols'), tabs: $('ed-tabs'), count: $('ed-count'),
        title: $('ed-title'), artist: $('ed-artist'), bpm: $('ed-bpm'), offset: $('ed-offset'),
        time: $('ed-std-time'), tlabel: $('ed-std-t'),
        stdTimeBox: $('ed-std-timebox'),
        undo: $('ed-undo'), redo: $('ed-redo')
      };
      cv = $('ed-std-cv');
      if (!els.grid || !cv) return;
      ctx2d = cv.getContext('2d');
      bind();
      built = true;
    }
    stdT = 0;
    renderAll();
    if (S.mode === 'std') syncStdTime();
    if (!hist.length) push();
    syncUndo();
    if (OSU.ui) OSU.ui.showView('editor');
  };

  ED.state = function () { return S; };
})();