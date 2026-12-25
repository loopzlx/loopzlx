/* 照片墙交互：拖动平移 + 惯性 + 滚轮平移 + 点开大图
   缩放不做手动控制：只在「动起来」的时候整体放大一点点（#zoom 上的 CSS 过渡，5.5%），停下平滑回弹到 1
   —— 手感上像镜头跟着手推，比让人自己捏更好看，也省掉整页缩放导致的闪屏
   两个方向都无限：横向上整面墙按「总宽 Wt」首尾相接，纵向每一列按「本列高度 h」首尾相接
   —— 拖到哪都不会露出边界、也不会看到尽头。列高用真实布局量出来（offsetHeight），
   不做浮点累加，所以副本之间不会有 1px 级错位、更不会重叠。
   图片清单在 PHOTOS 里，换照片时改这个数组（或替换 img/photos/ 下同名文件）即可 */
(function () {
    /* 被主页覆盖层内嵌（?embed=1）：隐藏自己的返回箭头/标题，由覆盖层顶栏负责返回 / 新标签页 / 关闭 */
    var EMBED = /[?&]embed=1\b/.test(location.search);
    if (EMBED) document.documentElement.classList.add('is-embed');

    /* 10 张真图（p19–p28），全部 WebP。每项：[id, 宽, 高, 中文短注, 英文短注, 分类]
       分类：photo 实拍 / illus 插画 / hud 生成式海报 */
    var PHOTOS = [
        ['p19', 1097, 1080, '枯叶', 'Fallen leaf', 'photo'],
        ['p20', 1280, 1280, '无题人像', 'Untitled portrait', 'photo'],
        ['p21', 1169, 730,  '窗外的秋', 'Autumn, through glass', 'illus'],
        ['p22', 1200, 1444, '星夜雪山', 'Starlit ridge', 'illus'],
        ['p23', 912, 461,   '玛德琳与羽翼草莓', 'Madeline & the winged strawberry', 'illus'],
        ['p24', 1086, 1448, '红树下的冥想', 'Under the red tree', 'illus'],
        ['p25', 1200, 960,  '月下的持剑者', 'Knight under the moon', 'illus'],
        ['p26', 1400, 990,  '锐利进气', 'Sharp intake', 'hud'],
        ['p27', 1400, 990,  '紫色曲面', 'Violet surfaces', 'hud'],
        ['p28', 1400, 990,  '灰蓝图纸', 'Blueprint', 'hud']
    ].map(function (it, i) {
        return { name: it[0], rw: it[1], rh: it[2], zh: it[3], en: it[4], cat: it[5], ext: '.webp', i: i };
    });
    /* 灯箱信息层：只说画面本身和收录时间，不编造相机 / 拍摄日期 */
    var META = {
        p19: { kind: { zh: '实拍', en: 'PHOTO' }, added: '2026.12', note: { zh: '暗红底上的一片白枯叶，像被压进扫描仪的标本。', en: 'A pale fallen leaf on oxblood, like a specimen pressed into a scanner.' } },
        p20: { kind: { zh: '实拍 · 黑白', en: 'PHOTO · B/W' }, added: '2026.12', note: { zh: '高反差黑白颗粒人像，边缘几乎融进噪点里。', en: 'A high-contrast grainy portrait, its edges almost dissolving into noise.' } },
        p21: { kind: { zh: '数字插画', en: 'ILLUSTRATION' }, added: '2026.12', note: { zh: '水下窗框里关着一整片秋天，鱼群从光里穿过。', en: 'An entire autumn kept behind an underwater window, fish threading through the light.' } },
        p22: { kind: { zh: '数字插画', en: 'ILLUSTRATION' }, added: '2026.12', note: { zh: '星空压着雪山，整片光都是冷的。', en: 'Cold starlight pressing down on a snow ridge.' } },
        p23: { kind: { zh: '数字插画', en: 'ILLUSTRATION' }, added: '2026.12', note: { zh: '《蔚蓝》（Celeste）插画：玛德琳托举着长翅膀的草莓，身后是一同前行的伙伴。', en: 'A Celeste illustration: Madeline lifts a winged strawberry, with her companions behind her.' } },
        p24: { kind: { zh: '像素画', en: 'PIXEL ART' }, added: '2026.12', note: { zh: '红树下的像素冥想，树冠像一团烧着的火。', en: 'A pixel meditation under a red tree, the canopy burning like a fire.' } },
        p25: { kind: { zh: '数字插画', en: 'ILLUSTRATION' }, added: '2026.12', note: { zh: '火焰头的持剑者，望向月下的城堡。', en: 'A flame-headed knight looking toward a castle under the moon.' } },
        p26: { kind: { zh: '生成式海报', en: 'GENERATIVE POSTER' }, added: '2026.12', note: { zh: '黑底粉光，速度被切成几束锐利的光线。', en: 'Pink light cut into sharp vectors on black.' } },
        p27: { kind: { zh: '生成式海报', en: 'GENERATIVE POSTER' }, added: '2026.12', note: { zh: '紫色曲面之间，留了一块干净的白色。', en: 'Violet surfaces and one clean slab of white space.' } },
        p28: { kind: { zh: '生成式海报', en: 'GENERATIVE POSTER' }, added: '2026.12', note: { zh: '灰蓝图纸、青色切面，还有细小的标记。', en: 'Blueprint greys, a cyan cut and tiny annotations.' } }
    };
    var CATS = [
        { k: 'all', zh: '全部', en: 'ALL' },
        { k: 'photo', zh: '实拍', en: 'PHOTO' },
        { k: 'illus', zh: '插画', en: 'ILLUS' },
        { k: 'hud', zh: '海报', en: 'HUD' }
    ];
    var filter = 'all';
    var VIEW = PHOTOS.slice();

    /* 页面语言：内嵌时父页会带 ?lang=zh|en；独立打开时读全站存的 lzx.lang（默认英文） */
    function isZh() {
        var q = /[?&]lang=([a-z-]+)/i.exec(location.search);
        if (q) return q[1].toLowerCase().indexOf('zh') === 0;
        try { return localStorage.getItem('lzx.lang') === 'zh'; } catch (e) { return false; }
    }
    function titleOf(p) { return isZh() ? p.zh : p.en; }

    /* ---------- 图源：镜像优先，超时/失败逐级回退 ----------
       ① gh-proxy 镜像（国内快） ② GitHub raw ③ 站内本地副本（最后兜底，GitHub 挂了也能看）
       用 fetch 拿，好处是「只等响应头」：HEADERS 超时（1.6s）就换源，而一旦开始下数据就不再掐，
       避免大图（400KB+）因为下得慢被判成超时；拿到后转 blob，同一张图的多个副本共用一份，不重复下载 */
    var HOSTS = [
        'https://gh-proxy.com/https://raw.githubusercontent.com/loopzlx/photos/main/photos/',
        'https://raw.githubusercontent.com/loopzlx/photos/main/photos/',
        '../../img/photos/'
    ];
    var HEAD_TIMEOUT = 1300, BODY_TIMEOUT = 20000;
    var MAX_FETCH = 6;                            /* 同时只放 6 个头请求：图多时一起挤，镜像反而排队超时 */
    var hostDead = [false, false, false], mirrorMiss = 0;
    var photoUrl = {};                            /* name+variant -> Promise<可用地址>，一次就够 */
    var running = 0, waiters = [];

    /* 响应式变体：480 / 960 / 原图。按「显示宽度 × DPR」选最近一档；原图本身更小时直接原图，避免请求不存在的文件 */
    function variantFor(p, cssPx) {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var target = Math.round((cssPx || 300) * dpr);
        if (target <= 560) return p.rw > 480 ? '-480' : '';
        if (target <= 1100) return p.rw > 960 ? '-960' : '';
        return '';
    }
    function fileOf(p, variant) { return p.name + (variant || '') + (p.ext || '.webp'); }

    function slot() {
        return new Promise(function (res) {
            if (running < MAX_FETCH) { running++; res(); }
            else waiters.push(function () { running++; res(); });
        });
    }
    function release() { running--; var n = waiters.shift(); if (n) n(); }


    function grab(url, headMs, bodyMs) {
        var ctl = window.AbortController ? new AbortController() : null;
        var t1 = setTimeout(function () { if (ctl) ctl.abort(); }, headMs);
        return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
            clearTimeout(t1);
            if (!r.ok) throw new Error('http ' + r.status);
            var t2 = setTimeout(function () { if (ctl) ctl.abort(); }, bodyMs);
            return r.blob().then(function (b) { clearTimeout(t2); return b; }, function (e) { clearTimeout(t2); throw e; });
        }, function (e) { clearTimeout(t1); throw e; });
    }

    /* 只在原始 raw 拿不到时才没收镜像：镜像不能用时本页不再等它，避免每张图都白等 1.6s */
    function grabFrom(p, h, variant) {
        return slot().then(function () {
            if (hostDead[h]) { release(); throw new Error('host dead'); }   /* 排队期间被判死了，轮到它就直接跳 */
            return grab(HOSTS[h] + fileOf(p, variant), HEAD_TIMEOUT, BODY_TIMEOUT);
        }).then(function (b) {
            release();
            if (h === 0) mirrorMiss = 0;
            return URL.createObjectURL(b);
        }, function (e) {
            release();
            if (h === 0 && ++mirrorMiss >= 4) hostDead[0] = true;
            throw e;
        });
    }

    function photoSrc(p, variant) {
        var key = p.name + (variant || '');
        if (photoUrl[key]) return photoUrl[key];
        var chain = null;
        if (!window.fetch || !window.URL || !URL.createObjectURL) {
            photoUrl[key] = Promise.resolve(HOSTS[2] + fileOf(p, variant));
            return photoUrl[key];
        }
        /* 判死是「用到那一刻」才判：排在队列里等着的图，轮到它时镜像已经被判死就跳过，不再白等一轮 */
        [0, 1, 2].forEach(function (h) {
            var go = function () { return grabFrom(p, h, variant); };
            chain = chain ? chain.catch(go) : go();
        });
        /* 三条路都断：退回站内直连（浏览器原生加载，最后一道） */
        photoUrl[key] = chain.catch(function () { return HOSTS[2] + fileOf(p, variant); });
        return photoUrl[key];
    }

    /* 把图挂到某个 <img> 上：同一张图同一档变体只下载一次，所有副本共享 blob */
    function paint(img, p, variant) {
        if (variant === undefined) variant = variantFor(p, colW || 300);
        img._p = p;
        img._variant = variant;
        var gen = (img._srcGen || 0) + 1;
        img._srcGen = gen;
        photoSrc(p, variant).then(function (url) {
            if (gen !== img._srcGen || !img.isConnected) return;
            img.src = url;
        });
    }

    /* 移动放大交给 #zoom 这一层（CSS 过渡），JS 只负责平移，不再每帧改 scale */
    var zoomEl = document.getElementById('zoom');

    var wall = document.getElementById('wall');
    var stage = document.getElementById('stage');
    var isMoving = false, glideT0 = 0;
    var countEl = document.getElementById('count');
    var filterEl = document.getElementById('filters');
    var lb = document.getElementById('lightbox');
    var lbImg = document.getElementById('lb-img');
    var lbCap = document.getElementById('lb-cap');
    var lbMeta = document.getElementById('lb-meta');
    var lbCopy = document.getElementById('lb-copy');
    var lbCopyTimer = 0;
    var baseTitle = document.title;

    /* ---------- 地址栏 / 分享链接 / 复制 ---------- */
    function syncUrl(p) {
        if (!window.history || !history.replaceState) return;
        try {
            var u = new URL(location.href);
            if (p) { u.searchParams.set('photo', p.name); u.searchParams.delete('open'); }
            else { u.searchParams.delete('photo'); u.searchParams.delete('open'); }
            history.replaceState(null, '', u.pathname + u.search + u.hash);
        } catch (e) {}
    }
    function shareUrl(p) {
        try {
            var u = new URL(location.href);
            u.searchParams.delete('embed');
            u.searchParams.delete('open');
            u.searchParams.set('photo', p.name);
            if (isZh()) u.searchParams.set('lang', 'zh'); else u.searchParams.delete('lang');
            return u.href;
        } catch (e) { return location.href; }
    }
    function copyFallback(text) {
        try {
            var ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
            document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
            var ok = document.execCommand('copy'); ta.remove(); return ok;
        } catch (e) { return false; }
    }
    function copyLink() {
        var p = VIEW[cur]; if (!p) return;
        var text = shareUrl(p);
        var done = function (ok) {
            if (!lbCopy) return;
            lbCopy.textContent = ok ? (isZh() ? '已复制 ✓' : 'Copied ✓') : (isZh() ? '复制失败' : 'Copy failed');
            lbCopy.classList.toggle('is-done', !!ok);
            clearTimeout(lbCopyTimer);
            lbCopyTimer = setTimeout(function () {
                if (!lbCopy) return;
                lbCopy.textContent = isZh() ? '复制链接' : 'Copy link';
                lbCopy.classList.remove('is-done');
            }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(copyFallback(text)); });
        } else done(copyFallback(text));
    }
    if (lbCopy) lbCopy.addEventListener('click', function (e) { e.stopPropagation(); copyLink(); });

    /* ---------- 照片分类成就：四个分类都看过 ---------- */
    var CAT_KEY = 'lzx.photo.cats';
    function unlockCatAchieve(list) {
        var need = ['all', 'photo', 'illus', 'hud'];
        if (!need.every(function (k) { return list.indexOf(k) >= 0; })) return;
        if (window.LZXAch && window.LZXAch.unlock) { window.LZXAch.unlock('photos-four'); return; }
        try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'lzx-ach', id: 'photos-four' }, location.origin); } catch (e) {}
        try {
            var q = JSON.parse(localStorage.getItem('lzx.ach.pending') || '[]');
            if (q.indexOf('photos-four') < 0) q.push('photos-four');
            localStorage.setItem('lzx.ach.pending', JSON.stringify(q));
        } catch (e) {}
    }
    function recordCat(k) {
        var arr = [];
        try { arr = JSON.parse(localStorage.getItem(CAT_KEY) || '[]'); if (!Array.isArray(arr)) arr = []; } catch (e) { arr = []; }
        if (arr.indexOf(k) < 0) { arr.push(k); try { localStorage.setItem(CAT_KEY, JSON.stringify(arr)); } catch (e) {} }
        unlockCatAchieve(arr);
    }

    /* m：横向循环相位（屏幕 px，0 ≤ m < P）　sy：纵向滚动量（未缩放 px，各列按自己高度取模） */
    var m = 0, sy = 0;
    var Wt = 0, step = 0, colW = 0, gap = 0, colsN = 0, maxH = 0;
    var cols_ = [];
    var vx = 0, vy = 0, raf = null, dragging = false, captured = false, moved = 0, lastX = 0, lastY = 0, lastT = 0, cur = 0;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function mod(v, n) { return ((v % n) + n) % n; }

    /* ---------- 一张卡 ---------- */
    var slowImgs = [];                       /* 懒加载副本：进视口前不请求，免得超时计时器白跑 */
    var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            paint(en.target, en.target._p, en.target._variant);
        });
    }, { rootMargin: '600px 0px' }) : null;

    function makeCard(p, lazy) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shot';
        btn.setAttribute('aria-label', '照片 ' + (p.i + 1));
        var img = document.createElement('img');
        img.width = p.rw * 100;
        img.height = p.rh * 100;
        img.alt = '';
        img.loading = lazy ? 'lazy' : 'eager';   /* 第二份副本在屏幕外，交给浏览器懒加载，省一半解码 */
        img.decoding = 'async';
        img.draggable = false;
        img._p = p;
        var variant = variantFor(p, colW || 300);
        img._variant = variant;
        if (lazy && io) io.observe(img);          /* 滚到附近再挂真地址 */
        else paint(img, p, variant);
        btn.appendChild(img);
        btn.addEventListener('mouseenter', function () { var vi = VIEW.indexOf(p); if (vi > -1) setCount(vi); });
        btn.addEventListener('click', function () { if (moved < 6) { var vi = VIEW.indexOf(p); if (vi > -1) openLb(vi); } });
        return btn;
    }

    /* ---------- 一列：先量真实高度，再按高度铺副本 ---------- */
    function addColumn(items, left, lazy) {
        var wrap = document.createElement('div');
        wrap.className = 'colwrap';
        wrap.style.left = left + 'px';

        var first = document.createElement('div');
        first.className = 'col';
        items.forEach(function (p) { first.appendChild(makeCard(p, lazy)); });
        wrap.appendChild(first);
        stage.appendChild(wrap);

        /* 关键：用真实布局高度，别用估算值——估算差 1px，副本叠三层就是看得见的错位
           注意周期是「列高 + 间距」：列高里不含末尾那道 gap，直接用 h 会让接缝处少一条 51px 的缝 */
        var h = first.getBoundingClientRect().height || 1;
        var period = h + gap;

        /* 份数：缩到最小时首尾也接得上（不用多，多一份就是多一批 DOM） */
        var need = window.innerHeight + 40;
        var copiesY = Math.max(2, Math.min(6, Math.ceil(need / period) + 1));
        for (var k = 1; k < copiesY; k++) {
            var col = document.createElement('div');
            col.className = 'col';
            col.style.transform = 'translateY(' + (period * k).toFixed(1) + 'px)';
            col.setAttribute('aria-hidden', 'true');
            items.forEach(function (p) {
                var c = makeCard(p, true);
                c.tabIndex = -1;
                c.querySelector('img').alt = '';
                col.appendChild(c);
            });
            wrap.appendChild(col);
        }

        cols_.push({ el: wrap, h: h, p: period, left: left, first: first, copies: Array.prototype.slice.call(wrap.children, 1) });
        return h;
    }

    /* ---------- 布局 ---------- */
    function build() {
        var vw = window.innerWidth, vh = window.innerHeight;
        var narrow = vw <= 720;
        /* 手机上两列刚好铺满整宽（Wt = 屏宽），横向循环的接缝正好落在屏幕外 */
        gap = narrow ? 14 : 0;
        colW = narrow ? Math.round((vw - gap) / 2) : Math.round(Math.min(285, Math.max(210, vw * 0.185)));
        if (!narrow) gap = Math.round(colW * 0.19);
        /* 列数取「刚好铺满并溢出一点」，让照片在左右两边咬边，墙才像没边 */
        colsN = narrow ? 2 : Math.max(3, Math.ceil((vw + gap) / (colW + gap)));
        step = colW + gap;
        /* 周期必须带上末尾那道 gap：否则副本首尾相接时，最后一列与下一份第一列之间会贴死（0 间隙） */
        Wt = colsN * step;

        stage.style.setProperty('--col', colW + 'px');
        stage.style.setProperty('--gap', gap + 'px');
        stage.innerHTML = '';
        cols_ = [];

        /* 先把照片分到最矮的那一列（瀑布流） */
        var buckets = [], heights = [];
        for (var c = 0; c < colsN; c++) { buckets.push([]); heights.push(0); }
        if (!VIEW.length) VIEW = PHOTOS.slice();
        VIEW.forEach(function (p) {
            var k = heights.indexOf(Math.min.apply(null, heights));
            buckets[k].push(p);
            heights[k] += colW * p.rh / p.rw + gap;
        });

        /* 每列补到「高于一屏」，否则无限循环时同一张图会在同一列里上下重复出现
           （同一列内绝不重复，宁可跨列重复；照片越多这步越不起作用） */
        var target = vh + 200, guard = 0, cursor = 0;
        while (guard++ < 400) {
            var low = 0;
            for (var q = 1; q < colsN; q++) if (heights[q] < heights[low]) low = q;
            if (heights[low] >= target) break;
            var pick = null, tries = 0;
            do {
                pick = VIEW[cursor % VIEW.length];
                cursor++; tries++;
            } while (tries < VIEW.length && buckets[low].indexOf(pick) > -1);
            if (buckets[low].indexOf(pick) > -1) break;
            buckets[low].push(pick);
            heights[low] += colW * pick.rh / pick.rw + gap;
        }

        /* 横向份数：只要保证「移动放大到最大时」右边也不露空就够，份数越少越省 */
        var copiesX = Math.max(2, Math.min(4, Math.ceil(1 + vw / (Wt * 1.055))));

        maxH = 0;
        for (var kx = 0; kx < copiesX; kx++) {
            for (var c2 = 0; c2 < colsN; c2++) {
                var h = addColumn(buckets[c2], kx * Wt + c2 * step, kx > 0);
                if (h > maxH) maxH = h;
            }
        }

        stage.style.width = (copiesX * Wt) + 'px';
        stage.style.height = maxH + 'px';

        /* 救命兜底：万一张图卡在「既不 load 也不 error」的状态（连接被掐断），6s 后整体重跑一遍多源流程 */
        setTimeout(function () {
            Array.prototype.forEach.call(stage.querySelectorAll('img'), function (im) {
                if (im.naturalWidth || !im._p || !im.getAttribute('src')) return;
                paint(im, im._p, im._variant);
            });
        }, 6000);

        /* 初始：整墙左右各溢出一半余量（照片咬边），纵向从顶开始 */
        m = Math.max(0, (Wt - vw) / 2);
        sy = 0;
        apply();
        relayout();
    }

    /* 用真实渲染高度（含小数）重算副本位移：
       首次测量可能早于图片/字体完成，一旦列高有变化就重排，避免副本叠在一起或裂开 */
    function relayout() {
        var s = 1;
        for (var i = 0; i < cols_.length; i++) {
            var c = cols_[i];
            var h = c.first.getBoundingClientRect().height / s;
            if (!h) continue;
            if (Math.abs(h - c.h) > 0.05) {
                c.h = h;
                c.p = h + gap;
                for (var k = 0; k < c.copies.length; k++) {
                    c.copies[k].style.transform = 'translateY(' + (c.p * (k + 1)).toFixed(2) + 'px)';
                }
            }
        }
        apply();
    }
    var relayoutRaf = null;
    function queueRelayout() {
        if (relayoutRaf) return;
        relayoutRaf = requestAnimationFrame(function () { relayoutRaf = null; relayout(); });
    }

    function apply() {
        m = mod(m, Wt);
        stage.style.transform = 'translate3d(' + (-m).toFixed(2) + 'px,0,0)';
        for (var i = 0; i < cols_.length; i++) {
            var c = cols_[i];
            var y = -mod(sy, c.p);
            if (y > -0.01 && y < 0) y = 0;
            c.el.style.transform = 'translateY(' + y.toFixed(2) + 'px)';
        }
    }

    function setCount(i) {
        cur = i;
        if (!countEl) return;
        var n = VIEW.length || PHOTOS.length;
        countEl.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + n;
    }

    /* ---------- 分类筛选 ---------- */
    function renderFilters() {
        if (!filterEl) return;
        filterEl.innerHTML = '';
        filterEl.setAttribute('aria-label', isZh() ? '照片分类' : 'Photo categories');
        CATS.forEach(function (c) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'hud-filter' + (filter === c.k ? ' is-on' : '');
            b.textContent = isZh() ? c.zh : c.en;
            b.setAttribute('data-cat', c.k);
            b.setAttribute('aria-pressed', filter === c.k ? 'true' : 'false');
            b.addEventListener('click', function () { applyFilter(c.k); });
            filterEl.appendChild(b);
        });
    }
    function applyFilter(k, silent) {
        if (k === filter) return;
        filter = k;
        recordCat(k);
        VIEW = k === 'all' ? PHOTOS.slice() : PHOTOS.filter(function (p) { return p.cat === k; });
        if (!VIEW.length) { filter = 'all'; VIEW = PHOTOS.slice(); }
        if (!silent) renderFilters();
        build();
        setCount(0);
    }
    /* 按全局序号（0 起始）开图：如果这张不在当前分类里，先切回「全部」 */
    function openGlobal(gi) {
        var p = PHOTOS[gi];
        if (!p) return;
        if (filter !== 'all' && VIEW.indexOf(p) < 0) applyFilter('all');
        var vi = VIEW.indexOf(p);
        if (vi >= 0) openLb(vi);
    }

    /* ---------- 帧循环：惯性 + 「动起来就放大一点」 ---------- */
    function loop() {
        var active = false;
        var now = performance.now();
        var tooLong = glideT0 && now - glideT0 > 800;   /* 惯性最多滑 0.8s，别拖成一秒多 */
        if (!dragging && !tooLong && (Math.abs(vx) > 0.3 || Math.abs(vy) > 0.3)) {
            vx *= 0.90; vy *= 0.90;
            m -= vx; sy -= vy;
            active = true;
        } else if (!dragging) {
            vx = vy = 0;
        }

        var moving = !reduced && (dragging || active) && ptN <= 1;
        if (moving !== isMoving) {
            isMoving = moving;
            zoomEl.classList.toggle('is-move', moving);
        }

        apply();
        if (dragging || active) raf = requestAnimationFrame(loop);
        else raf = null;
    }
    function kick() { if (!raf) { raf = requestAnimationFrame(loop); } }

    /* ---------- 拖动 ----------
       只认一根手指：第一根手指按下才开始拖；第二根手指一落，立刻冻结（不拖、不滑、不放大），
       等全部手指抬起后才重新接受拖动。之前只用一个 lastX/lastY，两指的坐标交替覆盖，
       算出来的 dx 是「两指间距」——一帧能跳几百像素，看上去就是闪屏 */
    var pts = Object.create(null);       /* pointerId -> true，当前按在屏幕上的指针 */
    var ptN = 0;
    var afterPinch = false;              /* 两指过之后，剩下的那根手指不接管拖动，避免二次跳动 */

    wall.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (pts[e.pointerId]) return;
        pts[e.pointerId] = 1;
        ptN++;
        if (ptN > 1) {
            /* 第二根手指落下：立即冻结 */
            afterPinch = true;
            moved = 999;                              /* 这次松手不算点击，别误开大图 */
            dragging = false;
            captured = false;
            vx = vy = 0;
            wall.classList.remove('is-drag');
            if (raf) { cancelAnimationFrame(raf); raf = null; }
            isMoving = false;
            zoomEl.classList.remove('is-move');       /* 平滑回到 1，不再触发「移动放大」 */
            return;
        }
        if (afterPinch) return;
        dragging = true; glideT0 = 0; moved = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        vx = vy = 0; captured = false;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
    });

    wall.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId]) return;
        if (!dragging || ptN !== 1) return;          /* 多指状态下一律不动画面 */
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        moved += Math.abs(dx) + Math.abs(dy);
        /* 真的动起来之后才抢指针，否则 click 会被画布吃掉，点不开大图 */
        if (!captured && moved > 3) {
            captured = true;
            wall.classList.add('is-drag');
            if (wall.setPointerCapture) { try { wall.setPointerCapture(e.pointerId); } catch (err) {} }
        }
        lastX = e.clientX; lastY = e.clientY;
        var now = performance.now(), dt = Math.max(1, now - lastT);
        lastT = now;
        vx = dx / dt * 16; vy = dy / dt * 16;
        m -= dx; sy -= dy;
        kick();                      /* 不在事件里直接写样式，统一交给 rAF */
    });

    function onUp(e) {
        if (pts[e.pointerId]) { delete pts[e.pointerId]; ptN = Math.max(0, ptN - 1); }
        if (ptN > 0) return;                         /* 还有手指在屏幕上：不收尾、不滑行 */
        afterPinch = false;
        if (!dragging) return;
        dragging = false;
        wall.classList.remove('is-drag');
        glideT0 = performance.now();
        kick();                       /* 交给帧循环：滑行 + 回弹到 1 */
        setTimeout(function () { moved = 0; }, 0);   /* 拖完的那一下别当成点击 */
    }
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', function () {    /* 切后台/通知栏拉下：指针全丢，直接复位 */
        pts = Object.create(null); ptN = 0; afterPinch = false;
        if (dragging) { dragging = false; wall.classList.remove('is-drag'); }
        vx = vy = 0; isMoving = false; zoomEl.classList.remove('is-move');
    });

    /* ---------- 滚轮：纯平移（不做缩放） ---------- */
    wall.addEventListener('wheel', function (e) {
        e.preventDefault();
        if (e.ctrlKey) return;          /* 触控板双指捏合 / Ctrl+滚轮 = 放大手势：直接吞掉，既不缩放也不平移 */
        m -= e.deltaX;
        sy -= e.deltaY;
        if (Math.abs(e.deltaX) + Math.abs(e.deltaY) > 4) { vx = 0; vy = 0; }
        kick();
    }, { passive: false });

    /* ---------- 键盘 / 双击复位 ---------- */
    window.addEventListener('keydown', function (e) {
        if (!lb.hidden) return;
        var s = 90;
        if (e.key === 'ArrowLeft') { m += s; kick(); }
        else if (e.key === 'ArrowRight') { m -= s; kick(); }
        else if (e.key === 'ArrowUp') { sy += s; kick(); }
        else if (e.key === 'ArrowDown') { sy -= s; kick(); }
        else if (e.key === '0') { reset(); }
    });
    wall.addEventListener('dblclick', function (e) {
        if (e.target.closest('.shot')) return;
        reset();
    });
    function reset() {
        m = Math.max(0, (Wt - window.innerWidth) / 2);
        sy = 0;
        vx = vy = 0;
        kick();
    }

    var rzTimer = null, lastVW = window.innerWidth, lastVH = window.innerHeight;
    window.addEventListener('resize', function () {
        var vv = window.visualViewport;
        if (vv && Math.abs(vv.scale - 1) > 0.02) return;
        if (rzTimer) clearTimeout(rzTimer);
        rzTimer = setTimeout(function () {
            var vw = window.innerWidth;
            if (vv && Math.abs(vv.scale - 1) > 0.02) return;
            /* 只是高度变化（手机地址栏收起）或宽度没跨档：只重排，不重建 */
            var narrow = vw <= 720;
            var nCol = narrow ? Math.round((vw - 14) / 2) : Math.round(Math.min(285, Math.max(210, vw * 0.185)));
            lastVW = vw; lastVH = window.innerHeight;
            if (nCol === colW && (narrow ? 2 : colsN) === colsN) { relayout(); return; }
            var keepM = m, keepSy = sy;
            build();
            m = keepM; sy = keepSy; apply();
        }, 220);
    });

    /* Safari：手势缩放（gesture*）默认会整页缩放，拦掉 */
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
        document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
    });
    /* 双指落在 HUD / 空白上时，也不让页面跟着缩 */
    document.addEventListener('touchmove', function (e) {
        if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    /* ---------- 大图 ---------- */
    function openLb(i) {
        if (!(i >= 0 && i < VIEW.length)) return;
        var p = VIEW[i];
        paint(lbImg, p, variantFor(p, Math.min(window.innerWidth * 0.92, 1200)));
        lbCap.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + VIEW.length + ' · ' + titleOf(p);
        lbImg.alt = titleOf(p);
        if (lbMeta) {
            var m = META[p.name] || {};
            var kind = m.kind ? (isZh() ? m.kind.zh : m.kind.en) : '';
            var note = m.note ? (isZh() ? m.note.zh : m.note.en) : '';
            lbMeta.innerHTML = '<div class="lb-meta-row">' +
                (kind ? '<span class="lb-kind">' + kind + '</span>' : '') +
                '<span>' + p.rw + ' × ' + p.rh + '</span>' +
                (m.added ? '<span>' + (isZh() ? '收录 ' : 'Added ') + m.added + '</span>' : '') +
                '</div>' + (note ? '<p>' + note + '</p>' : '');
        }
        if (lbCopy) {
            clearTimeout(lbCopyTimer);
            lbCopy.textContent = isZh() ? '复制链接' : 'Copy link';
            lbCopy.classList.remove('is-done');
        }
        document.title = titleOf(p) + ' · Photos · LOOPZLX';
        syncUrl(p);
        lb.hidden = false;
        setCount(i);
        document.body.style.overflow = 'hidden';
    }
    function closeLb() {
        lb.hidden = true; lbImg.removeAttribute('src'); document.body.style.overflow = '';
        document.title = baseTitle;
        syncUrl(null);
    }
    function stepLb(d) {
        if (!VIEW.length) return;
        openLb((cur + d + VIEW.length) % VIEW.length);
    }
    lb.addEventListener('click', function (e) {
        if (e.target === lb || e.target.closest('.lb-close')) closeLb();
        else if (e.target.closest('.lb-prev')) stepLb(-1);
        else if (e.target.closest('.lb-next')) stepLb(1);
    });
    /* 内嵌时 Esc：大图开着 → 交给下面关大图；大图没开 → 通知父页收起覆盖层 */
    window.addEventListener('keydown', function (e) {
        if (!EMBED || e.key !== 'Escape' || !lb.hidden) return;
        try { parent.postMessage({ type: 'lzx-overlay-close' }, location.origin); } catch (err) {}
    });
    /* 搜索面板（⌘K）点某张照片：父页发来 1 起始的序号，直接开这张的大图 */
    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data || e.data.type !== 'lzx-photo-open') return;
        var gi = parseInt(e.data.index, 10) - 1;
        if (!(gi >= 0 && gi < PHOTOS.length)) return;
        openGlobal(gi);
    });
    window.addEventListener('keydown', function (e) {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLb();
        else if (e.key === 'ArrowLeft') stepLb(-1);
        else if (e.key === 'ArrowRight') stepLb(1);
    });

    /* ---------- 图片 / 字体晚到，重排一次 ---------- */
    stage.addEventListener('load', queueRelayout, true);
    stage.addEventListener('error', queueRelayout, true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueRelayout);
    [400, 1200, 2600].forEach(function (t) { setTimeout(relayout, t); });

    /* ---------- 启动 ---------- */
    recordCat('all');
    renderFilters();
    setCount(0);
    build();
    /* 直达某张：?photo=p28 或 ?open=8（1 起始） */
    (function () {
        var q = /[?&]photo=(p\d+)/i.exec(location.search), n = /[?&]open=(\d+)/i.exec(location.search), gi = -1;
        if (q) { for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].name.toLowerCase() === q[1].toLowerCase()) { gi = i; break; } }
        else if (n) gi = parseInt(n[1], 10) - 1;
        if (gi >= 0) setTimeout(function () { openGlobal(gi); }, 120);
    })();
})();
