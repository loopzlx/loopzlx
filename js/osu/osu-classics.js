/* osu-classics.js —— 经典曲目文件夹：按难度分 5 个文件夹（易→难），在线下载（镜像站），下载完成前保留内置演示谱。
   - 目录 data/osu-classics.json 只写艺术家/标题；运行时用镜像站搜索解析谱面集再下载，不写死 ID。
   - 已下载的曲目以 zipName = classic~<tier>~<slug>.osz 保存，选曲列表据此归入「经典 · 难度」文件夹。
   - 经典曲目 + 内置演示谱参与在线排行榜（GitHub OAuth 登录后记录，见 js/app/leaderboard.js）。 */
(function () {
  'use strict';
  var OSU = window.OSU; if (!OSU || !OSU.ui) return;
  var UI = OSU.ui, CAT = null, busy = false, AUTO_KEY = 'osu.classics.auto', DONE_KEY = 'osu.classics.autodone';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x'; };
  var lsGet = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9぀-ヿ一-鿿]+/g, ''); };

  function name(song) { return 'classic~' + song.tier + '~' + slug(song.artist + ' ' + song.title) + '.osz'; }
  function doneNames() { var out = {}; (UI.libraryItems ? UI.libraryItems() : []).forEach(function (it) { if (it.zipName && /^classic~/.test(it.zipName)) out[it.zipName] = it; }); return out; }
  function load() {
    if (CAT) return Promise.resolve(CAT);
    return fetch('data/osu-classics.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { CAT = j; return j; });
  }

  /* 一首：搜索 → 按标题/艺术家打分挑最像的谱面集 → 下载并导入 */
  function fetchOne(song, onStatus) {
    var fileName = name(song);
    if (doneNames()[fileName]) return Promise.resolve('have');
    onStatus && onStatus('SEARCH');
    return UI.resolveSet(song.artist + ' ' + song.title, 0).then(function (sets) {
      var want = norm(song.title), wa = norm(song.artist), best = null, bs = -1;
      sets.forEach(function (s) {
        var t = norm(s.title || s.Title), a = norm(s.artist || s.Artist), sc = 0;
        if (t === want) sc += 6; else if (t.indexOf(want) >= 0 || want.indexOf(t) >= 0) sc += 3; else return;
        if (a === wa) sc += 3; else if (a.indexOf(wa) >= 0 || wa.indexOf(a) >= 0) sc += 1;
        var st = String(s.status || '').toLowerCase(); if (st === 'ranked' || st === 'approved' || st === 'loved') sc += 1;
        if (sc > bs) { bs = sc; best = s; }
      });
      if (!best) throw new Error('not-found');
      onStatus && onStatus('DOWNLOAD');
      return UI.fetchSet(best.id || best.SetID || best.SetId, fileName);
    }).then(function () { return 'ok'; });
  }

  function setBusy(v) { busy = v; var b = $('osu-classics-btn'); if (b) b.classList.toggle('is-busy', v); }

  /* 顺序下载一批（避免并发把镜像站打爆），返回 {ok, fail} */
  function batch(songs, onProg) {
    var res = { ok: 0, fail: 0 }, i = 0;
    setBusy(true);
    function next() {
      if (i >= songs.length) { setBusy(false); return Promise.resolve(res); }
      var s = songs[i++];
      return fetchOne(s, function (st) { onProg && onProg(s, st, i, songs.length); })
        .then(function () { res.ok++; }, function () { res.fail++; onProg && onProg(s, 'FAIL', i, songs.length); })
        .then(function () { onProg && onProg(s, 'DONE', i, songs.length); return next(); });
    }
    return next();
  }

  /* ---------- 面板 ---------- */
  function T(k) { return OSU.i18n ? OSU.i18n.t(k) : k; }
  var panel = null;
  function render() {
    if (!panel || !CAT) return;
    var have = doneNames(), auto = lsGet(AUTO_KEY, '1') !== '0';
    panel.querySelector('.cl-body').innerHTML =
      '<p class="cl-note">' + esc(T('classics.note')) + '</p>' +
      '<label class="cl-auto"><input type="checkbox" id="cl-auto"' + (auto ? ' checked' : '') + '> ' + esc(T('classics.auto')) + '</label>' +
      CAT.tiers.map(function (t) {
        var songs = CAT.songs.filter(function (s) { return s.tier === t.id; });
        var n = songs.filter(function (s) { return have[name(s)]; }).length;
        var en = OSU.i18n && OSU.i18n.lang() === 'en';
        return '<details class="cl-tier"' + (t.id === 1 ? ' open' : '') + '><summary><b>' + t.id + ' · ' + esc(en ? t.en : t.name) + '</b>' + (en ? '' : '<em>' + esc(t.en) + '</em>') + '<em>' + esc(t.stars) + '</em><span>' + n + '/' + songs.length + '</span></summary>' +
          '<div class="cl-rows">' + songs.map(function (s) {
            var ok = !!have[name(s)];
            return '<div class="cl-row" data-n="' + esc(name(s)) + '"><span class="cl-t">' + esc(s.title) + '<small>' + esc(s.artist) + '</small></span><span class="cl-st">' + (ok ? '✓' : '') + '</span>' +
              '<button type="button" class="osu-btn" data-dl="' + CAT.songs.indexOf(s) + '"' + (ok ? ' disabled' : '') + '>' + (ok ? 'READY' : 'GET') + '</button></div>';
          }).join('') + '</div><button type="button" class="osu-btn cl-all" data-tier="' + t.id + '">' + esc(T('classics.getAll')) + '</button></details>';
      }).join('');
  }
  function status(row, txt) { var st = row && row.querySelector('.cl-st'); if (st) st.textContent = txt; }
  function open() {
    load().then(function () {
      if (!panel) {
        panel = document.createElement('div'); panel.id = 'osu-classics'; panel.className = 'osu-classics';
        panel.innerHTML = '<div class="cl-box"><div class="cl-head"><b>' + esc(T('classics.head')) + '</b><button type="button" class="osu-btn" data-x>✕</button></div><div class="cl-body"></div></div>';
        var host = document.getElementById('osu-layer') || document.getElementById('osu-app') || document.body; host.appendChild(panel);
        panel.addEventListener('click', function (e) {
          if (e.target === panel || e.target.closest('[data-x]')) { panel.classList.remove('is-on'); return; }
          var b = e.target.closest('[data-dl],[data-tier]'); if (!b) return;
          var songs = b.hasAttribute('data-dl') ? [CAT.songs[+b.getAttribute('data-dl')]] : CAT.songs.filter(function (s) { return s.tier === +b.getAttribute('data-tier'); });
          if (busy) { UI.toast(T('classics.busy')); return; }
          batch(songs, function (s, st) { status(panel.querySelector('[data-n="' + name(s) + '"]'), st === 'FAIL' ? '✗' : st === 'DONE' ? '' : '…' + st); })
            .then(function (r) { UI.toast(T('classics.done') + r.ok + (r.fail ? T('classics.partial') + r.fail + T('classics.partialWhy') : '')); render(); });
        });
        panel.addEventListener('change', function (e) { if (e.target.id === 'cl-auto') lsSet(AUTO_KEY, e.target.checked ? '1' : '0'); });
      }
      render(); panel.classList.add('is-on');
    }).catch(function () { UI.toast(T('classics.loadFail')); });
  }

  /* 首次打开 osu：后台自动下载「入门」文件夹；失败不打扰（内置演示谱一直可用） */
  function autoStart() {
    if (lsGet(AUTO_KEY, '1') === '0' || lsGet(DONE_KEY, '') === '1') return;
    load().then(function (c) {
      var songs = c.songs.filter(function (s) { return s.tier === 1; }), have = doneNames();
      songs = songs.filter(function (s) { return !have[name(s)]; });
      if (!songs.length) { lsSet(DONE_KEY, '1'); return; }
      UI.toast(T('classics.bg'));
      batch(songs).then(function (r) { if (r.ok) UI.toast('入门经典曲目已就绪 · ' + r.ok + ' 首'); if (r.ok + 0 === songs.length || r.ok) lsSet(DONE_KEY, '1'); });
    }).catch(function () {});
  }

  /* 入口按钮 */
  var btn = document.createElement('button'); btn.id = 'osu-classics-btn'; btn.className = 'osu-btn'; btn.type = 'button'; btn.textContent = 'CLASSICS';
  var anchor = $('osu-btn-download');
  if (anchor && anchor.parentNode) { anchor.parentNode.insertBefore(btn, anchor); btn.addEventListener('click', open); }
  OSU.classics = { open: open, load: load, refresh: function () { if (panel) render(); }, name: name, auto: autoStart, tierOf: function (zip) { var m = /^classic~(\d)~/.exec(zip || ''); return m ? +m[1] : 0; }, tiers: function () { return CAT && CAT.tiers; } };
  setTimeout(autoStart, 2500);
})();
