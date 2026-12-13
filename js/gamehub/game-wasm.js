/* game-wasm.js —— GameHub 里的 WASM 加载器
 *
 * 两种玩法：
 *   1) 预设 / 任意 URL：直接把对方的游戏页塞进 iframe（PvZ-Portable 这类自带资源导入的 WASM 移植）。
 *   2) 自己的 zip：本地解压 → 交给 html/gamehub/wasm/host.html → 由同目录 sw.js 起虚拟文件服务，
 *      游戏按原相对路径取 .wasm / .data / 贴图，不用改包。
 * 文件不上传，zip 存在本机 IndexedDB（最近玩过）。
 */
(function () {
    'use strict';

    var GH = window.GH = window.GH || {};
    var HOST = 'html/gamehub/wasm/host.html';
    var DB_NAME = 'lzx-wasm';
    var LAST_KEY = 'lzx.wasm.last';   /* 上次玩的是哪个包（id），下次进来自动摆一个「继续」 */
    var STORE = 'packs';
    var VER = '?v=7.39.0';

    /* 只是页面地址，不是镜像：游戏与资源都由对方托管 */
    var PRESETS = {
        pvz: {
            name: 'PvZ PORTABLE',
            url: 'https://wszqkzqk.github.io/PvZ-Portable/pvz-portable.html',
            note: 'PvZ-Portable'
        }
    };

    var els = null;
    var pending = null;        /* 等 host-ready 再发的 zip 文件表 */
    var hostReady = false;
    var playing = false;       /* 舞台里是否已经有游戏 */
    var mode = '';             /* 'url' | 'zip' */
    var loadTimer = 0;
    var lastUrl = '';

    function $(id) { return document.getElementById(id); }

    function refs() {
        if (els) return els;
        els = {
            wrap: $('gh-wasm-wrap'),
            panel: $('gh-wasm-panel'),
            stage: $('gh-wasm-stage'),
            frame: $('gh-wasm-frame'),
            over: $('gh-wasm-over'),
            overTitle: $('gh-wasm-over-title'),
            overTip: $('gh-wasm-over-tip'),
            ext: $('gh-wasm-ext'),
            state: $('gh-wasm-state'),
            size: $('gh-wasm-size'),
            url: $('gh-wasm-url'),
            zip: $('gh-wasm-zip'),
            recent: $('gh-wasm-recent'),
            recentGroup: $('gh-wasm-recent-group'),
            resume: $('gh-wasm-resume'),
            resumePlay: $('gh-wasm-resume-play'),
            resumeName: $('gh-wasm-resume-name'),
            resumeX: $('gh-wasm-resume-x')
        };
        return els;
    }

    /* ---------------- 小工具 ---------------- */
    function setState(text) { var e = refs(); if (e.state) e.state.textContent = text; }
    function setSize(n) {
        var e = refs();
        if (!e.size) return;
        if (!n) { e.size.textContent = '—'; return; }
        e.size.textContent = n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
    }
    function overlay(on, title, tip, extUrl) {
        var e = refs();
        if (!e.over) return;
        e.over.classList.toggle('is-on', !!on);
        if (title) e.overTitle.textContent = title;
        if (tip) e.overTip.textContent = tip;
        if (e.ext) {
            if (extUrl) { e.ext.hidden = false; e.ext.href = extUrl; }
            else e.ext.hidden = true;
        }
    }
    /* 手机上面板在舞台上方，点完预设要把它滚进视野，否则看不出已经开始了 */
    function revealStage() {
        var e = refs();
        if (!e.stage || window.innerWidth > 860) return;
        setTimeout(function () {
            try { e.stage.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) {}
        }, 60);
    }

    function setPlaying(on) {
        var e = refs();
        playing = !!on;
        if (e.wrap) e.wrap.classList.toggle('is-playing', !!on);
        if (e.panel) e.panel.hidden = !!on;
    }

    /* ---------------- URL 模式 ---------------- */
    function playUrl(url, name, isPreset) {
        var e = refs();
        if (!url) return;
        mode = 'url';
        pending = null;
        hostReady = false;
        lastUrl = url;
        setPlaying(true);
        setState(name || 'URL');
        setSize(0);
        overlay(true, (window.GH && GH.t ? GH.t('wasm.loading') : 'LOADING'), url, url);
        clearTimeout(loadTimer);
        loadTimer = setTimeout(function () {
            overlay(true, (window.GH && GH.t ? GH.t('wasm.slow') : 'STILL LOADING'),
                (window.GH && GH.t ? GH.t('wasm.slowTip') : ''), url);
        }, 12000);
        e.frame.src = url;
        revealStage();
        try { GH.log('WASM · ' + (isPreset ? 'preset ' : '') + name); } catch (err) {}
    }

    /* ---------------- zip 模式 ---------------- */
    function ensureZip() {
        if (window.JSZip) return Promise.resolve(window.JSZip);
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = 'js/vendor/jszip.min.js' + VER;
            s.async = true;
            s.onload = function () { window.JSZip ? resolve(window.JSZip) : reject(new Error('JSZip 未就绪')); };
            s.onerror = function () { reject(new Error('JSZip 加载失败')); };
            document.head.appendChild(s);
        });
    }

    function normPath(p) {
        return String(p || '').replace(/\\/g, '/').replace(/^\.?\//, '').replace(/^\/+/, '');
    }

    /* 去掉公共顶层目录（很多人压出来是 game/index.html 这种） */
    function stripRoot(paths) {
        var first = paths[0] || '';
        var slash = first.indexOf('/');
        if (slash < 0) return null;
        var root = first.slice(0, slash);
        var all = paths.every(function (p) { return p.indexOf(root + '/') === 0; });
        return all ? root + '/' : null;
    }

    function readZip(blob) {
        return ensureZip().then(function (JSZip) {
            return JSZip.loadAsync(blob);
        }).then(function (zip) {
            var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir && n.indexOf('__MACOSX') !== 0; });
            if (!names.length) throw new Error('zip 里没有文件');
            names = names.map(normPath);
            var root = stripRoot(names);
            var files = [];
            var entry = '';
            var chain = Promise.resolve();
            names.forEach(function (n) {
                chain = chain.then(function () {
                    var rel = root ? n.slice(root.length) : n;
                    if (!rel) return null;
                    return zip.files[n]
                        .async('arraybuffer')
                        .then(function (buf) {
                            files.push({ path: rel, data: buf });
                            if (!entry && /^index\.html?$/i.test(rel)) entry = rel;
                        });
                });
            });
            return chain.then(function () {
                if (!entry) {
                    var firstHtml = files.filter(function (f) { return /\.html?$/i.test(f.path) && f.path.indexOf('/') < 0; })[0];
                    entry = firstHtml ? firstHtml.path : (files[0] && files[0].path) || 'index.html';
                }
                return { files: files, entry: entry };
            });
        });
    }

    function playZip(name, blob) {
        var e = refs();
        mode = 'zip';
        setPlaying(true);
        setState('ZIP');
        setSize(blob.size);
        overlay(true, (window.GH && GH.t ? GH.t('wasm.unzip') : 'UNZIPPING'), name, '');
        revealStage();
        hostReady = false;
        pending = null;
        frameBoot();
        readZip(blob).then(function (pack) {
            pending = pack;
            savePack(name, blob, pack.files.length);
            overlay(true, (window.GH && GH.t ? GH.t('wasm.mount') : 'MOUNTING'), name, '');
            if (hostReady) flush();
        }).catch(function (err) {
            overlay(true, 'ZIP ERROR', (err && err.message) || String(err), '');
        });
        function frameBoot() {
            if (e.frame.getAttribute('src') === HOST + VER || e.frame.dataset.host) {
                e.frame.dataset.host = '1';
                return;
            }
            e.frame.dataset.host = '1';
            e.frame.src = HOST + VER;
        }
        function flush() {
            var p = pending;
            pending = null;
            if (!p) return;
            try {
                e.frame.contentWindow.postMessage({ type: 'lzx-wasm-mount', files: p.files, entry: p.entry }, location.origin);
            } catch (err) {
                overlay(true, 'MOUNT ERROR', String(err), '');
            }
        }
    }

    /* host 阶段的状态回报 */
    window.addEventListener('message', function (ev) {
        if (ev.origin !== location.origin) return;
        var e = refs();
        if (!e.frame || ev.source !== e.frame.contentWindow) return;
        var d = ev.data || {};
        if (d.type !== 'lzx-wasm-status') return;
        if (d.state === 'host-ready') {
            hostReady = true;
            if (pending) {
                var p = pending; pending = null;
                try { e.frame.contentWindow.postMessage({ type: 'lzx-wasm-mount', files: p.files, entry: p.entry }, location.origin); } catch (err) {}
            }
            return;
        }
        if (d.state === 'ready') {
            setState('WASM');
            overlay(false);
            try { GH.log('WASM · mounted ' + (d.msg || '') + ' files'); } catch (err) {}
            return;
        }
        if (d.state === 'frame-loaded') {
            if (mode === 'zip') overlay(false);
            return;
        }
        if (d.state === 'error') {
            overlay(true, 'WASM ERROR', d.msg || 'unknown', '');
        }
    });

    /* ---------------- 最近玩过（IndexedDB） ---------------- */
    function db() {
        return new Promise(function (resolve, reject) {
            if (!window.indexedDB) { reject(new Error('no idb')); return; }
            var req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () {
                var d = req.result;
                if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error); };
        });
    }

    function packId(name, size) { return name + '::' + size; }

    function savePack(name, blob, count) {
        db().then(function (d) {
            var tx = d.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put({ id: packId(name, blob.size), name: name, size: blob.size, count: count, at: Date.now(), blob: blob });
            try { localStorage.setItem(LAST_KEY, packId(name, blob.size)); } catch (e) {}
            tx.oncomplete = function () { renderRecent(); renderLast(); prune(d); };   /* 只留最近 5 个，别吃满配额 */
            tx.onerror = function () { d.close(); };
        }).catch(function () {});
    }

    function prune(d) {
        try {
            var tx = d.transaction(STORE, 'readwrite');
            var os = tx.objectStore(STORE);
            var all = [];
            os.openCursor().onsuccess = function (e) {
                var c = e.target.result;
                if (c) { all.push(c.value); c.continue(); return; }
                all.sort(function (a, b) { return b.at - a.at; });
                all.slice(5).forEach(function (p) { os.delete(p.id); });
            };
            tx.oncomplete = function () { d.close(); };
        } catch (e) { try { d.close(); } catch (e2) {} }
    }

    function renderRecent() {
        var e = refs();
        if (!e.recent) return;
        db().then(function (d) {
            var tx = d.transaction(STORE, 'readonly');
            var req = tx.objectStore(STORE).getAll();
            req.onsuccess = function () {
                var list = (req.result || []).sort(function (a, b) { return b.at - a.at; });
                e.recent.innerHTML = '';
                if (!list.length) { if (e.recentGroup) e.recentGroup.hidden = true; d.close(); return; }
                if (e.recentGroup) e.recentGroup.hidden = false;
                list.forEach(function (p) {
                    var row = document.createElement('div');
                    row.className = 'gh-wasm-recent-item';
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'gh-wasm-recent-play';
                    b.textContent = '▶ ' + p.name;
                    var meta = document.createElement('span');
                    meta.textContent = setSizeText(p.size) + ' · ' + p.count;
                    var del = document.createElement('button');
                    del.type = 'button';
                    del.className = 'gh-wasm-recent-del';
                    del.textContent = '×';
                    del.title = 'Remove';
                    del.addEventListener('click', function (ev) {
                        ev.stopPropagation();
                        var t2 = d.transaction(STORE, 'readwrite');
                        t2.objectStore(STORE).delete(p.id);
                        t2.oncomplete = function () { d.close(); renderRecent(); };
                    });
                    b.addEventListener('click', function () { playFile(p.blob, p.name); });
                    row.append(b, meta, del);
                    e.recent.appendChild(row);
                });
                d.close();
            };
            req.onerror = function () { d.close(); };
        }).catch(function () {});
    }

    /* 上次玩过的那个包：从 IDB 里捞出来摆在面板第一行，点一下就接着玩 */
    function renderLast() {
        var e = refs();
        if (!e.resume) return;
        var id = '';
        try { id = localStorage.getItem(LAST_KEY) || ''; } catch (err) {}
        if (!id) { e.resume.hidden = true; return; }
        db().then(function (d) {
            var tx = d.transaction(STORE, 'readonly');
            var req = tx.objectStore(STORE).get(id);
            req.onsuccess = function () {
                var p = req.result;
                d.close();
                if (!p) { e.resume.hidden = true; return; }
                e.resumeName.textContent = p.name;
                e.resume.hidden = false;
                e.resumePlay.onclick = function () { playFile(p.blob, p.name); };
                if (e.resumeX) e.resumeX.onclick = function (ev) {
                    ev.stopPropagation();
                    try { localStorage.removeItem(LAST_KEY); } catch (err) {}
                    e.resume.hidden = true;
                };
            };
            req.onerror = function () { d.close(); e.resume.hidden = true; };
        }).catch(function () { e.resume.hidden = true; });
    }

    function setSizeText(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

    function playFile(blob, name) { playZip(name || 'local.zip', blob); }

    /* ---------------- 交互 ---------------- */
    function pickZip() { var e = refs(); if (e.zip) e.zip.click(); }

    function stop() {
        var e = refs();
        mode = '';
        pending = null;
        playing = false;
        clearTimeout(loadTimer);
        try { if (e.frame && e.frame.dataset.host) e.frame.contentWindow.postMessage({ type: 'lzx-wasm-stop' }, location.origin); } catch (err) {}
        if (e.frame) { e.frame.src = 'about:blank'; e.frame.removeAttribute('data-host'); }
        setPlaying(false);
        setState('—');
        setSize(0);
        overlay(true,
            window.GH && GH.t ? GH.t('wasm.readyTitle') : 'PICK A GAME',
            window.GH && GH.t ? GH.t('wasm.readyTip') : '', '');
    }

    function reload() {
        var e = refs();
        if (!playing) return;
        if (mode === 'zip') {
            try { e.frame.contentWindow.postMessage({ type: 'lzx-wasm-reload' }, location.origin); } catch (err) { e.frame.src = e.frame.src; }
        } else if (mode === 'url') {
            e.frame.src = lastUrl + (lastUrl.indexOf('?') < 0 ? '?' : '&') + 'lzx=' + Date.now();
        }
    }

    function fullscreen() {
        var e = refs();
        var el = e.stage || e.frame;
        if (!el) return;
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }

    function boot() {
        var e = refs();
        if (!e.frame) return;

        /* 这里两行不用 data-i18n：运行时会改成「正在加载 / 已加载」，留给 apply() 会互相打架 */
        try {
            e.overTitle.textContent = GH.t ? GH.t('wasm.readyTitle') : 'PICK A GAME';
            e.overTip.textContent = GH.t ? GH.t('wasm.readyTip') : '';
        } catch (err) {}

        e.frame.addEventListener('load', function () {
            if (mode === 'url') { clearTimeout(loadTimer); overlay(false); }
        });

        document.addEventListener('click', function (ev) {
            var t = ev.target;
            if (!t || !t.closest || !t.closest('#gamehub-app')) return;
            var preset = t.closest('[data-wasm-preset]');
            if (preset) {
                var id = preset.getAttribute('data-wasm-preset');
                var p = PRESETS[id];
                if (p) playUrl(p.url, p.name, true);
                return;
            }
            if (t.closest('#gh-wasm-pick')) { pickZip(); return; }
            if (t.closest('#gh-wasm-url-go')) {
                var u = (refs().url && refs().url.value || '').trim();
                if (!u) { refs().url && refs().url.focus(); return; }
                if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
                playUrl(u, 'URL');
                return;
            }
            if (t.closest('#gh-wasm-reload')) { reload(); return; }
            if (t.closest('#gh-wasm-full')) { fullscreen(); return; }
            if (t.closest('#gh-wasm-stop')) { stop(); return; }
            if (t.closest('#gh-wasm-choose')) { setPlaying(false); return; }
        });

        if (e.zip) {
            e.zip.addEventListener('change', function () {
                var f = e.zip.files && e.zip.files[0];
                if (f) playFile(f, f.name);
                e.zip.value = '';
            });
        }

        /* 拖 zip 到面板上 */
        var panel = e.panel;
        if (panel) {
            ['dragenter', 'dragover'].forEach(function (n) {
                panel.addEventListener(n, function (ev) { ev.preventDefault(); panel.classList.add('is-drop'); });
            });
            ['dragleave', 'drop'].forEach(function (n) {
                panel.addEventListener(n, function (ev) { ev.preventDefault(); panel.classList.remove('is-drop'); });
            });
            panel.addEventListener('drop', function (ev) {
                var f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
                if (!f) return;
                if (!/\.zip$/i.test(f.name)) { try { GH.toast('ONLY .ZIP'); } catch (e2) {} return; }
                playFile(f, f.name);
            });
        }

        renderRecent();
        renderLast();
    }

    GH.Wasm = {
        boot: boot,
        preset: function (id) { var p = PRESETS[id]; if (p) playUrl(p.url, p.name, true); },
        open: function (url, name) { playUrl(url, name || 'URL'); },
        stop: stop,
        reload: reload,
        fullscreen: fullscreen,
        presets: PRESETS
    };
})();