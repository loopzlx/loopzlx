/* osu-ui.js —— lazer 风格界面：主菜单 / 选曲 / 设置 / 下载 / 结果 / 曲库 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;
  var U = OSU.util;
  var C = OSU.C;

  var UI = OSU.ui = {};

  var library = OSU.library = [];
  var selected = null;      // 当前选中的曲目
  var viewMode = 'mania';   // 选曲页当前模式
  var localFilter = 'all';
  var FAVORITES_KEY = 'osu_local_favorites_v1';
  var RECENT_KEY = 'osu_local_recent_v1';
  function readSet(key) { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; } }
  var favorites = readSet(FAVORITES_KEY), recentPlays = readSet(RECENT_KEY);
  function isFavorite(it) { return !!favorites[String(it.id)]; }
  function toggleFavorite(it) { var id = String(it.id); if (favorites[id]) delete favorites[id]; else favorites[id] = Date.now(); try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch (e) {} UI.renderSelect(); }
  function recordPlay(it, chart) { var id = String(it.id); if (chart) chart.__itemId = id; recentPlays[id] = { at: Date.now(), mode: chart.mode || S.mode, title: chart.title || '' }; try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentPlays)); } catch (e) {} }

  function $(id) { return document.getElementById(id); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  /* ---------------- 日志 ---------------- */
  OSU.log = function (msg) {
    var box = $('osu-log');
    if (!box) return;
    var line = document.createElement('div');
    var t = new Date();
    line.className = 'osu-log-line';
    line.textContent = '[' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0') + '] ' + msg;
    box.appendChild(line);
    while (box.children.length > 40) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  };

  /* ---------------- 视图 ---------------- */
  var VIEWS = ['menu', 'select', 'play', 'result', 'settings', 'download', 'editor'];

  UI.showView = function (name) {
    /* 后台任务（曲库恢复、经典曲目下载完成）会顺手切到选曲页；
       正在打/正看回放/刚结算时绝不能把人踢出画面 —— 用户看到的就是"回放点进去一片空白" */
    /* 后台任务（曲库恢复、经典曲下载完的 openItem）会调 showView('select')，
       打图 / 回放 / 结算 / 编辑中途把人切走什么都不剩，一律挡住 */
    if (name === 'select' && (S.running || S.view === 'play' || S.view === 'result' || S.view === 'editor')) {
      if (S.view === 'select') UI.renderSelect();
      return;
    }
    /* 冷启动时 UI.init() 会在几百毫秒后补一次 showView('menu')：
       如果这期间已经进了局（含回放），画面会被它切回主菜单，而游戏还在跑 —— 场上一片空白。
       局内 / 结算中一律不让 menu 顶掉当前视图 */
    if (name === 'menu' && S.running && S.view === 'play') return;
    S.view = name;
    /* 游玩时进入真全屏：藏掉站点顶栏，画布铺满整屏（和 osu! 一样） */
    var appEl = $('osu-app');
    if (appEl) appEl.classList.toggle('is-playing', name === 'play');
    document.documentElement.classList.toggle('osu-playing', name === 'play');
    if (OSU.game && OSU.game.resize) setTimeout(function () { OSU.game.resize(); }, 30);
    VIEWS.forEach(function (v) {
      var el = $('osu-' + v);
      if (el) { el.classList.toggle('is-on', v === name); if (v === name) { el.classList.remove('osu-view-enter'); void el.offsetWidth; el.classList.add('osu-view-enter'); } }
    });
    if (name === 'select') UI.renderSelect();
    if (name === 'menu') UI.renderMenu();
    if (name === 'settings' && OSU.settings && OSU.settings.mount) OSU.settings.mount();
    if (name === 'download') {
      /* 打开下载页自动拉一轮，不让它是一张空白页 */
      var list = $('osu-search-results');
      if (list && !list.children.length) UI.search($('osu-search-input') ? $('osu-search-input').value.trim() : '');
    }
    /* 离开游戏与结算就算离开歌单：否则 NEXT / 倒计时会跟到下一局 */
    if (name !== 'play' && name !== 'result' && pl && pl.run && UI.plStop) UI.plStop();
    var back = $('osu-top-back');
    if (back) back.style.display = name === 'menu' ? 'none' : 'inline-flex';
    var home = $('osu-top-home');
    if (home) home.style.display = 'inline-flex';
  };


  /* ---------------- 选曲试听 ---------------- */
  var previewAudio = null, previewUrl = null, previewTimer = null, previewItemId = null, previewSeekDragging = false;
  function previewTime(sec) { sec = Math.max(0, Math.floor(Number(sec) || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  function updatePreviewProgress() { var a = previewAudio, seek = $('osu-preview-seek'); if (!a || !seek) return; var d = Number(a.duration); if (!isFinite(d) || d <= 0) return; if (!previewSeekDragging) seek.value = String(Math.round(Math.max(0, Math.min(d, a.currentTime)) / d * 1000)); var cur = $('osu-preview-current'), rem = $('osu-preview-remaining'); if (cur) cur.textContent = previewTime(a.currentTime); if (rem) rem.textContent = '−' + previewTime(Math.max(0, d - a.currentTime)); seek.disabled = false; }
  function stopPreview() {
    if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
    if (previewAudio) { previewAudio.pause(); previewAudio.currentTime = 0; previewAudio.src = ''; previewAudio = null; }
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    previewItemId = null; previewSeekDragging = false;
    var seek = $('osu-preview-seek'); if (seek) { seek.value = '0'; seek.disabled = true; } var cur = $('osu-preview-current'); if (cur) cur.textContent = '0:00'; var rem = $('osu-preview-remaining'); if (rem) rem.textContent = '−0:00';
    var btn = $('osu-preview-toggle');
    if (btn) { btn.disabled = !selected || !selected.audioBlob; btn.classList.remove('is-playing'); btn.querySelector('.preview-icon').textContent = '▶'; btn.querySelector('.preview-label').textContent = 'PREVIEW'; }
    var status = $('osu-preview-status');
    if (status) status.textContent = selected && selected.audioBlob ? 'READY' : 'NO AUDIO';
  }
  function togglePreview() {
    if (!selected || !selected.audioBlob) return;
    if (previewAudio && previewItemId === selected.id) {
      if (!previewAudio.paused) { previewAudio.pause(); if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; } }
      else { previewAudio.play().then(function () { previewTimer = setTimeout(stopPreview, 25000); }).catch(function () {}); }
      updatePreviewUI(); return;
    }
    stopPreview();
    previewItemId = selected.id;
    previewUrl = URL.createObjectURL(selected.audioBlob);
    previewAudio = new Audio(previewUrl);
    previewAudio.volume = $('osu-preview-volume') ? Number($('osu-preview-volume').value) : 0.65;
    previewAudio.addEventListener('ended', stopPreview);
    previewAudio.addEventListener('timeupdate', updatePreviewProgress);
    previewAudio.addEventListener('loadedmetadata', updatePreviewProgress);
    previewAudio.addEventListener('seeked', updatePreviewProgress);
    previewAudio.addEventListener('error', function () { var st = $('osu-preview-status'); if (st) st.textContent = 'AUDIO ERROR'; });
    previewAudio.currentTime = Math.max(0, Number(curChart().previewTime || 0));
    var start = function () { previewAudio.play().then(function () { previewTimer = setTimeout(stopPreview, 25000); updatePreviewUI(); }).catch(function () { var st = $('osu-preview-status'); if (st) st.textContent = 'TAP TO PLAY'; }); };
    if (previewAudio.readyState >= 2) start(); else previewAudio.addEventListener('canplay', start, { once: true });
  }
  function updatePreviewUI() {
    var btn = $('osu-preview-toggle');
    if (!btn) return;
    var playing = !!(previewAudio && !previewAudio.paused);
    btn.classList.toggle('is-playing', playing);
    btn.querySelector('.preview-icon').textContent = playing ? 'Ⅱ' : '▶';
    btn.querySelector('.preview-label').textContent = playing ? 'PAUSE' : 'PREVIEW';
    var st = $('osu-preview-status'); if (st) st.textContent = playing ? 'PLAYING' : 'PAUSED';
  }

  /* ---------------- 主菜单 ---------------- */
  UI.renderMenu = function () {
    var row = $('osu-mode-cards');
    if (!row) return;
    row.querySelectorAll('.osu-mode-card').forEach(function (card) {
      card.classList.toggle('is-active', card.dataset.mode === viewMode);
    });
    var np = $('osu-nowplaying');
    if (!np) return;
    /* 左下角"歌单"卡：当前选中曲（或该模式的演示谱）的封面 / 难度 / 星级 / 时长 + 曲库数量 */
    var pick = (selected && selected.charts) ? selected : null;
    if (!pick || pick.mode !== viewMode) {
      pick = { demo: true, charts: [OSU.bm.demoChart(viewMode)], dl: 0, mode: viewMode };
    }
    var c = pick.charts[pick.dl || 0] || pick.charts[0];
    if (!c) return;
    np.querySelector('.np-title').textContent = c.title || '—';
    np.querySelector('.np-sub').textContent = (c.artist || '') + ' · ' + (C.MODE_CN[viewMode] || viewMode);

    var cov = np.querySelector('.np-cover');
    var imgUrl = pick.bgUrl || ('img/osu/mode-' + viewMode + '.jpg');
    cov.style.backgroundImage = 'linear-gradient(180deg, rgba(0,0,0,.18), rgba(0,0,0,.55)), url("' + imgUrl + '")';
    cov.style.backgroundSize = 'cover, cover';
    cov.style.backgroundPosition = 'center, center';
    cov.textContent = pick.bgUrl ? '' : '';

    var chips = np.querySelector('.np-chips');
    if (chips) {
      chips.innerHTML =
        '<span class="np-chip">' + esc(c.version || 'Normal') + '</span>' +
        (pick.charts.length > 1 ? '<span class="np-chip">' + pick.charts.length + ' ' + t('select.diffs', 'DIFFS') + '</span>' : '') +
        '<span class="np-chip np-stars">★ ' + OSU.starRating(c).toFixed(1) + '</span>' +
        '<span class="np-chip">' + U.time(c.length || 30) + '</span>' +
        '<span class="np-chip">' + (c.bpm || 120) + ' BPM</span>';
    }
    var lib = np.querySelector('.np-lib');
    if (lib) lib.textContent = 'LIB ' + library.length + ' ' + (OSU.i18n ? OSU.i18n.t('np.sets') : 'SETS');
  };

  UI.setBrowsedMode = function (m) {
    viewMode = m;
    UI.renderMenu();
  };

  /* ---------------- 选曲 ---------------- */
  var listScroll = 0;

  function songsForMode(mode) {
    var out = [];
    if (mode === 'demo-all') {
      C.MODES.forEach(function (m) { out.push({ demo: true, id: 'demo-' + m, charts: [OSU.bm.demoChart(m)], dl: 0, mode: m }); });
      return out;
    }
    out.push({ demo: true, id: 'demo-' + mode, charts: [OSU.bm.demoChart(mode)], dl: 0, mode: mode });
    for (var i = 0; i < library.length; i++) {
      var it = library[i];
      if (it.mode === mode) out.push(it);
    }
    return out;
  }

  function curChart() {
    if (!selected) return null;
    return selected.charts[selected.dl || 0];
  }
  UI.curChart = curChart;
  var diffOpenId = 0;
  var batchMode = false, batchSel = {};

  function updateBatchBar() {
    var bar = $('osu-batch-bar');
    if (!bar) return;
    var n = Object.keys(batchSel).length;
    var cnt = $('osu-batch-count');
    if (cnt) cnt.textContent = (OSU.i18n && OSU.i18n.lang() === 'en') ? n + ' selected' : '已选 ' + n + ' 张';
    var del = $('osu-batch-del');
    if (del) { del.classList.remove('is-armed'); del.textContent = 'DELETE'; }
  }
  function setBatch(on) {
    batchMode = !!on; batchSel = {};
    var bar = $('osu-batch-bar');
    if (bar) bar.classList.toggle('is-on', batchMode);
    var b = $('osu-batch-btn');
    if (b) { b.classList.toggle('is-on', batchMode); b.textContent = batchMode ? '☑' : '☐'; }
    UI.renderSelect();
    updateBatchBar();
  }
  UI.setBatch = setBatch;

  function diffStars(c) { return OSU.starRating(c).toFixed(1); }
  function diffColor(stars) { return stars < 2 ? '#8bd3ff' : stars < 4 ? '#9ee493' : stars < 5.3 ? '#ffd166' : stars < 6.5 ? '#ff9b71' : '#ff6bcb'; }

  UI.renderSelect = function () {
    UI.buildRate();
    var mode = viewMode;
    var list = $('osu-song-list');
    if (!list) return;
    var items = songsForMode(mode);
    var keepId = selected && selected.id;
    var query = ($('osu-local-search') && $('osu-local-search').value || '').trim().toLowerCase();
    var sort = $('osu-local-sort') ? $('osu-local-sort').value : 'recent';
    items = items.filter(function (it) { var c = it.charts[it.dl || 0] || {}; if (localFilter === 'rec') { var tgt = recTarget(c); if (!tgt) return false; if (Math.abs(OSU.starRating(c) - tgt) > 1.0) return false; } var hay = [c.title,c.artist,c.creator,c.version,c.mode,c.bpm,c.od,c.cs,it.zipName].join(' ').toLowerCase(); if (localFilter === 'fav' && !isFavorite(it)) return false; if (localFilter === 'recent' && !recentPlays[String(it.id)]) return false; return !query || hay.indexOf(query) >= 0; });
    if (localFilter === 'rec') items.sort(function (a,b) { var ta = recTarget(a.charts[a.dl||0]) || 0, tb = recTarget(b.charts[b.dl||0]) || 0; return Math.abs(OSU.starRating(a.charts[a.dl||0]) - ta) - Math.abs(OSU.starRating(b.charts[b.dl||0]) - tb); });
    if (sort === 'recent') items.sort(function (a,b) { return library.indexOf(b)-library.indexOf(a); });
    if (sort === 'played') items.sort(function (a,b) { return (recentPlays[String(b.id)] && recentPlays[String(b.id)].at || 0) - (recentPlays[String(a.id)] && recentPlays[String(a.id)].at || 0); });
    if (sort === 'title') items.sort(function (a,b) { return String(a.charts[a.dl||0].title||'').localeCompare(String(b.charts[b.dl||0].title||'')); });
    if (sort === 'stars') items.sort(function (a,b) { return OSU.starRating(b.charts[b.dl||0])-OSU.starRating(a.charts[a.dl||0]); });
    if (sort === 'bpm') items.sort(function (a,b) { return (b.charts[b.dl||0].bpm||0)-(a.charts[a.dl||0].bpm||0); });
    if (sort === 'length') items.sort(function (a,b) { return (a.charts[a.dl||0].length||0)-(b.charts[b.dl||0].length||0); });
    /* 文件夹：内置演示谱 → 经典 1…5（由易到难）→ 其它导入 */
    var tierOf = function (it) { return (OSU.classics && it.zipName) ? OSU.classics.tierOf(it.zipName) : 0; };
    var grp = function (it) { return it.demo ? 0 : (tierOf(it) || 9); };
    items = items.map(function (it, i) { return { it: it, i: i }; }).sort(function (a, b) {
      var ga = grp(a.it), gb = grp(b.it);
      if (ga !== gb) return ga - gb;
      if (ga >= 1 && ga <= 5) return OSU.starRating(a.it.charts[a.it.dl || 0]) - OSU.starRating(b.it.charts[b.it.dl || 0]);
      return a.i - b.i;
    }).map(function (x) { return x.it; });
    list.innerHTML = '';
    list.classList.toggle('is-batch', batchMode);
    var fixed = null, lastGrp = -1;
    items.forEach(function (it) {
      var gnow = grp(it);
      if (gnow !== lastGrp && (gnow >= 1 && gnow <= 5)) {
        var ti = (OSU.classics && OSU.classics.tiers && OSU.classics.tiers() || []).filter(function (t) { return t.id === gnow; })[0];
        var fh = document.createElement('div'); fh.className = 'osu-folder';
        fh.textContent = '📁 ' + (ti ? (ti.id + ' · ' + ti.name + ' / ' + ti.en + ' · ' + ti.stars) : ('CLASSICS ' + gnow));
        list.appendChild(fh);
      } else if (gnow !== lastGrp && gnow === 9) {
        var fh2 = document.createElement('div'); fh2.className = 'osu-folder'; fh2.textContent = '📁 IMPORTED'; list.appendChild(fh2);
      }
      lastGrp = gnow;
      var c = it.charts[it.dl || 0];
      var card = document.createElement('button');
      card.className = 'osu-song-card' + (batchMode && !it.demo ? ' is-batchable' : '') + (batchSel[it.id] ? ' is-picked' : '');
      card.dataset.id = it.id;
      var rating = OSU.starRating(c);
      var starTier = rating < 2 ? 'low' : rating < 4 ? 'mid' : rating < 6 ? 'high' : 'expert';
      var coverStyle = it.bgUrl
        ? 'background-image:linear-gradient(0deg,rgba(20,20,24,.2),rgba(20,20,24,.05)),url(&quot;' + esc(it.bgUrl) + '&quot;)'
        : 'background:linear-gradient(135deg,' + C.MODE_COLOR[mode] + ',rgba(0,0,0,.25))';
      card.innerHTML =
        '<div class="song-cover" style="' + coverStyle + '">' + (it.bgUrl ? '' : C.MODE_ICON[mode]) + '</div>' +
        '<div class="song-text"><div class="song-title">' + esc(c.title) + '</div>' +
        '<div class="song-meta">' + esc(c.artist) + ' · ' + (it.charts.length > 1 ? it.charts.length + ' ' + (OSU.i18n ? OSU.i18n.t('select.diffs') : 'DIFFS') : esc(c.version)) + (function () { var tg = recTarget(c); return tg ? ' · AIM ★' + tg.toFixed(1) : ''; })() + '</div></div>' +
        '<div class="song-rating ' + starTier + '">★ ' + rating.toFixed(2) + '</div>' +
        '<div class="song-badge">' + (it.demo ? 'DEMO' : (tierOf(it) ? 'CLASSIC' : 'OSZ')) + '</div>' +
        (it.demo ? '' : '<span class="song-del" title="删除这张谱面">×</span>');
      var fav = document.createElement('span');
      fav.className = 'song-fav' + (isFavorite(it) ? ' is-on' : ''); fav.textContent = isFavorite(it) ? '★' : '☆'; fav.title = 'Toggle favorite';
      card.appendChild(fav);
      var plb = document.createElement('span');
      plb.className = 'song-pl' + (UI.plHas(it) ? ' is-on' : '');
      plb.textContent = UI.plHas(it) ? '▤' : '＋';
      plb.title = UI.plHas(it) ? t('pl.inList', '已在歌单') : t('pl.add', '加入歌单');
      card.appendChild(plb);
      card.addEventListener('click', function (e) {
        if (e.target.closest('.song-del')) return;
        if (batchMode) {
          e.preventDefault();
          if (it.demo) { UI.toast('演示谱不能删除'); return; }
          if (batchSel[it.id]) delete batchSel[it.id]; else batchSel[it.id] = it;
          card.classList.toggle('is-picked', !!batchSel[it.id]);
          updateBatchBar();
          return;
        }
        if (e.target.closest('.song-fav')) { e.preventDefault(); e.stopPropagation(); toggleFavorite(it); return; }
        if (e.target.closest('.song-pl')) { e.preventDefault(); e.stopPropagation(); UI.plToggle(it); UI.renderSelect(); return; }
        selected = it;
        if (it.charts.length > 1) {
          /* 多难度：直接在行下面展开难度，点一下就切（osu 选曲的 diff picker） */
          diffOpenId = (diffOpenId === it.id ? 0 : it.id);
          it.dl = it.dl || 0;
          UI.renderSelect();
          return;
        }
        it.dl = it.dl || 0;
        list.querySelectorAll('.osu-song-card').forEach(function (c2) { c2.classList.remove('is-sel'); });
        card.classList.add('is-sel');
        UI.renderDetail();
      });
      var del = card.querySelector('.song-del');
      if (del) {
        var armed = false;
        del.addEventListener('click', function (e) {
          e.stopPropagation();
          if (!armed) { armed = true; del.textContent = 'SURE?'; del.classList.add('is-armed'); return; }
          UI.removeItem(it);
        });
      }
      list.appendChild(card);
      if (keepId ? it.id === keepId : items[0] === it) { fixed = it; card.classList.add('is-sel'); }

      if (diffOpenId === it.id && it.charts.length > 1) {
        var pick = document.createElement('div');
        pick.className = 'osu-diff-pick';
        it.charts.forEach(function (cc, ci) {
          var db = document.createElement('button');
          db.type = 'button';
          db.className = 'osu-diff-btn' + ((it.dl || 0) === ci ? ' is-on' : '');
          db.innerHTML = '<b>' + esc(cc.version || ('Diff ' + (ci + 1))) + '</b><span>★ ' + OSU.starRating(cc).toFixed(1) + '</span>';
          db.addEventListener('click', function (ev) {
            ev.stopPropagation();
            it.dl = ci;
            selected = it;
            UI.renderSelect();
            UI.renderDetail();
          });
          pick.appendChild(db);
        });
        list.appendChild(pick);
      }
    });
    if (!items.length) list.innerHTML = '<div class="osu-empty">' + (query ? 'No beatmaps match your search.' : (OSU.i18n ? OSU.i18n.t('select.empty') : '这个模式还没有谱面，点右上 IMPORT 导入 .osz')) + '</div>'; 
    var nextSelected = fixed || items[0] || null;
    if (selected && nextSelected && selected.id !== nextSelected.id) stopPreview();
    selected = nextSelected;
    if (selected) selected.dl = selected.dl || 0;
    var tabs = $('osu-mode-row-select');
    if (tabs) tabs.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.mode === mode); });
    UI.renderDetail();
    UI.renderMods();
    paintChallengeBar();
  };

  UI.renderDetail = function () {
    var box = $('osu-detail');
    if (!box) return;
    if (!selected) { box.classList.add('is-empty'); return; }
    box.classList.remove('is-empty');
    var c = curChart();
    if (!c) return;
    var previewBtn = $('osu-preview-toggle');
    if (previewBtn) previewBtn.disabled = !selected.audioBlob;
    var previewStatus = $('osu-preview-status');
    if (previewStatus && !(previewAudio && previewItemId === selected.id)) previewStatus.textContent = selected.audioBlob ? 'READY' : 'NO AUDIO';
    box.querySelector('[data-d="title"]').textContent = c.title;
    box.querySelector('[data-d="artist"]').textContent = c.artist + ' — ' + c.version;
    box.querySelector('[data-d="mapper"]').textContent = (OSU.i18n ? OSU.i18n.t('select.mappedby') : 'mapped by') + ' ' + (c.creator || 'LOOPZLX');
    box.querySelector('[data-d="stars"]').textContent = '★ ' + diffStars(c);
    box.querySelector('[data-d="objects"]').textContent = (c.objects.length || 0) + ' ' + (OSU.i18n ? OSU.i18n.t('select.objects') : 'objects');
    box.querySelector('[data-d="len"]').textContent = U.time(c.length || 30);
    box.querySelector('[data-d="bpm"]').textContent = (c.bpm || 150) + ' BPM';
    box.querySelector('[data-d="mode"]').textContent = C.MODE_CN[c.mode] || c.mode;
    var cover = box.querySelector('.osu-detail-cover');
    cover.style.background = selected.bgUrl
      ? 'linear-gradient(0deg,rgba(20,20,24,.88),rgba(20,20,24,.12)),url("' + selected.bgUrl + '") center / cover'
      : 'linear-gradient(0deg,rgba(20,20,24,.72),rgba(0,0,0,.12)),url(\"img/osu/mode-' + c.mode + '.jpg\") center / cover, linear-gradient(135deg,' + C.MODE_COLOR[c.mode] + ',rgba(0,0,0,.35))';
    cover.textContent = selected.bgUrl ? '' : C.MODE_ICON[c.mode];
    box.classList.toggle('has-real-cover', !!selected.bgUrl);
    box.style.setProperty('--diff-accent', diffColor(OSU.starRating(c)));
    var starNode = box.querySelector('[data-d=stars]');
    if (starNode) starNode.style.color = diffColor(OSU.starRating(c));

    /* 在线排行榜（内置演示谱 / 经典曲目） */
    var lbHost = box.querySelector('#osu-lb-host');
    if (!lbHost) { lbHost = document.createElement('div'); lbHost.id = 'osu-lb-host'; lbHost.className = 'osu-lb-host'; box.querySelector('.osu-detail-main').appendChild(lbHost); }
    var lbId2 = lbBoard(selected, c);
    if (!lbId2 || !window.LZXLB) { lbHost.innerHTML = ''; lbHost.removeAttribute('data-b'); }
    else if (lbHost.getAttribute('data-b') !== lbId2) {
      lbHost.setAttribute('data-b', lbId2);
      lbHost.innerHTML = '<button type="button" class="osu-btn osu-lb-open">🏆 RANK</button><div class="osu-lb-pan"></div>';
      lbHost.querySelector('.osu-lb-open').onclick = function () { var pn = lbHost.querySelector('.osu-lb-pan'); if (pn.firstChild) { pn.innerHTML = ''; return; } LZXLB.panel(pn, lbId2, { n: 10 }); };
    }

    /* 难度列表：一张谱面集里的所有难度都能选 */
    var diffs = box.querySelector('#osu-diffs');
    if (!diffs) {
      diffs = document.createElement('div');
      diffs.id = 'osu-diffs';
      diffs.className = 'osu-diffs';
      box.querySelector('.osu-detail-main').appendChild(diffs);
    }
    diffs.innerHTML = '';
    if (selected.charts.length > 1) {
      var head = document.createElement('div');
      head.className = 'osu-diffs-head';
      head.textContent = (OSU.i18n ? OSU.i18n.t('select.diffs') : 'DIFFICULTIES') + ' · ' + selected.charts.length;
      diffs.appendChild(head);
      selected.charts.forEach(function (d, i) {
        var b = document.createElement('button');
        b.className = 'osu-diff' + (i === (selected.dl || 0) ? ' is-on' : '');
        b.innerHTML = '<span class="diff-name">' + esc(d.version) + '</span><span class="diff-stars">★ ' + OSU.starRating(d).toFixed(1) + '</span>';
        b.addEventListener('click', function () {
          selected.dl = i;
          UI.renderDetail();
        });
        diffs.appendChild(b);
      });
    }
    var plBtn = $('osu-detail-pl');
    if (plBtn) {
      var inPl = UI.plHas(selected);
      plBtn.textContent = inPl ? t('pl.inList', '✓ IN PLAYLIST') : t('pl.add', '＋ ADD TO PLAYLIST');
      plBtn.classList.toggle('is-on', inPl);
    }
  };

  /* ---------------- 曲库增删 ---------------- */
  UI.getItem = function (id) {
    var key = String(id);
    /* 内置演示谱不存在 library 里，是 songsForMode 现造的 */
    if (key.indexOf('demo-') === 0) {
      var dm = key.slice(5);
      if (C.MODES.indexOf(dm) >= 0) return { demo: true, id: key, charts: [OSU.bm.demoChart(dm)], dl: 0, mode: dm };
    }
    for (var i = 0; i < library.length; i++) {
      if (String(library[i].id) === key) return library[i];
      if (library[i].setId && String(library[i].setId) === key) return library[i];
    }
    return null;
  };

  UI.removeItem = function (item) {
    if (!item || item.demo) return;
    var i = library.indexOf(item);
    if (i >= 0) library.splice(i, 1);
    if (item.bgUrl) { try { URL.revokeObjectURL(item.bgUrl); } catch (e) {} }
    OSU.bm.deleteItem(item.id);
    OSU.log('DELETE // ' + item.title);
    UI.toast((OSU.i18n ? OSU.i18n.t('select.deleted') : '已删除') + ' · ' + item.title);
    UI.renderSelect();
  };

  UI.removeMany = function (items) {
    var n = 0;
    (items || []).forEach(function (item) {
      if (!item || item.demo) return;
      var i = library.indexOf(item);
      if (i >= 0) library.splice(i, 1);
      if (item.bgUrl) { try { URL.revokeObjectURL(item.bgUrl); } catch (e) {} }
      OSU.bm.deleteItem(item.id);
      n++;
    });
    OSU.log('DELETE // ' + n + ' set(s)');
    UI.toast((OSU.i18n && OSU.i18n.lang() === 'en' ? 'Deleted ' : '已删除 ') + n + (OSU.i18n && OSU.i18n.lang() === 'en' ? ' beatmap set(s)' : ' 张谱面'));
    setBatch(false);
  };

  UI.clearLibrary = function () {
    for (var i = 0; i < library.length; i++) {
      if (library[i].bgUrl) { try { URL.revokeObjectURL(library[i].bgUrl); } catch (e) {} }
      if (library[i].videoUrl) { try { URL.revokeObjectURL(library[i].videoUrl); } catch (e) {} }
      if (library[i].sbUrls) { for (var sbn in library[i].sbUrls) { try { URL.revokeObjectURL(library[i].sbUrls[sbn]); } catch (e) {} } }
    }
    library.length = 0;
    selected = null;
    OSU.bm.clearItems();
    OSU.log('CLEAR // library wiped');
    UI.toast(OSU.i18n ? OSU.i18n.t('set.cleared') : '已清除所有导入歌曲');
    UI.renderSelect();
  };

  /* 启动时从 IndexedDB 恢复 */
  UI.loadLibrary = function () {
    return OSU.bm.allItems().then(function (rows) {
      library.length = 0;
      rows.forEach(function (r) {
        var bgUrl = r.bgBlob ? URL.createObjectURL(r.bgBlob) : null;
        var videoUrl = r.videoBlob ? URL.createObjectURL(r.videoBlob) : null;
        var sbUrls = null;
        if (r.sbBlobs) {
          sbUrls = {};
          for (var sbn in r.sbBlobs) {
            if (!Object.prototype.hasOwnProperty.call(r.sbBlobs, sbn)) continue;
            try { sbUrls[sbn] = URL.createObjectURL(r.sbBlobs[sbn]); } catch (e) {}
          }
        }
        library.push({
          id: r.id, demo: false, mode: r.mode, title: r.title, artist: r.artist,
          charts: r.charts || [], dl: r.dl || 0,
          audioBlob: r.audioBlob || null, bgBlob: r.bgBlob || null, bgUrl: bgUrl,
          videoBlob: r.videoBlob || null, videoUrl: videoUrl,
          sbBlobs: r.sbBlobs || null, sbUrls: sbUrls, osbText: r.osbText || '',
          zipName: r.zipName || '', setId: r.setId || ''
        });
      });
      if (rows.length) OSU.log('LIBRARY // restored ' + rows.length + ' set(s)');
      if (S.view === 'select') UI.renderSelect();
      try { UI.applyDeepLink(); } catch (e) {}
      return rows.length;
    });
  };

  /* ---------------- 谱面深链 ---------------- */
  /* ?osu=<setId>&mode=std|taiko|catch|mania&mods=HDDT[&play=1]
     分享出去后打开就落在同一张谱面（默认停在选曲页，play=1 直接开打） */
  var MODS_ALL = ['EZ', 'NF', 'HT', 'HR', 'HD', 'FL', 'DT', 'SD', 'AT', 'SO'];
  function qp(name) {
    try {
      var search = location.search;
      if (!new URLSearchParams(search).has(name)) {
        /* 主页深链会在打开覆盖层后清掉 query，参数提前存进了 sessionStorage */
        search = sessionStorage.getItem('osu_deeplink') || search;
      }
      return new URLSearchParams(search).get(name);
    } catch (e) { return null; }
  }
  /* 成绩一行文本：复制到群里当战绩用 */
  UI.copyScore = function () {
    var c = S.chart || {};
    var ur = OSU.ur && OSU.ur();
    var mods = (modIds && modIds().join('')) || 'NM';
    var line = (c.title || 'Untitled') + ' — ' + (c.version || '') +
      ' · ★' + OSU.starRating(c).toFixed(1) +
      ' · ' + OSU.acc().toFixed(2) + '%' +
      ' · ' + U.fmt(S.score) +
      ' · ' + S.maxCombo + 'x' +
      ' · ' + mods +
      ' · ' + String(S.mode || '').toUpperCase() +
      (ur ? ' · UR ' + ur.ur.toFixed(1) : '');
    var url = (selected && UI.shareUrl()) || '';
    var text = line + (url ? '\n' + url : '');
    function done() { UI.toast(OSU.i18n && OSU.i18n.lang() === 'en' ? 'Score copied' : '成绩已复制'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { UI.toast(text); });
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { UI.toast(text); }
    document.body.removeChild(ta);
  };

  UI.shareUrl = function () {
    if (!selected) return '';
    var chart = UI.curChart() || {};
    var mode = chart.mode || viewMode || 'std';
    var mods = modIds().join('');
    /* 有谱面集 ID 就用它：别人打开会自动去镜像下载，链接才算真的分享得出去 */
    var key = selected.setId || selected.id;
    var q = 'osu=' + encodeURIComponent(key) + '&mode=' + mode + (mods ? '&mods=' + mods : '');
    return location.origin + location.pathname + '?' + q;
  };

  function openItem(item) {
    if (!item) return false;
    if (item.charts && item.charts[0] && item.charts[0].mode) viewMode = item.charts[0].mode;
    selected = item;
    UI.renderMods();
    UI.showView('select');
    UI.renderSelect();
    return true;
  }

  UI.applyDeepLink = function () {
    var id = qp('osu');
    if (!id) return false;
    function applyMods() {
      var ms = (qp('mods') || '').toUpperCase();
      if (!ms) return;
      S.mods = {};
      for (var k = 0; k < MODS_ALL.length; k++) if (ms.indexOf(MODS_ALL[k]) >= 0) S.mods[MODS_ALL[k]] = true;
      UI.renderMods();
    }
    function autoPlay() {
      if (qp('play') === '1') setTimeout(function () { var b = $('osu-btn-start'); if (b) b.click(); }, 450);
    }
    var dm = /^demo-(std|taiko|catch|mania)$/.exec(id);
    if (!UI.getItem(id) && dm) {
      /* 演示谱没有曲库条目：直接切到对应模式并选中那张 demo 卡 */
      viewMode = dm[1];
      UI.renderSelect(); UI.showView('select');
      var card = document.querySelector('#osu-song-list .osu-song-card');
      if (card) card.click();
      applyMods(); autoPlay();
      try { sessionStorage.removeItem('osu_deeplink'); } catch (e) {}
      return true;
    }
    var item = UI.getItem(id);
    if (!item && /^\d+$/.test(id)) {
      /* 别人分享的 osu! 谱面集 ID：本地没有就自己去镜像拉一份 */
      UI.loading(true, t('share.fetching', '正在下载谱面') + ' #' + id + ' …');
      OSU.log('DEEPLINK // fetch set #' + id);
      UI.fetchSet(id).then(function () {
        UI.loading(false);
        var it = UI.getItem(id) || library[library.length - 1];
        if (!it) { UI.toast(t('share.failed', '谱面下载失败')); return; }
        openItem(it);
        applyMods();
        try { sessionStorage.removeItem('osu_deeplink'); } catch (e) {}
        autoPlay();
      }).catch(function () { UI.loading(false); UI.toast(t('share.failed', '谱面下载失败')); });
      return true;
    }
    if (!item) {
      var low = id.toLowerCase();
      for (var i = 0; i < library.length; i++) {
        if (String(library[i].title || '').toLowerCase() === low) { item = library[i]; break; }
      }
    }
    if (!item) return false;
    var m = qp('mode');
    if (m && MODE_NUM[m] != null) viewMode = m;
    openItem(item);
    applyMods();
    OSU.log('DEEPLINK // ' + item.title + ' · ' + viewMode);
    try { sessionStorage.removeItem('osu_deeplink'); } catch (e) {}
    autoPlay();
    return true;
  };

  UI.copyLink = function () {
    var url = UI.shareUrl();
    if (!url) return;
    function done() { UI.toast(t('select.copied', '链接已复制')); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { UI.toast(url); });
    else UI.toast(url);
  };

  /* ---------------- 谱面分享卡（1200×630） ---------------- */
  var shareCv = null;
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function fitText(g, text, max) {
    var str = String(text || '');
    if (g.measureText(str).width <= max) return str;
    while (str.length > 1 && g.measureText(str + '…').width > max) str = str.slice(0, -1);
    return str + '…';
  }
  function drawCard(cover) {
    var c = UI.curChart() || {};
    var cv = document.createElement('canvas');
    cv.width = 1200; cv.height = 630;
    var g = cv.getContext('2d');
    var mode = c.mode || viewMode || 'std';
    var skObj = OSU.skin && OSU.skin();
    var accent = (skObj && skObj.accent && skObj.accent[0]) || (C.MODE_COLOR && C.MODE_COLOR[mode]) || '#8a2be2';
    var bg = g.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, '#08050e'); bg.addColorStop(.6, '#150a24'); bg.addColorStop(1, '#211033');
    g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);

    /* 右侧封面 */
    if (cover) {
      var cw = 430, ch = 630, scale = Math.max(cw / cover.width, ch / cover.height);
      var dw = cover.width * scale, dh = cover.height * scale;
      g.save();
      g.beginPath(); g.rect(770, 0, cw, ch); g.clip();
      g.drawImage(cover, 770 + (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      var mask = g.createLinearGradient(720, 0, 980, 0);
      mask.addColorStop(0, '#150a24'); mask.addColorStop(.55, 'rgba(21,10,36,.55)'); mask.addColorStop(1, 'rgba(21,10,36,.15)');
      g.fillStyle = mask; g.fillRect(770, 0, cw, ch);
      g.restore();
    } else {
      var gl = g.createRadialGradient(985, 315, 40, 985, 315, 330);
      gl.addColorStop(0, accent); gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = .35; g.fillStyle = gl; g.fillRect(650, 0, 550, 630); g.globalAlpha = 1;
      /* 没封面时用模式名 + 同心圆当底纹，别留一整块空紫 */
      g.save();
      g.globalAlpha = .12; g.fillStyle = '#fff';
      g.font = '700 122px ui-monospace, monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.fillText(String(selected.mode || 'std').toUpperCase(), 1162, 512);
      g.globalAlpha = .09; g.strokeStyle = '#fff'; g.lineWidth = 2;
      for (var ri = 1; ri <= 3; ri++) { g.beginPath(); g.arc(985, 315, 110 * ri, 0, Math.PI * 2); g.stroke(); }
      g.restore();
    }

    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 3;
    roundRect(g, 26, 26, 1148, 578, 22); g.stroke();
    g.fillStyle = accent; roundRect(g, 64, 64, 6, 44, 3); g.fill();

    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '500 21px ui-monospace, monospace';
    g.fillText('LOOPZLX · osu! BEATMAP', 88, 94);

    g.fillStyle = '#fff'; g.font = '800 58px system-ui,"PingFang SC",sans-serif';
    g.fillText(fitText(g, c.title || 'Untitled', 660), 64, 210);

    g.fillStyle = 'rgba(255,255,255,.62)'; g.font = '400 26px ui-monospace, monospace';
    g.fillText(fitText(g, (c.artist || '') + '  —  [' + (c.version || '') + ']', 660), 64, 258);

    g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '400 17px ui-monospace, monospace';
    g.fillText('MAPPED BY ' + String(c.creator || 'LOOPZLX').toUpperCase(), 64, 296);

    var stars = OSU.starRating(c);
    g.fillStyle = accent; g.font = '800 96px ui-monospace, monospace';
    g.fillText('★ ' + stars.toFixed(1), 60, 430);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.font = '500 17px ui-monospace, monospace';
    g.fillText('STAR RATING', 66, 464);

    /* 模式 / 物件数 / 时长 */
    var chips = [(C.MODE_CN && C.MODE_CN[mode]) || mode.toUpperCase(), (c.objects ? c.objects.length : 0) + ' OBJECTS', U.time(c.length || 30)];
    var cx = 64;
    chips.forEach(function (txt) {
      g.font = '600 19px ui-monospace, monospace';
      var w = g.measureText(txt).width + 34;
      g.fillStyle = 'rgba(255,255,255,.07)';
      roundRect(g, cx, 496, w, 42, 21); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; roundRect(g, cx, 496, w, 42, 21); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText(txt, cx + 17, 524);
      cx += w + 12;
    });

    g.fillStyle = 'rgba(255,255,255,.34)'; g.font = '400 17px ui-monospace, monospace';
    g.fillText('点击链接直接开打 · ' + UI.shareUrl().replace(/^https?:\/\//, ''), 64, 586);
    return cv;
  }
  /* ---------------- 练习模式 ---------------- */
  var PR_KEY = 'osu_practice_v1';
  var practiceOpt = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(PR_KEY) || 'null');
      if (o && typeof o.speed === 'number') return { speed: o.speed, noFail: o.noFail !== false };
    } catch (e) {}
    return { speed: 1, noFail: true };
  })();
  function savePractice() { try { localStorage.setItem(PR_KEY, JSON.stringify(practiceOpt)); } catch (e) {} }

  UI.openPractice = function () {
    if (!selected) return;
    var box = $('osu-practice');
    if (!box) return;
    var wrap = $('osu-pr-speed');
    if (wrap) {
      wrap.innerHTML = '';
      [0.5, 0.75, 1, 1.25, 1.5].forEach(function (v) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'osu-chip' + (Math.abs(practiceOpt.speed - v) < 0.001 ? ' is-on' : '');
        b.textContent = v + '×';
        b.addEventListener('click', function () {
          practiceOpt.speed = v; savePractice();
          Array.prototype.forEach.call(wrap.children, function (c) { c.classList.remove('is-on'); });
          b.classList.add('is-on');
        });
        wrap.appendChild(b);
      });
    }
    var nf = $('osu-pr-nf');
    if (nf) {
      nf.classList.toggle('is-on', practiceOpt.noFail);
      nf.setAttribute('aria-pressed', practiceOpt.noFail ? 'true' : 'false');
    }
    box.classList.add('is-on');
  };
  UI.closePractice = function () { var b = $('osu-practice'); if (b) b.classList.remove('is-on'); };
  UI.startPractice = function () {
    if (!selected) return;
    var chart = OSU.ui.curChart();
    if (!chart) return;
    UI.closePractice();
    S.speed = practiceOpt.speed;
    OSU.game.start(chart, viewMode, { practice: { speed: practiceOpt.speed, noFail: !!practiceOpt.noFail } });
  };
  UI.practiceRange = function () {
    var row = $('osu-pause-practice'), lab = $('osu-pr-range');
    var pr = S.practice;
    if (row) row.hidden = !pr;
    if (!pr || !lab) return;
    function mm(t) { t = Math.max(0, t || 0); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); }
    var range = (pr.a || pr.b) ? (mm(pr.a) + ' – ' + (pr.b ? mm(pr.b) : '…')) : t('practice.noAB', '还没有设 A / B');
    lab.textContent = (pr.speed || 1) + '× · ' + (pr.noFail ? t('practice.nfOn', 'NO FAIL') : '') + ' · ' + range;
  };
  UI.setMark = function (which) {
    if (!S.practice) return;
    var now = Math.max(0, S.songTime || 0);
    if (which === 'a') { S.practice.a = now; }
    else { S.practice.b = now; if (S.practice.b <= (S.practice.a || 0)) { S.practice.b = 0; UI.toast(t('practice.bBeforeA', 'B 必须晚于 A')); } }
    UI.practiceRange();
    UI.toast((which === 'a' ? 'A' : 'B') + ' · ' + now.toFixed(1) + 's');
  };
  UI.sharePortable = function () {
    if (!selected) return false;
    return !!(selected.setId || /^demo-/.test(String(selected.id || '')));
  };
  UI.openShare = function () {
    if (!selected) return;
    var box = $('osu-share');
    if (!box) return;
    box.classList.add('is-on');
    shareCv = null;
    var cv = $('osu-share-cv');
    function paint(img) {
      shareCv = drawCard(img);
      if (cv) { cv.width = 1200; cv.height = 630; cv.getContext('2d').drawImage(shareCv, 0, 0); }
      var link = $('osu-share-link');
      if (link) {
        var nice = UI.shareUrl().replace(/^https?:\/\//, '');
        /* 横屏右栏只有 178px，放不下整条 URL，只露查询串（卡片上已有完整地址） */
        if (window.innerHeight <= 500 && nice.indexOf('?') > 0) nice = nice.slice(nice.indexOf('?'));
        link.textContent = nice;
      }
      var hint = $('osu-share-hint');
      if (hint) hint.textContent = UI.sharePortable()
        ? t('share.hint', '存图直接发群；链接对方点开会自动下载同一张谱面')
        : t('share.local', '这张谱面是本机导入的：链接只在你这台设备有效，发给别人请用上面的图片');
    }
    if (selected.bgUrl) {
      var im = new Image();
      im.onload = function () { paint(im); };
      im.onerror = function () { paint(null); };
      im.src = selected.bgUrl;
    } else paint(null);
  };
  UI.closeShare = function () {
    var box = $('osu-share');
    if (box) box.classList.remove('is-on');
  };
  function shareFileName() {
    var c = UI.curChart() || {};
    return ('osu-' + (c.title || 'beatmap') + '-' + (c.version || '')).replace(/[^\w一-龥-]+/g, '_') + '.png';
  }
  UI.saveShareCard = function () {
    if (!shareCv) { UI.toast(t('share.wait', '卡片还在生成…')); return; }
    var a = document.createElement('a');
    a.href = shareCv.toDataURL('image/png');
    a.download = shareFileName();
    a.click();
    UI.toast(t('share.saved', '卡片已保存'));
  };
  UI.nativeShare = function () {
    if (!shareCv) return;
    if (!navigator.canShare || !navigator.share) { UI.saveShareCard(); return; }
    shareCv.toBlob(function (blob) {
      if (!blob) return;
      var file = new File([blob], shareFileName(), { type: 'image/png' });
      if (!navigator.canShare({ files: [file] })) { UI.saveShareCard(); return; }
      navigator.share({ files: [file], title: (UI.curChart() || {}).title || 'osu!', text: UI.shareUrl() }).catch(function () {});
    }, 'image/png');
  };

  /* ---------------- Mods ---------------- */  /* ---------------- Mods ---------------- */
  function modIds() { return Object.keys(S.mods).filter(function (k) { return S.mods[k]; }); }

  function applyMods() {
    S.mods = {};
    $('osu-mods').querySelectorAll('.osu-mod.is-on').forEach(function (el) { S.mods[el.dataset.mod] = true; });
    S.speed = (S.mods.DT ? 1.5 : (S.mods.HT ? 0.75 : 1)) * (OSUS.settings.num('rate', 100) / 100);
    var mult = 1;
    modIds().forEach(function (k) {
      var d = C.MODS.filter(function (m) { return m.id === k; })[0];
      if (d) mult *= d.mult;
    });
    var lab = $('osu-mod-mult');
    if (lab) lab.textContent = mult.toFixed(2) + '×';
    UI.renderMods();
  }

  UI.renderMods = function () {
    var box = $('osu-mods');
    if (!box || box.dataset.built) { UI.syncMods(); return; }
    box.innerHTML = '';
    C.MODS.forEach(function (m) {
      var el = document.createElement('button');
      el.className = 'osu-mod';
      el.dataset.mod = m.id;
      el.innerHTML = '<b>' + m.id + '</b><span>' + m.name + '</span>';
      el.title = m.desc;
      el.addEventListener('click', function () {
        /* 互斥组处理 */
        var group = C.MOD_EXCLUSIVE.filter(function (g) { return g.indexOf(m.id) >= 0; })[0];
        if (group && !el.classList.contains('is-on')) {
          group.forEach(function (g) {
            if (g !== m.id) {
              var other = box.querySelector('[data-mod="' + g + '"]');
              if (other) other.classList.remove('is-on');
            }
          });
        }
        el.classList.toggle('is-on');
        applyMods();
        OSU.log('MOD ' + m.id + (el.classList.contains('is-on') ? ' ON' : ' OFF'));
      });
      box.appendChild(el);
    });
    box.dataset.built = '1';
    UI.syncMods();
  };

  UI.syncMods = function () {
    var box = $('osu-mods');
    if (!box) return;
    box.querySelectorAll('.osu-mod').forEach(function (el) {
      el.classList.toggle('is-on', !!S.mods[el.dataset.mod]);
    });
  };


  /* 播放速度阶梯：0.8×–1.2× 一键切，和设置里的 rate 同一份数据 */
  var RATES = [80, 90, 100, 110, 120];
  UI.buildRate = function () {
    var box = $('osu-rate');
    if (!box) return;
    var cur = OSUS.settings.num('rate', 100);
    if (RATES.indexOf(cur) < 0) { RATES.push(cur); RATES.sort(function (a, b) { return a - b; }); }
    box.innerHTML = '';
    var lab = document.createElement('span');
    lab.className = 'osu-rate-lab';
    lab.textContent = 'SPEED';
    box.appendChild(lab);
    RATES.forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'osu-rate-btn' + (v === cur ? ' is-on' : '');
      b.textContent = (v / 100).toFixed(1) + '×';
      b.addEventListener('click', function () {
        OSUS.settings.set('rate', v);
        S.speed = (S.mods.DT ? 1.5 : (S.mods.HT ? 0.75 : 1)) * (v / 100);
        UI.buildRate();
        OSU.log('RATE // ' + (v / 100).toFixed(1) + 'x');
      });
      box.appendChild(b);
    });
  };

  /* ---------------- Pads ---------------- */
  UI.buildPads = function (modeKey) {
    var pads = $('osu-pads');
    if (!pads) return;
    var impl = OSU.modes[modeKey];
    pads.innerHTML = '';
    pads.className = 'osu-pads pads-' + modeKey;
    if (modeKey === 'mania') {
      for (var i = 0; i < impl.cols; i++) {
        var el = document.createElement('div');
        el.className = 'osu-pad';
        el.dataset.lane = i;
        el.textContent = impl.labels[i] || '';
        pads.appendChild(el);
      }
      UI.bindPads();
    } else if (modeKey === 'taiko') {
      /* 四个鼓面输入；同色左右同时击打 Finish 大音符。 */
      [['DON-L', 'Z', 0, 'don'], ['KAT-L', 'X', 1, 'kat'], ['DON-R', 'C', 2, 'don'], ['KAT-R', 'V', 3, 'kat']].forEach(function (cfg) {
        var b = document.createElement('div');
        b.className = 'osu-pad osu-pad-' + cfg[3];
        b.dataset.lane = cfg[2];
        b.innerHTML = '<span class="pad-key">' + cfg[0] + '</span><span class="pad-hint">' + cfg[1] + '</span>';
        pads.appendChild(b);
      });
      UI.bindPads();
    } else if (modeKey === 'catch') {
      ['←', '→'].forEach(function (t, i) {
        var b = document.createElement('div');
        b.className = 'osu-pad';
        b.dataset.lane = i;
        b.textContent = t;
        pads.appendChild(b);
      });
      UI.bindPads();
    } else {
      var click = document.createElement('div');
      click.className = 'osu-pad osu-pad-wide';
      click.dataset.lane = 0;
      click.textContent = 'TAP / SPIN';
      pads.appendChild(click);
      UI.bindPads();
    }
  };

  UI.bindPads = function () {
    var pads = $('osu-pads');
    if (!pads) return;
    pads.querySelectorAll('.osu-pad').forEach(function (el) {
      var lane = Number(el.dataset.lane);
      function down(e) {
        e.preventDefault();
        el.classList.add('is-down');
        OSU.input.press(lane, true);
      }
      function up(e) {
        el.classList.remove('is-down');
        OSU.input.release(lane);
      }
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', function (e) { if (el.classList.contains('is-down')) up(e); });
    });
  };

  /* ---------------- 结算 / 暂停 / 加载 ---------------- */
  /* ---- 本地成绩：PB 与排行榜（都存 localStorage，无后端） ---- */
  var PB_BASE = 'osu.best.v2', BOARD_BASE = 'osu.board.v1', HISTORY_BASE = 'osu.history.v1';
  var PROF_KEY = 'osu.profile';

  /* ---- 多档案：每套档案独立存 PB 与本地榜，切档即换一整套成绩 ---- */
  function profile() {
    try { return window.localStorage.getItem(PROF_KEY) || 'main'; } catch (e) { return 'main'; }
  }
  function setProfile(name) {
    name = String(name || 'main').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 12) || 'main';
    try { window.localStorage.setItem(PROF_KEY, name); } catch (e) {}
    return name;
  }
  function suffixed(base) { var p = profile(); return p && p !== 'main' ? base + '.' + p : base; }
  function PB_KEY_() { return suffixed(PB_BASE); }
  function BOARD_KEY_() { return suffixed(BOARD_BASE); }
  function HISTORY_KEY_() { return suffixed(HISTORY_BASE); }
  UI.profile = profile;
  UI.setProfile = setProfile;
  UI.profiles = function () {
    var out = [];
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k === PB_BASE || k === BOARD_BASE || k.indexOf(PB_BASE + '.') === 0 || k.indexOf(BOARD_BASE + '.') === 0) {
          var name = (k === PB_BASE || k === BOARD_BASE) ? 'main' : k.replace(PB_BASE + '.', '').replace(BOARD_BASE + '.', '');
          if (out.indexOf(name) < 0) out.push(name);
        }
      }
    } catch (e) {}
    if (out.indexOf(profile()) < 0) out.unshift(profile());
    return out.sort();
  };

  function readJson(key, fb) {
    try { var v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }
  function writeJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  /* 排行榜 id：只有内置演示谱与经典曲目参与（导入的私人谱面不上榜） */
  function lbBoard(item, chart) {
    if (!item || !chart) return '';
    var sl = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36); };
    if (item.demo) return 'osu:demo-' + (item.mode || chart.mode || 'std');
    if (item.zipName && /^classic~/.test(item.zipName)) return 'osu:' + item.zipName.replace(/^classic~/, '').replace(/\.osz$/, '').slice(0, 44) + '~' + sl(chart.version);
    return '';
  }
  UI.lbBoard = lbBoard;
  function chartKey() {
    var c = S.chart || {};
    return [S.mode || 'std', c.title || '', c.version || ''].join('|');
  }

  /* 推荐难度：拿这张谱的历史最佳反推“下一档该打多少星” */
  function recTarget(c) {
    if (!c) return null;
    var pbs = readJson(PB_KEY_(), {});
    var pb = pbs[(c.mode || 'std') + '|' + (c.title || '') + '|' + (c.version || '')];
    if (!pb || !pb.stars) return null;
    return pb.stars + (pb.acc >= 97 ? 0.6 : pb.acc >= 93 ? 0.1 : -0.4);
  }
  UI.recTarget = recTarget;

  /* 挑战链接：把谱面 + mod + 速度 + 目标分压成一个可分享的 code */
  function b64enc(o) {
    try { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; }
  }
  function b64dec(v) {
    try { return JSON.parse(decodeURIComponent(escape(atob(v.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
  }
  UI.challenge = null;
  UI.makeChallenge = function () {
    var c = UI.curChart();
    if (!c) return '';
    var pbs = readJson(PB_KEY_(), {});
    var pb = pbs[(c.mode || 'std') + '|' + (c.title || '') + '|' + (c.version || '')] || {};
    var code = b64enc({
      t: c.title || '', v: c.version || '', m: c.mode || 'std',
      mods: modIds(), r: OSUS.settings.num('rate', 100),
      s: pb.score || 0, a: Math.round((pb.acc || 0) * 100) / 100
    });
    return location.origin + location.pathname + '?c=' + code;
  };

  function setNumText(el, v) {
    var txt = U.fmt(v);
    var html = OSU.skinDigits ? OSU.skinDigits(txt) : '';
    if (html) el.innerHTML = html;
    else el.textContent = txt;
  }

  function rollScore(el, to) {
    if (!el) return;
    var reduce = document.documentElement.classList.contains('lzx-reduce') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduce) { setNumText(el, to); return; }
    var t0 = performance.now(), dur = 700;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      setNumText(el, Math.round(to * e));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  UI.showResult = function (failed) {
    if (window.LZXAch) { window.LZXAch.bump('osu-plays', 1, 'osu-10-play', 10); var played = readSet('osu_modes_played_v1'); played[S.mode] = 1; try { localStorage.setItem('osu_modes_played_v1', JSON.stringify(played)); } catch (e) {} if (['std','taiko','catch','mania'].every(function (m) { return played[m]; })) window.LZXAch.unlock('osu-four-modes'); }
    var acc = OSU.acc();
    var rank = OSU.rankOf(acc, failed);
    var box = $('osu-result');
    if (!box) return;
    /* 每次进结算都从顶部开始，别接着上局滚到一半的位置（会把卡片顶上切掉、按钮压在列表中间） */
    try { box.scrollTop = 0; } catch (e) {}
    box.querySelector('#osu-result-rank').textContent = rank;
    box.querySelector('#osu-result-rank').style.color = OSU.rankColor(rank);
    if (OSU.skinpack && OSU.skinpack.applyRank) OSU.skinpack.applyRank(rank);
    /* 皮肤结果页：ranking-panel 当底板，全 300 换 ranking-perfect 印章 */
    if (OSU.skinpack && OSU.skinpack.applyResult) {
      var cc = S.counts || {};
      var perfect = !failed && !(cc.MISS || 0) && !(cc.BREAK || 0) && !(cc.MEH || 0) && !(cc.OK || 0) && !(cc.GOOD || 0) && !(cc.GREAT || 0);
      OSU.skinpack.applyResult(perfect);
    }
    box.querySelector('#osu-result-title').textContent = failed ? 'FAILED' : (S.practiceMode ? t('practice.badge', 'PRACTICE') : 'RESULT');
    var cnt = S.counts;
    var pp = OSU.pp(S.chart);
    var stars = OSU.starRating(S.chart);
    var stdJudge = OSU.usesStdJudge && OSU.usesStdJudge();
    var cntAll = stdJudge ? {
      GREAT: cnt.GREAT || 0, OK: cnt.OK || 0, MEH: cnt.MEH || 0,
      MISS: (cnt.MISS || 0) + (cnt.BREAK || 0)
    } : {
      PERFECT: cnt.PERFECT || 0, GREAT: cnt.GREAT || 0, GOOD: cnt.GOOD || 0,
      OK: cnt.OK || 0, MEH: cnt.MEH || 0, MISS: (cnt.MISS || 0) + (cnt.BREAK || 0)
    };
    var totalJ = Object.keys(cntAll).reduce(function (a, k) { return a + cntAll[k]; }, 0) || 1;
    var distCol = stdJudge
      ? { GREAT: '#ff66aa', OK: '#ffd166', MEH: '#9a9a9a', MISS: '#ff4d6d' }
      : { PERFECT: '#7ce0ff', GREAT: '#8ee36b', GOOD: '#ffd866', OK: '#ffa94d', MEH: '#ff8787', MISS: '#ff4d6d' };
    var distBar = '<div class="osu-res-dist">' +
      Object.keys(cntAll).filter(function (k) { return cntAll[k] > 0; }).map(function (k) {
        return '<span style="width:' + (cntAll[k] / totalJ * 100).toFixed(2) + '%;background:' + distCol[k] + '"></span>';
      }).join('') + '</div>';
    var distLegend = '<div class="osu-res-dist-legend">' + Object.keys(cntAll).map(function (k) {
      return '<i style="color:' + distCol[k] + '">' + k + ' ' + cntAll[k] + '</i>';
    }).join('') + '</div>';

    box.querySelector('#osu-result-stats').innerHTML =
      '<div class="osu-res-score" data-to="' + S.score + '">' + U.fmt(S.score) + '</div>' +
      '<div class="osu-res-ppline"><b class="osu-res-pp">' + pp + '</b> pp ' + (OSU.hasRealStar && OSU.hasRealStar(S.chart) ? '' : '<small>EST</small>') +
        '<span class="osu-res-stars"><i class="osu-res-starico"></i>' + stars.toFixed(1) + '</span></div>' +
      '<div class="osu-res-acc">' + acc.toFixed(2) + '% <small class="acc-lbl">ACC</small></div>' +
      '<div class="osu-res-grid' + (stdJudge ? ' is-std' : '') + '">' +
      (stdJudge
        ? '<div><b>' + (cnt.GREAT || 0) + '</b><span>GREAT</span></div>' +
          '<div><b>' + (cnt.OK || 0) + '</b><span>OK</span></div>' +
          '<div><b>' + (cnt.MEH || 0) + '</b><span>MEH</span></div>' +
          '<div><b>' + ((cnt.MISS || 0) + (cnt.BREAK || 0)) + '</b><span>MISS</span></div>'
        : '<div><b>' + (cnt.PERFECT || 0) + '</b><span>PERFECT</span></div>' +
          '<div><b>' + (cnt.GREAT || 0) + '</b><span>GREAT</span></div>' +
          '<div><b>' + (cnt.GOOD || 0) + '</b><span>GOOD</span></div>' +
          '<div><b>' + (cnt.OK || 0) + '</b><span>OK</span></div>' +
          '<div><b>' + (cnt.MEH || 0) + '</b><span>MEH</span></div>' +
          '<div><b>' + ((cnt.MISS || 0) + (cnt.BREAK || 0)) + '</b><span>MISS</span></div>') +
      '</div>' +
      distBar + distLegend +
      (function () {
        /* 打击误差分布：25 档，±160ms，偏绿=贴准，偏红=抢/拖得远 */
        var e = S.hitErrors || [];
        if (e.length < 8) return '';
        var B = 25, lo = -160, hi = 160, bins = [], mx = 1, i;
        for (i = 0; i < B; i++) bins.push(0);
        e.forEach(function (v) {
          var bi = Math.floor((v - lo) / (hi - lo) * B);
          bi = Math.max(0, Math.min(B - 1, bi));
          bins[bi]++;
        });
        bins.forEach(function (n) { if (n > mx) mx = n; });
        var bars = bins.map(function (n, bi) {
          var c = lo + (bi + 0.5) * (hi - lo) / B, col;
          col = Math.abs(c) < 34 ? '#6ee7a7' : (Math.abs(c) < 88 ? '#ffd166' : '#ff6b81');
          return '<span style="height:' + Math.max(1, n / mx * 100).toFixed(1) + '%;background:' + col + ';opacity:' + (n ? 0.9 : 0.18) + '"></span>';
        }).join('');
        return '<div class="osu-res-hiterr"><em>EARLY</em><div class="osu-res-he-bars">' + bars + '</div><em>LATE</em></div>';
      })() +
      (function () {
        var ur = OSU.ur && OSU.ur();
        if (!ur) return '<div class="osu-res-timing is-empty"><span>UR —</span><em>need 5+ judgements</em></div>';
        return '<div class="osu-res-timing">' +
          '<span>UR <b>' + ur.ur.toFixed(1) + '</b></span>' +
          '<span>AVG <b>' + (ur.mean >= 0 ? '+' : '') + ur.mean.toFixed(1) + 'ms</b></span>' +
          '<span>SPREAD <b>±' + ur.sd.toFixed(1) + 'ms</b></span>' +
        '</div>';
      })() +
      accCurveHtml() +
      '<div class="osu-res-sub"><i class="combo-lbl">max combo</i> ' + S.maxCombo + ' · ' +
      (modIds().join('') || 'NM') + ' · SCORE ' + (OSU.scoreMode() === 'v1' ? 'V1' : 'V2') + '</div>';
    rollScore(box.querySelector('.osu-res-score'), S.score);
    /* 准确率曲线：每次判定后的累计 acc，横轴是歌曲时间 */
    function accCurveHtml() {
      var seq = S.accSeq || [];
      if (seq.length < 6) return '';
      var w = 560, h = 74, maxT = Math.max(1, seq[seq.length - 1][0]);
      var pts = seq.map(function (p) {
        return (p[0] / maxT * w).toFixed(1) + ',' + (h - Math.max(0, Math.min(100, p[1])) / 100 * h).toFixed(1);
      });
      var last = seq[seq.length - 1][1];
      return '<div class="osu-res-curve"><em>ACC</em>' +
        '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-label="accuracy curve">' +
        '<line x1="0" y1="' + (h * 0.03).toFixed(1) + '" x2="' + w + '" y2="' + (h * 0.03).toFixed(1) + '" class="g"/>' +
        '<polyline points="' + pts.join(' ') + '" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>' +
        '</svg><b>' + last.toFixed(2) + '%</b></div>';
    }

    /* ---- PB、本地排行榜、成绩卡、成就 ---- */
    var key = chartKey();
    var pbs = readJson(PB_KEY_(), {});
    var prev = pbs[key];
    var isReplayRun = !!S.wasReplay;
    var isPB = !isReplayRun && !failed && !S.practiceMode && (!prev || S.score > prev.score);
    if (isPB) {
      pbs[key] = {
        score: S.score, acc: acc, rank: rank, combo: S.maxCombo,
        stars: stars, pp: pp, mode: S.mode, at: Date.now()
      };
      writeJson(PB_KEY_(), pbs);
    }

    var lbId = (!isReplayRun && !failed && !S.practiceMode) ? lbBoard(selected, S.chart) : '';
    if (lbId && window.LZXLB) LZXLB.report(lbId, S.score, { acc: Math.round(acc * 100) / 100, rank: rank, combo: S.maxCombo, mods: modIds().join('') || 'NM' });
    var board = readJson(BOARD_KEY_(), []);
    if (!isReplayRun && !failed && !S.practiceMode) {
      board.push({
        key: key, title: (S.chart && S.chart.title) || '', ver: (S.chart && S.chart.version) || '',
        mode: S.mode, score: S.score, acc: acc, rank: rank, combo: S.maxCombo, at: Date.now()
      });
      board.sort(function (a, b) { return b.score - a.score; });
      board = board.slice(0, 30);
      writeJson(BOARD_KEY_(), board);
    }
    /* osu! 本地个人成绩历史：包含失败局，按谱面保存最近 100 次记录。 */
    var history = readJson(HISTORY_KEY_(), []);
    if (!isReplayRun && !S.practiceMode) history.unshift({ key: key, title: (S.chart && S.chart.title) || '', ver: (S.chart && S.chart.version) || '',
      mode: S.mode, score: S.score, acc: acc, rank: rank, combo: S.maxCombo, failed: !!failed,
      mods: modIds().join('') || 'NM', at: Date.now() });
    history = history.slice(0, 100);
    writeJson(HISTORY_KEY_(), history);

    var extra = document.getElementById('osu-result-extra');
    if (extra) {
      var best = pbs[key];
      var top = board.filter(function (r) { return r.key === key; }).slice(0, 5);
      var html = '<div class="osu-res-pb' + (isPB ? ' new' : '') + '">' +
        '<span>BEST</span><b>' + (best ? U.fmt(best.score) : '—') + '</b>' +
        '<em>' + (best ? best.acc.toFixed(2) + '% · ' + esc(best.rank) : '') + '</em>' +
        (isPB ? '<i>NEW RECORD</i>' : '') + '</div>';
      if (prev && !S.practiceMode) {
        var ds = S.score - prev.score, da = acc - prev.acc;
        html += '<div class="osu-res-delta' + (ds < 0 ? ' down' : '') + '">vs BEST ' +
          '<b>' + (ds >= 0 ? '+' : '−') + U.fmt(Math.abs(ds)) + '</b> · acc <b>' +
          (da >= 0 ? '+' : '−') + Math.abs(da).toFixed(2) + '%</b></div>';
      }
      if (top.length > 1) {
        html += '<div class="osu-res-board"><span>LOCAL TOP</span>';
        top.forEach(function (r, i) {
          html += '<div class="osu-res-row"><b>#' + (i + 1) + '</b><em>' + U.fmt(r.score) +
            '</em><i>' + r.acc.toFixed(2) + '% · ' + esc(r.rank) + '</i></div>';
        });
        html += '</div>';
      }
      var recent = history.filter(function (r) { return r.key === key; }).slice(0, 5);
      if (recent.length) {
        html += '<div class="osu-res-board osu-res-history"><span>RECENT PLAYS</span>';
        recent.forEach(function (r, i) {
          var when = new Date(r.at);
          var dateLabel = when.toLocaleDateString() + ' ' + when.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
          html += '<div class="osu-res-row"><b>' + (i + 1) + '</b><em>' + U.fmt(r.score) +
            '</em><i>' + r.acc.toFixed(2) + '% · ' + esc(r.rank) + (r.failed ? ' · FAIL' : '') +
            ' · ' + esc(r.mods) + ' · ' + dateLabel + '</i></div>';
        });
        html += '</div>';
      }
      if (UI.challenge) {
        var ch = UI.challenge;
        var ok = !failed && S.score >= (ch.s || 0);
        html += '<div class="osu-res-chal ' + (ok ? 'ok' : '') + '">' +
          (ok ? 'CHALLENGE CLEARED' : 'CHALLENGE · need ' + U.fmt(Math.max(0, (ch.s || 0) - S.score)) + ' more') +
          '<em>target ' + U.fmt(ch.s || 0) + ' · ' + ((ch.a || 0).toFixed(2)) + '%</em></div>';
      }
      html += '<button type="button" class="osu-btn ghost osu-res-share" id="osu-res-chal">SHARE CHALLENGE</button>';
      extra.innerHTML = html;
      var chBtn = document.getElementById('osu-res-chal');
      if (chBtn) chBtn.addEventListener('click', function () { UI.shareChallenge(); });
    }

    if (window.LZXAch && !failed) {
      window.LZXAch.bump('osu-play', 1, 'osu-10-play', 10);
      if (rank === 'SS' || rank === 'SS+' || rank === 'X' || rank === 'XH') window.LZXAch.unlock('osu-ss');
      else if (rank === 'S' || rank === 'SH') window.LZXAch.unlock('osu-s');
    }

    /* 回放按钮：只有这次成绩刚好对应刚录下的回放时才亮 */
    var rpBtn = document.getElementById('osu-btn-replay');
    if (rpBtn) {
      /* 失败局不给 replay：录到的只有开局一两条判定，点进去就是空白（原版结算也不给）。
         另外必须有本局写入成功的回放戳：写失败或只有旧记录时不亮按钮 */
      var canReplay = !isReplayRun && !failed && S.replayStamp > 0 && !!(OSU.replay && OSU.replay.matches(S.score, (S.chart && S.chart.title) || ''));
      rpBtn.hidden = !canReplay;
      if (canReplay && !rpBtn.__bound) {
        rpBtn.__bound = 1;
        rpBtn.addEventListener('click', function () { OSU.replay.play(0); });
      }
    }

    UI.showView('result');
    UI.plOnResult();
    OSU.log('FINISH // ' + rank + ' · ' + acc.toFixed(2) + '%');
  };

  /* 成绩卡：画成 1200×630 的分享图，直接下载 */
  UI.makeScoreCard = function () {
    var acc = OSU.acc();
    var rank = OSU.rankOf(acc, S.failed);
    var c = S.chart || {};
    var cv = document.createElement('canvas');
    cv.width = 1200; cv.height = 630;
    var g = cv.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, '#0a0612'); bg.addColorStop(.55, '#160a26'); bg.addColorStop(1, '#20102f');
    g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);
    g.strokeStyle = 'rgba(138,43,226,.65)'; g.lineWidth = 3; g.strokeRect(24, 24, 1152, 582);
    g.fillStyle = '#8a2be2'; g.fillRect(24, 24, 1152, 6);

    g.fillStyle = 'rgba(255,255,255,.55)';
    g.font = '500 22px ui-monospace, monospace';
    g.fillText('LOOPZLX · osu! RESULT', 64, 96);

    g.fillStyle = '#fff';
    g.font = '700 62px system-ui, sans-serif';
    g.fillText(String(c.title || 'Untitled').slice(0, 22), 64, 178);
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.font = '400 26px ui-monospace, monospace';
    g.fillText('[' + String(c.version || '') + ']  ·  ' + (c.artist || '') + '  ·  ' + (S.mode || 'std').toUpperCase(), 64, 216);

    var rc = OSU.rankColor(rank);
    g.fillStyle = rc;
    g.font = '800 190px ui-monospace, monospace';
    g.fillText(rank, 860, 350);
    g.strokeStyle = rc; g.lineWidth = 4;
    g.beginPath(); g.arc(930, 268, 118, 0, Math.PI * 2); g.stroke();

    var rows = [
      ['SIM SCORE', U.fmt(S.score)],
      ['ACCURACY', acc.toFixed(2) + '%'],
      ['MAX COMBO', String(S.maxCombo) + 'x'],
      ['ROUGH PP', String(OSU.pp(c)) + ' EST']
    ];
    rows.forEach(function (r, i) {
      var y = 372 + i * 58;
      g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '400 20px ui-monospace, monospace';
      g.fillText(r[0], 64, y);
      g.fillStyle = '#fff'; g.font = '600 36px ui-monospace, monospace';
      g.fillText(r[1], 260, y);
    });

    g.fillStyle = 'rgba(255,255,255,.34)'; g.font = '400 18px ui-monospace, monospace';
    g.fillText('mods ' + ((typeof modIds === 'function' ? modIds().join('') : '') || 'NM') +
      '  ·  SIMULATED SCORE / ROUGH PP (NOT OFFICIAL) · ' + new Date().toLocaleString(), 64, 596);

    try {
      var a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = 'osu-result-' + (c.title || 'score').replace(/[^\w一-龥-]+/g, '_') + '.png';
      a.click();
      OSU.log('CARD // 成绩卡已导出');
    } catch (e) { OSU.log('CARD // 导出失败'); }
  };

  UI.showCountdown = function (n, label) {
    var el = $('osu-countdown');
    if (!el) return;
    if (!n) { el.classList.remove('is-on', 'beat', 'is-go'); el.textContent = ''; return; }
    /* 学 osu! 的 resume 倒计时：大数字 + 下方一行小字，数字本身做"放大→收缩→淡出"。
       皮肤有 count1..3 / go 贴图时直接贴图（原版就是这样），没有才用文字 */
    var isGo = n === 'GO';
    var sp = OSU.skinpack;
    var im = sp && sp.img ? (isGo ? sp.img('go') : (n === 3 ? sp.img('count3') : n === 2 ? sp.img('count2') : sp.img('count1'))) : null;
    var numHtml = im
      ? '<img class="cd-img" src="' + sp.url(isGo ? 'go' : (n === 3 ? 'count3' : n === 2 ? 'count2' : 'count1')) + '" alt="' + n + '">'
      : '<span class="cd-num">' + n + '</span>';
    var lbl = label === undefined ? t('pause.countdown', 'resume') : label;
    el.innerHTML = numHtml + (isGo || !lbl ? '' : '<span class="cd-label">' + lbl + '</span>');
    el.classList.toggle('is-go', isGo);
    el.classList.toggle('is-start', label === '');
    el.classList.add('is-on');
    el.classList.remove('beat');
    void el.offsetWidth;
    el.classList.add('beat');
  };

  UI.showPause = function (on) {
    var p = $('osu-pause');
    if (p) p.classList.toggle('is-on', !!on);
    var play = $('osu-play');
    if (play) play.classList.toggle('is-paused', !!on);  /* 暂停时把 HUD 压暗，进度条别横穿卡片 */
    if (on && UI.practiceRange) UI.practiceRange();
  };

  UI.loading = function (on, text) {
    var l = $('osu-loading');
    if (!l) return;
    l.classList.toggle('is-on', !!on);
    var t = l.querySelector('.osu-loading-text');
    if (t && text) t.textContent = text;
  };

  /* ---------------- 曲库 / 导入 ---------------- */
  UI.addChart = function (charts, audioBlob, bgBlob, bgUrl, zipName, setId, videoBlob, videoUrl, sb) {
    var head = charts[0];
    var item = {
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      demo: false, mode: head.mode, title: head.title, artist: head.artist,
      creator: head.creator, charts: charts, dl: 0,
      audioBlob: audioBlob || null, bgBlob: bgBlob || null, bgUrl: bgUrl || null,
      videoBlob: videoBlob || null, videoUrl: videoUrl || null,
      sbBlobs: (sb && sb.blobs) || null, sbUrls: (sb && sb.urls) || null, osbText: (sb && sb.osbText) || '',
      zipName: zipName || '', setId: setId || ''
    };
    library.push(item);
    OSU.bm.storeItem(item);
    OSU.log('IMPORT // ' + head.title + ' [' + head.mode + '] · ' + charts.length + ' diff(s) · ' + head.objects.length + ' objects');
    return item;
  };

  /* 谱面 → 所属谱面集（库里的 item 才有）：背景视频、故事板都要从这里取 */
  UI.itemFor = function (chart) {
    if (!chart) return null;
    for (var i = 0; i < library.length; i++) {
      var cs = library[i].charts || [];
      for (var k = 0; k < cs.length; k++) if (cs[k] === chart) return library[i];
    }
    return null;
  };
  UI.itemById = function (id) {
    if (id == null) return null;
    for (var i = 0; i < library.length; i++) if (String(library[i].id) === String(id)) return library[i];
    return null;
  };
  UI.videoUrlFor = function (chart) {
    var it = UI.itemFor(chart);
    return it ? (it.videoUrl || null) : null;
  };

  UI.openImport = function () {
    var inp = $('osu-file');
    if (inp) inp.click();
  };

  var pendingSelectVersion = null;
  UI.handleFiles = function (files, opts) {
    var srcId = (opts && opts.setId) ? String(opts.setId) : '';
    var list = Array.prototype.slice.call(files || []).filter(function (f) { return f && /\.(osz|osu)$/i.test(f.name); });
    if (!list.length) { UI.toast('请选择 .osz 或 .osu 文件'); return; }
    var packages = list.filter(function (f) { return /\.osz$/i.test(f.name); });
    var singles = list.filter(function (f) { return /\.osu$/i.test(f.name); });
    var sharedAudio = Array.prototype.slice.call(files || []).filter(function (f) { return /\.(mp3|ogg|wav|m4a)$/i.test(f.name); });
    UI.loading(true, 'IMPORTING ' + list.length + ' FILE(S)…');
    var imported = 0, errors = [];
    var tasks = packages.map(function (file) {
      var read = OSU.bm.readOsz(file);
      return Promise.race([read, new Promise(function (_, reject) { setTimeout(function(){ reject(new Error('导入超时')); }, 30000); })])
        .then(function (r) { return finish(r.osuTexts || [r.osuText], r.audioBlob, r.bgBlob, file.name, r.osuNames, r.videoBlob, r.sbBlobs, r.osbText); })
        .catch(function (e) { errors.push(file.name + ': ' + (e.message || 'failed')); });
    });
    singles.forEach(function (file) {
      tasks.push(new Promise(function (resolve) {
        var fr = new FileReader();
        fr.onload = function () { finish([String(fr.result)], sharedAudio[0] || null, null, file.name).then(resolve); };
        fr.onerror = function () { errors.push(file.name + ': read failed'); resolve(); };
        fr.readAsText(file);
      }));
    });
    return Promise.all(tasks).then(function () {
      UI.loading(false);
      /* 解码整首歌很吃 CPU：导入时不做，只在空闲时给最后选中的那一首预解码，其余留到开始游玩 */
      var sel = selected;
      if (sel && sel.audioBlob && !sel.bufferRef) {
        var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 400); };
        idle(function () {
          if (sel.bufferRef) return;
          OSU.audio.decode(sel.audioBlob).then(function (buf) { sel.bufferRef = buf; }).catch(function () {});
        });
      }
      if (imported) UI.toast('导入完成 · ' + imported + ' 个谱面集' + (errors.length ? ' · ' + errors.length + ' 个失败' : ''));
      else UI.toast(errors.join(' / ') || '没有可导入的有效谱面');
      if (errors.length) OSU.log('IMPORT WARN // ' + errors.join(' | '));
    }).catch(function(e){ UI.loading(false); UI.toast('导入异常：'+(e.message||e)); });

    function finish(texts, audioBlob, bgBlob, name, names, videoBlob, sbBlobs, osbText) {
      return Promise.resolve().then(function () {
        var parsed = [];
        (texts || []).forEach(function (t, idx) {
          var fallback = names && names[idx] ? String(names[idx]).replace(/\.osu$/i, '').replace(/^.*?\s*[-–]\s*/, '').replace(/^map[_\s-]*/i, '') : '';
          try { var chart = OSU.bm.parseOsu(t, fallback); if (chart.objects.length) parsed.push(chart); } catch (e) { OSU.log('PARSE WARN // ' + (name || '') + ' · ' + e.message); }
        });
        if (!parsed.length) { errors.push((name || 'file') + ': no valid hitobjects'); return; }
        /* 单次导入保持同一游戏模式，避免把跨模式混合包错误混在一张列表里 */
        var mode = parsed[0].mode;
        var charts = parsed.filter(function (c) { return c.mode === mode; });
        var seen = Object.create(null);
        charts = charts.filter(function (c) { var key = c.version + '|' + c.objects.length; if (seen[key]) return false; seen[key] = 1; return true; });
        charts.sort(function (a, b) { return a.objects.length - b.objects.length; });
        var signature = [charts[0].title, charts[0].artist, charts[0].creator, charts.map(function (c) { return c.version; }).join(',')].join('|').toLowerCase();
        var dup = null;
        for (var li = 0; li < library.length; li++) {
          if ([library[li].title,library[li].artist,library[li].creator,(library[li].charts || []).map(function (c) { return c.version; }).join(',')].join('|').toLowerCase() === signature) { dup = library[li]; break; }
        }
        if (dup) {
          /* 已经有了（比如从分享链接再下一次）：补上谱面集 ID 并选中它，别当失败 */
          if (srcId && dup.setId !== srcId) { dup.setId = srcId; OSU.bm.storeItem(dup); }
          selected = dup; UI.showView('select');
          errors.push((name || charts[0].title) + ': already imported');
          return;
        }
        var bgUrl = bgBlob ? URL.createObjectURL(bgBlob) : null;
        var videoUrl = videoBlob ? URL.createObjectURL(videoBlob) : null;
        var sbUrls = null;
        if (sbBlobs) {
          sbUrls = {};
          for (var sbn in sbBlobs) {
            if (!Object.prototype.hasOwnProperty.call(sbBlobs, sbn)) continue;
            try { sbUrls[sbn] = URL.createObjectURL(sbBlobs[sbn]); } catch (e) {}
          }
        }
        var item = UI.addChart(charts, audioBlob, bgBlob, bgUrl, name, srcId, videoBlob, videoUrl,
          { blobs: sbBlobs || null, urls: sbUrls, osbText: osbText || '' });
        imported++;
        if (window.LZXAch) window.LZXAch.unlock('osu-import');
        UI.setBrowsedMode(mode); selected = item; if (pendingSelectVersion) { var pv = pendingSelectVersion; pendingSelectVersion = null; var pi = charts.findIndex(function (cc) { return cc.version === pv; }); if (pi >= 0) selected.dl = pi; } UI.showView('select');
        if (window.OSU && OSU.i18n) OSU.i18n.apply();
      });
    }
  };

  UI.toast = function (msg) {
    /* 游玩中不弹提示条：会挡住血条和鼓键，提示统一进控制台日志 */
    var st = OSU.S || {};
    if (st.running && !st.paused && !st.replayMode) { OSU.log(msg); return; }
    var t = $('osu-toast');
    if (!t) return;
    var sh = $('osu-share');
    if (sh && sh.classList.contains('is-on')) { OSU.log(msg); return; }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(UI._toastT);
    UI._toastT = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
    OSU.log(msg);
  };

  /* ---------------- 在线下载 ---------------- */
  var SEARCH_API = [
    function (q, m, o) { return 'https://osu.direct/api/v2/search?query=' + encodeURIComponent(q) + '&m=' + m + '&limit=24&offset=' + (o || 0); },
    function (q, m, o) { return 'https://api.nerinyan.moe/search?q=' + encodeURIComponent(q) + '&m=' + m; },
    function (q, m, o) { return 'https://catboy.best/api/v2/search?query=' + encodeURIComponent(q) + '&m=' + m + '&limit=24&offset=' + (o || 0); },
    function (q, m, o) { return 'https://osu.direct/api/search?q=' + encodeURIComponent(q) + '&m=' + m; }
  ];

  /* 带超时的 fetch：某个镜像挂住时不要在搜索页干等 */
  function timedFetch(url, ms) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        if (ctrl) ctrl.abort();
        reject(new Error('timeout'));
      }, ms || 6000);
      fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
        clearTimeout(timer);
        r.ok ? resolve(r) : reject(new Error('http ' + r.status));
      }).catch(function (e) { clearTimeout(timer); reject(e); });
    });
  }
  var MODE_NUM = { std: 0, taiko: 1, catch: 2, mania: 3 };

  var seenIds = {};
  var webMode = 3;      /* 下载页当前模式：0 std / 1 taiko / 2 catch / 3 mania */
  var webStatus = 'all'; /* all / ranked / loved / qualified / pending / graveyard / wip */
  var webSort = 'relevance';
  var searchOffset = 0, searchQ = '', searchTotal = 0, searchSeq = 0;

  UI.setWebMode = function (m) {
    webMode = m;
    searchOffset = 0;
    var row = $('osu-web-modes');
    if (row) row.querySelectorAll('[data-wmode]').forEach(function (b) {
      b.classList.toggle('is-on', Number(b.getAttribute('data-wmode')) === m);
    });
    UI.search($('osu-search-input') ? $('osu-search-input').value.trim() : '');
  };

  UI.setWebStatus = function (st) {
    webStatus = st || 'all';
    var tabs = document.querySelectorAll('.osu-web-tabs [data-wtab]');
    Array.prototype.forEach.call(tabs, function (t) {
      t.classList.toggle('is-on', t.getAttribute('data-wtab') === webStatus);
    });
    searchOffset = 0;
    UI.search($('osu-search-input') ? $('osu-search-input').value.trim() : '');
  };

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  function t(k, fb) { return OSU.i18n ? OSU.i18n.t(k) : fb; }

  function ensureSetModal() {
    var m = document.getElementById('osu-set-modal'); if (m) return m;
    m = document.createElement('div'); m.id = 'osu-set-modal'; m.className = 'osu-set-modal';
    m.innerHTML = '<div class="osu-set-modal-backdrop"></div><section class="osu-set-modal-panel" role="dialog" aria-modal="true"><button class="osu-set-modal-close" aria-label="Close">×</button><div class="osu-set-modal-content"></div></section>';
    document.body.appendChild(m);
    m.querySelector('.osu-set-modal-backdrop').addEventListener('click', function(){m.classList.remove('is-open');});
    m.querySelector('.osu-set-modal-close').addEventListener('click', function(){m.classList.remove('is-open');});
    return m;
  }
  function valAny(obj, keys, fallback) { for (var i=0;i<keys.length;i++) if (obj && obj[keys[i]] != null) return obj[keys[i]]; return fallback; }
  function fmtDuration(sec) { sec=Number(sec)||0; return Math.floor(sec/60)+':'+('0'+Math.floor(sec%60)).slice(-2); }
  function openSetDetails(set) {
    var modal=ensureSetModal(), body=modal.querySelector('.osu-set-modal-content'), id=valAny(set,['id','SetID','SetId'],'?');
    var title=valAny(set,['title','Title'],'Unknown'), artist=valAny(set,['artist','Artist'],'');
    var maps=Array.isArray(set.beatmaps)?set.beatmaps.slice():[];
    body.innerHTML='<div class="osu-set-modal-title">'+esc(title)+'</div><div class="osu-set-modal-sub">'+esc(artist)+' · mapped by '+esc(valAny(set,['creator','Creator'],'—'))+' · #'+esc(id)+'</div><div class="osu-set-modal-state">Loading full beatmap details…</div><div class="osu-set-modal-diffs"></div><div class="osu-set-modal-actions"><button class="osu-set-download-all">'+t('dl.importFull','IMPORT FULL SET')+' (.OSZ)</button><button class="osu-set-download-selected" disabled>'+t('dl.importDiff','IMPORT SELECTED')+'</button><button class="osu-set-save">'+t('dl.saveDisk','SAVE .OSZ')+'</button><a class="osu-set-osu" target="_blank" rel="noopener" href="https://osu.ppy.sh/beatmapsets/'+esc(id)+'">'+t('dl.viewOsu','VIEW ON OSU!')+'</a></div>';
    modal.classList.add('is-open'); var chosen=null;
    function draw() {
      var list=body.querySelector('.osu-set-modal-diffs'); list.innerHTML='';
      if (!maps.length) {list.innerHTML='<div class="osu-set-modal-state">No difficulty metadata returned.</div>';return;}
      maps.sort(function(a,b){return Number(a.difficulty_rating||a.stars||0)-Number(b.difficulty_rating||b.stars||0);});
      maps.forEach(function(bm){var name=valAny(bm,['version','difficulty_name','name'],'Difficulty'); var stars=valAny(bm,['difficulty_rating','star_rating','stars'],null); var stats=bm.cs!=null||bm.ar!=null||bm.accuracy!=null||bm.drain!=null;
        var status=valAny(bm,['status'],valAny(set,['status'],'unknown'));
        var row=document.createElement('button');row.className='osu-set-diff-row'+(chosen===bm?' is-selected':'');
        row.innerHTML='<div class="osu-set-diff-name">'+esc(name)+'<small>'+esc(status)+'</small></div><div class="osu-set-diff-star">★ '+(stars==null?'—':Number(stars).toFixed(2))+'</div><div class="osu-set-diff-stats">CS '+esc(valAny(bm,['cs','circle_size'],'—'))+' · AR '+esc(valAny(bm,['ar','approach_rate'],'—'))+' · OD '+esc(valAny(bm,['accuracy','od'],'—'))+' · HP '+esc(valAny(bm,['drain','hp'],'—'))+'</div><div class="osu-set-diff-stats">'+esc(valAny(bm,['bpm'],'—'))+' BPM · '+fmtDuration(valAny(bm,['total_length','length'],'0'))+'</div>';
        row.addEventListener('click',function(){chosen=bm;list.querySelectorAll('.osu-set-diff-row').forEach(function(r){r.classList.remove('is-selected');});row.classList.add('is-selected');body.querySelector('.osu-set-download-selected').disabled=false;});list.appendChild(row);
      });
      body.querySelector('.osu-set-modal-state').textContent=maps.length+' difficulties · details from search provider';
    }
    draw();
    // Fetch an expanded set payload where the provider supports it.
    var detailUrls=['https://osu.direct/api/v2/beatmapsets/'+id,'https://api.nerinyan.moe/beatmapsets/'+id];
    if(!maps.length){(function tryDetail(i){if(i>=detailUrls.length)return;timedFetch(detailUrls[i],6500).then(function(r){return r.json();}).then(function(d){var expanded=d.beatmapset||d; if(expanded.beatmaps&&expanded.beatmaps.length){maps=expanded.beatmaps;draw();}}).catch(function(){tryDetail(i+1);});})(0);}
    body.querySelector('.osu-set-download-all').addEventListener('click',function(){modal.classList.remove('is-open');UI.downloadSet(id,title);});
    body.querySelector('.osu-set-download-selected').addEventListener('click',function(){if(!chosen)return;pendingSelectVersion=valAny(chosen,['version','difficulty_name','name'],'');modal.classList.remove('is-open');UI.downloadSet(id,title+' · '+pendingSelectVersion);});
    body.querySelector('.osu-set-save').addEventListener('click',function(){UI.saveSet(id,(artist?artist+' - ':'')+title);});
  }

  UI.search = function (q, isMore) {
    var out = $('osu-search-results');
    var st = $('osu-download-status');
    if (!out) return;
    q = q || '';
    if (!isMore) { searchQ = q; searchOffset = 0; searchTotal = 0; searchSeq++; }
    var seq = searchSeq;

    /* 粘贴 osu! 官网链接：osu.ppy.sh/beatmapsets/123#osu/456 → 直接下 123 */
    var lm = /beatmapsets\/(\d+)/i.exec(q);
    if (lm) {
      var lid = Number(lm[1]);
      out.innerHTML = '<div class="osu-empty">' + t('dl.direct', 'DIRECT DOWNLOAD · SET') + ' #' + lid + '</div>';
      UI.downloadSet(lid, 'Set #' + lid);
      return;
    }

    /* 纯数字：直接按谱面集 ID 下载，跳过搜索 */
    if (/^\d+$/.test(q)) {
      out.innerHTML = '<div class="osu-empty">' + t('dl.direct', 'DIRECT DOWNLOAD · SET') + ' #' + esc(q) + '</div>';
      UI.downloadSet(Number(q), 'Set #' + q);
      return;
    }

    if (!isMore) out.innerHTML = '<div class="osu-empty">' + t('dl.searching', 'SEARCHING…') + '</div>';
    var urls = SEARCH_API.map(function (f) { return f(searchQ, webMode, searchOffset); });

    function attempt(i) {
      if (i >= urls.length) {
        if (seq !== searchSeq) return;
        if (!isMore) out.innerHTML = '<div class="osu-empty">' + t('dl.unreachable', 'mirrors unreachable') + '</div>';
        if (st) st.textContent = '';
        return;
      }
      timedFetch(urls[i], 7000).then(function (r) { return r.json(); })
        .then(function (data) {
          if (seq !== searchSeq) return;
          var sets = Array.isArray(data) ? data : (data.beatmapsets || data.sets || data.results || data.data || data.items || (data.result && data.result.beatmapsets) || []);
          if (!Array.isArray(sets)) sets = [];
          if (sets.length && sets[0].beatmapset) sets = sets.map(function(x){return x.beatmapset;});
          if (!sets.length && i < urls.length - 1) { attempt(i + 1); return; }
          render(sets);
        })
        .catch(function (err) {
          if (window.console && console.warn) console.warn('[osu.search] mirror ' + i + ' failed:', err && (err.message || err));
          attempt(i + 1);
        });
    }
    attempt(0);

    function render(sets) {
      if (seq !== searchSeq) return;
      var rawLen = sets.length;
      /* Status filter + local sort; mirrors may not implement identical query params. */
      var statusAliases = { ranked: ['ranked','approved'], loved: ['loved'], qualified: ['qualified'], pending: ['pending'], graveyard: ['graveyard'], wip: ['wip','work in progress'] };
      if (webStatus !== 'all') sets = sets.filter(function (s) {
        var stt = String(s.status || (s.beatmaps && s.beatmaps[0] && s.beatmaps[0].status) || '').toLowerCase();
        if (!stt && s.ranked) stt = 'ranked';
        return !stt || (statusAliases[webStatus] || []).indexOf(stt) >= 0;
      });
      var sortVal = webSort;
      if (sortVal !== 'relevance') sets.sort(function (a,b) {
        var titleA=String(a.title||a.Title||''), titleB=String(b.title||b.Title||''), artistA=String(a.artist||a.Artist||''), artistB=String(b.artist||b.Artist||'');
        var bmA=(a.beatmaps||[])[0]||{}, bmB=(b.beatmaps||[])[0]||{};
        if(sortVal==='title') return titleA.localeCompare(titleB);
        if(sortVal==='artist') return artistA.localeCompare(artistB)||titleA.localeCompare(titleB);
        if(sortVal==='stars') return Number(b.star_rating||b.stars||bmB.difficulty_rating||0)-Number(a.star_rating||a.stars||bmA.difficulty_rating||0);
        if(sortVal==='bpm') return Number(b.bpm||bmB.bpm||0)-Number(a.bpm||bmA.bpm||0);
        if(sortVal==='updated') return String(b.last_updated||b.updated_at||'').localeCompare(String(a.last_updated||a.updated_at||''));
        if(sortVal==='newest') return Number(b.id||b.SetID||0)-Number(a.id||a.SetID||0);
        return 0;
      });
      if (!isMore) { out.innerHTML = ''; seenIds = {}; }
      if (!sets.length) { if (!isMore) out.innerHTML = '<div class="osu-empty">' + t('dl.noresult', 'NO RESULTS') + '</div>'; return; }
      /* 分页请求有镜像会重复返回同一批，这里按 id 去重，避免"加载更多"刷出一堆一样的卡 */
      var fresh = sets.filter(function (s2) {
        var key2 = (s2.id || s2.SetID || '') + '|' + (s2.title || '');
        if (seenIds[key2]) return false;
        seenIds[key2] = 1; return true;
      });
      if (isMore && !fresh.length) {
        UI.toast(t('dl.nomore', '没有更多了'));
        var oldMore = out.querySelector('.osu-more');
        if (oldMore) oldMore.remove();
        if (st) st.textContent = searchTotal + ' sets';
        return;
      }
      searchOffset += rawLen;
      sets = fresh;
      searchTotal += sets.length;
      var modeIcon = ['◯', '◐', '❥', '▤'][webMode] || '▤';
      sets.forEach(function (s) {
        var title = s.title || s.Title || '?';
        var artist = s.artist || s.Artist || '';
        var creator = s.creator || s.Creator || '';
        var id = s.id || s.SetID || s.SetId;
        var MODE_NAME = ['osu', 'taiko', 'fruits', 'mania'][webMode] || 'osu';
        var bms = s.beatmaps || [];
        var pick = null;
        for (var bi = 0; bi < bms.length; bi++) { if (bms[bi].mode === MODE_NAME) { pick = bms[bi]; break; } }
        if (!pick && bms.length) pick = bms[0];
        var stars = s.star_rating || s.stars || (pick && pick.difficulty_rating) || null;
        var cover = (s.covers && (s.covers.card || s.covers.list || s.covers.cover)) || '';
        var secs = s.length_total || s.total_length || (pick && pick.total_length) || 0;
        var len = secs ? Math.floor(secs / 60) + ':' + ('0' + Math.floor(secs % 60)).slice(-2) : '';
        var bpm = s.bpm || (pick && pick.bpm) || 0;
        var ranked = !!(s.ranked || s.status === 'ranked' || s.status === 'approved' || (pick && pick.status === 'ranked'));

        var card = document.createElement('div');
        card.className = 'osu-web-card';
        card.innerHTML =
          '<div class="osu-web-cover" style="' + (cover
            ? 'background-image:url(' + JSON.stringify(cover).replace(/"/g, '') + ');'
            : 'background:linear-gradient(135deg,' + (C.MODE_COLOR[['std','taiko','catch','mania'][webMode]] || '#8a2be2') + ',rgba(0,0,0,.35));') + '">' +
            (cover ? '' : '<span>' + modeIcon + '</span>') +
            '<b class="cover-stars">' + (stars ? '★ ' + Number(stars).toFixed(1) : '') + '</b>' +
          '</div>' +
          '<div class="osu-web-meta">' +
            '<div class="w-title">' + esc(title) + '</div>' +
            '<div class="w-artist">by ' + esc(artist) + '</div>' +
            '<div class="w-mapper">mapped by ' + esc(creator || '—') + '</div>' +
          '</div>' +
          '<div class="osu-web-tags"><span class="w-mode">' + (['osu!', 'taiko', 'catch', 'mania'][webMode]) + '</span>' +
            (len ? '<em>' + len + '</em>' : '') + (bpm ? '<em>' + bpm + ' BPM</em>' : '') +
            (ranked ? '<em class="w-ranked">RANKED</em>' : '<em class="w-status">' + esc(String(s.status || (pick && pick.status) || 'UNKNOWN').toUpperCase()) + '</em>') + (bms.length ? '<em>' + bms.length + ' difficulties</em>' : '') + '</div>' +
          '<button class="osu-web-dl" title="下载 .osz 并导入">' + (OSU.i18n ? OSU.i18n.t('dl.download') : 'DOWNLOAD') + '</button>' +
          '<button class="osu-web-save" title="保存 .osz 到本地磁盘">⤓</button>';
        card.addEventListener('click', function (ev) { if (ev.target.closest('.osu-web-dl') || ev.target.closest('.osu-web-save')) return; openSetDetails(s); });
        card.querySelector('.osu-web-dl').addEventListener('click', function (ev) { ev.stopPropagation(); openSetDetails(s); });
        card.querySelector('.osu-web-save').addEventListener('click', function (ev) {
          ev.stopPropagation();
          UI.saveSet(id, (artist ? artist + ' - ' : '') + title);
        });
        out.appendChild(card);
      });

      /* 加载更多：结果满了 25 条就给下一页 */
      var more = out.querySelector('.osu-more');
      if (more) more.remove();
      if (sets.length >= 20) {
        var mb = document.createElement('button');
        mb.className = 'osu-btn osu-more';
        mb.textContent = t('dl.more', 'Load more');
        mb.addEventListener('click', function () {
          UI.search(searchQ, true);
        });
        out.appendChild(mb);
      }
      if (st) st.textContent = searchTotal + ' sets';
    }
  };

  /* 存到本地磁盘（不进游戏库）：给想把 .osz 丢进客户端 osu!/Songs 的人 */
  UI.saveSet = function (id, title) {
    var st = $('osu-download-status');
    if (st) st.textContent = 'SAVING #' + id + ' …';
    var urls = [
      'https://osu.direct/api/d/' + id,
      'https://api.nerinyan.moe/d/' + id,
      'https://catboy.best/d/' + id
    ];
    var i = 0;
    var name = String(title || ('beatmapset-' + id)).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.osz';
    function next() {
      if (i >= urls.length) { var fmsg = t('dl.saveFail', 'save failed'); if (st) st.textContent = fmsg; UI.toast(fmsg); return; }
      var u = urls[i++];
      timedFetch(u, 20000).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.blob();
      }).then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000);
        var okmsg = t('dl.saved', 'saved') + ' · ' + name;
        if (st) st.textContent = okmsg;
        UI.toast(okmsg);
      }).catch(function () { next(); });
    }
    next();
  };

  UI.downloadSet = function (id, title) {
    var st = $('osu-download-status');
    if (st) st.textContent = 'DOWNLOADING #' + id + ' …';
    var urls = [
      'https://osu.direct/api/d/' + id,
      'https://api.nerinyan.moe/d/' + id,
      'https://catboy.best/d/' + id
    ];
    var i = 0;
    function next() {
      if (i >= urls.length) { if (st) st.textContent = '下载失败 · FAILED'; return; }
      var u = urls[i++];
      timedFetch(u, 18000).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.blob();
      }).then(function (blob) {
        var file = new File([blob], 'beatmapset-' + id + '.osz', { type: 'application/zip' });
        return UI.handleFiles([file], { setId: id }).then(function(){ if (st) st.textContent = 'OK · ' + title; });
      }).catch(function () { next(); });
    }
    next();
  };

  /* 经典曲目用：搜索（镜像依次尝试）→ 标准化后的谱面集数组；下载并以指定文件名导入 */
  UI.libraryItems = function () { return library.slice(); };
  UI.resolveSet = function (q, m) {
    var urls = SEARCH_API.map(function (f) { return f(q, m || 0, 0); });
    function attempt(i) {
      if (i >= urls.length) return Promise.reject(new Error('unreachable'));
      return timedFetch(urls[i], 7000).then(function (r) { return r.json(); }).then(function (data) {
        var sets = Array.isArray(data) ? data : (data.beatmapsets || data.sets || data.results || data.data || data.items || (data.result && data.result.beatmapsets) || []);
        if (!Array.isArray(sets)) sets = [];
        if (sets.length && sets[0].beatmapset) sets = sets.map(function (x) { return x.beatmapset; });
        return sets.length ? sets : attempt(i + 1);
      }).catch(function () { return attempt(i + 1); });
    }
    return attempt(0);
  };
  UI.fetchSet = function (id, fileName) {
    var urls = ['https://osu.direct/api/d/' + id, 'https://api.nerinyan.moe/d/' + id, 'https://catboy.best/d/' + id];
    function attempt(i) {
      if (i >= urls.length) return Promise.reject(new Error('download-failed'));
      return timedFetch(urls[i], 25000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then(function (blob) { return UI.handleFiles([new File([blob], fileName || ('beatmapset-' + id + '.osz'), { type: 'application/zip' })], { setId: id }); })
        .catch(function () { return attempt(i + 1); });
    }
    return attempt(0);
  };

  /* ---------------- 设置：键位 / 校准 ---------------- */
  var captureKey = null;

  UI.renderKeybinds = function () {
    var box = $('osu-keybinds');
    if (!box) return;
    box.innerHTML = '';
    var cols = 4;
    var kb = OSU.store.load('osu_keybinds', {});
    var keys = (kb[cols] && kb[cols].length === cols) ? kb[cols] : ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
    keys.forEach(function (k, i) {
      var b = document.createElement('button');
      b.className = 'osu-key';
      b.textContent = labelOf(k);
      b.addEventListener('click', function () {
        captureKey = { lane: i, btn: b };
        b.textContent = '…';
        b.classList.add('is-capturing');
      });
      box.appendChild(b);
    });

    var reset = document.createElement('button');
    reset.className = 'osu-key osu-key-reset';
    reset.textContent = 'RESET';
    reset.addEventListener('click', function () {
      OSU.store.save('osu_keybinds', {});
      UI.renderKeybinds();
      UI.toast(t('set.keysreset', '键位已重置'));
    });
    box.appendChild(reset);
  };

  function labelOf(code) {
    if (!code) return '?';
    if (code === 'Space') return '⌴';
    return code.replace('Key', '').replace('Semicolon', ';').replace('Arrow', '');
  }

  UI.onKeyCapture = function (e) {
    if (!captureKey) return false;
    var kb = OSU.store.load('osu_keybinds', {});
    if (!kb[4]) kb[4] = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
    kb[4][captureKey.lane] = e.code;
    OSU.store.save('osu_keybinds', kb);
    OSU.modes.mania.setCols(4, kb);
    captureKey.btn.classList.remove('is-capturing');
    captureKey.btn.textContent = labelOf(e.code);
    captureKey = null;
    OSU.log('KEYBIND // lane ' + 0 + ' → ' + e.code);
    return true;
  };

  /* 延迟校准：复刻 osu! 的 offset wizard —— 节拍器扫线 + 敲击采样 + 平均/抖动 */
  var calib = { taps: [], t0: 0, interval: .5, timer: 0, raf: 0, bpm: 120, running: false, avg: 0, sd: 0 };

  function cnode(id) { return document.getElementById(id); }

  function calibPaint(msg) {
    var n = calib.taps.length, avg = 0, sd = 0;
    if (n) {
      var arr = calib.taps.slice().sort(function (a, b) { return a - b; });
      /* 去掉最高/最低各 10% 再算，防手滑一下把结果带偏 */
      var cut = n >= 5 ? Math.floor(n * 0.1) : 0;
      var use = arr.slice(cut, n - cut);
      avg = use.reduce(function (a, b) { return a + b; }, 0) / use.length;
      sd = Math.sqrt(use.reduce(function (a, b) { return a + (b - avg) * (b - avg); }, 0) / use.length);
    }
    calib.avg = avg; calib.sd = sd;
    if (cnode('osu-calib-avg')) cnode('osu-calib-avg').textContent = n ? (avg >= 0 ? '+' : '') + Math.round(avg) + ' ms' : '—';
    if (cnode('osu-calib-sd')) cnode('osu-calib-sd').textContent = n ? '±' + Math.round(sd) + ' ms' : '—';
    if (cnode('osu-calib-n')) cnode('osu-calib-n').textContent = n;
    var st = cnode('osu-calib-status');
    if (st) {
      if (msg) st.textContent = msg;
      else if (!n) st.textContent = t('calib.tap', '跟着节拍敲击（空格 / 点击）…');
      else {
        var last = calib.taps[n - 1];
        st.textContent = t('calib.last', '最近一次') + ' ' + (last >= 0 ? '+' : '') + Math.round(last) + ' ms · ' +
          (n >= 5 ? t('calib.ready', '可以应用了') : t('calib.need', '至少敲 3 下再应用'));
      }
    }
  }

  function calibMark(ms) {
    var wrap = cnode('osu-calib-marks'); if (!wrap) return;
    var i = document.createElement('i');
    i.style.left = (50 + ms / 1000 / calib.interval * 100) + '%';
    if (Math.abs(ms) > 60) i.className = 'bad';
    wrap.appendChild(i);
    while (wrap.children.length > 14) wrap.removeChild(wrap.firstChild);
  }

  function calibFrame() {
    if (!calib.running) return;
    var sweep = cnode('osu-calib-sweep');
    if (sweep) {
      var ph = ((OSU.audio.now() - calib.t0) % calib.interval + calib.interval) % calib.interval;
      sweep.style.left = (ph / calib.interval * 100) + '%';
    }
    calib.raf = requestAnimationFrame(calibFrame);
  }

  function calibBeat() {
    if (!calib.running) return;
    OSU.audio.tick();
    var now = OSU.audio.now();
    var next = calib.t0 + (Math.floor((now - calib.t0) / calib.interval) + 1) * calib.interval;
    calib.timer = setTimeout(calibBeat, Math.max(0, (next - now) * 1000));
  }

  function calibStop() {
    calib.running = false;
    clearTimeout(calib.timer); calib.timer = 0;
    if (calib.raf) cancelAnimationFrame(calib.raf); calib.raf = 0;
    var b = $('osu-btn-calib-run');
    if (b) b.textContent = t('calib.startMetro', 'START METRONOME');
  }

  UI.calibRun = function (on) {
    if (on === undefined) on = !calib.running;
    if (!on) { calibStop(); return; }
    OSU.audio.init(); OSU.audio.resume();
    calib.interval = 60 / calib.bpm;
    calib.t0 = OSU.audio.now() + 0.2;
    calib.running = true;
    var b = $('osu-btn-calib-run');
    if (b) b.textContent = t('calib.stopMetro', 'STOP');
    calibBeat(); calibFrame();
  };

  UI.calibBpm = function (d) {
    calib.bpm = Math.max(60, Math.min(240, calib.bpm + d));
    OSU.settings.set('calibBpm', calib.bpm);
    if (cnode('osu-calib-bpm')) cnode('osu-calib-bpm').textContent = calib.bpm;
    if (calib.running) {
      calib.interval = 60 / calib.bpm;
      calib.t0 = OSU.audio.now() + 0.2;
      clearTimeout(calib.timer);
      calibBeat();
    }
  };

  UI.startCalib = function () {
    var box = $('osu-calib');
    if (!box) return;
    box.classList.add('is-on');
    calib.taps = [];
    var marks = cnode('osu-calib-marks'); if (marks) marks.innerHTML = '';
    calib.bpm = Math.max(60, Math.min(240, OSU.settings.num('calibBpm', 120) || 120));
    if (cnode('osu-calib-bpm')) cnode('osu-calib-bpm').textContent = calib.bpm;
    calibPaint(t('calib.current', '当前偏移') + ' ' + Math.round(OSU.settings.num('hitOffset', 0)) + ' ms · ' + t('calib.tap', '跟着节拍敲击…'));
    UI.calibRun(true);
  };

  UI.calibState = function () { return { t0: calib.t0, interval: calib.interval, taps: calib.taps.slice(), running: calib.running }; };

  UI.calibTap = function () {
    if (!calib.running) { UI.calibRun(true); return; }   /* 第一次敲自动开节拍器，这一下不计 */
    var now = OSU.audio.now();
    var off = ((now - calib.t0) % calib.interval + calib.interval) % calib.interval;
    if (off > calib.interval / 2) off -= calib.interval;
    var ms = off * 1000;
    calib.taps.push(ms);
    calibMark(ms);
    calibPaint();
  };

  UI.applyCalib = function () {
    if (calib.taps.length < 3) { UI.toast(t('calib.need', '至少敲 3 下再应用')); return; }
    /* 正常人不会偏 150ms 以上，超出多为输入异常，钳一下 */
    var v = Math.max(-150, Math.min(150, Math.round(calib.avg * 10) / 10));
    OSU.settings.set('hitOffset', v);
    UI.toast(t('calib.applied', '偏移已应用') + ' ' + (v >= 0 ? '+' : '') + v + ' ms');
    calibStop();
  };

  UI.clearCalib = function () {
    calib.taps = [];
    var marks = cnode('osu-calib-marks'); if (marks) marks.innerHTML = '';
    OSU.settings.set('hitOffset', 0);
    calibPaint();
    UI.toast(t('calib.cleared', '偏移已清零'));
  };

  UI.closeCalib = function () {
    calibStop();
    var box = $('osu-calib');
    if (box) box.classList.remove('is-on');
  };

  /* ---------------- 歌单 / playlist ---------------- */
  var PL_KEY = 'osu_playlist_v1';
  var PL_MODE_KEY = 'osu_pl_mode';
  var pl = { ids: [], run: false, idx: -1, timer: 0, shuffle: 0, repeat: 0, runChart: null };

  function plSave() { try { localStorage.setItem(PL_KEY, JSON.stringify(pl.ids)); } catch (e) {} }
  function plLoad() {
    try { var a = JSON.parse(localStorage.getItem(PL_KEY) || '[]'); if (Array.isArray(a)) pl.ids = a.map(String); } catch (e) { pl.ids = []; }
    try { var m = JSON.parse(localStorage.getItem(PL_MODE_KEY) || 'null'); if (m) { pl.shuffle = m.shuffle ? 1 : 0; pl.repeat = Number(m.repeat) || 0; } } catch (e) {}
  }
  function plModeSave() { try { localStorage.setItem(PL_MODE_KEY, JSON.stringify({ shuffle: pl.shuffle, repeat: pl.repeat })); } catch (e) {} }
  UI.plPaintMode = function () {
    var sh = $('osu-pl-shuffle'), rp = $('osu-pl-repeat');
    if (sh) { sh.classList.toggle('is-on', !!pl.shuffle); sh.title = t('pl.shuffle', '随机播放'); }
    if (rp) {
      rp.classList.toggle('is-on', !!pl.repeat);
      rp.classList.toggle('is-one', pl.repeat >= 2);
      rp.textContent = pl.repeat >= 2 ? '↺' : '↻';
      rp.title = pl.repeat >= 2 ? t('pl.repeatOne', '单曲循环') : (pl.repeat ? t('pl.repeat', '列表循环') : t('pl.repeatOff', '不循环'));
    }
  };
  function plNextIndex(from) {
    var n = pl.ids.length;
    if (pl.shuffle && n > 1) {
      var pool = [];
      for (var k = 0; k < n; k++) if (k !== from && UI.getItem(pl.ids[k])) pool.push(k);
      if (!pool.length) return -1;
      return pool[Math.floor(Math.random() * pool.length)];
    }
    for (var j = from + 1; j < n; j++) if (UI.getItem(pl.ids[j])) return j;
    if (pl.repeat && n) { for (var q = 0; q < n; q++) if (UI.getItem(pl.ids[q])) return q; }
    return -1;
  }

  UI.plHas = function (it) { return !!it && pl.ids.indexOf(String(it.id)) >= 0; };

  UI.plBadge = function () {
    var b = $('osu-pl-badge');
    if (!b) return;
    if (!pl.run || pl.idx < 0) { b.hidden = true; return; }
    b.hidden = false;
    b.textContent = 'PLAYLIST ' + (pl.idx + 1) + ' / ' + pl.ids.length;
  };

  UI.plRender = function () {
    if (library.length) pl.ids = pl.ids.filter(function (id) { return !!UI.getItem(id); });
    var box = $('osu-pl-list');
    var cnt = $('osu-pl-count');
    if (cnt) { cnt.textContent = pl.ids.length; cnt.dataset.n = pl.ids.length; }
    var n = $('osu-pl-n'); if (n) n.textContent = pl.ids.length;
    if (!box) return;
    box.innerHTML = '';
    if (!pl.ids.length) {
      box.innerHTML = '<div class="osu-pl-empty">' + t('pl.empty', '歌单还是空的。') + '</div>';
      plSave();
      return;
    }
    pl.ids.forEach(function (id, i) {
      var it = UI.getItem(id); if (!it) return;
      var c = it.charts[it.dl || 0] || {};
      var row = document.createElement('div');
      row.className = 'osu-pl-row' + (pl.run && i === pl.idx ? ' is-cur' : '');
      row.innerHTML = '<span class="i">' + (i + 1) + '</span>' +
        '<div class="c"' + (it.bgUrl ? ' style="background-image:url(&quot;' + esc(it.bgUrl) + '&quot;)"' : '') + '>' +
        (it.bgUrl ? '' : (C.MODE_ICON[c.mode || 'std'] || '♪')) + '</div>' +
        '<div class="t"><b>' + esc(c.title || '—') + '</b><small>' + esc(c.artist || '') + ' · ★' + OSU.starRating(c).toFixed(1) + '</small></div>' +
        '<button type="button" class="mv up" title="Up">▲</button>' +
        '<button type="button" class="mv dn" title="Down">▼</button>' +
        '<button type="button" class="x" title="Remove">✕</button>';
      row.addEventListener('click', function (e) { if (e.target.closest('button')) return; UI.plStart(i); });
      row.querySelector('.x').addEventListener('click', function (e) { e.stopPropagation(); UI.plRemove(id); });
      row.querySelector('.up').addEventListener('click', function (e) { e.stopPropagation(); UI.plMove(i, -1); });
      row.querySelector('.dn').addEventListener('click', function (e) { e.stopPropagation(); UI.plMove(i, 1); });
      box.appendChild(row);
    });
    plSave();
    UI.plPaintMode();
  };

  UI.plToggle = function (it) {
    if (!it) return;
    var id = String(it.id), k = pl.ids.indexOf(id);
    if (k >= 0) { pl.ids.splice(k, 1); UI.toast(t('pl.removed', '已从歌单移除')); }
    else { pl.ids.push(id); UI.toast(t('pl.added', '已加入歌单')); }
    UI.plRender(); UI.renderDetail();
  };

  UI.plMove = function (i, d) {
    var j = i + d;
    if (j < 0 || j >= pl.ids.length) return;
    var tmp = pl.ids[i]; pl.ids[i] = pl.ids[j]; pl.ids[j] = tmp;
    if (pl.run && pl.idx === i) pl.idx = j;
    else if (pl.run && pl.idx === j) pl.idx = i;
    UI.plRender();
  };

  UI.plRemove = function (id) {
    var k = pl.ids.indexOf(String(id));
    if (k >= 0) { pl.ids.splice(k, 1); if (pl.run && k < pl.idx) pl.idx--; }
    UI.plRender();
  };

  UI.plOpen = function () { var b = $('osu-playlist'); if (b) { UI.plRender(); b.classList.add('is-on'); } };
  UI.plClose = function () { var b = $('osu-playlist'); if (b) b.classList.remove('is-on'); };

  UI.plClear = function () { pl.ids = []; pl.run = false; pl.idx = -1; UI.plRender(); UI.plBadge(); UI.toast(t('pl.cleared', '歌单已清空')); };

  UI.plStop = function () {
    pl.run = false; pl.idx = -1; pl.runChart = null; clearTimeout(pl.timer); pl.timer = 0;
    UI.plBadge();
    var b = $('osu-btn-next'); if (b) b.hidden = true;
  };

  UI.plStart = function (i, opts) {
    opts = opts || {};
    clearTimeout(pl.timer); pl.timer = 0;
    for (var j = Math.max(0, i || 0); j < pl.ids.length; j++) {
      var it = UI.getItem(pl.ids[j]);
      if (!it) continue;
      var c = it.charts[it.dl || 0];
      if (!c) continue;
      pl.run = true; pl.idx = j;
      pl.runChart = c;
      if (c.mode) viewMode = c.mode;
      selected = it;
      UI.plClose();
      if (S.view !== 'select') { /* 从结算直接续播时不重建列表 */ }
      recordPlay(it, c);
      UI.plBadge();
      if (it.bufferRef) c.song = { bufferRef: it.bufferRef };
      else if (it.audioBlob && !c.song) {
        UI.loading(true, 'DECODING AUDIO…');
        OSU.audio.decode(it.audioBlob).then(function (buf) {
          it.bufferRef = buf; c.song = { bufferRef: buf }; UI.loading(false);
          OSU.game.start(c, c.mode, opts.game);
        }).catch(function () { UI.loading(false); OSU.game.start(c, c.mode, opts.game); });
        return;
      }
      OSU.game.start(c, c.mode, opts.game);
      return;
    }
    UI.toast(t('pl.end', '歌单播完了'));
    UI.plStop();
  };

  UI.plPlayAll = function () {
    if (!pl.ids.length) { UI.toast(t('pl.empty', '歌单还是空的。')); return; }
    UI.plStart(0);
  };

  /* 结算页：歌单模式下 5 秒后自动下一首，NEXT 可立即跳 */
  UI.plOnResult = function () {
    var btn = $('osu-btn-next');
    if (!btn) return;
    clearTimeout(pl.timer); pl.timer = 0;
    /* 只有"这局是歌单放的同一张谱"才续播，切歌/手动开局一律不给 NEXT */
    var same = pl.run && pl.runChart && S.chart === pl.runChart;
    if (!same && pl.run) UI.plStop();
    var next = same ? plNextIndex(pl.idx) : -1;
    if (next < 0 && pl.repeat >= 2 && pl.run) next = pl.idx;
    if (next < 0) {
      btn.hidden = true;
      if (pl.run) { pl.run = false; UI.plBadge(); }
      return;
    }
    btn.hidden = false;
    var left = 5;
    function paint() { btn.textContent = t('pl.next', 'NEXT') + ' ▸ (' + left + ')'; }
    paint();
    (function tick() {
      pl.timer = setTimeout(function () {
        left--;
        if (left <= 0) { UI.plStart(next); return; }
        paint(); tick();
      }, 1000);
    })();
  };

  /* ---------------- 事件绑定 ---------------- */
  /* ---------------- 挑战链接 ---------------- */
  function challengeAccept() {
    var ch = UI.challenge; if (!ch) return;
    var hit = null;
    library.forEach(function (it) {
      it.charts.forEach(function (c, ci) {
        if (!hit && c.title === ch.t && (c.version || '') === (ch.v || '')) hit = { it: it, ci: ci };
      });
    });
    if (!hit) { UI.toast(t('chal.missing', '本地没有这张谱面，先导入 .osz')); return; }
    viewMode = ch.m || viewMode;
    hit.it.dl = hit.ci; selected = hit.it;
    OSUS.settings.set('rate', ch.r || 100);
    var want = {}; (ch.mods || []).forEach(function (k) { want[k] = 1; });
    document.querySelectorAll('#osu-mods .osu-mod').forEach(function (el) { el.classList.toggle('is-on', !!want[el.dataset.mod]); });
    applyMods();
    UI.showView('select');
    var b = $('osu-btn-start'); if (b) b.click();
  }
  function paintChallengeBar() {
    var host = document.querySelector('#osu-select-body'); if (!host) return;
    var bar = document.getElementById('osu-chal-bar');
    if (!UI.challenge) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'osu-chal-bar'; bar.className = 'osu-chal-bar'; host.insertBefore(bar, host.firstChild); }
    var ch = UI.challenge;
    bar.innerHTML = '<b>CHALLENGE</b><span>' + esc(ch.t) + ' · ' + esc(ch.v) + ' · ' +
      ((ch.mods && ch.mods.length) ? ch.mods.join('') : 'NM') + ' · ' + ((ch.r || 100) / 100).toFixed(1) + '×</span>' +
      '<i>target ' + U.fmt(ch.s || 0) + ' · ' + (ch.a || 0).toFixed(2) + '%</i>' +
      '<button type="button" id="osu-chal-go" class="osu-btn primary small">ACCEPT</button>' +
      '<button type="button" id="osu-chal-x" class="osu-icon-btn" aria-label="Dismiss">✕</button>';
    bar.querySelector('#osu-chal-go').addEventListener('click', challengeAccept);
    bar.querySelector('#osu-chal-x').addEventListener('click', function () { UI.challenge = null; paintChallengeBar(); });
  }
  UI.shareChallenge = function () {
    var url = UI.makeChallenge();
    if (!url) { UI.toast(t('chal.pick', '先选一张谱面')); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { UI.toast(t('chal.copied', '挑战链接已复制')); }, function () { UI.toast(url); });
    } else UI.toast(url);
  };

  UI.init = function () {
    (function () {
      var m = /[?&]c=([^&#]+)/.exec(location.search);
      if (m) { var o = b64dec(decodeURIComponent(m[1])); if (o && o.t) UI.challenge = o; }
    })();
    /* 抽屉挂在 shell 上，absolute inset 才是整屏，不会被选曲区自身高度带偏 */
    var plNode = $('osu-playlist'), shell = document.querySelector('.osu-shell');
    if (plNode && shell && plNode.parentNode !== shell) shell.appendChild(plNode);
    plLoad();
    UI.renderMods();
    UI.renderKeybinds();
    UI.renderMenu();
    UI.plRender();
    UI.showView('menu');
    UI.loadLibrary();

    on($('osu-mode-cards'), 'click', function (e) {
      var card = e.target.closest('.osu-mode-card');
      if (!card) return;
      viewMode = card.dataset.mode;
      OSU.log('MODE // ' + C.MODE_CN[viewMode]);
      UI.showView('select');
    });

    on($('osu-btn-play'), 'click', function () { UI.showView('select'); });
    on($('osu-nowplaying'), 'click', function () { viewMode = viewMode || 'mania'; UI.showView('select'); });
    on($('osu-btn-settings'), 'click', function () { UI.showView('settings'); });
    on($('osu-btn-editor'), 'click', function () { if (window.Osu && Osu.editor) Osu.editor.open(); });
    on($('osu-btn-download'), 'click', function () {
      UI.showView('download');
      UI.setWebMode(MODE_NUM[viewMode] == null ? 3 : MODE_NUM[viewMode]);
    });
    on($('osu-btn-import'), 'click', UI.openImport);
    on($('osu-file'), 'change', function (e) { UI.handleFiles(e.target.files); e.target.value = ''; });
    var dropArea = $('osu-select');
    if (dropArea) { on(dropArea, 'dragover', function (e) { e.preventDefault(); dropArea.classList.add('osu-drop-active'); }); on(dropArea, 'dragleave', function (e) { if (!dropArea.contains(e.relatedTarget)) dropArea.classList.remove('osu-drop-active'); }); on(dropArea, 'drop', function (e) { e.preventDefault(); dropArea.classList.remove('osu-drop-active'); UI.handleFiles(e.dataTransfer.files); }); }
    on($('osu-btn-start'), 'click', function () {
      stopPreview();
      UI.plStop();
      if (!selected) return;
      var c = UI.curChart();
      if (!c) return;
      if (selected.bufferRef) c.song = { bufferRef: selected.bufferRef };
      else if (selected.audioBlob && !c.song) {
        UI.loading(true, 'DECODING AUDIO…');
        OSU.audio.decode(selected.audioBlob).then(function (buf) {
          selected.bufferRef = buf;
          c.song = { bufferRef: buf };
          UI.loading(false);
          recordPlay(selected, c);
          OSU.game.start(c, c.mode);
        }).catch(function () {
          UI.loading(false);
          recordPlay(selected, c);
          OSU.game.start(c, c.mode);
        });
        return;
      }
      recordPlay(selected, c);
      try {
        var q = 'osu=' + encodeURIComponent(selected.id) + '&mode=' + (c.mode || 'std') + '&mods=' + modIds().join('');
        history.replaceState(null, '', location.pathname + '?' + q);
      } catch (e) {}
      OSU.game.start(c, c.mode);
    });
    on($('osu-pl-btn'), 'click', UI.plOpen);
    on($('osu-pl-close'), 'click', UI.plClose);
    on($('osu-pl-shuffle'), 'click', function () { pl.shuffle = pl.shuffle ? 0 : 1; plModeSave(); UI.plPaintMode(); });
    on($('osu-pl-repeat'), 'click', function () { pl.repeat = (pl.repeat + 1) % 3; plModeSave(); UI.plPaintMode(); });
    on($('osu-detail-pl'), 'click', function () { UI.plToggle(selected); });
    on($('osu-pl-play'), 'click', UI.plPlayAll);
    on($('osu-pl-clear'), 'click', UI.plClear);
    on($('osu-btn-next'), 'click', function () {
    clearTimeout(pl.timer); pl.timer = 0;
    if (!pl.run) { var nb = $('osu-btn-next'); if (nb) nb.hidden = true; return; }
    var nx = plNextIndex(pl.idx);
    if (nx < 0) { var nb2 = $('osu-btn-next'); if (nb2) nb2.hidden = true; UI.plStop(); return; }
    UI.plStart(nx);
  });
    on($('osu-btn-practice'), 'click', UI.openPractice);
    on($('osu-practice-close'), 'click', UI.closePractice);
    on($('osu-practice'), 'click', function (e) { if (e.target === $('osu-practice')) UI.closePractice(); });
    on($('osu-practice-start'), 'click', UI.startPractice);
    on($('osu-pr-nf'), 'click', function () {
      practiceOpt.noFail = !practiceOpt.noFail; savePractice();
      var nf = $('osu-pr-nf');
      if (nf) { nf.classList.toggle('is-on', practiceOpt.noFail); nf.setAttribute('aria-pressed', practiceOpt.noFail ? 'true' : 'false'); }
    });
    on($('osu-pr-a'), 'click', function () { UI.setMark('a'); });
    on($('osu-pr-b'), 'click', function () { UI.setMark('b'); });
    on($('osu-pr-clear'), 'click', function () { if (S.practice) { S.practice.a = 0; S.practice.b = 0; UI.practiceRange(); } });
    on($('osu-btn-share'), 'click', UI.openShare);
    on($('osu-share-close'), 'click', UI.closeShare);
    on($('osu-share-copy'), 'click', UI.copyLink);
    on($('osu-share-save'), 'click', UI.saveShareCard);
    on($('osu-share-native'), 'click', UI.nativeShare);
    on($('osu-share'), 'click', function (e) { if (e.target.id === 'osu-share') UI.closeShare(); });

    on($('osu-btn-pause'), 'click', function () { OSU.game.pause(); });
    /* 局内不再留退出键：左上角只放模式名与暂停，退出走暂停面板的 BACK / 顶栏返回 */
    if ($('osu-btn-quit')) on($('osu-btn-quit'), 'click', function () { OSU.game.quit(); });
    on($('osu-pause-resume'), 'click', function () { OSU.game.resume(); });
    /* reset / retry 直接重开，不再数 3-2-1（只有从选曲进谱面才数） */
    function retryOpts() {
      var o = { skipCountdown: true };
      if (S.practice) o.practice = S.practice;
      return o;
    }
    on($('osu-pause-retry'), 'click', function () { OSU.game.resume(); OSU.game.start(S.chart, S.mode, retryOpts()); });
    on($('osu-pause-menu'), 'click', function () { OSU.game.quit(); });
    on($('osu-btn-retry'), 'click', function () { OSU.game.start(S.chart, S.mode, retryOpts()); });
    on($('osu-btn-card'), 'click', function () { UI.makeScoreCard(); });
    on($('osu-btn-tomenu'), 'click', function () {
    UI.plStop();
    /* 编辑器里试玩完，MENU 回编辑器而不是主菜单 */
    if (S.chart && S.chart.from === 'editor' && window.Osu && Osu.editor) Osu.editor.open();
    else UI.showView('menu');
  });
    on($('osu-settings-back'), 'click', function () { UI.showView('menu'); });
    on($('osu-btn-calib'), 'click', UI.startCalib);
    /* 校准：点轨道 / 敲空格都算一击；按钮和 BPM 调整不吞成判定 */
    var calibBox = $('osu-calib');
    on(calibBox, 'click', function (e) {
      if (!calibBox.classList.contains('is-on')) return;
      if (e.target.closest('button')) return;
      UI.calibTap();
    });
    document.addEventListener('keydown', function (e) {
      if (!calibBox || !calibBox.classList.contains('is-on')) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ' || e.code === 'KeyX') {
        e.preventDefault();
        UI.calibTap();
      }
    });
    on($('osu-btn-calib-run'), 'click', function () { UI.calibRun(); });
    on($('osu-btn-calib-apply'), 'click', UI.applyCalib);
    on($('osu-btn-calib-reset'), 'click', UI.clearCalib);
    on($('osu-btn-calib-close'), 'click', UI.closeCalib);
    on($('osu-calib-bpm-dn'), 'click', function () { UI.calibBpm(-5); });
    on($('osu-calib-bpm-up'), 'click', function () { UI.calibBpm(5); });
    on($('osu-download-back'), 'click', function () { UI.showView('menu'); });
    on($('osu-search-btn'), 'click', function () { UI.search($('osu-search-input').value.trim()); });
    on($('osu-search-input'), 'keydown', function (e) { if (e.key === 'Enter') UI.search(e.target.value.trim()); });
    on($('osu-web-sort'), 'change', function (e) { webSort = e.target.value || 'relevance'; searchOffset = 0; UI.search($('osu-search-input').value.trim()); });
    on(document.querySelector('.osu-web-tabs'), 'click', function (e) {
      var t2 = e.target.closest('[data-wtab]');
      if (t2) UI.setWebStatus(t2.getAttribute('data-wtab'));
    });
    on($('osu-web-modes'), 'click', function (e) {
      var b = e.target.closest('[data-wmode]');
      if (!b) return;
      UI.setWebMode(Number(b.getAttribute('data-wmode')));
    });
    on($('osu-top-back'), 'click', function () { if (S.view === 'play') OSU.game.quit(); else UI.showView('menu'); });
    on($('osu-top-home'), 'click', function () {
      if (window.OsuWarp && window.OsuWarp.close) window.OsuWarp.close();
    });
    on($('osu-land-btn'), 'click', function () {
      var layer = document.getElementById('osu-layer') || document.documentElement;
      if (window.MobileLandscape) window.MobileLandscape.toggle(layer);
      else if (document.documentElement.requestFullscreen) {
        try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(function () {}); } catch (e) {}
      }
      OSU.log('VIEW // landscape / fullscreen');
    });
    on($('osu-sound-btn'), 'click', function () {
      OSU.audio.setMuted(!OSU.audio.muted);
      var b = $('osu-sound-btn');
      if (b) b.textContent = OSU.audio.muted ? '×' : '♪';
      OSU.log('AUDIO // ' + (OSU.audio.muted ? 'muted' : 'on'));
    });
    on($('osu-preview-toggle'), 'click', togglePreview);
    on($('osu-preview-volume'), 'input', function (e) { if (previewAudio) previewAudio.volume = Number(e.target.value); });
    on($('osu-preview-seek'), 'input', function (e) { if (!previewAudio || !isFinite(previewAudio.duration) || previewAudio.duration <= 0) return; previewSeekDragging = true; var t = previewAudio.duration * Number(e.target.value) / 1000; var cur = $('osu-preview-current'), rem = $('osu-preview-remaining'); if (cur) cur.textContent = previewTime(t); if (rem) rem.textContent = '−' + previewTime(previewAudio.duration - t); });
    on($('osu-preview-seek'), 'change', function (e) { if (previewAudio && isFinite(previewAudio.duration) && previewAudio.duration > 0) previewAudio.currentTime = previewAudio.duration * Number(e.target.value) / 1000; previewSeekDragging = false; updatePreviewProgress(); });
    on($('osu-local-search'), 'input', function () { UI.renderSelect(); });
    on($('osu-local-sort'), 'change', function () { UI.renderSelect(); });
    on($('osu-batch-btn'), 'click', function () { setBatch(!batchMode); });
    on($('osu-batch-cancel'), 'click', function () { setBatch(false); });
    (function () {
      var del = $('osu-batch-del');
      if (!del) return;
      var t0 = 0;
      del.addEventListener('click', function () {
        var pick = Object.keys(batchSel).map(function (k) { return batchSel[k]; });
        if (!pick.length) { UI.toast('先点几张谱面'); return; }
        if (!del.classList.contains('is-armed')) {
          del.classList.add('is-armed');
          del.textContent = (OSU.i18n && OSU.i18n.lang() === 'en') ? 'SURE? ' + pick.length : '确认删除 ' + pick.length + ' 张？';
          clearTimeout(t0);
          t0 = setTimeout(function () { del.classList.remove('is-armed'); del.textContent = 'DELETE'; }, 4000);
          return;
        }
        clearTimeout(t0);
        UI.removeMany(pick);
      });
    })();
    on($('osu-btn-copy'), 'click', UI.copyScore);
    on($('osu-local-filter'), 'click', function (e) { var b = e.target.closest('[data-local-filter]'); if (!b) return; localFilter = b.dataset.localFilter; this.querySelectorAll('[data-local-filter]').forEach(function (x) { x.classList.toggle('is-on', x === b); }); UI.renderSelect(); });
    on($('osu-mode-row-select'), 'click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      viewMode = b.dataset.mode;
      if (window.LZXAch) { try { var modes = JSON.parse(localStorage.getItem('lzx.osu.modes') || '{}'); modes[viewMode] = 1; localStorage.setItem('lzx.osu.modes', JSON.stringify(modes)); if (modes.std && modes.taiko && modes.catch && modes.mania) window.LZXAch.unlock('osu-four-modes'); } catch (_) {} }
      $('osu-mode-row-select').querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      UI.renderSelect();
    });
  };

})();
