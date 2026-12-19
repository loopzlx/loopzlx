/* 影像：一排精选照，点任意一张进图片集（html/photos/index.html）
   - FEATURED 里换成你要放的几张（文件名对应 img/photos/pXX.jpg）
   - 纯静态墙，不做轮播；主题只决定边框 / 阴影，不动图片本身
   - 整块是 <a>，键盘 / 中键 / 右键都按浏览器默认行为走 */
(function () {
    var wall = document.getElementById('gal-stage');
    if (!wall) return;

    var FEATURED = ['p03', 'p07', 'p12', 'p16'];
    var HREF = 'html/photos/index.html';

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    function goText() { return isZh() ? '进图集 →' : 'Open set →'; }
    function altText(i) { return (isZh() ? '精选照片 ' : 'Selected frame ') + (i + 1); }

    var links = FEATURED.map(function (name, i) {
        var a = document.createElement('a');
        a.className = 'gal-shot';
        a.href = HREF;
        a.innerHTML = '<img alt="" width="720" height="960">' +
            '<span class="gal-go"></span>';
        var img = a.querySelector('img');
        img.src = 'img/photos/' + name + '.jpg';
        img.alt = altText(i);
        a.querySelector('.gal-go').textContent = goText();
        a.setAttribute('aria-label', altText(i) + ' — ' + goText().replace(' →', ''));
        wall.appendChild(a);
        return a;
    });

    function relabel() {
        links.forEach(function (a, i) {
            a.querySelector('.gal-go').textContent = goText();
            a.querySelector('img').alt = altText(i);
        });
    }
    window.addEventListener('lzx-language-change', relabel);
    /* 首屏语言是 main.js 后套上去的，lang 一变跟着换文案 */
    new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    /* 图解码完再淡入，避免先刷出一排白块 */
    Promise.all(links.map(function (a) {
        var img = a.querySelector('img');
        return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    })).then(function () { wall.classList.add('is-ready'); });
})();
