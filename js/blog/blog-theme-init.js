/* 首屏前执行：把主站保存的主题 / 语言套到 <html>，避免闪一下默认主题。 */
(function () {
    try {
        var t = localStorage.getItem('theme') || 'theme-cyber';
        if (!/^theme-[a-z-]+$/.test(t)) t = 'theme-cyber';
        document.documentElement.classList.add(t);
        document.documentElement.lang = localStorage.getItem('lzx.lang') === 'en' ? 'en' : 'zh-CN';
    } catch (e) { document.documentElement.classList.add('theme-cyber'); }
})();
