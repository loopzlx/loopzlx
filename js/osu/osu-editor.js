/* osu-editor.js —— 简化谱面编辑器（mania 4K/5K/7K 步进网格）
   设计目标：手机上也能做出一张能玩的 mania 谱面。
   编辑 → 试玩（合成节拍伴奏）→ 导出标准 .osu（Mode:3），可再导入本站或 osu! 客户端。 */
var OSUE = window.Osu = window.Osu || {};

(function () {
  'use strict';

  var KEY = 'osu_editor_draft_v1';
  var ROWS = 64;            /* 16 小节 × 4 拍 × 1/4 步 */
  var DIV = 4;              /* 每拍 4 行 */
  var COLSETS = [4, 5, 7];
  var S = { title: '', artist: '', bpm: 120, offset: 0, cols: 4, notes: {} };
  var els = {};
  var built = false;

  function $(id) { return document.getElementById(id); }
  function key(row, lane) { return row + ':' + lane; }
  function toast(msg) { if (window.OSU && OSU.ui && OSU.ui.toast) OSU.ui.toast(msg); }
  function en() { return !!(window.OSU && OSU.i18n && OSU.i18n.lang() === 'en'); }

  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && typeof o === 'object') {
        S.title = o.title || ''; S.artist = o.artist || '';
        S.bpm = +o.bpm || 120; S.offset = +o.offset || 0;
        S.cols = COLSETS.indexOf(+o.cols) >= 0 ? +o.cols : 4;
        S.notes = o.notes && typeof o.notes === 'object' ? o.notes : {};
      }
    } catch (e) {}
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  function timeOf(row) {
    return S.offset / 1000 + row * (60 / S.bpm) / DIV;
  }

  function noteCount() { return Object.keys(S.notes).filter(function (k) { return S.notes[k]; }).length; }

  function buildGrid() {
    var g = els.grid;
    if (!g) return;
    g.innerHTML = '';
    g.style.setProperty('--ed-cols', S.cols);
    /* 表头：左上角占位 + 轨道号 */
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
        cell.className = 'ed-cell' + (S.notes[key(r, c)] ? ' is-on' : '') +
          (r % DIV === 0 ? ' is-beat' : '') + (c % 2 ? ' odd' : '');
        cell.dataset.row = r; cell.dataset.lane = c;
        cell.setAttribute('aria-label', 'row ' + (r + 1) + ' lane ' + (c + 1));
        g.appendChild(cell);
      }
    }
    els.grid.dataset.built = '1';
  }

  function paintCount() {
    if (els.count) els.count.textContent = noteCount() + (en() ? ' notes' : ' 个音符');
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
        /* 收窄键数时丢掉越界音符，避免导出脏数据 */
        Object.keys(S.notes).forEach(function (k) {
          if (+k.split(':')[1] >= n) delete S.notes[k];
        });
        buildCols(); buildGrid(); paintCount(); save();
      });
      box.appendChild(b);
    });
  }

  function bind() {
    els.grid.addEventListener('click', function (e) {
      var cell = e.target.closest('.ed-cell');
      if (!cell) return;
      var k = key(+cell.dataset.row, +cell.dataset.lane);
      if (S.notes[k]) delete S.notes[k]; else S.notes[k] = 1;
      cell.classList.toggle('is-on');
      paintCount(); save();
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
    $('ed-test').addEventListener('click', test);
    $('ed-export').addEventListener('click', exportOsu);
    $('ed-back').addEventListener('click', function () {
      if (OSU.ui) OSU.ui.showView('menu');
    });
  }

  function objects() {
    var out = [];
    Object.keys(S.notes).forEach(function (k) {
      if (!S.notes[k]) return;
      var p = k.split(':');
      var lane = +p[1];
      if (lane >= S.cols) return;
      out.push({ lane: lane, time: timeOf(+p[0]), type: 'tap' });
    });
    out.sort(function (a, b) { return a.time - b.time; });
    return out;
  }

  function test() {
    var objs = objects();
    if (!objs.length) { toast(en() ? 'Place at least one note first' : '先放一个音符再试玩'); return; }
    var chart = {
      mode: 'mania',
      title: S.title || (en() ? 'Untitled' : '未命名'),
      artist: S.artist || 'YOU',
      version: 'EDITOR',
      creator: 'YOU',
      cs: S.cols,
      od: 5, hp: 6,
      bpm: S.bpm,
      objects: objs,
      length: objs[objs.length - 1].time + 2,
      demo: true
    };
    if (window.OSU && OSU.game && OSU.game.start) {
      OSU.game.start(chart, 'mania');
      toast(en() ? 'Test play · synthesized beat' : '试玩中 · 使用合成节拍');
    }
  }

  function exportOsu() {
    var objs = objects();
    if (!objs.length) { toast(en() ? 'Nothing to export yet' : '还没有音符可以导出'); return; }
    var beat = 60000 / S.bpm;
    var title = (S.title || 'Untitled').replace(/[\r\n]+/g, ' ');
    var artist = (S.artist || 'YOU').replace(/[\r\n]+/g, ' ');
    var lines = [
      'osu file format v14',
      '',
      '[General]',
      'AudioFilename: audio.mp3',
      'AudioLeadIn: 0',
      'PreviewTime: -1',
      'Countdown: 0',
      'SampleSet: Soft',
      'StackLeniency: 0.7',
      'Mode: 3',
      'LetterboxInBreaks: 0',
      'SpecialStyle: 0',
      'WidescreenStoryboard: 0',
      '',
      '[Editor]',
      'DistanceSpacing: 1',
      'BeatDivisor: 4',
      'GridSize: 4',
      'TimelineZoom: 1',
      '',
      '[Metadata]',
      'Title:' + title,
      'TitleUnicode:' + title,
      'Artist:' + artist,
      'ArtistUnicode:' + artist,
      'Creator:YOU',
      'Version:EDITOR',
      'Source:',
      'Tags:loopzlx editor',
      'BeatmapID:0',
      'BeatmapSetID:-1',
      '',
      '[Difficulty]',
      'HPDrainRate:6',
      'CircleSize:' + S.cols,
      'OverallDifficulty:5',
      'ApproachRate:5',
      'SliderMultiplier:1.4',
      'SliderTickRate:1',
      '',
      '[Events]',
      '//Background and Video events',
      '//Break Periods',
      '//Storyboard Layer 0 (Background)',
      '//Storyboard Layer 1 (Fail)',
      '//Storyboard Layer 2 (Pass)',
      '//Storyboard Layer 3 (Foreground)',
      '//Storyboard Layer 4 (Overlay)',
      '//Storyboard Sound Samples',
      '',
      '[TimingPoints]',
      Math.round(S.offset) + ',' + beat.toFixed(6) + ',4,2,1,60,1,0',
      '',
      '[HitObjects]'
    ];
    objs.forEach(function (n) {
      var x = Math.floor((n.lane + 0.5) * 512 / S.cols);
      lines.push(x + ',192,' + Math.round(n.time * 1000) + ',1,0,0:0:0:0:');
    });
    var text = lines.join('\n') + '\n';
    var name = ((S.artist || 'YOU') + ' - ' + (S.title || 'Untitled') + ' [EDITOR].osu')
      .replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    toast(en() ? 'Exported ' + name : '已导出 ' + name);
  }

  var ED = OSUE.editor = {};

  ED.open = function () {
    load();
    if (!built) {
      els = { grid: $('ed-grid'), cols: $('ed-cols'), count: $('ed-count') };
      if (!els.grid) return;
      bind();
      buildCols();
      built = true;
    }
    $('ed-title').value = S.title;
    $('ed-artist').value = S.artist;
    $('ed-bpm').value = S.bpm;
    $('ed-offset').value = S.offset;
    buildCols(); buildGrid(); paintCount();
    if (OSU.ui) OSU.ui.showView('editor');
  };

  ED.state = S;
})();