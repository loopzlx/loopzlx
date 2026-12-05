/* js/loaders/blog.js —— Blog 覆盖层（不跳转页面，用同源 iframe 内嵌 blog/index.html）
   触发：终端 `/blog` 指令 / 任意带 data-blog-open 的入口。 */
(function () {
    'use strict';

    var SRC = 'blog/index.html';
    var isOpen = false;
    var iframe = null;

    function $(s) { return document.querySelector(s); }

    function ensureFrame() {
        var slot = $('#blog-slot');
        if (!slot) return null;
        if (!iframe) {
            iframe = document.createElement('iframe');
            iframe.title = 'LOOPZLX Blog';
            iframe.setAttribute('allow', 'clipboard-write');
            iframe.style.cssText = 'width:100%;height:100%;border:0;display:block;background:var(--bg-base,#050208)';
            iframe.src = 'about:blank';
            slot.appendChild(iframe);
        }
        return iframe;
    }

    function open(hash) {
        var layer = $('#blog-layer');
        var f = ensureFrame();
        if (!layer || !f) return;
        /* 带 hash 时直接定位到某篇文章（从站内搜索点进来） */
        if (hash) {
            f.src = SRC + '#' + String(hash).replace(/^#/, '');
            f.setAttribute('data-src-set', '1');
        } else if (!f.src || f.src === 'about:blank' || f.getAttribute('data-src-set') !== '1') {
            f.src = SRC;
            f.setAttribute('data-src-set', '1');
        }
        if (isOpen && hash) { layer.classList.add('is-open'); return; }
        if (isOpen) return;
        isOpen = true;
        layer.classList.add('is-open');
        layer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('blog-open');
        document.body.style.overflow = 'hidden';
        var cmd = document.getElementById('danmaku-input');
        if (cmd) cmd.blur();
        if (window.addLog) window.addLog('System: blog mounted (in-page)');
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        var layer = $('#blog-layer');
        if (layer) {
            layer.classList.remove('is-open');
            layer.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('blog-open');
        document.body.style.overflow = '';
        if (window.addLog) window.addLog('System: blog unmounted');
    }

    function toggle() { isOpen ? close() : open(); }

    document.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-blog-open]');
        if (!el) return;
        e.preventDefault();
        open();
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen) {
            var tg = (e.target.tagName || '').toLowerCase();
            if (tg !== 'input' && tg !== 'textarea') close();
        }
    });

    document.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-blog-close]');
        if (!el) return;
        e.preventDefault();
        close();
    });

    /* 博客里的「返回」按钮 → 关闭覆盖层 */
    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin) return;
        if (e.data && e.data.type === 'lzx-overlay-close') close();
    });

    window.BlogWarp = { open: open, close: close, toggle: toggle, isOpen: function () { return isOpen; } };
})();