/* 工具页共享脚本：接收站点主题 / 语言（沿用 lzx-vpn-site-palette 协议），独立打开时用本地保存的主题。 */
(function () {
    'use strict';
    var THEMES = ['theme-cyber', 'theme-hacker', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-synthwave', 'theme-sneaker', 'theme-paper'];
    function apply(theme, vars) {
        var r = document.documentElement;
        THEMES.forEach(function (t) { r.classList.remove(t); });
        r.classList.add(THEMES.indexOf(theme) >= 0 ? theme : 'theme-cyber');
        if (vars) {
            var map = { primary: '--primary', secondary: '--secondary', bg: '--bg-base', text: '--text-main', muted: '--text-muted', glass: '--glass-bg', border: '--glass-border', grid: '--grid-color' };
            Object.keys(map).forEach(function (k) { if (vars[k]) r.style.setProperty(map[k], vars[k]); });
        }
        window.dispatchEvent(new CustomEvent('tp-theme', { detail: theme }));
    }
    window.addEventListener('message', function (e) {
        var d = e.data || {};
        if (d.type === 'lzx-vpn-site-palette') apply(d.theme, d.vars);
        if (d.type === 'lzx-vpn-lang') document.documentElement.lang = d.lang === 'en' ? 'en' : 'zh-CN';
    });
})();
