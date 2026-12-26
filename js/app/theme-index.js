/* index.html 启动页主题变量（原内联脚本，外置以配合 CSP script-src 'self'） */
try {
    /* 分享链接 ?lang=zh|en：入口页先落到偏好，跳到 load.html 后生效 */
    var _l = new URLSearchParams(location.search).get('lang');
    if (_l === 'zh' || _l === 'en') localStorage.setItem('lzx.lang', _l);
} catch (e) {}
/* 启动页先套用已保存的主题色：避免“先闪一版默认紫/绿，再跳到自己的主题” */
(function () {
    /* [背景, 主色, 强调色, 正文色, 次要色] */
    var MAP = {
        'theme-cyber': ['#050507', '#a78bfa', '#ff69b4', '#eceef5', 'rgba(236,238,245,.56)'],
        'theme-sweet-pink': ['#1A1A1D', '#E6397C', '#ff8cb3', '#f2eef0', 'rgba(242,238,240,.56)'],
        'theme-sunset': ['#1a0b0b', '#ff6b35', '#f7c548', '#f6eae4', 'rgba(246,234,228,.56)'],
        'theme-ocean': ['#0a192f', '#00b4d8', '#90e0ef', '#e6f2f7', 'rgba(230,242,247,.56)'],
        'theme-paper': ['#fcfcfc', '#0a0a0a', '#333333', '#0a0a0a', 'rgba(10,10,10,.62)'],
        'theme-brutal': ['#f5f3ee', '#111111', '#ffd60a', '#111111', 'rgba(17,17,17,.62)']
    };
    var t = 'theme-cyber';
    try { t = localStorage.getItem('theme') || 'theme-cyber'; } catch (e) {}
    if (t === 'auto') t = window.matchMedia('(prefers-color-scheme: light)').matches ? 'theme-paper' : 'theme-cyber';
    if (!MAP[t]) t = 'theme-cyber';
    var c = MAP[t] || MAP['theme-cyber'];
    var r = document.documentElement.style;
    r.setProperty('--lz-bg', c[0]);
    r.setProperty('--lz-fg', c[1]);
    r.setProperty('--lz-2', c[2]);
    r.setProperty('--lz-ink', c[3]);
    r.setProperty('--lz-muted', c[4]);
    r.setProperty('--lz-grid', c[4]);
})();
