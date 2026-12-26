/* load.html 主题预置（原内联脚本，外置以配合 CSP script-src 'self'） */
try {
    /* 分享链接 ?lang=zh|en：写入语言偏好，后面 main.js 会按它初始化 */
    var _l = new URLSearchParams(location.search).get('lang');
    if (_l === 'zh' || _l === 'en') localStorage.setItem('lzx.lang', _l);
} catch (e) {}
const OK=['theme-cyber','theme-sweet-pink','theme-sunset','theme-ocean','theme-paper','theme-brutal'];let t=localStorage.getItem('theme');if(t==='auto')t=matchMedia('(prefers-color-scheme: light)').matches?'theme-paper':'theme-cyber';if(!OK.includes(t))t='theme-cyber';document.documentElement.classList.add(t);if(localStorage.getItem('theme')==='auto')document.documentElement.dataset.themeMode='auto';
