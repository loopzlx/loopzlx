/* 照片墙交互：拖动平移 + 惯性 + 滚轮平移 / Ctrl+滚轮缩放 + 点开大图
   两个方向都无限：横向上整面墙按「总宽 Wt」首尾相接，纵向每一列按「本列高度 h」首尾相接
   —— 拖到哪都不会露出边界、也不会看到尽头。列高用真实布局量出来（offsetHeight），
   不做浮点累加，所以副本之间不会有 1px 级错位、更不会重叠。
   图片清单在 PHOTOS 里，换照片时改这个数组（或替换 img/photos/ 下同名文件）即可 */
(function () {
    var PHOTOS = [
        ['p19', 100, 98], ['p20', 1, 1],
        ['p21', 1169, 730], ['p22', 1200, 1444], ['p23', 912, 461],
        ['p24', 1086, 1448], ['p25', 1200, 960],
        ['p01', 3, 4], ['p02', 4, 5], ['p03', 2, 3], ['p04', 1, 1], ['p05', 4, 3], ['p06', 3, 4],
        ['p07', 2, 3], ['p08', 4, 5], ['p09', 3, 4], ['p10', 4, 5], ['p11', 2, 3], ['p12', 1, 1],
        ['p13', 4, 3], ['p14', 3, 4], ['p15', 2, 3], ['p16', 4, 5], ['p17', 3, 4], ['p18', 4, 5]
    ].map(function (it, i) {
        return { src: '../../img/photos/' + it[0] + '.jpg', rw: it[1], rh: it[2], i: i };
    });

    var MIN_SCALE = 0.72, MAX_SCALE = 1.8;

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

    /* m：横向循环相位（屏幕 px，0 ≤ m < P）　sy：纵向滚动量（未缩放 px，各列按自己高度取模） */
    var m = 0, sy = 0, scale = 1;
    var Wt = 0, step = 0, colW = 0, gap = 0, colsN = 0, maxH = 0;
    var cols_ = [];
    var vx = 0, vy = 0, raf = null, dragging = false, captured = false, moved = 0, lastX = 0, lastY = 0, lastT = 0, cur = 0;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* 双指缩放：自己接管，别让浏览器整体缩放（那会触发 resize → 重建整墙，屏幕就闪） */
    var pts = {}, pinch = null, pinchN = 0;

    function mod(v, n) { return ((v % n) + n) % n; }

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
        img.loading = 'eager';
        img.decoding = 'async';
        img.draggable = false;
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

    /* ---------- 一列：先量真实高度，再按高度铺副本 ---------- */
    function addColumn(items, left) {
        var wrap = document.createElement('div');
        wrap.className = 'colwrap';
        wrap.style.left = left + 'px';

        var first = document.createElement('div');
        first.className = 'col';
        items.forEach(function (p) { first.appendChild(makeCard(p)); });
        wrap.appendChild(first);
        stage.appendChild(wrap);

        /* 关键：用真实布局高度，别用估算值——估算差 1px，副本叠三层就是看得见的错位
           注意周期是「列高 + 间距」：列高里不含末尾那道 gap，直接用 h 会让接缝处少一条 51px 的缝 */
        var h = first.getBoundingClientRect().height / (scale || 1) || 1;
        var period = h + gap;

        /* 份数：缩到最小时首尾也接得上（不用多，多一份就是多一批 DOM） */
        var need = (window.innerHeight / MIN_SCALE) + 16;
        var copiesY = Math.max(2, Math.min(4, Math.ceil(need / period) + 1));
        for (var k = 1; k < copiesY; k++) {
            var col = document.createElement('div');
            col.className = 'col';
            col.style.transform = 'translateY(' + (period * k).toFixed(1) + 'px)';
            col.setAttribute('aria-hidden', 'true');
            items.forEach(function (p) {
                var c = makeCard(p);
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
        PHOTOS.forEach(function (p) {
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
                pick = PHOTOS[cursor % PHOTOS.length];
                cursor++; tries++;
            } while (tries < PHOTOS.length && buckets[low].indexOf(pick) > -1);
            if (buckets[low].indexOf(pick) > -1) break;
            buckets[low].push(pick);
            heights[low] += colW * pick.rh / pick.rw + gap;
        }

        /* 横向份数：缩到最小时一屏也要铺满，再留一份当接缝 */
        var copiesX = Math.max(2, Math.min(4, Math.ceil(vw / (Wt * MIN_SCALE)) + 1));

        maxH = 0;
        for (var kx = 0; kx < copiesX; kx++) {
            for (var c2 = 0; c2 < colsN; c2++) {
                var h = addColumn(buckets[c2], kx * Wt + c2 * step);
                if (h > maxH) maxH = h;
            }
        }

        stage.style.width = (copiesX * Wt) + 'px';
        stage.style.height = maxH + 'px';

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

        /* 初始：整墙左右各溢出一半余量（照片咬边），纵向从顶开始 */
        m = Math.max(0, (Wt * scale - vw) / 2);
        sy = 0;
        apply();
        relayout();
    }

    /* 用真实渲染高度（含小数）重算副本位移：
       首次测量可能早于图片/字体完成，一旦列高有变化就重排，避免副本叠在一起或裂开 */
    function relayout() {
        var s = scale || 1;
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
        var P = Wt * scale;
        m = mod(m, P);
        stage.style.transform = 'translate3d(' + (-m).toFixed(2) + 'px,0,0) scale(' + scale.toFixed(4) + ')';
        for (var i = 0; i < cols_.length; i++) {
            var c = cols_[i];
            var y = -mod(sy, c.p);
            if (y > -0.01 && y < 0) y = 0;
            c.el.style.transform = 'translateY(' + y.toFixed(2) + 'px)';
        }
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
        m -= vx; sy -= vy;
        apply();
        raf = requestAnimationFrame(glide);
    }

    /* ---------- 拖动 ---------- */
    wall.addEventListener('pointerdown', function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        pinchN = Object.keys(pts).length;
        if (pinchN >= 2) {
            /* 双指：停掉拖拽与惯性，改成以两指中点为锚点缩放 */
            dragging = false; captured = false; wall.classList.remove('is-drag');
            vx = vy = 0;
            if (raf) { cancelAnimationFrame(raf); raf = null; }
            var a = Object.keys(pts).slice(0, 2).map(function (k) { return pts[k]; });
            pinch = { d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s0: scale };
            return;
        }
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        vx = vy = 0; captured = false;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
    });

    wall.addEventListener('pointermove', function (e) {
        if (pts[e.pointerId]) { pts[e.pointerId] = { x: e.clientX, y: e.clientY }; }
        if (pinch && Object.keys(pts).length >= 2) {
            var a = Object.keys(pts).slice(0, 2).map(function (k) { return pts[k]; });
            var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
            zoomAt(Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinch.s0 * d / pinch.d0)), (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2);
            apply();
            return;
        }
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
        m -= dx; sy -= dy;
        apply();
    });

    function endDrag() {
        if (!dragging) return;
        dragging = false;
        wall.classList.remove('is-drag');
        if (!reduced && (Math.abs(vx) > 0.2 || Math.abs(vy) > 0.2)) raf = requestAnimationFrame(glide);
        setTimeout(function () { moved = 0; }, 0);   /* 拖完的那一下别当成点击 */
    }
    function dropPtr(e) {
        delete pts[e.pointerId];
        if (Object.keys(pts).length < 2) pinch = null;
    }
    wall.addEventListener('pointerup', function (e) { dropPtr(e); endDrag(); });
    wall.addEventListener('pointercancel', function (e) { dropPtr(e); endDrag(); });

    /* ---------- 滚轮：默认平移，Ctrl/⌘ 缩放（以光标为锚点） ---------- */
    function zoomAt(next, cx, cy) {
        if (next === scale) return;
        /* 横向：保持光标下的那一点不动 */
        var P0 = Wt * scale;
        var xContent = (cx + m) / scale;
        /* 纵向：找到光标所在的那一列，用它的当前偏移把光标下的内容钉住 */
        var xc = (cx + m) / scale;                        /* 屏幕 → 内容坐标 */
        var kx = Math.floor(xc / Wt);
        var ci = Math.max(0, Math.min(colsN - 1, Math.floor((xc - kx * Wt) / step)));
        var h = cols_[ci] ? cols_[ci].h : maxH;
        var yOffset = -mod(sy, h);
        var yContent = (cy - yOffset) / scale;

        scale = next;
        var P1 = Wt * scale;
        m = mod(xContent * scale - cx, P1);
        var yNew = cy - yContent * scale;
        sy = -yNew;
    }

    wall.addEventListener('wheel', function (e) {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
            var k = Math.exp(-e.deltaY * 0.0018);
            zoomAt(Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * k)), e.clientX, e.clientY);
        } else {
            m -= e.deltaX;
            sy -= e.deltaY;
        }
        apply();
    }, { passive: false });

    /* ---------- 键盘 / 双击复位 ---------- */
    window.addEventListener('keydown', function (e) {
        if (!lb.hidden) return;
        var s = 90;
        if (e.key === 'ArrowLeft') { m += s; apply(); }
        else if (e.key === 'ArrowRight') { m -= s; apply(); }
        else if (e.key === 'ArrowUp') { sy += s; apply(); }
        else if (e.key === 'ArrowDown') { sy -= s; apply(); }
        else if (e.key === '0') { scale = 1; apply(); }
    });
    wall.addEventListener('dblclick', function (e) {
        if (e.target.closest('.shot')) return;
        scale = 1; apply();
    });

    var rzTimer = null, lastVW = window.innerWidth, lastVH = window.innerHeight;
    window.addEventListener('resize', function () {
        /* 手指缩放时浏览器也会发 resize，这里直接吞掉，避免重建造成闪屏 */
        if (pinch) return;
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
            var keepScale = scale, keepM = m, keepSy = sy;
            build();
            scale = keepScale; m = keepM; sy = keepSy; apply();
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
        var p = PHOTOS[i];
        lbImg.src = p.src;
        lbImg.dataset.retry = '';
        lbCap.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + PHOTOS.length;
        lb.hidden = false;
        setCount(i);
        document.body.style.overflow = 'hidden';
    }
    function closeLb() { lb.hidden = true; lbImg.removeAttribute('src'); document.body.style.overflow = ''; }
    function stepLb(d) {
        openLb((cur + d + PHOTOS.length) % PHOTOS.length);
    }
    lb.addEventListener('click', function (e) {
        if (e.target === lb || e.target.closest('.lb-close')) closeLb();
        else if (e.target.closest('.lb-prev')) stepLb(-1);
        else if (e.target.closest('.lb-next')) stepLb(1);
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
    setCount(0);
    build();
})();
