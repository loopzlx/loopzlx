/* LOOPZLX bundle:loaders v7.93.94 — 由 tools/build-bundles.mjs 生成，别手改。
   源码：js/loaders/osu.js、js/loaders/gamehub.js、js/loaders/celeste.js、js/loaders/tools.js、js/loaders/blog.js、js/loaders/frames.js */
/* ==== js/loaders/osu.js ==== */
/* js/loaders/osu.js —— 把 html/osu/osu.html 片段以覆盖层方式注入主页，不跳转页面
   触发：指令栏 `warp osu` / 任意带 data-osu-open 的入口。 */
(function () {
    'use strict';

    var APP_ROOT = 'html/osu/osu.html';
    var CSS_PATH = 'css/osu.css';
    var JS_PATH = 'js/osu/';
    var SCRIPTS = [
        'osu-core.js', 'osu-audio.js', 'osu-storyboard.js', 'osu-beatmap.js', 'osu-settings.js', 'osu-i18n.js',
        'osu-mode-mania.js', 'osu-mode-taiko.js', 'osu-mode-catch.js', 'osu-mode-standard.js',
        'osu-touch.js', 'osu-replay.js', 'osu-game.js', 'osu-ui.js', 'osu-skin.js', 'osu-editor.js', 'osu-classics.js', 'osu-boot.js'
    ];
    var JSZIP = ['js/vendor/jszip.min.js'];   /* 已本地化，不再回退 CDN */

    var VER = '?v=7.93.94';

    /* 强制横屏模块：loader 一载入就预加载（全屏必须趁用户点击的手势内触发） */
    if (!window.MobileLandscape) {
        var mlScript = document.createElement('script');
        mlScript.src = 'js/app/mobile-landscape.js' + VER;
        mlScript.onerror = function () { console.warn('[osu] mobile-landscape 加载失败'); };
        document.head.appendChild(mlScript);
    }

    var loaded = false;     // 片段 + 脚本是否已就绪
    var busy = false;       // 正在加载
    var isOpen = false;

    function $(sel) { return document.querySelector(sel); }

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src + '?v=7.93.94';  /* 版本号：避免浏览器拿旧的缓存脚本 */
            s.async = false;
            s.onload = function () { resolve(); };
            s.onerror = function () { reject(new Error('script fail: ' + src)); };
            var timer = setTimeout(function(){ s.onload = s.onerror = null; s.remove(); reject(new Error('script timeout: '+src)); }, 12000);
            s.onload = function () { clearTimeout(timer); resolve(); };
            s.onerror = function () { clearTimeout(timer); reject(new Error('script fail: ' + src)); };
            document.head.appendChild(s);
        });
    }

    function ensureCSS() {
        if (document.querySelector('link[data-osu-css]')) return;
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = CSS_PATH + '?v=7.93.94';
        l.setAttribute('data-osu-css', '1');
        document.head.appendChild(l);
    }

    /* JSZip 只在导入 .osz 时才拉（3MB 远程包曾把 osu 启动拖到 4s+） */
    var zipPromise = null;
    function ensureZip() {
        if (window.JSZip) return Promise.resolve(window.JSZip);
        if (!zipPromise) {
            zipPromise = (function tryMirror(i){ if(i>=JSZIP.length) return Promise.reject(new Error('所有 JSZip CDN 均失败')); return loadScript(JSZIP[i]).then(function(){ if(window.JSZip) return window.JSZip; throw new Error('JSZip not exposed'); }).catch(function(){ return tryMirror(i+1); }); })(0)
              .catch(function (e) { zipPromise = null; console.warn('[osu] JSZip 加载失败，.osz 导入暂不可用'); throw e; });
        }
        return zipPromise;
    }
    window.OsuLoadZip = ensureZip;

    function bootChain() {
        /* 先加载核心命名空间，其余模块并行（省 2s+ 启动时间） */
        return loadScript(JS_PATH + 'osu-core.js')
          .then(function () {
              var rest = SCRIPTS.filter(function (f) { return f !== 'osu-core.js' && f !== 'osu-boot.js'; });
              return Promise.all(rest.map(function (f) { return loadScript(JS_PATH + f); }));
          })
          .then(function () { return loadScript(JS_PATH + 'osu-boot.js'); })
          .then(function () {
              if (window.OsuApp && window.OsuApp.boot) window.OsuApp.boot();
              loaded = true;
              /* 空闲时把 JSZip（本地 97KB）先载入，第一次导入 .osz 就不用再等 */
              setTimeout(function () { ensureZip().catch(function () {}); }, 1500);
          });
    }

    function build() {
        return fetch(APP_ROOT, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
            .then(function (html) {
                var slot = $('#osu-slot');
                if (!slot) throw new Error('#osu-slot missing');
                slot.innerHTML = html;
                ensureCSS();
                return bootChain();
            });
    }

    function log(msg) {
        if (window.OSU && window.OSU.log) window.OSU.log(msg);
    }

    // 站点日志窗外发一条，跟站点风格保持一致
    function siteLog(msg) {
        try {
            if (window.addLog) { window.addLog(msg); return; }
            var ev = new CustomEvent('osu:log', { detail: msg });
            document.dispatchEvent(ev);
        } catch (e) {}
    }

    function open() {
        if (isOpen) return;
        var layer = $('#osu-layer');
        if (!layer) return;

        isOpen = true;
        /* 进 osu 就把主页背景音乐停掉，别和谱面音频打架 */
        if (window.pauseSiteAudio) {
            var stopped = window.pauseSiteAudio();
            if (stopped) siteLog('Audio: 主页音乐已暂停（进入 osu!）');
        }
        document.body.classList.add('osu-open');
        document.body.style.overflow = 'hidden';
        var cmd = document.getElementById('danmaku-input');
        if (cmd) cmd.blur();
        /* 手机：全屏 + 锁横屏（安卓）；iOS 给旋转提示 */
        if (window.MobileLandscape) window.MobileLandscape.enter(layer);

        if (loaded) {
            layer.classList.add('is-open');
            layer.setAttribute('aria-hidden', 'false');
            if (window.OsuApp && window.OsuApp.onOpen) window.OsuApp.onOpen();
            siteLog('System: osu! kernel mounted');
            return;
        }

        busy = true;
        layer.classList.add('is-open');
        layer.setAttribute('aria-hidden', 'false');
        var loading = document.createElement('div');
        loading.className = 'osu-boot-hint';
        loading.style.cssText = 'position:fixed;inset:60px 0 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;' +
            'font:700 13px/1.6 monospace;letter-spacing:.24em;color:var(--secondary,#ff69b4);' +
            'background:rgba(0,0,0,.82);z-index:71;pointer-events:none;transition:opacity .3s';
        loading.innerHTML = 'BOOTING osu! KERNEL…' +
            '<small style="font-size:9px;opacity:.55;letter-spacing:.2em">顶栏 ← HOME 可随时退出</small>';
        layer.appendChild(loading);
        /* 兜底：任何异常都别让提示板永久挡住界面（顶栏也不再被盖住） */
        setTimeout(function () {
            if (loading.parentNode && !loaded) {
                try { if (window.OsuApp && window.OsuApp.boot) window.OsuApp.boot(); loaded = true; } catch (e) {}
                loading.parentNode.removeChild(loading);
            }
        }, 7000);

        build().then(function () {
            busy = false;
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            if (window.OsuApp && window.OsuApp.onOpen) window.OsuApp.onOpen();
            siteLog('System: osu! kernel mounted');
        }).catch(function (err) {
            busy = false;
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            console.error('[osu]', err);
            close();
            siteLog('Error: osu! kernel mount failed');
        });
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        var layer = $('#osu-layer');
        if (layer) {
            layer.classList.remove('is-open');
            layer.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('osu-open');
        document.body.style.overflow = '';
        if (window.OsuApp && window.OsuApp.onClose) window.OsuApp.onClose();
        if (window.MobileLandscape) window.MobileLandscape.exit();
        siteLog('System: osu! kernel unmounted');
    }

    function toggle() { isOpen ? close() : open(); }

    /* 事件委托：任何 data-osu-open 元素都能拉起 */
    document.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-osu-open]');
        if (!el) return;
        e.preventDefault();
        open();
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen) {
            // 游戏中 Esc 交给引擎暂停；其余视图 Esc 关闭面板
            var view = window.OSU && window.OSU.S ? window.OSU.S.view : 'menu';
            if (view === 'play') return;
            close();
        }
    });

    window.OsuWarp = {
        open: open,
        close: close,
        toggle: toggle,
        isOpen: function () { return isOpen; },
        isLoaded: function () { return loaded; }
    };

    if (window.OSU) window.OSU.isOpen = function () { return isOpen; };

    /* 带 ?osu=<id> 打开（分享出去的谱面链接）：自动拉起覆盖层 */
    try {
        var deeplinkSearch = location.search;
        if (!new URLSearchParams(deeplinkSearch).get('osu')) { try { deeplinkSearch = sessionStorage.getItem('osu_deeplink') || deeplinkSearch; } catch (e) {} }
        if (new URLSearchParams(deeplinkSearch).get('osu')) {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function () { setTimeout(open, 60); });
            } else setTimeout(open, 60);
        }
    } catch (e) {}
})();
    /* 挑战链接：?c=<code> 打开站点时自动进入 osu 并弹挑战条 */
    if (/[?&]c=/.test(location.search)) {
        (function retry(n) {
            if (window.OsuWarp) { setTimeout(function () { window.OsuWarp.open(); }, 350); return; }
            if (n > 40) return;
            setTimeout(function () { retry(n + 1); }, 250);
        })(0);
    }
