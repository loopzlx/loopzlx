/* js/app/ui/cmdk.js —— ⌘K / Ctrl+K 全局命令面板
 *
 * 两种模式：
 *   搜索：默认，索引 data/cmdk.json（26 个 wiki 章节 + 9 个工具 + 文章 + 页面）
 *   命令：输入 / 开头，如 /theme ocean、/lang zh、/wiki dash、/cache clear
 * 触发：⌘K / Ctrl+K、非输入态按 /、导航栏搜索键、手机菜单首项
 * 动作：wiki → 覆盖层跳章节；tool → ToolsWarp.openTool；game/blog → 现有覆盖层；其它 → 跳链接
 * 对外：window.LZXCmdK = { open, close, toggle }
 */
(function () {
    'use strict';
    if (window.LZXCmdK) return;

    var L = {
        en: {
            ph: 'Search tech, tools, posts…  or type / for commands',
            empty: 'No match. Try "dash", "subpixel", "ascii" — or / for commands.',
            tip: '↑↓ move · Enter open · Esc close · / commands',
            recent: 'RECENT',
            groups: { wiki: 'WIKI', tool: 'TOOL', post: 'POST', project: 'CASE', photo: 'PHOTO', page: 'PAGE', game: 'GAME', cmd: 'CMD' },
        },
        zh: {
            ph: '搜技巧、工具、文章…  输入 / 用命令',
            empty: '没有匹配，试试「冲刺」「亚像素」——或者输入 / 看命令',
            tip: '↑↓ 移动 · Enter 执行 · Esc 关闭 · / 命令',
            recent: '最近',
            groups: { wiki: '百科', tool: '工具', post: '文章', project: '作品', photo: '影像', page: '页面', game: '游戏', cmd: '命令' },
        },
    };
    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
    function T(k) { return L[lang()][k]; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

    /* ---------- 命令 ---------- */
    var THEMES = { cyber: 'theme-cyber', sweet: 'theme-sweet-pink', sunset: 'theme-sunset', ocean: 'theme-ocean', swiss: 'theme-paper', paper: 'theme-paper', brutal: 'theme-brutal' };
    function setTheme(name) {
        var key = String(name || '').replace(/^theme-/, '').toLowerCase();
        if (key === 'sweet-pink') key = 'sweet';
        var cls = THEMES[key];
        if (!cls) return false;
        if (window.CyberTheme && window.CyberTheme.set) window.CyberTheme.set(cls);
        else {
            var el = document.documentElement;
            el.className = el.className.replace(/theme-[a-z-]+/g, '').trim() + ' ' + cls;
            try { localStorage.setItem('theme', cls); } catch (e) { }
        }
        return true;
    }
    function setLang(l) {
        l = l === 'zh' ? 'zh' : 'en';
        var b = document.querySelector(l === 'zh' ? '#btn-zh' : '#btn-en');
        try { localStorage.setItem('lzx.lang', l); } catch (e) { }
        if (b) { b.click(); return true; }
        location.reload();
        return true;
    }
    var COMMANDS = [
        {
            id: 'theme', arg: '<cyber|sweet|sunset|ocean|swiss|brutal>',
            en: 'Switch theme', zh: '切换主题',
            hintEn: 'cyber · sweet · sunset · ocean · swiss · brutal', hintZh: 'cyber · sweet · sunset · ocean · swiss · brutal',
            run: function (a) { return setTheme(a) ? 'theme → ' + a : 'unknown theme: ' + a; },
        },
        {
            id: 'open', arg: '<target>',
            en: 'Open a view', zh: '打开一个视图',
            hintEn: '/open photos · /open tools · /open gamehub', hintZh: '/open photos · /open tools · /open gamehub',
            run: function (a) {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/open ' + (a || ''));
                return 'console ← /open ' + (a || '');
            },
        },
        {
            id: 'play', arg: '<song>',
            en: 'Play a track', zh: '播放歌单里的歌',
            hintEn: '/play love', hintZh: '/play love',
            run: function (a) {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/play ' + (a || ''));
                return 'console ← /play ' + (a || '');
            },
        },
        {
            id: 'lang', arg: '<en|zh>',
            en: 'Switch language', zh: '切换语言', hintEn: 'en · zh', hintZh: 'en · zh',
            run: function (a) { return setLang(a) ? 'lang → ' + (a === 'zh' ? 'zh' : 'en') : 'unknown'; },
        },
        {
            id: 'wiki', arg: '<keyword>', scope: 'wiki',
            en: 'Search the Celeste wiki', zh: '只搜蔚蓝百科', hintEn: '/wiki dash', hintZh: '/wiki 冲刺',
            run: function () { return null; },
        },
        {
            id: 'tool', arg: '<keyword>', scope: 'tool',
            en: 'Search tools', zh: '只搜工具', hintEn: '/tool ascii', hintZh: '/tool 字符',
            run: function () { return null; },
        },
        {
            id: 'help', arg: '',
            en: 'List terminal commands', zh: '列终端命令',
            hintEn: 'prints in the console', hintZh: '输出到控制台',
            run: function () {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/help');
                return 'console ← /help';
            },
        },
        {
            id: 'console', arg: '<command>',
            en: 'Run a terminal command', zh: '执行终端命令',
            hintEn: '/console matrix', hintZh: '/console /matrix',
            run: function (a) {
                if (!a) return 'need a command';
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun(a.charAt(0) === '/' ? a : '/' + a);
                return 'console ← ' + a;
            },
        },
        {
            id: 'cache', arg: 'clear',
            en: 'Clear offline cache', zh: '清空离线缓存', hintEn: 'reload afterwards', hintZh: '清完刷新一次',
            run: function () {
                if (!window.caches) return 'no cache api';
                caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); });
                return 'cache cleared';
            },
        },
        {
            id: 'reload', arg: '',
            en: 'Reload the page', zh: '刷新页面', hintEn: '', hintZh: '',
            run: function () { setTimeout(function () { location.reload(); }, 300); return 'reloading…'; },
        },
    ];

    /* ---------- 数据 ---------- */
    var items = null, loading = null, box = null, input = null, list = null, tip = null, active = 0, hits = [];
    var RECENT_KEY = 'lzx.cmdk.recent';

    function load() {
        if (items) return Promise.resolve(items);
        if (loading) return loading;
        loading = fetch('data/cmdk.json', { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : { items: [] }; })
            .then(function (d) {
                items = (d.items || []).map(function (it) {
                    it.hay = [it.t, it.tz, it.d, it.de, it.x].filter(Boolean).join(' ').toLowerCase();
                    it.py = (it.py || '').toLowerCase();
                    it.pyf = (it.pyf || '').toLowerCase();
                    return it;
                });
                return items;
            })
            .catch(function () { items = []; return items; });
        return loading;
    }

    function recent() {
        try {
            var r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
            return Array.isArray(r) ? r.slice(0, 5) : [];
        } catch (e) { return []; }
    }
    function remember(it) {
        try {
            var key = it.t + '|' + JSON.stringify(it.a || {});
            var arr = recent().filter(function (r) { return (r.t + '|' + JSON.stringify(r.a || {})) !== key; });
            arr.unshift({ t: it.t, tz: it.tz, d: it.d, de: it.de, k: it.k, a: it.a });
            localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 5)));
        } catch (e) { }
    }

    function names(it) {
        if (lang() === 'zh') return { title: it.tz || it.t, sub: (it.d && it.d !== it.tz) ? it.d : '' };
        return { title: it.t || it.tz, sub: it.de || it.d || '' };
    }

    function score(it, q) {
        var t = (it.t || '').toLowerCase(), z = (it.tz || '').toLowerCase(), s = 0;
        if (t === q || z === q) s = 100;
        else if (t.indexOf(q) === 0 || z.indexOf(q) === 0) s = 80;
        else if ((it.py && it.py.indexOf(q) === 0) || (it.pyf && it.pyf.indexOf(q) === 0)) s = 70;
        else if (it.py && it.py.indexOf(q) > 0) s = 40;
        else if (t.indexOf(q) >= 0 || z.indexOf(q) >= 0) s = 60;
        else if (it.hay.indexOf(q) >= 0) s = 30;
        else {
            var ws = q.split(/\s+/).filter(Boolean);
            if (ws.length > 1 && ws.every(function (w) { return it.hay.indexOf(w) >= 0; })) s = 20;
        }
        return s;
    }

    /* ---------- 渲染 ----------
     * 行节点建一次、之后只改文字：每敲一个字都重建 innerHTML 会触发一轮
     * 全文档样式重算 + 重排（手机上一百多毫秒），这是搜索卡的主因。 */
    var rows = [], emptyEl = null;

    function ensureRows(n) {
        while (rows.length < n) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'lzx-cmdk-row';
            b.setAttribute('role', 'option');
            var lab = document.createElement('i');
            var ttl = document.createElement('b');
            var sub = document.createElement('em');
            b.appendChild(lab); b.appendChild(ttl); b.appendChild(sub);
            b.hidden = true;
            list.appendChild(b);
            rows.push(b);
        }
    }

    function paintRow(i, label, title, sub, on) {
        var r = rows[i];
        r.dataset.i = i;
        r.children[0].textContent = label;
        r.children[1].textContent = title;
        r.children[2].textContent = sub;
        r.classList.toggle('on', !!on);
        r.hidden = false;
    }

    function showEmpty(msg) {
        if (!emptyEl) {
            emptyEl = document.createElement('div');
            emptyEl.className = 'lzx-cmdk-empty';
            list.appendChild(emptyEl);
        }
        emptyEl.textContent = msg;
        emptyEl.hidden = false;
        for (var i = 0; i < rows.length; i++) { rows[i].hidden = true; rows[i].classList.remove('on'); }
    }

    function hideEmpty() { if (emptyEl) emptyEl.hidden = true; }

    /* 多出来的旧行必须收掉，否则上一次的高亮和条目会留在列表里 */
    function trimRows(n) {
        for (var i = n; i < rows.length; i++) { rows[i].hidden = true; rows[i].classList.remove('on'); }
    }

    function render(raw) {
        var v = String(raw == null ? (input ? input.value : '') : raw);
        if (v.charAt(0) === '/') { renderCommand(v.slice(1).trim()); return; }
        renderSearch(v, '');
    }

    function renderCommand(body) {
        var sp = body.indexOf(' ');
        var name = (sp < 0 ? body : body.slice(0, sp)).toLowerCase();
        var arg = sp < 0 ? '' : body.slice(sp + 1).trim();
        var g = T('groups');

        /* /wiki xxx、/tool xxx 转成限定范围搜索 */
        for (var i = 0; i < COMMANDS.length; i++) {
            if (COMMANDS[i].scope && COMMANDS[i].id === name) { renderSearch(arg, COMMANDS[i].scope); return; }
        }

        var cmds = COMMANDS.filter(function (c) { return !name || c.id.indexOf(name) === 0; });
        hits = cmds.map(function (c) { return { cmd: c, arg: arg }; });
        active = 0;
        if (!hits.length) { showEmpty(T('empty')); return; }
        hideEmpty();
        ensureRows(hits.length);
        var zh = lang() === 'zh';
        for (var j = 0; j < hits.length; j++) {
            var c = hits[j].cmd;
            var title = '/' + c.id + (c.arg ? ' ' + c.arg : '');
            var sub = zh ? c.zh + (c.hintZh ? ' · ' + c.hintZh : '') : c.en + (c.hintEn ? ' · ' + c.hintEn : '');
            paintRow(j, g.cmd, title, sub, j === 0);
        }
        trimRows(hits.length);
    }

    function scoreCmd(c, q) {
        var id = String(c.id || '').toLowerCase();
        if (id === q) return 95;
        if (id.indexOf(q) === 0) return 78;
        var hay = [c.id, c.en, c.zh, c.hintEn, c.hintZh].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0 ? 34 : 0;
    }

    function renderSearch(q, scope) {
        q = String(q || '').trim().toLowerCase();
        var pool = (items || []).filter(function (it) { return !scope || it.k === scope; });
        if (q) {
            var ih = pool.map(function (it) { return { it: it, s: score(it, q) }; })
                .filter(function (x) { return x.s > 0; });
            /* 搜「主题 / play / open / save」也把终端命令带出来，直接回车执行 */
            var kh = [];
            if (!scope) {
                COMMANDS.forEach(function (c) {
                    var s = scoreCmd(c, q);
                    if (s) kh.push({ cmd: c, arg: '', s: s });
                });
            }
            hits = kh.concat(ih)
                .sort(function (a, b) { return b.s - a.s; })
                .slice(0, 9)
                .map(function (x) { return x.cmd ? { cmd: x.cmd, arg: '' } : { it: x.it }; });
        } else if (scope) {
            hits = pool.slice(0, 9).map(function (it) { return { it: it }; });
        } else {
            var rec = recent().map(function (it) { return { it: it, recent: true }; });
            var rest = pool.filter(function (it) { return it.k !== 'post'; }).slice(0, 8);
            var seen = {};
            hits = rec.concat(rest.map(function (it) { return { it: it }; }))
                .filter(function (h) {
                    var k = h.it.t + '|' + JSON.stringify(h.it.a || {});
                    if (seen[k]) return false;
                    seen[k] = 1; return true;
                }).slice(0, 9);
        }
        active = 0;
        var g = T('groups');
        if (!hits.length) { showEmpty(T('empty')); return; }
        hideEmpty();
        ensureRows(hits.length);
        var zh = lang() === 'zh';
        for (var i = 0; i < hits.length; i++) {
            if (hits[i].cmd) {
                var c = hits[i].cmd;
                var sub = zh ? c.zh + (c.hintZh ? ' · ' + c.hintZh : '') : c.en + (c.hintEn ? ' · ' + c.hintEn : '');
                paintRow(i, g.cmd, '/' + c.id + (c.arg ? ' ' + c.arg : ''), sub, i === 0);
            } else {
                var n = names(hits[i].it);
                paintRow(i, hits[i].recent ? T('recent') : (g[hits[i].it.k] || hits[i].it.k), n.title, n.sub, i === 0);
            }
        }
        trimRows(hits.length);
    }

    function move(step) {
        if (!hits.length) return;
        active = (active + step + hits.length) % hits.length;
        for (var i = 0; i < hits.length; i++) rows[i].classList.toggle('on', i === active);
        var on = rows[active];
        if (on) on.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- 执行 ---------- */
    function runHit(h) {
        if (!h) return;
        if (h.cmd) {
            var msg = h.cmd.run(h.arg || '');
            close();
            if (msg && window.console) console.info('[cmdk] ' + msg);
            return;
        }
        runItem(h.it);
    }

    function runItem(it) {
        if (!it) return;
        var a = it.a || {};
        if (it.k !== 'post') remember(it);
        close();
        setTimeout(function () {
            if (a.type === 'wiki') {
                if (window.LZXWiki) window.LZXWiki.open(a.v);
                else location.href = 'html/wiki/wiki.html' + (a.v ? '#' + a.v : '');
            } else if (a.type === 'tool') {
                if (window.ToolsWarp) window.ToolsWarp.openTool(a.v);
                else location.href = 'html/tools/' + (a.v === 'suite' ? 'toolkit' : a.v) + '.html';
            } else if (a.type === 'game') {
                var gm = document.querySelector('[data-gamehub-open]');
                if (gm) gm.click(); else location.hash = '#gamehub';
            } else if (a.type === 'photo' || a.type === 'photos') {
                if (window.PhotosWarp) {
                    if (a.type === 'photo' && a.v && window.PhotosWarp.openAt) window.PhotosWarp.openAt(a.v);
                    else window.PhotosWarp.open();
                } else location.href = 'html/photos/index.html';
            } else if (a.v === 'html/glyph/index.html' || a.v === 'html/about/about.html') {
                /* 这两个页面已经改成站内覆盖层：能点入口就点，点不到才退回整页跳转 */
                var trig = a.v.indexOf('glyph') > -1 ? document.querySelector('[data-glyph-open]') : document.querySelector('[data-about-open]');
                if (trig) trig.click(); else location.href = a.v;
            } else if (a.type === 'blog') {
                var b = document.querySelector('[data-blog-open]');
                if (b) b.click(); else location.href = 'blog/index.html';
            } else {
                location.href = a.v || '/';
            }
        }, 0);
    }

    function build() {
        box = document.createElement('div');
        box.className = 'lzx-cmdk';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Site search');
        box.innerHTML =
            '<div class="lzx-cmdk-panel">' +
            '<div class="lzx-cmdk-top"><i class="fas fa-magnifying-glass" aria-hidden="true"></i>' +
            '<input class="lzx-cmdk-in" type="text" autocomplete="off" spellcheck="false" aria-label="Search or command">' +
            '<kbd>ESC</kbd>' +
            '<button type="button" class="lzx-cmdk-x" aria-label="Close search"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>' +
            '<div class="lzx-cmdk-list" role="listbox"></div>' +
            '<div class="lzx-cmdk-tip"></div></div>';
        document.body.appendChild(box);
        input = box.querySelector('.lzx-cmdk-in');
        list = box.querySelector('.lzx-cmdk-list');
        tip = box.querySelector('.lzx-cmdk-tip');

        box.addEventListener('mousedown', function (e) { if (e.target === box) close(); });
        /* 触屏下末端是 click 而不是 mousedown：空白处轻点同样可以关闭 */
        box.addEventListener('click', function (e) { if (e.target === box) close(); });
        var xBtn = box.querySelector('.lzx-cmdk-x');
        if (xBtn) xBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); close(); });
        /* 手机全屏时：在面板顶栏向下滑一下也能关，避免找不到退出方式 */
        var topBar = box.querySelector('.lzx-cmdk-top'), touchY = -1;
        if (topBar) {
            topBar.addEventListener('touchstart', function (e) { touchY = e.touches && e.touches[0] ? e.touches[0].clientY : -1; }, { passive: true });
            topBar.addEventListener('touchend', function (e) {
                var y = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : touchY;
                if (touchY >= 0 && y - touchY > 48) close();
                touchY = -1;
            }, { passive: true });
        }
        /* 输入合并到下一帧：连续快打时不会每个字都排一次版 */
        var queued = 0;
        input.addEventListener('input', function () {
            if (queued) return;
            queued = requestAnimationFrame(function () { queued = 0; render(); });
        });
        list.addEventListener('click', function (e) {
            var row = e.target.closest('.lzx-cmdk-row');
            if (row) runHit(hits[+row.dataset.i]);
        });
        box.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
            else if (e.key === 'Enter') { e.preventDefault(); runHit(hits[active]); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
        });
    }

    function relabel() {
        if (!box) return;
        input.setAttribute('placeholder', T('ph'));
        tip.textContent = T('tip');
        render();
    }

    function open(prefill) {
        /* 从手机抽屉点进来时，抽屉必须收掉：两个固定层叠着会一起掉帧 */
        if (window.LZXNav && window.LZXNav.closeMenu) window.LZXNav.closeMenu(true);
        if (!box) build();
        box.classList.add('open');
        document.body.classList.add('cmdk-open');
        window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: true, by: 'cmdk' } }));
        input.value = prefill || '';
        relabel();
        /* 数据没到就等，到了再补一次；已经有数据就别重排第二遍 */
        if (!items) load().then(function () { if (box.classList.contains('open')) render(); });
        setTimeout(function () {
            input.focus({ preventScroll: true });
            try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { }
        }, 20);
    }
    function close() {
        if (!box || !box.classList.contains('open')) return;
        box.classList.remove('open');
        document.body.classList.remove('cmdk-open');
        window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: false, by: 'cmdk' } }));
        if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur();
    }
    function toggle() { box && box.classList.contains('open') ? close() : open(); }

    /* ---------- 快捷键 ---------- */
    window.addEventListener('keydown', function (e) {
        var k = (e.key || '').toLowerCase();
        if ((e.metaKey || e.ctrlKey) && k === 'k') { e.preventDefault(); toggle(); return; }
        if (k === 'escape' && box && box.classList.contains('open')) { e.preventDefault(); close(); return; }
        if (k === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
            var t = e.target;
            var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
            if (!typing) { e.preventDefault(); open(''); }
        }
    });

    /* 导航栏入口（桌面 + 手机菜单） */
    function mountButton() {
        var nav = document.querySelector('#main-nav .nav-links');
        if (nav && !document.getElementById('cmdk-btn')) {
            var b = document.createElement('button');
            b.id = 'cmdk-btn';
            b.type = 'button';
            b.className = 'cmdk-btn';
            b.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i><kbd>⌘K</kbd>';
            b.addEventListener('click', function () { open(''); });
            nav.insertBefore(b, nav.querySelector('.lang-switch'));
        }
        var mob = document.querySelector('#m-nav-list, .m-nav-list, .m-nav');
        if (mob && !mob.querySelector('.cmdk-m')) {
            var m = document.createElement('button');
            m.type = 'button';
            m.className = 'm-nav-link cmdk-m';
            m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> ' + (lang() === 'zh' ? '搜索' : 'Search');
            m.addEventListener('click', function () { open(''); });
            mob.insertBefore(m, mob.firstChild);
        }
    }

    window.addEventListener('lzx-language-change', function () {
        if (box && box.classList.contains('open')) relabel();
        var m = document.querySelector('.cmdk-m');
        if (m) m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> ' + (lang() === 'zh' ? '搜索' : 'Search');
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mountButton(); warm(); });
    else { mountButton(); warm(); }

    /* 空闲时先把索引取回来，点搜索时第一帧就有结果，不用等请求 */
    function warm() {
        function go() { load(); if (!box) build(); }
        if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 });
        else setTimeout(go, 1200);
    }

    window.LZXCmdK = { open: open, close: close, toggle: toggle };
})();