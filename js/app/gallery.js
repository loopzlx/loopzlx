/* 影像：编辑式精选拼贴（真图，非占位图），点任意一张在当前页打开图片集覆盖层
   - FEATURED 里换成你要放的几张（文件名对应 img/photos/pXX.jpg）
   - 纯静态墙，不做轮播；主题只决定边框 / 阴影，不动图片本身
   - 整块是 <a>，键盘 / 中键 / 右键都按浏览器默认行为走 */
(function () {
    var wall = document.getElementById('gal-stage');
    if (!wall) return;

    /* 顺序即版面：a 竖幅大图；b 横幅、c 竖图；d 宽条、e 窄条（格子定义见 css/style.css .gal-shot.g-*） */
    var FEATURED = [
        { id: 'p19', slot: 'a' },   /* 暗红底白枯叶 */
        { id: 'p21', slot: 'b' },   /* 水下窗框 · 秋叶与鱼群 */
        { id: 'p27', slot: 'c' },   /* 紫色曲面 HUD 海报 */
        { id: 'p26', slot: 'd' },   /* SHARP INTAKE · 黑粉光线 HUD */
        { id: 'p28', slot: 'e' }    /* 灰蓝图纸 HUD */
    ];
    var HREF = 'html/photos/index.html';

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    function goText() { return isZh() ? '进图集 →' : 'Open set →'; }
    function altText(i) { return (isZh() ? '精选照片 ' : 'Selected frame ') + (i + 1); }

    var links = FEATURED.map(function (item, i) {
        var name = item.id;
        var a = document.createElement('a');
        a.className = 'gal-shot g-' + item.slot;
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
