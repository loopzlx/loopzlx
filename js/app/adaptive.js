/* adaptive.js —— 全站自适应层（任何分辨率 / 缩放 / 横竖屏都能用）
 *
 * 做法：不让页面去猜断点，而是把「当前视口」变成一组 CSS 变量 + 一个状态类，
 * 布局侧（css/style.css 的 v7.34 段、各模块 css）用 clamp()/var() 连续缩放，
 * JS 只负责测量与广播，不写死任何像素。
 *
 * 输出：
 *   :root 变量   --vw --vh --dpr --ui --gutter --container --section-y --card-min --edge-top …
 *   <html> 类    bp-xxs|xs|sm|md|lg|xl|2xl|3xl  ·  is-short  ·  is-touch  ·  is-landscape  ·  is-zoom
 *   事件        lzx:resize（detail: { vw, vh, dpr, bp, ui, short }）
 *   接口        LZXAdapt.info() / px(n) / subscribe(fn) / refresh()
 *
 * 说明：--ui 是"相对 1440×900 的缩放系数"（0.82–1.22），需要像素级缩放的地方可以直接乘它；
 * 但绝大多数排版交给 CSS 的 clamp() 就够了，别到处写 JS 计算宽度。
 */
(function () {
    'use strict';
    if (window.LZXAdapt) return;

    var root = document.documentElement;
    var vv = window.visualViewport;
    var last = null;
    var subs = [];
    var docEl = document.body || root;

    var BPS = [
        ['bp-xxs', 0], ['bp-xs', 380], ['bp-sm', 480], ['bp-md', 768],
        ['bp-lg', 1024], ['bp-xl', 1440], ['bp-2xl', 1920], ['bp-3xl', 2560]
    ];

    var FIRST_DPR = Math.round((window.devicePixelRatio || 1) * 100) / 100;
    function clamp(n, a, b) { return n < a ? a : (n > b ? b : n); }

    function measure() {
        var vw = Math.round((vv && vv.width) || window.innerWidth || root.clientWidth);
        var vh = Math.round((vv && vv.height) || window.innerHeight || root.clientHeight);
        var dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;

        var bp = 'bp-xxs', bpSize = 'xxs';
        for (var i = 0; i < BPS.length; i++) if (vw >= BPS[i][1]) { bp = BPS[i][0]; bpSize = BPS[i][0].slice(3); }

        /* 缩放系数：宽度为主，屏幕太矮时（横屏手机）压一点，避免一屏塞不下 */
        var byW = vw / 1440;
        var byH = vh / 900;
        var ui = clamp(Math.min(byW, byH * 1.12), 0.82, 1.22);
        ui = Math.round(ui * 1000) / 1000;

        return { vw: vw, vh: vh, dpr: dpr, bp: bp, bpSize: bpSize, ui: ui, short: vh < 560, landscape: vw > vh };
    }

    function apply(m) {
        var s = root.style;
        s.setProperty('--vw', m.vw + 'px');
        s.setProperty('--vh', m.vh + 'px');
        s.setProperty('--dpr', String(m.dpr));
        s.setProperty('--ui', String(m.ui));
        /* 1vh 在移动端会被浏览器地址栏骗，这里给一个"真实可视高度"的 1% */
        s.setProperty('--vh1', (m.vh / 100).toFixed(2) + 'px');

        var gutter = clamp(m.vw * 0.035, 14, 44);
        s.setProperty('--gutter', Math.round(gutter) + 'px');
        s.setProperty('--container', Math.min(1280, m.vw - gutter * 2).toFixed(0) + 'px');
        s.setProperty('--section-y', clamp(m.vh * 0.085, 44, 128).toFixed(0) + 'px');
        s.setProperty('--card-min', clamp(m.vw * 0.22, 260, 320).toFixed(0) + 'px');

        BPS.forEach(function (b) { root.classList.toggle(b[0], m.bp === b[0]); });
        root.classList.toggle('is-short', m.short);
        root.classList.toggle('is-landscape', m.landscape);
        root.classList.toggle('is-portrait', !m.landscape);
        root.classList.toggle('is-touch', ('ontouchstart' in window) || navigator.maxTouchPoints > 0);
        /* 浏览器缩放（Ctrl +/-）会改 devicePixelRatio，字号本来就跟着走，这里只标记一下方便调试 */
        root.classList.toggle('is-zoom', Math.abs(m.dpr - FIRST_DPR) > 0.01);

        root.setAttribute('data-bp', m.bpSize);
        root.setAttribute('data-ui', String(m.ui));
    }

    function notify(m) {
        var detail = { vw: m.vw, vh: m.vh, dpr: m.dpr, bp: m.bpSize, ui: m.ui, short: m.short };
        window.dispatchEvent(new CustomEvent('lzx:resize', { detail: detail }));
        for (var i = 0; i < subs.length; i++) { try { subs[i](detail); } catch (e) {} }
    }

    var raf = 0;
    function refresh(force) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
            raf = 0;
            var m = measure();
            if (!force && last && last.vw === m.vw && last.vh === m.vh && last.dpr === m.dpr) return;
            last = m;
            apply(m);
            notify(m);
        });
    }

    /* 首帧先落一次，别等 rAF：避免加载屏期间尺寸是默认值 */
    apply(measure());
    last = measure();

    window.addEventListener('resize', function () { refresh(); }, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(function () { refresh(true); }, 120); });
    if (vv) {
        vv.addEventListener('resize', function () { refresh(); }, { passive: true });
        vv.addEventListener('scroll', function () { refresh(); }, { passive: true });
    }
    /* 字体加载完 / 图片撑高后也重新量一次 */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { refresh(true); });
    window.addEventListener('load', function () { refresh(true); });

    window.LZXAdapt = {
        info: function () { return last || measure(); },
        px: function (n) { return Math.round(n * ((last || measure()).ui)); },
        subscribe: function (fn) { if (typeof fn === 'function') subs.push(fn); },
        refresh: function () { refresh(true); }
    };
})();