;
/* ==== js/loaders/gamehub.js ==== */
/* js/loaders/gamehub.js —— GameHub 覆盖层懒加载控制器（不跳转页面）
   触发：`warp gamehub` / 任意带 data-gamehub-open 的入口。 */
(function () {
    'use strict';

    var APP_ROOT = 'html/gamehub/gamehub.html';
    var CSS_PATH = 'css/gamehub.css';
    var JS_PATH = 'js/gamehub/';
    var SCRIPTS = ['gamehub-i18n.js', 'gamehub-core.js', 'games/game-2048.js', 'games/game-minesweeper.js', 'games/game-snake.js', 'gamehub-lab.js', 'gamehub-lab-lang.js', 'games/game-wasm.js'];

    var loaded = false;
    var busy = false;
    var isOpen = false;

    function $(sel) { return document.querySelector(sel); }

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src + '?v=7.93.94';  /* 版本号：避免浏览器拿旧的缓存脚本 */
            s.async = false;
            s.onload = function () { resolve(); };
            s.onerror = function () { reject(new Error('script fail: ' + src)); };
            document.head.appendChild(s);
        });
    }

    function ensureCSS() {
        if (document.querySelector('link[data-gamehub-css]')) return;
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = CSS_PATH;
        l.setAttribute('data-gamehub-css', '1');
        document.head.appendChild(l);
        var l2 = document.createElement('link');
        l2.rel = 'stylesheet'; l2.href = 'css/gamehub-lab.css';
        document.head.appendChild(l2);
    }

    function bootChain() {
        var chain = Promise.resolve();
        SCRIPTS.forEach(function (f) {
            chain = chain.then(function () { return loadScript(JS_PATH + f); });
        });
        return chain.then(function () {
            if (window.GH && window.GH.boot) window.GH.boot();
            loaded = true;
        });
    }

    function build() {
        return fetch(APP_ROOT, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
            .then(function (html) {
                var slot = $('#gamehub-slot');
                if (!slot) throw new Error('#gamehub-slot missing');
                slot.innerHTML = html;
                ensureCSS();
                return bootChain();
            });
    }

    function siteLog(msg) {
        try {
            if (window.addLog) { window.addLog(msg); return; }
            document.dispatchEvent(new CustomEvent('gamehub:log', { detail: msg }));
        } catch (e) {}
    }

    function onOpen() {
        if (window.GH) {
            window.GH.isOpen = true;
            if (window.GH.onOpen) window.GH.onOpen();
            if (window.GH.log) window.GH.log('MOUNTED · overlay');
        }
    }

    function onClose() {
        if (window.GH) {
            window.GH.isOpen = false;
            if (window.GH.Snake && window.GH.Snake.pauseAll) window.GH.Snake.pauseAll();
            if (window.GH.Mines && window.GH.Mines.onShow) window.GH.Mines.onShow(false);
        }
    }

    function open() {
        if (isOpen) return;
        var layer = $('#gamehub-layer');
        if (!layer) return;

        isOpen = true;
        document.body.classList.add('gamehub-open');
        document.body.style.overflow = 'hidden';
        var cmd = document.getElementById('danmaku-input');
        if (cmd) cmd.blur();

        if (loaded) {
            layer.classList.add('is-open');
            layer.setAttribute('aria-hidden', 'false');
            onOpen();
            siteLog('System: gamehub mounted');
            return;
        }

        busy = true;
        layer.classList.add('is-open');
        layer.setAttribute('aria-hidden', 'false');
        var loading = document.createElement('div');
        loading.className = 'gh-boot-hint';
        loading.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;' +
            'font:700 13px/1.6 monospace;letter-spacing:.24em;color:var(--secondary,#ff69b4);background:rgba(0,0,0,.82);z-index:71';
        loading.textContent = 'BOOTING GAMEHUB…';
        layer.appendChild(loading);

        build().then(function () {
            busy = false;
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            onOpen();
            siteLog('System: gamehub mounted');
        }).catch(function (err) {
            busy = false;
            if (loading.parentNode) loading.parentNode.removeChild(loading);
            console.error('[gamehub]', err);
            close();
            siteLog('Error: gamehub mount failed');
        });
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        var layer = $('#gamehub-layer');
        if (layer) {
            layer.classList.remove('is-open');
            layer.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('gamehub-open');
        document.body.style.overflow = '';
        onClose();
        siteLog('System: gamehub unmounted');
    }

    function toggle() { isOpen ? close() : open(); }

    document.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-gamehub-open]');
        if (!el) return;
        e.preventDefault();
        open();
    });

    if (window.GH) window.GH.isOpen = false;

    window.GameHubWarp = {
        open: open,
        close: close,
        toggle: toggle,
        isOpen: function () { return isOpen; },
        isLoaded: function () { return loaded; }
    };
})();
;
/* ==== js/loaders/celeste.js ==== */
/* js/loaders/celeste.js —— 蔚蓝覆盖层（懒加载片段 + 脚本串行 + 生命周期）
   触发：MORE 菜单 / GameHub 卡片 data-celeste-open / `warp celeste`。 */
