/* js/loaders/tools.js —— Tools 工具箱覆盖层的开关与主题 / 语言同步
 *
 * 覆盖层 DOM 在 html/home/home.html（#tools-layer），样式 css/tool-shared.css 首次打开时才加载；
 * 三个工具是 html/tools/ 下的独立页面，放在 iframe 里，点进去才设置 src。
 * 与 iframe 的通信（协议沿用旧版，工具页无需改动）：
 *   父 → 子  {type:'lzx-vpn-site-palette', theme, vars}   站点主题与配色变量
 *            {type:'lzx-vpn-lang', lang}                    站点语言
 *            {type:'lzx-toolkit-stop-scan'}                 离开时让综合工具箱停掉网络扫描
 *   子 → 父  {type:'lzx-tools-request-lang', lang}         工具页里切语言 → 同步到站点
 * 对外：window.ToolsWarp = { open, close, openTool(name), isOpen }
 */
(function () {
    'use strict';
    var layer = document.getElementById('tools-layer');
    if (!layer) return;

    var THEMES = ['theme-cyber', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-paper'];
    var CSS_HREF = 'css/tool-shared.css?v=7.93.88';
    var home = document.getElementById('tools-home');
    var backBtn = document.getElementById('tools-back');
    var themeBtn = document.getElementById('tools-theme');
    var langBtn = document.getElementById('tools-lang');
    var langLabel = document.getElementById('tools-lang-label');
    var palette = document.getElementById('tools-palette');
    var views = {};
    layer.querySelectorAll('.tools-view').forEach(function (v) { views[v.dataset.view] = v; });
    var current = null;     // 当前打开的工具名，null = 在首页
    var opened = false;
    var cssReady = null;

    function loadCss() {
        if (cssReady) return cssReady;
        cssReady = new Promise(function (res) {
            var l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = CSS_HREF;
            l.onload = l.onerror = function () { res(); };
            document.head.appendChild(l);
        });
        return cssReady;
    }
    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
    function theme() {
        for (var i = 0; i < THEMES.length; i++) if (document.documentElement.classList.contains(THEMES[i])) return THEMES[i];
        return 'theme-cyber';
    }

    /* ── 向 iframe 同步主题 / 语言 ── */
    function frames() { return layer.querySelectorAll('iframe'); }
    function sync(frame) {
        if (!frame.contentWindow || frame.src === 'about:blank' || !frame.getAttribute('src')) return;
        var cs = getComputedStyle(document.documentElement);
        var get = function (n) { return cs.getPropertyValue(n).trim(); };
        var vars = { primary: get('--primary'), secondary: get('--secondary'), bg: get('--bg-base'), text: get('--text-main'),
                     muted: get('--text-muted'), glass: get('--glass-bg'), border: get('--glass-border'), grid: get('--grid-color') };
        frame.contentWindow.postMessage({ type: 'lzx-vpn-site-palette', theme: theme(), vars: vars }, '*');
        frame.contentWindow.postMessage({ type: 'lzx-vpn-lang', lang: lang() }, '*');
    }
    function syncAll() {
        var l = lang();
        layer.dataset.lang = l;
        if (langLabel) langLabel.textContent = l === 'zh' ? '中文' : 'EN';
        if (langBtn) { langBtn.title = l === 'zh' ? 'Switch to English' : '切换到中文'; langBtn.setAttribute('aria-label', langBtn.title); }
        var stored = ''; try { stored = localStorage.getItem('theme') || ''; } catch (e) {}
        var t = stored === 'auto' ? 'auto' : theme();
        layer.dataset.siteTheme = t;
        palette.querySelectorAll('[data-site-palette]').forEach(function (b) { b.classList.toggle('active', b.dataset.sitePalette === t); });
        frames().forEach(sync);
    }
    layer.querySelectorAll('iframe').forEach(function (f) { f.addEventListener('load', function () { sync(f); }); });

    /* ── 视图切换 ── */
    function stopScan() {
        var f = views.suite && views.suite.querySelector('iframe');
        if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'lzx-toolkit-stop-scan' }, '*');
    }
    function show(name) {
        current = name || null;
        home.hidden = !!current;
        backBtn.hidden = !current;
        Object.keys(views).forEach(function (k) { views[k].hidden = k !== current; });
        var ext = document.getElementById('tools-ext');
        if (current) {
            var f = views[current].querySelector('iframe');
            if (f.getAttribute('src') === 'about:blank') {
                f.src = f.dataset.src;
                f.addEventListener('load', function once() {
                    f.removeEventListener('load', once);
                    try { f.focus(); if (f.contentWindow) f.contentWindow.focus(); } catch (e) {}
                });
            } else {
                requestAnimationFrame(function () { try { f.focus(); if (f.contentWindow) f.contentWindow.focus(); } catch (e) {} });
            }
            /* 顶栏「新标签页」：只在某个工具打开时出现，指向该工具自己的独立页面 */
            if (ext && f.dataset.src) { ext.href = f.dataset.src; ext.hidden = false; }
        } else {
            stopScan();
            if (ext) { ext.hidden = true; ext.removeAttribute('href'); }
        }
        closePalette();
        syncAll();
    }
    function closePalette() { palette.hidden = true; themeBtn.setAttribute('aria-expanded', 'false'); }
    function togglePalette() {
        palette.hidden = !palette.hidden;
        themeBtn.setAttribute('aria-expanded', String(!palette.hidden));
    }

    function open(tool) {
        loadCss().then(function () {
            opened = true;
            layer.classList.add('is-open');
            layer.setAttribute('aria-hidden', 'false');
            document.body.classList.add('tools-open');
            show(tool && views[tool] ? tool : null);
            layer.focus({ preventScroll: true });
        });
    }
    function close() {
        stopScan();
        opened = false;
        closePalette();
        layer.classList.remove('is-open');
        layer.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('tools-open');
    }

    /* 站点语言的唯一入口是导航栏那对 .lang-btn，这里直接触发它们，行为与手动点一致 */
    function setLang(l) {
        var btn = document.querySelector('.lang-btn[data-lang="' + l + '"]');
        if (btn) { btn.click(); return; }
        try { localStorage.setItem('lzx.lang', l); } catch (e) {}
        syncAll();
    }

    function setTheme(t) {
        if (t === 'auto') {
            if (window.CyberTheme && window.CyberTheme.set) window.CyberTheme.set('auto');
            else { try { localStorage.setItem('theme', 'auto'); } catch (e) {} }
            syncAll();
            return;
        }
        if (THEMES.indexOf(t) < 0) return;
        if (window.CyberTheme && window.CyberTheme.set) window.CyberTheme.set(t);
        else {
            document.documentElement.classList.remove.apply(document.documentElement.classList, THEMES);
            document.documentElement.classList.add(t);
            try { localStorage.setItem('theme', t); } catch (e) {}
        }
        syncAll();
    }

    /* ── 事件 ── */
    document.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('[data-tools-open]')) {
            e.preventDefault();
            var mm = document.getElementById('mobile-menu');
            if (mm && !mm.classList.contains('hidden')) mm.classList.add('hidden');
            open();
            return;
        }
        if (!opened) return;
        var card = t.closest('.tools-card');
        if (card) return show(card.dataset.tool);
        if (t.closest('#tools-back')) return show(null);
        if (t.closest('#tools-close')) return close();
        if (t.closest('#tools-theme')) return togglePalette();
        if (t.closest('#tools-lang')) return setLang(lang() === 'zh' ? 'en' : 'zh');
        var pal = t.closest('[data-site-palette]');
        if (pal) { setTheme(pal.dataset.sitePalette); return closePalette(); }
        if (!palette.hidden && !t.closest('.tools-palette-wrap')) closePalette();
    });
    document.addEventListener('keydown', function (e) {
        if (!opened || e.key !== 'Escape') return;
        if (!palette.hidden) closePalette();
        else if (current) show(null);
        else close();
    });
    new MutationObserver(function () { if (opened) syncAll(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('storage', function (e) { if (e.key === 'lzx.lang' && opened) syncAll(); });
    window.addEventListener('lzx-language-change', function () { if (opened) syncAll(); });
    window.addEventListener('message', function (e) {
        var d = e.data;
        if (!d || d.type !== 'lzx-tools-request-lang') return;
        var fromTool = false;
        frames().forEach(function (f) { if (e.source === f.contentWindow) fromTool = true; });
        if (!fromTool) return;
        var l = d.lang === 'zh' ? 'zh' : 'en';
        var btn = document.querySelector('.lang-btn[data-lang="' + l + '"]');
        if (btn) btn.click();
        else { try { localStorage.setItem('lzx.lang', l); } catch (err) {} syncAll(); }
    });

    window.ToolsWarp = { open: open, close: close, openTool: function (n) { open(n); }, isOpen: function () { return opened; } };
})();
