/* js/app/mobile-landscape.js —— 手机「强制横屏」
   进入 osu / 蔚蓝时：能全屏就全屏，能锁方向就锁横屏（安卓 Chrome 有效）；
   iOS Safari 没有 Fullscreen / Orientation Lock API，退化成「请把手机横过来」提示层。
   开关落在 localStorage('site.landscape.v1')，默认开。 */
(function () {
    'use strict';
    if (window.MobileLandscape) return;

    var KEY = 'site.landscape.v1';

    function readEnabled() {
        try {
            var v = localStorage.getItem(KEY);
            return v === null ? true : v === '1';
        } catch (e) { return true; }
    }

    var enabled = readEnabled();
    var depth = 0;                 /* 进入了几个游戏层（支持叠开） */
    var lastEl = null;
    var didFs = false;
    var hint = null;
    var dismissed = false;         /* 本次进入点了「继续竖屏」 */
    var listened = false;

    function isTouch() {
        try {
            if ((navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window) return true;
            return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
        } catch (e) { return false; }
    }
    function portrait() { return window.innerHeight > window.innerWidth + 8; }
    function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

    /* ---------------- 提示层 ---------------- */
    function ensureHint() {
        if (hint || !document.body) return hint;
        var st = document.createElement('style');
        st.textContent =
            '#ml-hint{position:fixed;inset:0;z-index:9998;display:none;flex-direction:column;align-items:center;' +
            'justify-content:center;gap:18px;background:rgba(6,3,12,.94);color:#fff;text-align:center;padding:24px;' +
            'font:600 15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;' +
            '-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);touch-action:none}' +
            '#ml-hint.on{display:flex}' +
            '#ml-hint .ml-ico{width:78px;height:132px;border:3px solid rgba(180,140,255,.85);border-radius:14px;' +
            'animation:ml-rot 2.2s ease-in-out infinite;box-shadow:0 0 22px rgba(150,110,255,.35)}' +
            '@keyframes ml-rot{0%,18%{transform:rotate(0)}52%,82%{transform:rotate(90deg)}100%{transform:rotate(0)}}' +
            '#ml-hint .ml-t{font-size:17px;letter-spacing:.06em}' +
            '#ml-hint .ml-s{font-size:12px;opacity:.62;font-weight:400;letter-spacing:.04em;max-width:20em}' +
            '#ml-hint .ml-btns{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px}' +
            '#ml-hint button{padding:12px 20px;border-radius:9px;border:1px solid rgba(255,255,255,.24);' +
            'background:rgba(120,80,200,.28);color:#fff;font:600 13px/1 inherit;cursor:pointer}' +
            '#ml-hint button.ghost{background:transparent;opacity:.7}';
        document.head.appendChild(st);

        hint = document.createElement('div');
        hint.id = 'ml-hint';
        hint.innerHTML =
            '<div class="ml-ico"></div>' +
            '<div class="ml-t">把手机横过来玩</div>' +
            '<div class="ml-s">横屏才能全屏铺满、按键才好按。旋转手机后这层会自动消失。</div>' +
            '<div class="ml-btns">' +
            '<button type="button" data-ml="stay">继续竖屏玩</button>' +
            '<button type="button" class="ghost" data-ml="off">不再强制横屏</button>' +
            '</div>';
        hint.addEventListener('click', function (e) {
            var b = e.target.closest && e.target.closest('[data-ml]');
            if (!b) return;
            var act = b.getAttribute('data-ml');
            if (act === 'stay') { dismissed = true; paint(); }
            if (act === 'off') { api.setEnabled(false); api.exit(); }
        });
        document.body.appendChild(hint);
        return hint;
    }

    /* 全屏后 body 层的东西会被压在下面（全屏元素在 top layer），
       提示层必须挂进当前全屏元素里才看得见 */
    function placeHint() {
        if (!hint) return;
        var host = fsEl() || document.body;
        if (host && hint.parentElement !== host) host.appendChild(hint);
    }

    function paint() {
        if (!hint) return;
        placeHint();
        var want = enabled && depth > 0 && isTouch() && portrait() && !dismissed;
        hint.classList.toggle('on', want);
    }

    /* ---------------- 全屏 + 锁方向 ---------------- */
    function apply(el) {
        var target = el || document.documentElement;
        if (!target) return;
        if (!fsEl() && target.requestFullscreen) {
            try {
                var p = target.requestFullscreen({ navigationUI: 'hide' });
                didFs = true;
                if (p && p.then) {
                    p.then(function () { lockNow(); }).catch(function () { didFs = false; lockNow(); });
                }
            } catch (e) { didFs = false; lockNow(); }
        } else {
            lockNow();
        }
    }

    function lockNow() {
        try {
            if (screen.orientation && screen.orientation.lock) {
                var p = screen.orientation.lock('landscape');
                if (p && p.catch) p.catch(function () {});
            } else if (screen.lockOrientation) {
                screen.lockOrientation('landscape');
            } else if (screen.mozLockOrientation) {
                screen.mozLockOrientation('landscape');
            }
        } catch (e) {}
    }

    function listen() {
        if (listened) return;
        listened = true;
        var upd = function () { setTimeout(paint, 80); setTimeout(paint, 320); };
        window.addEventListener('resize', upd);
        window.addEventListener('orientationchange', upd);
        document.addEventListener('fullscreenchange', upd);
        document.addEventListener('webkitfullscreenchange', upd);
    }

    /* ---------------- 对外接口 ---------------- */
    var api = {
        enter: function (el) {
            depth++;
            lastEl = el || lastEl;
            dismissed = false;
            ensureHint();
            if (!enabled || !isTouch()) { paint(); return false; }
            apply(lastEl);
            listen();
            setTimeout(paint, 120);
            setTimeout(paint, 500);
            return true;
        },
        exit: function () {
            depth = Math.max(0, depth - 1);
            if (depth === 0) {
                dismissed = false;
                try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
                if (didFs && document.exitFullscreen) {
                    try { document.exitFullscreen().catch(function () {}); } catch (e) {}
                }
                didFs = false;
            }
            paint();
        },
        /* 手动来一下（HUD 的 ⛶ 按钮用）：不叠加 depth */
        toggle: function (el) {
            if (fsEl()) {
                try { document.exitFullscreen().catch(function () {}); } catch (e) {}
                try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
                return false;
            }
            lastEl = el || lastEl;
            ensureHint();
            apply(lastEl);
            listen();
            setTimeout(paint, 120);
            setTimeout(paint, 400);
            return true;
        },
        isEnabled: function () { return enabled; },
        setEnabled: function (v) {
            enabled = !!v;
            try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
            if (!enabled) {
                try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
            } else if (depth > 0) {
                apply(lastEl);
            }
            paint();
        },
        isPortrait: portrait,
        isTouch: isTouch
    };

    window.MobileLandscape = api;
})();