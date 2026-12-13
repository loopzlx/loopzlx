/* js/app/cmdk.js —— ⌘K / Ctrl+K 全局命令面板
 *
 * 索引：data/cmdk.json（tools/build-cmdk.mjs 生成：26 个 wiki 章节 + 9 个工具 + 文章 + 页面）
 * 触发：⌘K / Ctrl+K，或点导航栏的搜索键；/ 键在非输入态也能开
 * 动作：wiki → 覆盖层跳到章节；tool → ToolsWarp.openTool；game → GameHub 覆盖层；其它 → 跳链接
 * 对外：window.LZXCmdK = { open, close, toggle }
 */
(function () {
    'use strict';
    if (window.LZXCmdK) return;

    var L = {
        en: {
            ph: 'Search tech, tools, posts…',
            empty: 'No match. Try "dash", "subpixel", "ascii".',
            tip: '↑↓ move · Enter open · Esc close',
            groups: { wiki: 'WIKI', tool: 'TOOL', post: 'POST', page: 'PAGE', game: 'GAME' },
            search: 'Search',
        },
        zh: {
            ph: '搜技巧、工具、文章…',
            empty: '没有匹配，试试「冲刺」「亚像素」「字符」',
            tip: '↑↓ 移动 · Enter 打开 · Esc 关闭',
            groups: { wiki: '百科', tool: '工具', post: '文章', page: '页面', game: '游戏' },
            search: '搜索',
        },
    };
    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
    function T(k) { return L[lang()][k]; }

    var items = null, loading = null;
    var box = null, input = null, list = null, tip = null, active = 0, hits = [];

    function load() {
        if (items) return Promise.resolve(items);
        if (loading) return loading;
        loading = fetch('data/cmdk.json', { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : { items: [] }; })
            .then(function (d) { items = (d.items || []).map(function (it) {
                it.hay = [it.t, it.tz, it.d, it.de, it.x].filter(Boolean).join(' ').toLowerCase();
                return it;
            }); return items; })
            .catch(function () { items = []; return items; });
        return loading;
    }

    /* 展示名：英文取 t / de，中文取 tz / d（没有就回落到英文字段） */
    function names(it) {
        var zh = lang() === 'zh';
        if (zh) return { title: it.tz || it.t, sub: (it.d && it.d !== it.tz) ? it.d : '' };
        return { title: it.t || it.tz, sub: it.de || it.d || '' };
    }

    function score(it, q) {
        var t = (it.t || '').toLowerCase(), s = 0;
        if (t === q) s = 100;
        else if (t.indexOf(q) === 0) s = 80;
        else if (t.indexOf(q) >= 0) s = 60;
        else if (it.hay.indexOf(q) >= 0) s = 30;
        else {
            // 多词：全都命中才算
            var ws = q.split(/\s+/).filter(Boolean);
            if (ws.length > 1 && ws.every(function (w) { return it.hay.indexOf(w) >= 0; })) s = 20;
        }
        return s;
    }

    function render(q) {
        q = String(q || '').trim().toLowerCase();
        var arr = items || [];
        hits = (q ? arr.map(function (it) { return { it: it, s: score(it, q) }; }).filter(function (x) { return x.s > 0; })
            .sort(function (a, b) { return b.s - a.s; }).slice(0, 9).map(function (x) { return x.it; })
            : arr.filter(function (it) { return it.k !== 'post'; }).slice(0, 8));
        active = 0;
        if (!hits.length) {
            list.innerHTML = '<div class="lzx-cmdk-empty">' + T('empty') + '</div>';
            return;
        }
        var g = T('groups');
        list.innerHTML = hits.map(function (it, i) {
            var n = names(it);
            return '<button type="button" class="lzx-cmdk-row' + (i === 0 ? ' on' : '') + '" data-i="' + i + '" role="option">' +
                '<i>' + (g[it.k] || it.k) + '</i>' +
                '<b>' + esc(n.title) + '</b>' +
                '<em>' + esc(n.sub) + '</em></button>';
        }).join('');
    }

    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

    function move(step) {
        if (!hits.length) return;
        active = (active + step + hits.length) % hits.length;
        list.querySelectorAll('.lzx-cmdk-row').forEach(function (el, i) { el.classList.toggle('on', i === active); });
        var on = list.querySelector('.lzx-cmdk-row.on');
        if (on) on.scrollIntoView({ block: 'nearest' });
    }

    function run(it) {
        if (!it) return;
        var a = it.a || {};
        close();
        setTimeout(function () {
            if (a.type === 'wiki') {
                if (window.LZXWiki) window.LZXWiki.open(a.v);
                else location.href = 'html/wiki/wiki.html' + (a.v ? '#' + a.v : '');
            } else if (a.type === 'tool') {
                if (window.ToolsWarp) window.ToolsWarp.openTool(a.v);
                else location.href = 'html/tools/' + (a.v === 'suite' ? 'toolkit' : a.v) + '.html';
            } else if (a.type === 'game') {
                var g = document.querySelector('[data-gamehub-open]');
                if (g) g.click(); else location.hash = '#gamehub';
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
            '<input class="lzx-cmdk-in" type="text" autocomplete="off" spellcheck="false" aria-label="Search">' +
            '<kbd>ESC</kbd></div>' +
            '<div class="lzx-cmdk-list" role="listbox"></div>' +
            '<div class="lzx-cmdk-tip"></div></div>';
        document.body.appendChild(box);
        input = box.querySelector('.lzx-cmdk-in');
        list = box.querySelector('.lzx-cmdk-list');
        tip = box.querySelector('.lzx-cmdk-tip');

        box.addEventListener('mousedown', function (e) { if (e.target === box) close(); });
        input.addEventListener('input', function () { render(input.value); });
        list.addEventListener('click', function (e) {
            var row = e.target.closest('.lzx-cmdk-row');
            if (row) run(hits[+row.dataset.i]);
        });
        box.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
            else if (e.key === 'Enter') { e.preventDefault(); run(hits[active]); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
        });
    }

    function relabel() {
        if (!box) return;
        input.setAttribute('placeholder', T('ph'));
        tip.textContent = T('tip');
        if (input.value.trim()) render(input.value);
        else render('');
    }

    function open(prefill) {
        if (!box) build();
        relabel();
        box.classList.add('open');
        document.body.classList.add('cmdk-open');
        input.value = prefill || '';
        load().then(function () { render(input.value); });
        setTimeout(function () { input.focus({ preventScroll: true }); }, 20);
    }
    function close() {
        if (!box) return;
        box.classList.remove('open');
        document.body.classList.remove('cmdk-open');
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

    /* 导航栏搜索键（桌面） */
    function mountButton() {
        var nav = document.querySelector('#main-nav .nav-links');
        if (!nav || document.getElementById('cmdk-btn')) return;
        var b = document.createElement('button');
        b.id = 'cmdk-btn';
        b.type = 'button';
        b.className = 'cmdk-btn';
        b.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i><kbd>⌘K</kbd>';
        b.addEventListener('click', function () { open(''); });
        nav.insertBefore(b, nav.querySelector('.lang-switch'));
        var mob = document.querySelector('#m-nav-list, .m-nav-list, .m-nav');
        if (mob) {
            var m = document.createElement('button');
            m.type = 'button';
            m.className = 'm-nav-link cmdk-m';
            m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> Search';
            m.addEventListener('click', function () { open(''); });
            mob.insertBefore(m, mob.firstChild);
        }
    }

    window.addEventListener('lzx-language-change', function () {
        if (box && box.classList.contains('open')) relabel();
        var m = document.querySelector('.cmdk-m');
        if (m) m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> ' + (lang() === 'zh' ? '搜索' : 'Search');
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButton);
    else mountButton();

    window.LZXCmdK = { open: open, close: close, toggle: toggle };
})();