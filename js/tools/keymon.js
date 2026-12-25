/* 按键监测：桌面 CSS 全键盘高亮 + 按住毫秒计时；手机 / 平板触屏计时（支持多指）。
   全部本地运行，不依赖任何外部库。 */
(function () {
  'use strict';
  var T = function (zh, en) { return window.TP ? TP(zh, en) : en; };

  /* ---------- 全键盘布局（列单位 1u = 4 格，每行 60 格；小键盘 16 格 5 行） ---------- */
  var MAIN_ROWS = [
    /* F 区 */ [
      ['Escape', 'Esc', '', 4], ['sp', 2],
      ['F1', 'F1', '', 4], ['F2', 'F2', '', 4], ['F3', 'F3', '', 4], ['F4', 'F4', '', 4], ['sp', 2],
      ['F5', 'F5', '', 4], ['F6', 'F6', '', 4], ['F7', 'F7', '', 4], ['F8', 'F8', '', 4], ['sp', 2],
      ['F9', 'F9', '', 4], ['F10', 'F10', '', 4], ['F11', 'F11', '', 4], ['F12', 'F12', '', 4], ['sp', 2]
    ],
    /* 数字行 */ [
      ['Backquote', '`', '~', 4], ['Digit1', '1', '!', 4], ['Digit2', '2', '@', 4], ['Digit3', '3', '#', 4], ['Digit4', '4', '$', 4],
      ['Digit5', '5', '%', 4], ['Digit6', '6', '^', 4], ['Digit7', '7', '&', 4], ['Digit8', '8', '*', 4], ['Digit9', '9', '(', 4],
      ['Digit0', '0', ')', 4], ['Minus', '-', '_', 4], ['Equal', '=', '+', 4], ['Backspace', 'Backspace', '', 8]
    ],
    /* Q 行 */ [
      ['Tab', 'Tab', '', 6], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'],
      ['BracketLeft', '[', '{', 4], ['BracketRight', ']', '}', 4], ['Backslash', '\\', '|', 6]
    ],
    /* A 行 */ [
      ['CapsLock', 'Caps', '', 7], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'],
      ['Semicolon', ';', ':', 4], ['Quote', "'", '"', 4], ['Enter', 'Enter', '', 9]
    ],
    /* Z 行 */ [
      ['ShiftLeft', 'Shift', '', 9], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'],
      ['Comma', ',', '<', 4], ['Period', '.', '>', 4], ['Slash', '/', '?', 4], ['ShiftRight', 'Shift', '', 11]
    ],
    /* 底行 */ [
      ['ControlLeft', 'Ctrl', '', 5], ['MetaLeft', 'Win', '', 5], ['AltLeft', 'Alt', '', 5], ['Space', 'Space', '', 25],
      ['AltRight', 'Alt', '', 5], ['Fn', 'Fn', '', 5], ['ContextMenu', 'Menu', '', 5], ['ControlRight', 'Ctrl', '', 5]
    ]
  ];
  var NAV_ROWS = [
    [['PrintScreen', 'PrtSc'], ['ScrollLock', 'ScrLk'], ['Pause', 'Pause']],
    [['Insert', 'Ins'], ['Home', 'Home'], ['PageUp', 'PgUp']],
    [['Delete', 'Del'], ['End', 'End'], ['PageDown', 'PgDn']],
    null,
    [['sp', ''], ['ArrowUp', '▲'], ['sp', '']],
    [['ArrowLeft', '◀'], ['ArrowDown', '▼'], ['ArrowRight', '▶']]
  ];
  var NUM_KEYS = [
    ['NumLock', 'Num', 1, 1, 1, 1], ['NumpadDivide', '/', 2, 1, 1, 1], ['NumpadMultiply', '*', 3, 1, 1, 1], ['NumpadSubtract', '−', 4, 1, 1, 1],
    ['Numpad7', '7', 1, 2, 1, 1], ['Numpad8', '8', 2, 2, 1, 1], ['Numpad9', '9', 3, 2, 1, 1], ['NumpadAdd', '+', 4, 2, 1, 2],
    ['Numpad4', '4', 1, 3, 1, 1], ['Numpad5', '5', 2, 3, 1, 1], ['Numpad6', '6', 3, 3, 1, 1],
    ['Numpad1', '1', 1, 4, 1, 1], ['Numpad2', '2', 2, 4, 1, 1], ['Numpad3', '3', 3, 4, 1, 1], ['NumpadEnter', 'Enter', 4, 4, 1, 2],
    ['Numpad0', '0', 1, 5, 2, 1], ['NumpadDecimal', '.', 3, 5, 1, 1]
  ];

  var labels = {};    /* code -> 显示名 */
  var elMap = {};     /* code -> key element */

  function keyHtml(code, main, shift, span) {
    span = span || 4;
    labels[code] = main;
    return '<div class="km-k" data-code="' + code + '" style="grid-column:span ' + span + '" aria-label="' + main + '">' +
      (shift ? '<i>' + shift + '</i>' : '') + '<span>' + main + '</span><em></em></div>';
  }

  function buildKeyboard() {
    var kb = document.getElementById('km-kb');
    if (!kb) return;
    var html = '';

    /* 主键盘区 */
    html += '<div class="km-blk km-blk-main">';
    MAIN_ROWS.forEach(function (row) {
      html += '<div class="km-row main">';
      row.forEach(function (k) {
        if (k[0] === 'sp') html += '<span class="km-sp" style="grid-column:span ' + k[1] + '"></span>';
        else html += keyHtml(k[0], k[1], k[2], k[3] || 4);
      });
      html += '</div>';
    });
    html += '</div>';

    /* 编辑 / 方向键区 */
    html += '<div class="km-blk km-blk-nav">';
    NAV_ROWS.forEach(function (row) {
      if (!row) { html += '<div style="height:calc(var(--kgap) * 2)"></div>'; return; }
      html += '<div class="km-row">';
      row.forEach(function (k) {
        if (k[0] === 'sp') html += '<span class="km-sp" style="grid-column:span 4"></span>';
        else html += keyHtml(k[0], k[1], '', 4);
      });
      html += '</div>';
    });
    html += '</div>';

    /* 小键盘 */
    html += '<div class="km-blk km-blk-num"><div class="km-num">';
    NUM_KEYS.forEach(function (k) {
      labels[k[0]] = k[1];
      html += '<div class="km-k" data-code="' + k[0] + '" style="grid-column:' + ((k[2] - 1) * 4 + 1) + ' / span ' + (k[4] * 4) + ';grid-row:' + k[3] + ' / span ' + k[5] + '" aria-label="' + k[1] + '"><span>' + k[1] + '</span><em></em></div>';
    });
    html += '</div></div>';

    kb.innerHTML = html;
    [].forEach.call(kb.querySelectorAll('.km-k[data-code]'), function (el) { elMap[el.dataset.code] = el; });
  }

  /* ---------- 元素与状态 ---------- */
  var msEl = document.getElementById('km-ms'), keyEl = document.getElementById('km-key'), nowEl = document.getElementById('km-now');
  var countEl = document.getElementById('km-count'), maxEl = document.getElementById('km-max'), lastEl = document.getElementById('km-last');
  var logEl = document.getElementById('km-log'), tipEl = document.getElementById('km-tip');
  var board = document.getElementById('km-board'), touchBox = document.getElementById('km-touch');
  var pad = document.getElementById('km-pad'), blobLayer = document.getElementById('km-blobs');
  var kbEl = document.getElementById('km-kb');

  var coarse = false;
  try { coarse = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); } catch (e) {}
  var mode = coarse ? 'touch' : 'keyboard';

  var keyActive = new Map();    /* code -> { start, el, label } */
  var activeOrder = [];         /* 最近按下的在最后 */
  var pointers = new Map();     /* pointerId -> { start, blob, msEl, label, idx, x, y } */
  var currentPointer = null;
  var pointerSeq = 0;
  var stats = { count: 0, max: 0, last: 0 };
  var history = [];
  var live = { label: '', code: '', start: 0, text: '', kind: '' };

  function fmt(n) { return String(Math.max(0, Math.round(n))); }

  function resetDisplay() {
    live = { label: '', code: '', start: 0, text: '', kind: '' };
    if (msEl) msEl.textContent = '0';
    if (keyEl) keyEl.textContent = T('等待按键…', 'Waiting for input…');
    if (nowEl) nowEl.textContent = mode === 'touch' ? T('在下方触屏区按住', 'Hold inside the touch area below') : T('松开后记录时长', 'Release to record the duration');
  }

  function setLive(label, code, start, kind) {
    live = { label: label, code: code, start: start, text: '', kind: kind };
    if (keyEl) keyEl.textContent = label;
    if (nowEl) nowEl.textContent = code + ' · ' + (kind === 'touch' ? T('触摸中', 'holding touch') : T('按住中', 'holding'));
  }

  function record(label, code, dur, kind) {
    var ms = Math.max(0, Math.round(dur));
    stats.count++; stats.last = ms; if (ms > stats.max) stats.max = ms;
    history.unshift({ label: label, code: code, ms: ms, kind: kind, at: Date.now() });
    if (history.length > 24) history.pop();
    renderStats();
    renderHistory();
    if (msEl) msEl.textContent = fmt(ms);
    if (keyEl) keyEl.textContent = label;
    if (nowEl) nowEl.textContent = code + ' · ' + T('已记录', 'recorded');
  }

  function renderStats() {
    if (countEl) countEl.textContent = String(stats.count);
    if (maxEl) maxEl.textContent = stats.count ? fmt(stats.max) + ' ms' : '—';
    if (lastEl) lastEl.textContent = stats.count ? fmt(stats.last) + ' ms' : '—';
  }

  function renderHistory() {
    if (!logEl) return;
    if (!history.length) {
      logEl.innerHTML = '<li class="km-empty">' + T('暂无记录 — 按一下键盘或触摸屏幕试试', 'No records yet — press a key or touch the screen') + '</li>';
      return;
    }
    logEl.innerHTML = history.map(function (h) {
      return '<li><span class="km-lname"><b>' + esc(h.label) + '</b><code>' + esc(h.code) + '</code>' +
        '<span class="km-kind">' + (h.kind === 'touch' ? T('触屏', 'TOUCH') : T('按键', 'KEY')) + '</span></span>' +
        '<span class="km-lms">' + fmt(h.ms) + ' ms</span></li>';
    }).join('');
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 键盘事件 ---------- */
  function clearKey(code, silent) {
    var a = keyActive.get(code);
    if (!a) return;
    keyActive.delete(code);
    var i = activeOrder.indexOf(code); if (i >= 0) activeOrder.splice(i, 1);
    if (a.el) { a.el.classList.remove('down'); var em = a.el.querySelector('em'); if (em) em.textContent = ''; }
    if (!silent) record(a.label, code, performance.now() - a.start, 'key');
  }

  function isInteractive(e) {
    return !!(e.target && e.target.closest && e.target.closest('button, a, input, textarea, select'));
  }

  function onKeyDown(e) {
    if (mode !== 'keyboard') return;
    var code = e.code || e.key;
    /* 焦点在按钮上时保留原生空格 / 回车激活，别把按钮变成只能被鼠标点 */
    if (isInteractive(e) && (code === 'Space' || code === 'Enter')) return;
    if (!isInteractive(e) && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(code) >= 0) e.preventDefault();
    if (e.repeat) return;
    if (keyActive.has(code)) return;
    var label = labels[code] || e.key || code;
    var el = elMap[code] || null;
    keyActive.set(code, { start: performance.now(), el: el, label: label });
    activeOrder.push(code);
    if (el) el.classList.add('down');
    if (nowEl) nowEl.textContent = code + ' · ' + (activeOrder.length > 1 ? T('同时按住 ' + activeOrder.length + ' 键', activeOrder.length + ' keys held') : T('按住中', 'holding'));
    setLive(label, code, performance.now(), 'key');
    if (activeOrder.length > 1 && nowEl) nowEl.textContent = code + ' · ' + T('同时按住 ' + activeOrder.length + ' 键', activeOrder.length + ' keys held');
  }

  function onKeyUp(e) {
    if (mode !== 'keyboard') return;
    var code = e.code || e.key;
    if (!keyActive.has(code)) return;
    if (!isInteractive(e) && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(code) >= 0) e.preventDefault();
    clearKey(code, false);
    if (activeOrder.length) {
      var top = activeOrder[activeOrder.length - 1];
      var a = keyActive.get(top);
      if (a) setLive(a.label, top, a.start, 'key');
    }
  }

  function cancelAllActive() {
    keyActive.forEach(function (a) { if (a.el) { a.el.classList.remove('down'); var em = a.el.querySelector('em'); if (em) em.textContent = ''; } });
    keyActive.clear(); activeOrder.length = 0;
    pointers.forEach(function (p) { if (p.blob && p.blob.parentNode) p.blob.parentNode.removeChild(p.blob); });
    pointers.clear(); currentPointer = null; pointerSeq = 0;
    if (pad) pad.classList.remove('has-touch');
  }

  /* ---------- 触屏事件 ---------- */
  function padPoint(e) {
    var r = pad.getBoundingClientRect();
    return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) };
  }

  function onPointerDown(e) {
    if (mode !== 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    var pt = padPoint(e);
    var idx = ++pointerSeq;
    var blob = document.createElement('div');
    blob.className = 'km-blob';
    blob.innerHTML = '<b>#' + idx + '</b><i>0 ms</i>';
    blob.style.left = pt.x + 'px'; blob.style.top = pt.y + 'px';
    blobLayer.appendChild(blob);
    pad.classList.add('has-touch');
    var label = T('触屏 #', 'Touch #') + idx;
    pointers.set(e.pointerId, { start: performance.now(), blob: blob, msEl: blob.querySelector('i'), label: label, idx: idx, x: pt.x, y: pt.y });
    currentPointer = e.pointerId;
    setLive(label, (e.pointerType || 'touch') + ' #' + idx, performance.now(), 'touch');
    try { pad.setPointerCapture(e.pointerId); } catch (er) {}
  }

  function onPointerMove(e) {
    if (mode !== 'touch' || !pointers.has(e.pointerId)) return;
    e.preventDefault();
    var p = pointers.get(e.pointerId), pt = padPoint(e);
    p.x = pt.x; p.y = pt.y;
    if (p.blob) { p.blob.style.left = pt.x + 'px'; p.blob.style.top = pt.y + 'px'; }
  }

  function onPointerEnd(e) {
    if (mode !== 'touch' || !pointers.has(e.pointerId)) return;
    var p = pointers.get(e.pointerId);
    var dur = performance.now() - p.start;
    pointers.delete(e.pointerId);
    if (p.blob && p.blob.parentNode) p.blob.parentNode.removeChild(p.blob);
    if (!pointers.size) pad.classList.remove('has-touch');
    if (currentPointer === e.pointerId) currentPointer = pointers.size ? Array.from(pointers.keys()).pop() : null;
    record(p.label, (e.pointerType || 'touch') + ' #' + p.idx, dur, 'touch');
    if (currentPointer != null) {
      var q = pointers.get(currentPointer);
      if (q) setLive(q.label, (e.pointerType || 'touch') + ' #' + q.idx, q.start, 'touch');
    }
    try { pad.releasePointerCapture(e.pointerId); } catch (er) {}
  }

  /* ---------- 实时刷新 ---------- */
  function tick() {
    var now = performance.now();
    if (mode === 'keyboard') {
      keyActive.forEach(function (a, code) {
        var ms = now - a.start;
        if (a.el) { var em = a.el.querySelector('em'); if (em) em.textContent = fmt(ms); }
        if (live.kind === 'key' && live.code === code && msEl) msEl.textContent = fmt(ms);
      });
    } else {
      pointers.forEach(function (p) {
        var ms = now - p.start;
        if (p.msEl) p.msEl.textContent = fmt(ms) + ' ms';
        if (currentPointer != null && pointers.get(currentPointer) === p && msEl) msEl.textContent = fmt(ms);
      });
    }
    requestAnimationFrame(tick);
  }

  /* ---------- 模式 / 尺寸 ---------- */
  function fitKeyboard() {
    if (!kbEl || !board) return;
    var avail = Math.max(200, board.clientWidth - 24);
    var u = Math.min(44, Math.max(26, avail / 23.1));
    kbEl.style.setProperty('--u', u.toFixed(2) + 'px');
    kbEl.style.setProperty('--kh', Math.round(u * 0.94) + 'px');
    kbEl.style.minWidth = Math.round(u * 22.7) + 'px';
  }

  function setMode(next) {
    var m = next === 'touch' ? 'touch' : 'keyboard';
    if (m === mode) return;
    cancelAllActive();
    mode = m;
    document.querySelectorAll('.km-seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === m); });
    if (board) board.hidden = m !== 'keyboard';
    if (touchBox) touchBox.hidden = m !== 'touch';
    if (tipEl) tipEl.textContent = m === 'touch' ? T('触摸下方区域计时，支持多指', 'Touch the area below — multi-touch supported') : T('按住任意键开始计时', 'Hold any key to start timing');
    resetDisplay();
    if (m === 'keyboard') requestAnimationFrame(fitKeyboard);
  }

  function init() {
    buildKeyboard();
    renderStats();
    renderHistory();
    resetDisplay();
    document.querySelectorAll('.km-seg button').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); try { b.blur(); window.focus(); } catch (e) {} });
    });
    var clearBtn = document.getElementById('km-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      stats = { count: 0, max: 0, last: 0 };
      history = [];
      renderStats(); renderHistory(); resetDisplay();
      try { clearBtn.blur(); window.focus(); } catch (e) {}
    });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', function () { cancelAllActive(); resetDisplay(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAllActive(); resetDisplay(); } });
    if (pad) {
      pad.addEventListener('pointerdown', onPointerDown);
      pad.addEventListener('pointermove', onPointerMove);
      pad.addEventListener('pointerup', onPointerEnd);
      pad.addEventListener('pointercancel', onPointerEnd);
      pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      pad.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }
    window.addEventListener('resize', function () { if (mode === 'keyboard') fitKeyboard(); });
    window.addEventListener('tp-lang', function () { renderHistory(); resetDisplay(); if (tipEl) tipEl.textContent = mode === 'touch' ? T('触摸下方区域计时，支持多指', 'Touch the area below — multi-touch supported') : T('按住任意键开始计时', 'Hold any key to start timing'); });
    /* 初始模式：电脑键盘 / 手机平板触屏 */
    if (board) board.hidden = mode !== 'keyboard';
    if (touchBox) touchBox.hidden = mode !== 'touch';
    if (mode === 'touch') { if (pad) pad.classList.remove('has-touch'); }
    document.querySelectorAll('.km-seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === mode); });
    if (tipEl) tipEl.textContent = mode === 'touch' ? T('触摸下方区域计时，支持多指', 'Touch the area below — multi-touch supported') : T('按住任意键开始计时', 'Hold any key to start timing');
    if (mode === 'keyboard') requestAnimationFrame(fitKeyboard);
    requestAnimationFrame(tick);
    /* 点一下页面就把焦点留在 iframe 里，桌面端按键立即生效 */
    try { window.focus(); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();