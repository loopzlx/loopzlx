/*
 * site-nav.js — 站点导航菜单的单一数据源与渲染
 *
 * 桌面端顶部「More」下拉（#more-panel）与手机/平板汉堡菜单（#m-nav-list）
 * 都从下面的 NAV 列表渲染，改这一处即可两端同步，避免两边各自硬编码导致漏项。
 *
 * 数据项字段：
 *   icon  : Font Awesome 图标后缀（拼进 <i class="fas fa-xxx">），可空
 *   en/zh : 中英文案（<span data-nav="英文串"> 由 lzx-language-change 事件回写）
 *   href  : 链接地址；type='button' 时可省略
 *   type  : 'button' 渲染成 <button>，否则 <a>
 *   target: <a> 的 target（如 '_blank'），可空
 *   attrs : 其他需要原样带上的属性（data-gamehub-open / data-tools-open 等）
 */
(function () {
    'use strict';

    var NAV = [
        { icon: 'fa-dice',    en: 'GameHub · osu!',          zh: '游戏中心 · osu!',  href: '#gamehub', attrs: { 'data-gamehub-open': '' } },
        { icon: 'fa-toolbox', en: 'Tools',                   zh: '工具',           type: 'button',   attrs: { 'data-tools-open': '' } },
        { icon: 'fa-terminal',en: 'Glyph Engine',            zh: '字符引擎',       type: 'button',   attrs: { 'data-glyph-open': '' } },
        { icon: 'fa-book',   en: 'Blog',                     zh: '博客',           href: '#blog',    attrs: { 'data-blog-open': '' } },
        { icon: 'fa-star',   en: 'Photographs',              zh: '影像',           type: 'button',   attrs: { 'data-photos-open': '' } },
        { icon: 'fa-book',   en: 'Celeste Wiki',             zh: '蔚蓝百科',       href: 'html/wiki/wiki.html', target: '_blank' },
        { icon: 'fa-user',   en: 'About me · Guestbook',     zh: '关于我 · 留言板', type: 'button',   attrs: { 'data-about-open': '' } },
        { icon: 'fa-sliders',en: 'Console',                  zh: '控制台',         href: '#about',  attrs: { 'data-lzx-tool': 'about' } }
    ];

    var BY_EN = {};
    NAV.forEach(function (item) { BY_EN[item.en] = item; });

    /* 主站切语言时（main.js 派发 lzx-language-change）就地回写菜单文案，不再依赖 data-en 属性 */
    window.addEventListener('lzx-language-change', function (e) {   /* main.js 在 window 上派发，挂在 document 上收不到 */
        var lang = (e.detail && e.detail.lang) === 'zh' ? 'zh' : 'en';
        document.querySelectorAll('[data-nav]').forEach(function (span) {
            var item = BY_EN[span.getAttribute('data-nav')];
            if (item) span.textContent = lang === 'zh' ? item.zh : item.en;
        });
    });

    function currentLang() {
        try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; }
        catch (e) { return 'en'; }
    }

    function applyAttrs(el, attrs) {
        if (!attrs) return;
        Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    }

    /* 桌面 More 下拉项 */
    function desktopItem(item) {
        var el = document.createElement(item.type === 'button' ? 'button' : 'a');
        el.className = 'more-item';
        if (item.type !== 'button') el.href = item.href;
        if (item.target) el.target = item.target;
        if (item.target === '_blank') el.rel = 'noopener';
        applyAttrs(el, item.attrs);

        /* 菜单项不再带左侧小图标：More 面板只留纯文字，行高也对齐 */
        var span = document.createElement('span');
        span.setAttribute('data-nav', item.en);
        span.textContent = currentLang() === 'zh' ? item.zh : item.en;
        el.appendChild(span);
        return el;
    }

    /* 手机 / 平板汉堡菜单项 */
    function mobileItem(item) {
        var el = document.createElement(item.type === 'button' ? 'button' : 'a');
        el.className = 'm-nav-link';
        if (item.type !== 'button') el.href = item.href;
        if (item.target) el.target = item.target;
        if (item.target === '_blank') el.rel = 'noopener';
        applyAttrs(el, item.attrs);

        /* 手机上同样不带图标 */
        var span = document.createElement('span');
        span.setAttribute('data-nav', item.en);
        span.textContent = currentLang() === 'zh' ? item.zh : item.en;
        el.appendChild(span);
        return el;
    }

    function render() {
        var panel = document.getElementById('more-panel');
        if (panel && !panel.dataset.rendered) {
            NAV.forEach(function (item) { panel.appendChild(desktopItem(item)); });
            panel.dataset.rendered = '1';
        }

        var list = document.getElementById('m-nav-list');
        if (list && !list.dataset.rendered) {
            NAV.forEach(function (item) { list.appendChild(mobileItem(item)); });
            list.dataset.rendered = '1';
        }
    }

    window.LZXNav = { render: render, NAV: NAV };

    /* 容器已存在就直接渲染；否则等 main.js init 里再兜底调用一次 */
    if (document.getElementById('more-panel') || document.getElementById('m-nav-list')) {
        render();
    }
})();
