/* 首屏前执行：把主站保存的主题 / 语言套到 <html>，避免闪一下默认主题。 */
(function () {
    try {
        var ALLOW = ['theme-cyber','theme-sweet-pink','theme-sunset','theme-ocean','theme-paper','theme-brutal'];
        /* 分享链接 ?lang=zh|en 优先落到语言偏好 */
        var q = new URLSearchParams(location.search).get('lang');
        if (q === 'zh' || q === 'en') localStorage.setItem('lzx.lang', q);
        var raw = localStorage.getItem('theme');
        var t = raw === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'theme-paper' : 'theme-cyber') : raw;
        if (ALLOW.indexOf(t) < 0) t = 'theme-cyber';
        if (!/^theme-[a-z-]+$/.test(t)) t = 'theme-cyber';
        document.documentElement.classList.add(t);
        document.documentElement.lang = localStorage.getItem('lzx.lang') === 'en' ? 'en' : 'zh-CN';
        if (raw === 'auto') document.documentElement.dataset.themeMode = 'auto';
    } catch (e) { document.documentElement.classList.add('theme-cyber'); }
})();