(function () {
    'use strict';

    var FRAG = 'html/celeste/celeste.html';
    var CSS = 'css/celeste.css';
    var SCRIPTS = [
        'js/celeste/celeste-core.js',
        'js/celeste/celeste-settings.js',
        'js/celeste/celeste-player.js',
        'js/celeste/celeste-entities.js',
        'js/celeste/celeste-level.js',
        'js/celeste/celeste-level-1a.js',
        'js/celeste/celeste-render.js',
        'js/celeste/celeste-ui.js',
        'js/celeste/celeste-i18n.js',
        'js/celeste/celeste-boot.js',
        'js/celeste/celeste-editor.js'
    ];
    var VER = '?v=7.93.94';

    var loaded = false;
    var isOpen = false;
    var app = null;

    /* 强制横屏模块必须在「点击进游戏」之前就绪（全屏要趁这手用户手势），
       所以在 loader 载入时就预加载，而不是等片段构建时才拉 */
    if (!window.MobileLandscape) {
        var mlScript = document.createElement('script');
        mlScript.src = 'js/app/mobile-landscape.js' + VER;
        mlScript.onerror = function () { console.warn('[celeste] mobile-landscape 加载失败'); };
        document.head.appendChild(mlScript);
    }

    function $(s) { return document.querySelector(s); }

    function log(msg) {
        try {
            if (window.addLog) window.addLog(msg);
            document.dispatchEvent(new CustomEvent('celeste:log', { detail: msg }));
        } catch (e) {}
    }

    function ensureCSS() {
        if (document.querySelector('link[data-celeste-css]')) return;
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = CSS + VER;
        l.setAttribute('data-celeste-css', '1');
        document.head.appendChild(l);
    }

    function loadScripts(i) {
        if (i >= SCRIPTS.length) return Promise.resolve();
        return new Promise(function (res, rej) {
            var s = document.createElement('script');
            s.src = SCRIPTS[i] + VER;
            s.onload = function () { res(loadScripts(i + 1)); };
            s.onerror = function () { rej(new Error(SCRIPTS[i])); };
            document.body.appendChild(s);
        });
    }

    function build() {
        return fetch(FRAG, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
            .then(function (html) {
                var slot = $('#celeste-slot');
                if (!slot) throw new Error('#celeste-slot missing');
                slot.innerHTML = html;
                ensureCSS();
                return loadScripts(0);
            })
            .then(function () {
                app = new Celeste.App();
                app.init();
                loaded = true;
            });
    }

    function open() {
        if (isOpen) return;
        var layer = $('#celeste-layer');
        if (!layer) return;
        isOpen = true;
        document.body.classList.add('celeste-open');
        document.body.style.overflow = 'hidden';
        layer.classList.add('is-open');
        layer.setAttribute('aria-hidden', 'false');
        var cmd = document.getElementById('danmaku-input');
        if (cmd) cmd.blur();
        /* 手机：趁着这手点击的用户手势，直接全屏 + 锁横屏（安卓）；iOS 退化成旋转提示 */
        if (window.MobileLandscape) window.MobileLandscape.enter(layer);

        if (loaded) {
            app.start();
            app.setThemeByDom();
            app.resize();
            log('CELESTE · 继续');
            return;
        }
        build().then(function () {
            app.start();
            app.setThemeByDom();
            app.resize();
        }).catch(function (err) {
            console.error('[celeste]', err);
            log('Error: celeste 载入失败');
            close();
        });
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        var layer = $('#celeste-layer');
        if (layer) {
            layer.classList.remove('is-open');
            layer.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('celeste-open');
        document.body.style.overflow = '';
        if (app && app.running) app.stop();
        if (window.MobileLandscape) window.MobileLandscape.exit();
        log('CELESTE · 已退出，回到主页');
    }

    function toggle() { isOpen ? close() : open(); }

    document.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-celeste-open]');
        if (!el) return;
        e.preventDefault();
        closeMobileMenu();
        open();
    });

    function closeMobileMenu() {
        var menu = document.getElementById('mobile-menu');
        if (menu) { menu.classList.add('hidden'); menu.classList.remove('flex'); }
        var mt = document.getElementById('menu-toggle');
        if (mt) { mt.innerHTML = '<i class="fas fa-bars"></i>'; mt.setAttribute('aria-expanded', 'false'); }
    }

    window.CelesteWarp = {
        open: open,
        close: close,
        toggle: toggle,
        isOpen: function () { return isOpen; },
        isLoaded: function () { return loaded; },
        app: function () { return app; }
    };
    /* 站点其它模块（GameHub 卡片等）也可直接调用 */
    window.openCeleste = open;
})();
;
/* ==== js/loaders/tools.js ==== */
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
    var CSS_HREF = 'css/tool-shared.css?v=7.93.94';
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
;
/* ==== js/loaders/blog.js ==== */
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
;
/* ==== js/loaders/frames.js ==== */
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
