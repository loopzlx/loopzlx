/* 照片墙交互：拖动平移 + 惯性 + 滚轮平移 / Ctrl+滚轮缩放 + 点开大图
   纵向无限：每一列各自首尾相接（按本列高度取模），怎么往上拖都没有尽头、也不会露出缝
   图片清单在 PHOTOS 里，换照片时改这个数组（或替换 img/photos/ 下同名文件）即可 */
(function () {
    var PHOTOS = [
        ['p19', 100, 98], ['p20', 1, 1],
        ['p01', 3, 4], ['p02', 4, 5], ['p03', 2, 3], ['p04', 1, 1], ['p05', 4, 3], ['p06', 3, 4],
        ['p07', 2, 3], ['p08', 4, 5], ['p09', 3, 4], ['p10', 4, 5], ['p11', 2, 3], ['p12', 1, 1],
        ['p13', 4, 3], ['p14', 3, 4], ['p15', 2, 3], ['p16', 4, 5], ['p17', 3, 4], ['p18', 4, 5]
    ].map(function (it, i) {
        return { src: '../../img/photos/' + it[0] + '.jpg', rw: it[1], rh: it[2], i: i };
    });

    var MIN_SCALE = 0.62, MAX_SCALE = 1.8;

    var wall = document.getElementById('wall');
    var stage = document.getElementById('stage');
    var countEl = document.getElementById('count');
    var lb = document.getElementById('lightbox');
    var lbImg = document.getElementById('lb-img');
    lbImg.addEventListener('error', function () {
        if (lbImg.dataset.retry) return;
        lbImg.dataset.retry = '1';
        var raw = lbImg.getAttribute('src').split('?')[0];
        lbImg.src = raw + '?r=' + Math.random().toString(36).slice(2, 7);
    });
    var lbCap = document.getElementById('lb-cap');

    var tx = 0, ty = 0, scale = 1, wallW = 0, wallH = 0, cols_ = [];
    var vx = 0, vy = 0, raf = null, dragging = false, captured = false, moved = 0, lastX = 0, lastY = 0, lastT = 0, cur = 0;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------- 一张卡 ---------- */
    function makeCard(p) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shot';
        btn.setAttribute('aria-label', '照片 ' + (p.i + 1));
        var img = document.createElement('img');
        img.src = p.src;
        img.width = p.rw * 100;
        img.height = p.rh * 100;
        img.alt = '';
        img.loading = p.i < 6 ? 'eager' : 'lazy';
        img.decoding = 'async';
        /* 偶发拉图失败（HTTP/2 抖动、图多）时补一次，避免出现空卡 */
        img.addEventListener('error', function () {
            if (img.dataset.retry) return;
            img.dataset.retry = '1';
            img.src = p.src + (p.src.indexOf('?') > -1 ? '&' : '?') + 'r=' + Date.now();
        });
        btn.appendChild(img);
        btn.addEventListener('mouseenter', function () { setCount(p.i); });
        btn.addEventListener('click', function () { if (moved < 6) openLb(p.i); });
        return btn;
    }

    /* ---------- 布局：等高列 + 最短列填充，每列首尾相接 ---------- */
    function build() {
        var vw = window.innerWidth, vh = window.innerHeight;
        var narrow = vw <= 720;
        var colW = narrow ? Math.round((vw - 40) / 2) : Math.round(Math.min(285, Math.max(210, vw * 0.185)));
        var gap = narrow ? 14 : Math.round(colW * 0.19);
        /* 列数取「刚好铺满并溢出一点」，让照片在左右两边咬边，墙才像没边 */
        var cols = narrow ? 2 : Math.max(3, Math.ceil((vw + gap) / (colW + gap)));

        stage.style.setProperty('--col', colW + 'px');
        stage.style.setProperty('--gap', gap + 'px');
        stage.innerHTML = '';
        cols_ = [];

        /* 先把照片分到最短的那一列 */
        var buckets = [], heights = [];
        for (var c = 0; c < cols; c++) { buckets.push([]); heights.push(0); }
        PHOTOS.forEach(function (p) {
            var k = heights.indexOf(Math.min.apply(null, heights));
            buckets[k].push(p);
            heights[k] += colW * p.rh / p.rw + gap;
        });

        wallW = cols * colW + (cols - 1) * gap;
        wallH = Math.max.apply(null, heights) - gap;
        stage.style.width = wallW + 'px';
        stage.style.height = wallH + 'px';

        buckets.forEach(function (items, c) {
            var h = heights[c] - gap;
            var wrapEl = document.createElement('div');
            wrapEl.className = 'colwrap';
            wrapEl.style.left = (c * (colW + gap)) + 'px';

            /* 份数：缩到最小时，首尾也要接得上 */
            var copies = Math.max(2, Math.min(4, Math.ceil(vh / (MIN_SCALE * Math.max(1, h))) + 1));
            for (var k = 0; k < copies; k++) {
                var col = document.createElement('div');
                col.className = 'col';
                if (k) col.style.transform = 'translateY(' + (h * k) + 'px)';
                items.forEach(function (p) { col.appendChild(makeCard(p)); });
                wrapEl.appendChild(col);
            }
            stage.appendChild(wrapEl);
            cols_.push({ el: wrapEl, h: h });
        });

        /* 图多时偶有请求被掐断（不报错也不完成），两次兜底补拉，免得留空卡 */
        [1200, 3500].forEach(function (delay) {
            setTimeout(function () {
                Array.prototype.forEach.call(stage.querySelectorAll('img'), function (im) {
                    if (im.naturalWidth || im.dataset.fixed) return;
                    im.dataset.fixed = '1';
                    var raw = im.getAttribute('src').split('?')[0];
                    im.src = raw + '?r=' + Math.random().toString(36).slice(2, 7);
                });
            }, delay);
        });

        /* 初始：水平居中，从墙顶开始看 */
        tx = (vw - wallW * scale) / 2;
        ty = 0;
        clamp(true);
        apply();
    }

    /* ---------- 边界：横向留着一点溢出就好，纵向交给每列自己循环 ---------- */
    function clamp(hard) {
        var vw = window.innerWidth;
        var w = wallW * scale;
        var pad = hard ? 0 : 80;
        if (w <= vw) tx = (vw - w) / 2;
        else tx = Math.min(pad, Math.max(vw - w - pad, tx));
    }

    function apply() {
        var yu = ty / scale;                       /* 换算回未缩放坐标，再按各列高度取模 */
        cols_.forEach(function (w) {
            var y = yu % w.h;
            if (y > 0) y -= w.h;
            w.el.style.transform = 'translateY(' + y.toFixed(2) + 'px)';
        });
        stage.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,0,0) scale(' + scale.toFixed(4) + ')';
    }

    function setCount(i) {
        cur = i;
        countEl.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + PHOTOS.length;
    }

    /* ---------- 惯性 ---------- */
    function glide() {
        if (reduced) return;
        vx *= 0.93; vy *= 0.93;
        if (Math.abs(vx) < 0.08 && Math.abs(vy) < 0.08) { raf = null; return; }
        tx += vx; ty += vy;
        var bx = tx;
        clamp(false); apply();
        if (bx !== tx) vx = 0;
        raf = requestAnimationFrame(glide);
    }

    /* ---------- 拖动 ---------- */
    wall.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        vx = vy = 0; captured = false;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
    });

    wall.addEventListener('pointermove', function (e) {
        if (!dragging) return;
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
        tx += dx; ty += dy;
        clamp(false); apply();
    });

    function endDrag() {
        if (!dragging) return;
        dragging = false;
        wall.classList.remove('is-drag');
        if (!reduced && (Math.abs(vx) > 0.2 || Math.abs(vy) > 0.2)) raf = requestAnimationFrame(glide);
        setTimeout(function () { moved = 0; }, 0);   /* 拖完的那一下别当成点击 */
    }
    wall.addEventListener('pointerup', endDrag);
    wall.addEventListener('pointercancel', endDrag);

    /* ---------- 滚轮：默认平移，Ctrl/⌘ 缩放 ---------- */
    wall.addEventListener('wheel', function (e) {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
            var k = Math.exp(-e.deltaY * 0.0018);
            var next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * k));
            if (next === scale) return;
            var cx = e.clientX, cy = e.clientY;
            tx = cx - (cx - tx) * (next / scale);
            ty = cy - (cy - ty) * (next / scale);
            scale = next;
            clamp(true);
        } else {
            tx -= e.deltaX;
            ty -= e.deltaY;
            clamp(false);
        }
        apply();
    }, { passive: false });

    /* ---------- 键盘 / 双击复位 ---------- */
    window.addEventListener('keydown', function (e) {
        if (!lb.hidden) return;
        var s = 90;
        if (e.key === 'ArrowLeft') { tx += s; clamp(false); apply(); }
        else if (e.key === 'ArrowRight') { tx -= s; clamp(false); apply(); }
        else if (e.key === 'ArrowUp') { ty += s; apply(); }
        else if (e.key === 'ArrowDown') { ty -= s; apply(); }
        else if (e.key === '0') { scale = 1; build(); }
    });
    wall.addEventListener('dblclick', function (e) {
        if (e.target.closest('.shot')) return;
        scale = 1; build();
    });

    window.addEventListener('resize', function () {
        var keep = scale;
        build();
        scale = keep; clamp(true); apply();
    });

    /* ---------- 大图 ---------- */
    function openLb(i) {
        var p = PHOTOS[i];
        lbImg.src = p.src;
        lbImg.dataset.retry = '';
        lbCap.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + PHOTOS.length;
        lb.hidden = false;
        setCount(i);
        document.body.style.overflow = 'hidden';
    }
    function closeLb() { lb.hidden = true; lbImg.removeAttribute('src'); document.body.style.overflow = ''; }
    function step(d) {
        var n = (cur + d + PHOTOS.length) % PHOTOS.length;
        openLb(n);
    }
    lb.addEventListener('click', function (e) {
        if (e.target === lb || e.target.closest('.lb-close')) closeLb();
        else if (e.target.closest('.lb-prev')) step(-1);
        else if (e.target.closest('.lb-next')) step(1);
    });
    window.addEventListener('keydown', function (e) {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLb();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
    });

    /* ---------- 启动 ---------- */
    setCount(0);
    build();
})();
