/* 预加载模块：在控制台里配置，空闲时把所选模块的页面 / 脚本 / 样式提前拉进浏览器与 SW 缓存。
   默认关闭；开关、触发时机、网络策略与模块清单都持久化在 localStorage.lzx.preload。 */
(function () {
  'use strict';
  if (window.LZXPreload) return;

  var KEY = 'lzx.preload';
  var DONE_KEY = 'lzx.preload.done';
  var MANIFEST = 'data/preload.json';
  var MODULES = [
    { id: 'osu', zh: 'osu! 音游', en: 'osu!' },
    { id: 'gamehub', zh: 'GameHub 游戏中心', en: 'GameHub' },
    { id: 'celeste', zh: 'Celeste 桌面 / 关卡', en: 'Celeste' },
    { id: 'tools', zh: 'Tools 工具箱', en: 'Tools' },
    { id: 'glyph', zh: 'Glyph Engine 字符引擎', en: 'Glyph Engine' },
    { id: 'photos', zh: '照片墙', en: 'Photographs' },
    { id: 'blog', zh: '博客', en: 'Blog' },
    { id: 'wiki', zh: 'Celeste Wiki', en: 'Celeste Wiki' },
    { id: 'about', zh: '关于我', en: 'About' }
  ];
  var DEFAULTS = {
    on: false,
    mode: 'idle',      /* idle | load */
    net: 'wifi',       /* wifi | any */
    modules: {}
  };
  MODULES.forEach(function (m) { DEFAULTS.modules[m.id] = true; });

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function getSettings() {
    var saved = lsGet(KEY, null) || {};
    var out = clone(DEFAULTS);
    if (typeof saved.on === 'boolean') out.on = saved.on;
    if (saved.mode === 'load' || saved.mode === 'idle') out.mode = saved.mode;
    if (saved.net === 'any' || saved.net === 'wifi') out.net = saved.net;
    if (saved.modules && typeof saved.modules === 'object') {
      Object.keys(out.modules).forEach(function (id) { if (typeof saved.modules[id] === 'boolean') out.modules[id] = saved.modules[id]; });
    }
    return out;
  }
  function saveSettings(next) {
    var cur = getSettings();
    if (next) {
      if (typeof next.on === 'boolean') cur.on = next.on;
      if (next.mode === 'load' || next.mode === 'idle') cur.mode = next.mode;
      if (next.net === 'any' || next.net === 'wifi') cur.net = next.net;
      if (next.modules) Object.keys(cur.modules).forEach(function (id) { if (typeof next.modules[id] === 'boolean') cur.modules[id] = next.modules[id]; });
    }
    lsSet(KEY, cur);
    return cur;
  }

  function netOk(s) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    if ((s && s.net) === 'any') return true;
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return true;
    if (c.saveData) return false;
    var et = String(c.effectiveType || '');
    if (/(^|-)(2g|3g)$/.test(et) && et !== '4g') return false;
    if (c.type === 'cellular' || et === '3g' || et === '2g') return false;
    return true;
  }

  function emit(type) {
    var ev;
    try { ev = new CustomEvent(type || 'lzx-preload-state', { detail: clone(state) }); } catch (e) { return; }
    window.dispatchEvent(ev);
  }

  var manPromise = null;
  function manifest(force) {
    if (manPromise && !force) return manPromise;
    manPromise = fetch(MANIFEST, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('预加载清单不可用（' + r.status + '）');
      return r.json();
    }).catch(function (e) { manPromise = null; throw e; });
    return manPromise;
  }

  var state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: '', error: '', startedAt: 0, finishedAt: 0 };
  var runningPromise = null;
  var cancelled = false;
  var activeCtrls = [];

  function labelOf(id) {
    var m = MODULES.filter(function (x) { return x.id === id; })[0];
    return m ? { zh: m.zh, en: m.en } : { zh: id, en: id };
  }

  function run(opts) {
    opts = opts || {};
    if (runningPromise) return runningPromise;
    var s = getSettings();
    if (!s.on && !opts.force) {
      state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: 'off', error: '', startedAt: 0, finishedAt: Date.now() };
      emit(); return Promise.resolve(clone(state));
    }
    if (!netOk(s)) {
      state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: 'network', error: '', startedAt: 0, finishedAt: Date.now() };
      emit(); return Promise.resolve(clone(state));
    }
    cancelled = false;
    activeCtrls = [];
    runningPromise = (async function () {
      try {
        var man = await manifest();
        var byId = man.modules || {};
        var chosen = MODULES.map(function (m) { return m.id; }).filter(function (id) { return s.modules[id] && byId[id] && byId[id].files && byId[id].files.length; });
        var totalFiles = 0, totalBytes = 0;
        chosen.forEach(function (id) { totalFiles += byId[id].files.length; totalBytes += Number(byId[id].bytes) || 0; });
        if (!chosen.length) {
          state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: 'empty', error: '', startedAt: 0, finishedAt: Date.now() };
          emit(); return clone(state);
        }
        state = { running: true, totalFiles: totalFiles, doneFiles: 0, totalBytes: totalBytes, module: '', moduleLabel: '', failed: 0, skipped: '', error: '', startedAt: Date.now(), finishedAt: 0 };
        emit();

        var existing = lsGet(DONE_KEY, null) || {};
        var doneMods = (existing.ver === man.generated && existing.modules) ? existing.modules : {};
        var okModules = 0, failedFiles = 0;

        outer:
        for (var mi = 0; mi < chosen.length; mi++) {
          var id = chosen[mi], info = byId[id], lab = labelOf(id);
          if (cancelled) break;
          state.module = id;
          state.moduleLabel = (function () { try { return localStorage.getItem('lzx.lang') === 'zh' ? lab.zh : lab.en; } catch (e) { return lab.en; } })();
          emit();
          var files = info.files;
          var before = state.doneFiles;
          for (var i = 0; i < files.length; i += 4) {
            if (cancelled) break outer;
            var batch = files.slice(i, i + 4);
            await Promise.all(batch.map(function (f) {
              var ctrl = null;
              try { ctrl = new AbortController(); activeCtrls.push(ctrl); } catch (e) {}
              var url = f + (f.indexOf('?') >= 0 ? '' : '?v=' + encodeURIComponent(man.generated || ''));
              return fetch(url, { credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                return r.text();
              }).catch(function (e) {
                if (!cancelled && !(e && e.name === 'AbortError')) { failedFiles++; state.failed = failedFiles; }
              }).finally(function () {
                if (ctrl) { var k = activeCtrls.indexOf(ctrl); if (k >= 0) activeCtrls.splice(k, 1); }
                state.doneFiles++;
                emit();
              });
            }));
          }
          if (!cancelled && state.doneFiles - before >= Math.ceil(files.length * 0.8)) {
            doneMods[id] = { at: Date.now(), files: files.length, bytes: Number(info.bytes) || 0 };
            okModules++;
          }
        }

        var finishedAt = Date.now();
        if (cancelled) {
          state = { running: false, totalFiles: totalFiles, doneFiles: state.doneFiles, totalBytes: totalBytes, module: '', moduleLabel: '', failed: failedFiles, skipped: 'cancelled', error: '', startedAt: state.startedAt, finishedAt: finishedAt };
        } else {
          state = { running: false, totalFiles: totalFiles, doneFiles: state.doneFiles, totalBytes: totalBytes, module: '', moduleLabel: '', failed: failedFiles, skipped: '', error: '', startedAt: state.startedAt, finishedAt: finishedAt, modulesDone: okModules };
          lsSet(DONE_KEY, { ver: man.generated, at: finishedAt, modules: doneMods });
          emit('lzx-preload-done');
        }
        emit();
        return clone(state);
      } catch (e) {
        state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: '', error: String((e && e.message) || e), startedAt: 0, finishedAt: Date.now() };
        emit();
        return clone(state);
      } finally {
        runningPromise = null;
        activeCtrls = [];
      }
    })();
    return runningPromise;
  }

  function stop() {
    cancelled = true;
    activeCtrls.forEach(function (c) { try { c.abort(); } catch (e) {} });
    activeCtrls = [];
  }

  async function clearCache() {
    var man = await manifest();
    var files = [];
    Object.keys(man.modules || {}).forEach(function (id) { (man.modules[id].files || []).forEach(function (f) { files.push(f); }); });
    var removed = 0;
    try {
      if ('caches' in window) {
        var names = await caches.keys();
        for (var i = 0; i < names.length; i++) {
          var c = await caches.open(names[i]);
          for (var j = 0; j < files.length; j++) {
            var abs = new URL(files[j], location.href).href;
            try {
              if (await c.delete(abs, { ignoreSearch: true })) removed++;
              var withQ = abs + '?v=' + encodeURIComponent(man.generated || '');
              if (await c.delete(withQ, { ignoreSearch: true })) removed++;
            } catch (e) {}
          }
        }
      }
    } catch (e) {}
    try { localStorage.removeItem(DONE_KEY); } catch (e) {}
    state = { running: false, totalFiles: 0, doneFiles: 0, totalBytes: 0, module: '', moduleLabel: '', failed: 0, skipped: 'cleared', error: '', startedAt: 0, finishedAt: Date.now() };
    emit();
    return removed;
  }

  function getDone() {
    var d = lsGet(DONE_KEY, null);
    return d && typeof d === 'object' ? d : null;
  }

  /* 启动：满足条件时按设置自动预加载（每个页面生命周期只调度一次） */
  var autoScheduled = false;
  function auto() {
    if (autoScheduled) return;
    autoScheduled = true;
    var s = getSettings();
    if (!s.on) return;
    var go = function () {
      var later = function () { if (!runningPromise) run(); };
      if (s.mode === 'load') { setTimeout(later, 700); return; }
      var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1400); };
      idle(later, { timeout: 5000 });
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
  }

  window.LZXPreload = {
    MODULES: MODULES,
    KEYS: { settings: KEY, done: DONE_KEY },
    getSettings: getSettings,
    saveSettings: saveSettings,
    netOk: function () { return netOk(getSettings()); },
    manifest: manifest,
    getState: function () { return clone(state); },
    getDone: getDone,
    run: run,
    stop: stop,
    clearCache: clearCache,
    clearRecord: function () { try { localStorage.removeItem(DONE_KEY); } catch (e) {} }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();