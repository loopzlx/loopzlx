/* 影像：编辑式精选拼贴（真图，非占位图），点任意一张在当前页打开图片集覆盖层
   - FEATURED 里换成你要放的几张（文件名对应 img/photos/pXX.jpg）
   - 纯静态墙，不做轮播；主题只决定边框 / 阴影，不动图片本身
   - 整块是 <a>，键盘 / 中键 / 右键都按浏览器默认行为走 */
(function () {
    var wall = document.getElementById('gal-stage');
    if (!wall) return;

    /* 顺序即版面：a 竖幅大图；b 横幅、c 竖图；d 宽条、e 窄条（格子定义见 css/style.css .gal-shot.g-*）
       全部为 WebP 真图；zh/en 是每张作品的一行短注 */
    var FEATURED = [
        { id: 'p19', slot: 'a', zh: '枯叶', en: 'Fallen leaf' },
        { id: 'p21', slot: 'b', zh: '窗外的秋', en: 'Autumn, through glass' },
        { id: 'p27', slot: 'c', zh: '紫色曲面', en: 'Violet surfaces' },
        { id: 'p26', slot: 'd', zh: '锐利进气', en: 'Sharp intake' },
        { id: 'p28', slot: 'e', zh: '灰蓝图纸', en: 'Blueprint' }
    ];
    var HREF = 'html/photos/index.html';

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    function goText() { return isZh() ? '进图集 →' : 'Open set →'; }
    function capText(item) { return isZh() ? item.zh : item.en; }
    function altText(i) { return (isZh() ? '精选照片 ' : 'Selected frame ') + (i + 1) + ' · ' + capText(FEATURED[i]) + ' — ' + goText().replace(' →', ''); }

    var links = FEATURED.map(function (item, i) {
        var a = document.createElement('a');
        a.className = 'gal-shot g-' + item.slot;
        a.href = HREF;
        a.innerHTML = '<img alt="" width="720" height="960">' +
            '<span class="gal-cap"><i></i><span></span></span>' +
            '<span class="gal-go"></span>';
        var img = a.querySelector('img');
        img.src = 'img/photos/' + item.id + '.webp';
        var cap = a.querySelector('.gal-cap');
        cap.querySelector('i').textContent = ('0' + (i + 1)).slice(-2);
        cap.querySelector('span').textContent = capText(item);
        a.querySelector('.gal-go').textContent = goText();
        img.alt = altText(i);
        a.setAttribute('aria-label', altText(i));
        wall.appendChild(a);
        return a;
    });

    function relabel() {
        links.forEach(function (a, i) {
            var item = FEATURED[i];
            a.querySelector('.gal-cap span').textContent = capText(item);
            a.querySelector('.gal-go').textContent = goText();
            var img = a.querySelector('img');
            img.alt = altText(i);
            a.setAttribute('aria-label', altText(i));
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
