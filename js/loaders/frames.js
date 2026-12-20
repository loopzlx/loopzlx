/* js/loaders/frames.js —— 字符引擎 / About / 照片墙 三个站内覆盖层（同源 iframe，不跳转）
 *
 * 与 Blog 覆盖层同一套外壳（#xxx-layer.lzx-layer + 右下角 ✕ / ESC 关闭），
 * 区别是这两个子页要跟站点同步主题与语言：
 *   父 → 子  {type:'lzx-vpn-site-palette', theme, vars}   （glyph 直接套用 CSS 变量）
 *            {type:'lzx-vpn-lang', lang}                  （glyph 就地切中英文）
 *            {type:'lzx-embed', embedded:true}            （子页隐藏自带的返回 / 头栏）
 *   子 → 父  {type:'lzx-overlay-close'}                   （子页里的关闭按钮）
 * About 页自带的 i18n 只在载入时读一次，所以语言 / 主题变化时重载 iframe（4.7K，无感）。
 *
 * 对外：window.GlyphWarp | window.AboutWarp | window.PhotosWarp = { open, close, toggle, isOpen }
 */
(function () {
    'use strict';

    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }

    function vars() {
        var cs = getComputedStyle(document.documentElement);
        var g = function (n) { return cs.getPropertyValue(n).trim(); };
        return {
            primary: g('--primary'), secondary: g('--secondary'), bg: g('--bg-base'), text: g('--text-main'),
            muted: g('--text-muted'), glass: g('--glass-bg'), border: g('--glass-border'), grid: g('--grid-color')
        };
    }

    function theme() {
        var T = ['theme-cyber', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-paper'];
        for (var i = 0; i < T.length; i++) if (document.documentElement.classList.contains(T[i])) return T[i];
        return 'theme-cyber';
    }

    /* ---------- 一个覆盖层的通用壳 ---------- */
    function makeLayer(opt) {
        var layer = document.getElementById(opt.layerId);
        var slot = document.getElementById(opt.slotId);
        if (!layer || !slot) return null;

        var frame = null;
        var isOpen = false;
        var lastFocus = null;

        function src() {
            return opt.src + '?embed=1&lang=' + lang() + (opt.themeQuery ? '&theme=' + theme() : '');
        }

        function ensure() {
            if (frame) {
                if (opt.reloadOnChange && frame.getAttribute('data-src') !== src()) {
                    frame.setAttribute('data-src', src());
                    frame.removeAttribute('data-loaded');
                    frame.src = src();
                }
                return frame;
            }
            frame = document.createElement('iframe');
            frame.title = opt.title;
            frame.setAttribute('allow', 'clipboard-write; fullscreen; autoplay; camera; microphone');
            frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:var(--bg-base,#0a0a0b)';
            frame.addEventListener('load', function () {
                frame.setAttribute('data-loaded', '1');
                sync();
            });
            frame.setAttribute('data-src', src());
            frame.src = src();
            slot.appendChild(frame);
            return frame;
        }

        function sync() {
            if (!frame || !frame.contentWindow) return;
            if (opt.reloadOnChange) {
                if (frame.getAttribute('data-src') !== src()) {
                    frame.setAttribute('data-src', src());
                    frame.removeAttribute('data-loaded');
                    frame.src = src();
                }
                return;
            }
            if (frame.getAttribute('data-loaded') !== '1') return;
            try {
                frame.contentWindow.postMessage({ type: 'lzx-vpn-lang', lang: lang() }, '*');
                /* 字符引擎是深色画布工具，不套站点配色（浅色主题下字幕会看不清），只同步语言 */
                if (opt.palette) frame.contentWindow.postMessage({ type: 'lzx-vpn-site-palette', theme: theme(), vars: vars() }, '*');
                frame.contentWindow.postMessage({ type: 'lzx-embed', embedded: true }, '*');
            } catch (e) {}
        }

        function open() {
            if (isOpen) { sync(); return; }
            lastFocus = document.activeElement;
            ensure();
            isOpen = true;
            layer.classList.add('is-open');
            layer.setAttribute('aria-hidden', 'false');
            document.body.classList.add(opt.bodyClass);
            if (window.LZXNav && window.LZXNav.closeMenu) window.LZXNav.closeMenu(true);
            var cmd = document.getElementById('danmaku-input');
            if (cmd) cmd.blur();
            try { layer.focus({ preventScroll: true }); } catch (e) {}
            window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: true, by: opt.key } }));
            if (window.addLog) window.addLog('System: ' + opt.key + ' mounted (in-page)');
        }

        function close() {
            if (!isOpen) return;
            isOpen = false;
            layer.classList.remove('is-open');
            layer.setAttribute('aria-hidden', 'true');
            document.body.classList.remove(opt.bodyClass);
            window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: false, by: opt.key } }));
            if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
            if (window.addLog) window.addLog('System: ' + opt.key + ' unmounted');
        }

        function toggle() { isOpen ? close() : open(); }

        document.addEventListener('click', function (e) {
            var hit = e.target.closest && e.target.closest('[data-' + opt.key + '-open]');
            if (!hit) return;
            e.preventDefault();
            open();
        });
        document.addEventListener('click', function (e) {
            var hit = e.target.closest && e.target.closest('[data-' + opt.key + '-close]');
            if (!hit) return;
            e.preventDefault();
            close();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape' || !isOpen) return;
            var tg = (e.target.tagName || '').toLowerCase();
            if (tg === 'input' || tg === 'textarea' || e.target.isContentEditable) return;
            close();
        });
        window.addEventListener('message', function (e) {
            if (e.origin !== location.origin) return;
            if (e.data && e.data.type === 'lzx-overlay-close') close();
        });
        window.addEventListener('lzx-language-change', function () { if (isOpen) sync(); });
        new MutationObserver(function () { if (isOpen) sync(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

        return { open: open, close: close, toggle: toggle, isOpen: function () { return isOpen; } };
    }

    window.GlyphWarp = makeLayer({
        key: 'glyph', layerId: 'glyph-layer', slotId: 'glyph-slot', bodyClass: 'glyph-open',
        src: 'html/glyph/index.html', title: 'Glyph Engine · 字符引擎', reloadOnChange: false, palette: false
    });
    window.AboutWarp = makeLayer({
        key: 'about', layerId: 'about-layer', slotId: 'about-slot', bodyClass: 'about-open',
        src: 'html/about/about.html', title: 'About · LOOPZLX', reloadOnChange: true
    });
    /* 照片墙：不给它传主题/语言（照片页是固定深色皮肤，自己的 HUD 只认 embed=1） */
    window.PhotosWarp = makeLayer({
        key: 'photos', layerId: 'photos-layer', slotId: 'photos-slot', bodyClass: 'photos-open',
        src: 'html/photos/index.html', title: 'Photographs · LOOPZLX', reloadOnChange: false, palette: false
    });
    /* openAt(n)：打开照片墙并直接弹第 n 张（1 起始）的大图，给 ⌘K 搜索用 */
    (function () {
        var pw = window.PhotosWarp;
        if (!pw) return;
        var pending = 0;
        function frame() { return document.querySelector('#photos-slot iframe'); }
        function send(index) {
            var f = frame();
            if (!f || f.getAttribute('data-loaded') !== '1') return false;
            try { f.contentWindow.postMessage({ type: 'lzx-photo-open', index: index }, location.origin); return true; }
            catch (e) { return false; }
        }
        function flush() {
            if (!pending) return;
            if (send(pending)) pending = 0;
        }
        pw.openAt = function (index) {
            pending = parseInt(index, 10) || 0;
            pw.open();
            var f = frame();
            if (!f) return;
            if (f.getAttribute('data-loaded') === '1') setTimeout(flush, 80);
            else f.addEventListener('load', function () { setTimeout(flush, 140); }, { once: true });
        };
    })();

    /* 主页影像墙 / 「看全部照片」等 <a href="html/photos/index.html"> 一律在当前页开覆盖层；
       Ctrl / ⌘ / Shift 点击或中键仍按浏览器默认开新标签页（覆盖层里也有「新标签页」按钮） */
    document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[href="html/photos/index.html"]');
        if (!a || a.closest('#photos-layer') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
        if (!window.PhotosWarp) return;
        e.preventDefault();
        window.PhotosWarp.open();
    });
})();
