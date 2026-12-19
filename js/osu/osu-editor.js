/* osu-editor.js —— 简化谱面编辑器
   mania：首调 4K/5K/7K，1/4 或 1/8 拍步进网格（默认 16 小节，可改），支持长条（HOLD）
   std：512×384 判定区点位置放圈，时间游标决定落点时间，支持拖动移动 / 右键删除
   试玩走 demo chart（合成节拍伴奏），导出标准 .osu（Mode 3 / Mode 0）。 */
var OSUE = window.Osu = window.Osu || {};

(function () {
  'use strict';

  var KEY = 'osu_editor_draft_v1';
  var COLSETS = [4, 5, 7];
  var DIVSETS = [4, 8];             /* 每拍切几刀：4 = 1/4，8 = 1/8 */
  var BARS_MIN = 4, BARS_MAX = 64, BARS_DEF = 16;
  var S = null;                     /* 当前草稿 */
  var els = {};
  var built = false;
  var hist = [], hi = -1;           /* 撤销栈：存当前模式音符快照 */
  var stdT = 0;                     /* std 时间游标（ms） */
  var tool = 'tap';                 /* mania 工具：tap 点放 / hold 拉长条 */
  var drag = null;                  /* 进行中的手势 */
  var cv, ctx2d;

  function $(id) { return document.getElementById(id); }
  function en() { return !!(window.OSU && OSU.i18n && OSU.i18n.lang() === 'en'); }
  function T(zh, e) { return en() ? e : zh; }
  function toast(m) { if (window.OSU && OSU.ui && OSU.ui.toast) OSU.ui.toast(m); }
  function key(r, l) { return r + ':' + l; }
  function clamp(n, a, b) { return n < a ? a : (n > b ? b : n); }

  function rows() { return S.bars * DIVV() * 4; }
  function DIVV() { return DIVSETS.indexOf(S.div) >= 0 ? S.div : 4; }

  function fresh() {
    return { mode: 'mania', title: '', artist: '', bpm: 120, offset: 0, cols: 4, div: 4, bars: BARS_DEF, mania: {}, std: [] };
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
      S.div = DIVSETS.indexOf(+o.div) >= 0 ? +o.div : 4;
      S.bars = clamp(Math.round(+o.bars || BARS_DEF) || BARS_DEF, BARS_MIN, BARS_MAX);
      /* 兼容 v7.60 的 notes 字段（纯 tap 1） */
      S.mania = o.mania || o.notes || {};
      S.std = Array.isArray(o.std) ? o.std.filter(function (n) {
        return n && isFinite(n.t) && isFinite(n.x) && isFinite(n.y);
      }) : [];
      normalize();
    }
  }

  /* 音符值统一成：1（tap）或 {h:n}（长条，n ≥ 1 行） */
  function normalize() {
    var out = {};
    Object.keys(S.mania).forEach(function (k) {
      var v = S.mania[k];
      if (!v) return;
      var p = k.split(':'), r = +p[0], l = +p[1];
      if (!isFinite(r) || !isFinite(l) || l >= S.cols || r < 0) return;
      if (v && typeof v === 'object') {
        var h = Math.max(0, Math.round(+v.h || 0));
        out[k] = h > 0 ? { h: h } : 1;
      } else out[k] = 1;
    });
    S.mania = out;
    /* 老草稿没有 bars：按已用到的最大行数撑开网格 */
    var maxRow = 0;
    Object.keys(S.mania).forEach(function (k) {
      var p = k.split(':');
      maxRow = Math.max(maxRow, (+p[0] || 0) + (S.mania[k].h || 0));
    });
    var need = Math.ceil((maxRow + 1) / (DIVV() * 4));
    if (need > S.bars) S.bars = clamp(need, BARS_MIN, BARS_MAX);
    S.std.sort(function (a, b) { return a.t - b.t; });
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

  /* ---------------- mania 数据 ---------------- */
  function timeOf(row) { return S.offset / 1000 + row * (60 / S.bpm) / DIVV(); }

  function mlen(v) { return v && typeof v === 'object' ? Math.max(0, Math.round(+v.h || 0)) : 0; }

  /* 头部表 + 覆盖表：cover['row:lane'] → 头部 key（长条任意一行都指回起点） */
  function maniaMap() {
    var heads = {}, cover = {}, maxRow = -1;
    Object.keys(S.mania).forEach(function (k) {
      if (!S.mania[k]) return;
      var p = k.split(':'), r = +p[0], l = +p[1];
      var len = Math.min(mlen(S.mania[k]), Math.max(0, rows() - 1 - r));
      heads[k] = { row: r, lane: l, len: len };
      for (var i = 0; i <= len; i++) cover[key(r + i, l)] = k;
      maxRow = Math.max(maxRow, r + len);
    });
    return { heads: heads, cover: cover, maxRow: maxRow };
  }

  function noteCount() {
    return S.mode === 'std' ? S.std.length
      : Object.keys(S.mania).filter(function (k) { return S.mania[k]; }).length;
  }

  function holdCount() {
    var n = 0;
    Object.keys(S.mania).forEach(function (k) { if (mlen(S.mania[k]) > 0) n++; });
    return n;
  }

  function buildGrid() {
    var g = els.grid;
    if (!g) return;
    g.innerHTML = '';
    g.style.setProperty('--ed-cols', S.cols);
    var map = maniaMap();
    var corner = document.createElement('div');
    corner.className = 'ed-corner';
    g.appendChild(corner);
    for (var l = 0; l < S.cols; l++) {
      var h = document.createElement('div');
      h.className = 'ed-lane-head';
      h.textContent = 'K' + (l + 1);
      g.appendChild(h);
    }
    var R = rows(), perBar = DIVV() * 4;
    for (var r = 0; r < R; r++) {
      var lab = document.createElement('div');
      lab.className = 'ed-row-lab' + (r % perBar === 0 ? ' is-bar' : (r % DIVV() === 0 ? ' is-beat' : ''));
      lab.textContent = r % perBar === 0 ? String(r / perBar + 1) : (r % DIVV() === 0 ? '·' : '');
      lab.title = (timeOf(r)).toFixed(2) + 's';
      g.appendChild(lab);
      for (var c = 0; c < S.cols; c++) {
        var k = key(r, c), head = map.cover[k];
        var cell = document.createElement('button');
        cell.type = 'button';
        var cls = 'ed-cell' + (r % DIVV() === 0 ? ' is-beat' : '') + (c % 2 ? ' odd' : '');
        if (head) {
          var hv = map.heads[head];
          if (hv.len > 0) {
            cls += ' is-hold' + (r === hv.row ? ' is-hd' : '') + (r === hv.row + hv.len ? ' is-tl' : '');
          } else cls += ' is-on';
        }
        cell.className = cls;
        cell.dataset.row = r; cell.dataset.lane = c;
        cell.setAttribute('aria-label', 'row ' + (r + 1) + ' lane ' + (c + 1));
        g.appendChild(cell);
      }
    }
  }

  function cellAt(row, lane) {
    return els.grid.querySelector('.ed-cell[data-row="' + row + '"][data-lane="' + lane + '"]');
  }

  function paintCell(row, lane) {
    var cell = cellAt(row, lane);
    if (!cell) return;
    var map = maniaMap(), head = map.cover[key(row, lane)];
    cell.className = 'ed-cell' + (row % DIVV() === 0 ? ' is-beat' : '') + (lane % 2 ? ' odd' : '') +
      (head ? (map.heads[head].len > 0
        ? ' is-hold' + (row === map.heads[head].row ? ' is-hd' : '') + (row === map.heads[head].row + map.heads[head].len ? ' is-tl' : '')
        : ' is-on') : '');
  }

  function paintPreview(d) {
    Array.prototype.forEach.call(els.grid.querySelectorAll('.ed-cell.is-prev'), function (n) { n.classList.remove('is-prev'); });
    if (!d) return;
    var a = Math.min(d.from, d.to), b = Math.max(d.from, d.to);
    for (var r = a; r <= b; r++) {
      var cell = cellAt(r, d.lane);
      if (cell) cell.classList.add('is-prev');
    }
  }

  /* ---------------- std ---------------- */
  function drawStd() {
    if (!cv) return;
    var w = cv.width, h = cv.height;
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.strokeStyle = 'rgba(255,255,255,.10)';
    ctx2d.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx2d.beginPath(); ctx2d.moveTo(w / 4 * i, 0); ctx2d.lineTo(w / 4 * i, h); ctx2d.stroke();
      ctx2d.beginPath(); ctx2d.moveTo(0, h / 4 * i); ctx2d.lineTo(w, h / 4 * i); ctx2d.stroke();
    }
    ctx2d.strokeStyle = 'rgba(255,102,170,.45)';
    ctx2d.strokeRect(.5, .5, w - 1, h - 1);
    var sel = drag && drag.kind === 'std' ? drag.note : null;
    S.std.forEach(function (n) {
      var near = Math.abs(n.t - stdT) <= 120 || n === sel;
      ctx2d.beginPath();
      ctx2d.arc(n.x / 512 * w, n.y / 384 * h, near ? 11 : 8, 0, Math.PI * 2);
      ctx2d.fillStyle = n === sel ? 'rgba(255,255,255,.95)' : (Math.abs(n.t - stdT) <= 120 ? 'rgba(255,102,170,.85)' : 'rgba(255,255,255,.20)');
      ctx2d.fill();
      if (near && n !== sel) {
        ctx2d.strokeStyle = 'rgba(255,255,255,.9)';
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
      }
    });
  }

  function stdMax() {
    var last = 0;
    S.std.forEach(function (n) { last = Math.max(last, n.t); });
    return Math.max(8000, last + 4000, stdT + 2000);
  }

  function syncStdTime() {
    var max = stdMax();
    if (els.time) { els.time.max = max; els.time.value = stdT; }
    if (els.tnum) { els.tnum.max = max; els.tnum.value = stdT; }
    if (els.tlabel) els.tlabel.textContent = (stdT / 1000).toFixed(2) + 's';
    drawStd();
    paintLen();
  }

  /* 画布元素必须严格 4:3：object-fit:contain 会在元素里留黑边，
     getBoundingClientRect 却按元素算，点击位置就会系统性偏移 */
  function fitCanvas() {
    if (!cv || !els.stdWrap || els.stdWrap.hidden) return;
    var box = els.stdWrap.querySelector('.ed-std-canvasbox');
    if (!box) return;
    var cs = window.getComputedStyle(box);
    var bw = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var bh = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (bw <= 8 || bh <= 8) return;
    var w = Math.max(64, Math.min(bw, bh * 4 / 3));
    var h = w * 3 / 4;
    var pw = Math.floor(w), ph = Math.floor(h);
    if (cv.__w === pw && cv.__h === ph) return;
    cv.__w = pw; cv.__h = ph;
    cv.style.width = pw + 'px';
    cv.style.height = ph + 'px';
  }

  function stdPt(e) {
    var r = cv.getBoundingClientRect();
    return {
      x: clamp(Math.round((e.clientX - r.left) / r.width * 512), 0, 512),
      y: clamp(Math.round((e.clientY - r.top) / r.height * 384), 0, 384)
    };
  }

  function stdPick(x, y, limit) {
    var best = -1, bd = 1e9;
    S.std.forEach(function (n, i) {
      var d = Math.hypot(n.x - x, n.y - y);
      if (d < bd) { bd = d; best = i; }
    });
    return bd <= limit ? best : -1;
  }

  function stdStart(e) {
    if (!cv || !e.isPrimary) return;
    var p = stdPt(e);
    var i = stdPick(p.x, p.y, 16);
    if (i >= 0) {
      drag = { kind: 'std', idx: i, note: S.std[i], sx: e.clientX, sy: e.clientY, moved: false };
      els.stdWrap && els.stdWrap.classList.add('is-grab');
    } else {
      S.std.push({ t: stdT, x: p.x, y: p.y });
      S.std.sort(function (a, b) { return a.t - b.t; });
      stdCommit();
    }
    e.preventDefault();
  }

  function stdMove(e) {
    if (!drag || drag.kind !== 'std') return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
    drag.moved = true;
    var p = stdPt(e);
    drag.note.x = p.x; drag.note.y = p.y;
    drawStd();
  }

  function stdEnd() {
    if (!drag || drag.kind !== 'std') return;
    var d = drag; drag = null;
    els.stdWrap && els.stdWrap.classList.remove('is-grab');
    if (!d.moved) {
      /* 点一下已有圈 = 删掉它 */
      var i = S.std.indexOf(d.note);
      if (i >= 0) S.std.splice(i, 1);
    }
    stdCommit();
  }

  function stdCommit() {
    S.std.sort(function (a, b) { return a.t - b.t; });
    push(); paintCount(); syncStdTime(); save();
  }

  /* ---------------- 公共 UI ---------------- */
  function paintCount() {
    if (!els.count) return;
    var n = noteCount();
    var extra = S.mode === 'mania' ? holdCount() : 0;
    els.count.textContent = n + T(' 个音符', ' notes') +
      (extra ? ' · ' + extra + (extra > 1 ? T(' 条长条', ' holds') : T(' 条长条', ' hold')) : '');
  }

  function fmtLen() {
    var last = 0;
    if (S.mode === 'std') S.std.forEach(function (n) { last = Math.max(last, n.t / 1000); });
    else {
      var map = maniaMap();
      if (map.maxRow >= 0) last = timeOf(map.maxRow);
    }
    return last > 0 ? (last + (S.offset ? 0 : 0)).toFixed(2) + 's' : '—';
  }

  function paintLen() {
    if (els.len) els.len.textContent = fmtLen();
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
        if (S.cols === n) return;
        S.cols = n;
        Object.keys(S.mania).forEach(function (k) {
          if (+k.split(':')[1] >= n) delete S.mania[k];
        });
        buildCols(); buildGrid(); paintCount(); paintLen(); push(); save();
      });
      box.appendChild(b);
    });
  }

  function buildDiv() {
    var box = els.divs;
    if (!box) return;
    box.innerHTML = '';
    DIVSETS.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'osu-rate-btn' + (DIVV() === d ? ' is-on' : '');
      b.textContent = '1/' + d;
      b.addEventListener('click', function () {
        if (DIVV() === d) return;
        var f = d / DIVV();
        var out = {};
        Object.keys(S.mania).forEach(function (k) {
          var p = k.split(':');
          var r = Math.round(+p[0] * f);
          var len = Math.round(mlen(S.mania[k]) * f);
          out[key(r, +p[1])] = len > 0 ? { h: len } : 1;
        });
        S.div = d;
        S.mania = out;
        normalize();
        buildDiv(); buildGrid(); paintCount(); paintLen(); push(); save();
        toast(T('网格细分改为 1/', 'Grid snap set to 1/') + d);
      });
      box.appendChild(b);
    });
  }

  function buildTools() {
    var box = els.tools;
    if (!box) return;
    box.innerHTML = '';
    [['tap', 'TAP'], ['hold', T('HOLD 长条', 'HOLD')]].forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'osu-rate-btn' + (tool === t[0] ? ' is-on' : '');
      b.textContent = t[1];
      b.dataset.tool = t[0];
      b.addEventListener('click', function () { setTool(t[0]); });
      box.appendChild(b);
    });
  }

  function setTool(t) {
    tool = t === 'hold' ? 'hold' : 'tap';
    buildTools();
    if (els.hint) els.hint.textContent = OSU.i18n
      ? OSU.i18n.t(tool === 'hold' ? 'ed.hintHold' : 'ed.hint') : els.hint.textContent;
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
    if (els.tools) els.tools.hidden = !mania;
    if (els.divs) els.divs.hidden = !mania;
    if (els.barsBox) els.barsBox.hidden = !mania;
    if (els.stdTimeBox) els.stdTimeBox.hidden = mania;
    if (els.hint) {
      /* std 的提示放在判定区右侧，footer 再写一遍就重了 */
      var k = mania ? (tool === 'hold' ? 'ed.hintHold' : 'ed.hint') : 'ed.stdHint';
      els.hint.textContent = mania && OSU.i18n ? OSU.i18n.t(k) : '';
    }
    if (mania) { buildGrid(); paintLen(); }
    else {
      /* 视图刚显隐，尺寸要等一两帧才定下来 */
      requestAnimationFrame(fitCanvas);
      setTimeout(fitCanvas, 60);
      setTimeout(fitCanvas, 240);
      syncStdTime();
    }
    paintCount();
  }

  function renderAll() {
    if (els.title) els.title.value = S.title;
    if (els.artist) els.artist.value = S.artist;
    if (els.bpm) els.bpm.value = S.bpm;
    if (els.offset) els.offset.value = S.offset;
    if (els.bars) els.bars.value = S.bars;
    buildTabs(); buildCols(); buildDiv(); buildTools(); layout();
  }

  function rebuild() { buildGrid(); paintCount(); paintLen(); }

  /* ---------------- 手势 ---------------- */
  function cellOf(e) {
    var n = document.elementFromPoint(e.clientX, e.clientY);
    if (!n || !n.classList) return null;
    return n.classList.contains('ed-cell') ? n : null;
  }

  function onDown(e) {
    if (!OSU.S || OSU.S.view !== 'editor') return;
    if (e.button != null && e.button !== 0) return;
    if (!els.gridWrap || els.gridWrap.hidden) return;
    var cell = cellOf(e);
    if (!cell) return;
    e.preventDefault();
    var row = +cell.dataset.row, lane = +cell.dataset.lane;
    var map0 = maniaMap();
    /* 任何工具下，按在已有音符（含长条任意一段）上都是删掉它，别叠一条新的 */
    if (map0.cover[key(row, lane)]) {
      delete S.mania[map0.cover[key(row, lane)]];
      rebuild(); push(); save();
      return;
    }
    if (tool === 'hold') {
      drag = { kind: 'hold', lane: lane, from: row, to: row };
      paintPreview(drag);
    } else {
      S.mania[key(row, lane)] = 1;
      paintCell(row, lane);
      drag = { kind: 'tap', op: 1, seen: {} };
      drag.seen[key(row, lane)] = 1;
      paintCount();
    }
    document.body.classList.add('ed-drag');
  }

  function onMove(e) {
    if (!drag) return;
    if (drag.kind === 'std') { stdMove(e); return; }
    var cell = cellOf(e);
    if (!cell) return;
    var row = +cell.dataset.row, lane = +cell.dataset.lane;
    if (drag.kind === 'tap') {
      var k = key(row, lane);
      if (drag.seen[k]) return;
      drag.seen[k] = 1;
      var head = maniaMap().cover[k];
      if (drag.op > 0) {
        if (head) return;
        S.mania[k] = 1;
        paintCell(row, lane);
        paintCount();
      } else if (head) {
        delete S.mania[head];
        rebuild();
      }
    } else if (drag.kind === 'hold') {
      if (lane !== drag.lane) return;
      var to = Math.max(drag.from, row);
      if (to !== drag.to) { drag.to = to; paintPreview(drag); }
    }
  }

  function onUp() {
    if (!drag) return;
    var d = drag;
    document.body.classList.remove('ed-drag');
    /* std 的手势收尾在 stdEnd 里（它自己清 drag），先别清空，否则松手删除永远走不到 */
    if (d.kind === 'std') { stdEnd(); return; }
    drag = null;
    if (d.kind === 'tap') {
      push(); paintCount(); paintLen(); save();
    } else if (d.kind === 'hold') {
      paintPreview(null);
      if (d.to > d.from) {
        S.mania[key(d.from, d.lane)] = { h: d.to - d.from };
      } else {
        var k2 = key(d.from, d.lane);
        if (S.mania[k2]) delete S.mania[k2]; else S.mania[k2] = 1;
      }
      rebuild(); push(); save();
    } else if (d.kind === 'std') {
      stdEnd();
    }
  }

  function onCanvasCtx(e) {
    e.preventDefault();
    var p = stdPt(e);
    var i = stdPick(p.x, p.y, 22);
    if (i >= 0) { S.std.splice(i, 1); stdCommit(); }
  }

  function clearAll() {
    if (S.mode === 'std') S.std = [];
    else S.mania = {};
    rebuild(); if (S.mode === 'std') syncStdTime();
    push(); save();
    toast(T('已清空（可撤销）', 'Cleared (undoable)'));
  }

  function bind() {
    els.grid.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', fitCanvas);
    if (window.ResizeObserver && els.stdWrap) {
      var pending = 0;
      var ro = new ResizeObserver(function () {
        if (pending) return;
        pending = requestAnimationFrame(function () { pending = 0; fitCanvas(); });
      });
      ro.observe(els.stdWrap.querySelector('.ed-std-canvasbox') || els.stdWrap);
    }
    ['title', 'artist', 'bpm', 'offset'].forEach(function (f) {
      var el = $('ed-' + f);
      if (!el) return;
      el.addEventListener('input', function () {
        if (f === 'bpm') S.bpm = Math.max(60, Math.min(240, +el.value || 120));
        else if (f === 'offset') S.offset = Math.max(0, Math.min(10000, +el.value || 0));
        else S[f] = el.value;
        save();
      });
      el.addEventListener('change', function () { paintCount(); paintLen(); });
    });
    if (els.bars) {
      els.bars.addEventListener('change', function () {
        var v = clamp(Math.round(+els.bars.value || BARS_DEF), BARS_MIN, BARS_MAX);
        els.bars.value = v;
        if (v === S.bars) return;
        S.bars = v;
        var lim = rows();
        Object.keys(S.mania).forEach(function (k) {
          var p = k.split(':');
          if (+p[0] >= lim) delete S.mania[k];
        });
        normalize();
        buildGrid(); paintCount(); push(); save();
      });
    }
    if (els.time) {
      els.time.addEventListener('input', function () {
        stdT = +els.time.value || 0;
        syncStdTime();
      });
    }
    if (els.tnum) {
      els.tnum.addEventListener('input', function () {
        stdT = Math.max(0, Math.min(stdMax(), +els.tnum.value || 0));
        syncStdTime();
      });
    }
    if (els.stepBack) els.stepBack.addEventListener('click', function () { stdT = Math.max(0, stdT - 10); syncStdTime(); });
    if (els.stepFwd) els.stepFwd.addEventListener('click', function () { stdT = Math.min(stdMax(), stdT + 10); syncStdTime(); });
    cv.addEventListener('pointerdown', stdStart);
    cv.addEventListener('contextmenu', onCanvasCtx);
    $('ed-test').addEventListener('click', test);
    $('ed-export').addEventListener('click', exportOsu);
    $('ed-back').addEventListener('click', function () { if (OSU.ui) OSU.ui.showView('menu'); });
    if (els.clear) els.clear.addEventListener('click', clearAll);
    if (els.undo) els.undo.addEventListener('click', undo);
    if (els.redo) els.redo.addEventListener('click', redo);
    document.addEventListener('keydown', function (e) {
      if (OSU.S && OSU.S.view !== 'editor') return;
      var tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (S.mode === 'mania' && (e.key === 'h' || e.key === 'H')) { setTool(tool === 'hold' ? 'tap' : 'hold'); }
      if (e.key === 'Delete') { e.preventDefault(); clearAll(); }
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
      var p = k.split(':'), row = +p[0], lane = +p[1];
      if (lane >= S.cols) return;
      var len = mlen(S.mania[k]);
      if (len > 0) out.push({ lane: lane, time: timeOf(row), endTime: timeOf(row + len), type: 'hold' });
      else out.push({ lane: lane, time: timeOf(row), type: 'tap' });
    });
    out.sort(function (a, b) { return a.time - b.time; });
    return out;
  }

  function test() {
    var objs = objects();
    if (!objs.length) { toast(T('先放一个音符再试玩', 'Place at least one note first')); return; }
    save();
    var end = 0;
    objs.forEach(function (o) { end = Math.max(end, o.endTime || o.time); });
    var chart = {
      mode: S.mode,
      title: S.title || T('未命名', 'Untitled'),
      artist: S.artist || 'YOU',
      version: 'EDITOR', creator: 'YOU',
      cs: S.mode === 'mania' ? S.cols : 4,
      od: 5, hp: 6, bpm: S.bpm,
      objects: objs,
      length: end + 2,
      demo: true,
      from: 'editor'
    };
    if (window.OSU && OSU.game && OSU.game.start) {
      OSU.game.start(chart, S.mode);
      toast(T('试玩中 · 合成节拍', 'Test play · synthesized beat'));
    }
  }

  function exportOsu() {
    var objs = objects();
    if (!objs.length) { toast(T('还没有音符可以导出', 'Nothing to export yet')); return; }
    var beat = 60000 / S.bpm;
    var title = (S.title || 'Untitled').replace(/[\r\n]+/g, ' ');
    var artist = (S.artist || 'YOU').replace(/[\r\n]+/g, ' ');
    var modeNum = S.mode === 'std' ? 0 : 3;
    var lines = [
      'osu file format v14', '',
      '[General]', 'AudioFilename: audio.mp3', 'AudioLeadIn: 0', 'PreviewTime: -1',
      'Countdown: 0', 'SampleSet: Soft', 'StackLeniency: 0.7', 'Mode: ' + modeNum,
      'LetterboxInBreaks: 0', 'SpecialStyle: 0', 'WidescreenStoryboard: 0', '',
      '[Editor]', 'DistanceSpacing: 1', 'BeatDivisor: ' + DIVV(), 'GridSize: 4', 'TimelineZoom: 1', '',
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
        var st = Math.round(n.time * 1000);
        if (n.type === 'hold') {
          lines.push(x + ',192,' + st + ',128,0,' + Math.round(n.endTime * 1000) + ':0:0:0:0:');
        } else {
          lines.push(x + ',192,' + st + ',1,0,0:0:0:0:');
        }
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
    toast(T('已导出 ', 'Exported ') + name);
  }

  var ED = OSUE.editor = {};

  ED.open = function () {
    load();
    hist = []; hi = -1;
    if (!built) {
      els = {
        grid: $('ed-grid'), gridWrap: $('ed-grid-wrap'), stdWrap: $('ed-std'),
        cols: $('ed-cols'), tabs: $('ed-tabs'), count: $('ed-count'),
        tools: $('ed-tools'), divs: $('ed-div'), bars: $('ed-bars'), barsBox: $('ed-barsbox'),
        clear: $('ed-clear'), len: $('ed-len'), hint: $('ed-foot-hint'),
        title: $('ed-title'), artist: $('ed-artist'), bpm: $('ed-bpm'), offset: $('ed-offset'),
        time: $('ed-std-time'), tnum: $('ed-std-tnum'), tlabel: $('ed-std-t'),
        stepBack: $('ed-std-back'), stepFwd: $('ed-std-fwd'),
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
    requestAnimationFrame(fitCanvas);
    if (S.mode === 'std') syncStdTime();
    if (!hist.length) push();
    syncUndo();
    if (OSU.ui) OSU.ui.showView('editor');
    /* 视图刚显示，尺寸要等一帧才准 */
    requestAnimationFrame(fitCanvas);
    setTimeout(fitCanvas, 80);
  };

  /* 切语言时重画动态文案（footer 提示、计数、长条标签都不是 data-o） */
  ED.refreshLang = function () {
    if (!built || !S) return;
    buildTabs(); buildCols(); buildDiv(); buildTools();
    if (els.hint) {
      var k = S.mode === 'mania' ? (tool === 'hold' ? 'ed.hintHold' : 'ed.hint') : 'ed.stdHint';
      if (OSU.i18n) els.hint.textContent = OSU.i18n.t(k);
    }
    paintCount(); paintLen();
  };

  ED.state = function () { return S; };
})();
