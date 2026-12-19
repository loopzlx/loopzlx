/* 作品墙：椭圆环绕轮播（对应参考站的 elliptical rotation chart）
   - 6 张本地预览图排在一个浅椭圆轨道上，靠 sin/cos 定位，按深度给缩放 / 透明度 / 层级
   - 可拖动、可方向键、可点两侧按钮；正面的那张放大并高亮，点它执行对应动作
   - 每 4.2s 自动前进一格，鼠标悬停 / 聚焦 / 拖动时暂停
   - 浅色主题（paper / brutal / sneaker）换 -light.svg 版本，和项目卡片同一套图 */
(function () {
    var stage = document.getElementById('gal-stage');
    if (!stage) return;

    var ITEMS = [
        { zh: 'osu! 复刻', en: 'osu! Clone', art: 'osu-kernel', act: function () { window.OsuWarp && window.OsuWarp.open(); } },
        { zh: 'GameHub', en: 'GameHub', art: 'game-hub', act: function () { window.GameHubWarp && window.GameHubWarp.open(); } },
        { zh: 'Celeste 复刻 + 编辑器', en: 'Celeste Clone + Editor', art: 'celeste-layer', act: function () { window.CelesteWarp && window.CelesteWarp.open(); } },
        { zh: 'Tools 工具箱', en: 'Toolbox', art: 'cyber-terminal', act: function () { window.ToolsWarp && window.ToolsWarp.open(); } },
        { zh: 'Celeste Wiki', en: 'Celeste Wiki', art: 'wiki', act: function () { location.href = 'html/wiki/wiki.html'; } },
        { zh: '存档码', en: 'Save Code', art: 'neural-matrix', act: function () { location.href = 'html/glyph/index.html'; } }
    ];

    var N = ITEMS.length;
    var STEP = Math.PI * 2 / N;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    function isLight() {
        return /theme-(paper|brutal|sneaker)/.test(document.documentElement.className);
    }
    function srcOf(it) {
        var light = isLight();
        return 'img/projects/' + it.art + '-' + (light ? 'light' : 'cyber') + '.svg';
    }

    /* ---- 建卡 ---- */
    var cards = ITEMS.map(function (it, i) {
        var el = document.createElement('article');
        el.className = 'gal-card';
        el.setAttribute('role', 'group');
        el.setAttribute('aria-roledescription', 'slide');
        el.tabIndex = -1;
        el.innerHTML = '<img alt="" decoding="async" loading="lazy" width="600" height="400">' +
            '<div class="gal-cap"><b></b><span class="gal-open"></span><i></i></div>';
        el.querySelector('img').src = srcOf(it);
        el.querySelector('img').alt = isZh() ? it.zh + ' 预览图' : it.en + ' preview';
        el.querySelector('.gal-cap b').textContent = isZh() ? it.zh : it.en;
        el.querySelector('.gal-cap i').textContent = ('0' + (i + 1)).slice(-2);
        el.querySelector('.gal-open').textContent = isZh() ? '打开 →' : 'open →';
        el.addEventListener('click', function (e) {
            if (dragged) return;
            var idx = cards.indexOf(el);
            var front = frontIndex();
            if (idx !== front) { goTo(idx); return; }
            try { it.act(); } catch (err) {}
        });
        el.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            el.click();
        });
        stage.appendChild(el);
        return el;
    });

    var idxEl = document.getElementById('gal-idx');
    var angle = 0, target = 0, raf = null, timer = null, dragging = false, dragged = false, startX = 0, lastX = 0, hovering = false;

    function frontIndex() {
        /* 第 i 张卡的角度是 angle - i*STEP，等于 0 时在最前面 */
        var a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        var k = Math.round(a / STEP) % N;
        return (k + N) % N;
    }
    function goTo(i) {
        var cur = frontIndex();
        var d = i - cur;
        if (d > N / 2) d -= N;
        if (d < -N / 2) d += N;
        target = angle + d * STEP;
        setTimer();
    }
    function stepBy(dir) {
        target += dir * STEP;
        setTimer();
    }

    function layout() {
        var w = stage.clientWidth || 900;
        var RX = w < 560 ? w * 0.33 : Math.min(w * 0.36, 372);
        var RY = w < 560 ? 32 : Math.max(30, Math.min(w * 0.058, 58));
        return { RX: RX, RY: RY };
    }

    function paint() {
        var g = layout();
        var front = frontIndex();
        for (var i = 0; i < N; i++) {
            var a = angle - i * STEP;
            var depth = Math.cos(a);                       /* 1 = 最前 */
            var x = Math.sin(a) * g.RX;
            var y = depth * g.RY;
            var k = 0.5 + 0.5 * (depth + 1) / 2;
            var el = cards[i];
            el.style.transform = 'translate(-50%,-50%) translate3d(' + x.toFixed(2) + 'px,' + (y - 6).toFixed(2) + 'px,0)' +
                ' rotateY(' + (-Math.sin(a) * 16).toFixed(2) + 'deg) scale(' + k.toFixed(3) + ')';
            el.style.opacity = (0.42 + 0.58 * (k - 0.5) / 0.5).toFixed(3);
            el.style.zIndex = String(100 + Math.round(depth * 50));
            el.classList.toggle('is-front', i === front);
            el.setAttribute('aria-current', i === front ? 'true' : 'false');
        }
        if (idxEl) idxEl.textContent = ('0' + (front + 1)).slice(-2) + ' / 0' + N;
    }

    function tick() {
        var delta = target - angle;
        if (reduced) angle = target;
        else {
            angle += delta * 0.14;
            if (Math.abs(delta) < 0.0015) angle = target;
        }
        paint();
        raf = requestAnimationFrame(tick);
    }

    function setTimer() {
        if (timer) clearTimeout(timer);
        if (reduced) return;
        timer = setTimeout(function () {
            if (!hovering && !dragging && !document.hidden) { target += STEP; setTimer(); }
            else setTimer();
        }, 4200);
    }

    /* ---- 拖动 ---- */
    stage.addEventListener('pointerdown', function (e) {
        dragging = true; dragged = false; startX = lastX = e.clientX;
        stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
        stage.classList.add('is-drag');
    });
    stage.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - lastX;
        if (Math.abs(e.clientX - startX) > 4) dragged = true;
        lastX = e.clientX;
        target -= dx * 0.006;
        if (reduced) angle = target;
    });
    function endDrag() {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove('is-drag');
        target = Math.round(target / STEP) * STEP;       /* 吸附到最近一格 */
        setTimer();
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
    });

    var ctrl = document.querySelectorAll('[data-gal]');
    Array.prototype.forEach.call(ctrl, function (btn) {
        btn.addEventListener('click', function () { stepBy(btn.dataset.gal === 'next' ? 1 : -1); });
    });

    stage.addEventListener('mouseenter', function () { hovering = true; });
    stage.addEventListener('mouseleave', function () { hovering = false; });
    stage.addEventListener('focusin', function () { hovering = true; });
    stage.addEventListener('focusout', function () { hovering = false; });

    /* ---- 跟随语言 / 主题 ---- */
    function relabel() {
        cards.forEach(function (el, i) {
            var it = ITEMS[i];
            el.querySelector('.gal-cap b').textContent = isZh() ? it.zh : it.en;
            el.querySelector('.gal-open').textContent = isZh() ? '打开 →' : 'open →';
            el.querySelector('img').alt = isZh() ? it.zh + ' 预览图' : it.en + ' preview';
        });
    }
    var wasLight = isLight();
    function reskin() {
        var light = isLight();
        if (light === wasLight) return;          /* 只是别的 class 变了，不重载图 */
        wasLight = light;
        cards.forEach(function (el, i) { el.querySelector('img').src = srcOf(ITEMS[i]); });
    }
    window.addEventListener('lzx-language-change', relabel);
    window.addEventListener('lzx-theme-change', reskin);
    /* 主题也可能被别处直接改 class，兜个底 */
    new MutationObserver(reskin).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    paint();
    raf = requestAnimationFrame(tick);
    setTimer();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });
})();
