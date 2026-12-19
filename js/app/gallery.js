/* 作品墙：椭圆环绕轮播
   参考 gitee.com/mao-yongyao/elliptical-rotation-chart 的「椭圆带」思路，但改成真环：
   - 6 张卡按 angle - i*STEP 排在一个浅椭圆上，x = sin(a)*RX，y = cos(a)*RY
   - 深度 depth = cos(a) 决定缩放 / 透明度 / 层级，正面那张最大最实
   - 拖动 / ←→ / 两侧箭头切换，正面的卡片点一下执行动作（复用 Projects 的动作表）
   - 每 4.2s 自动前进一格，悬停 / 聚焦 / 拖动时暂停
   用图：img/projects/*-cyber.svg / *-light.svg，跟 Projects 卡同一套（浅色主题自动换 -light） */
(function () {
    var stage = document.getElementById('gal-stage');
    if (!stage) return;

    var ITEMS = [
        { zh: 'osu! 复刻', en: 'osu! Kernel', art: 'osu-kernel', act: 'osu' },
        { zh: 'GameHub', en: 'Game Hub', art: 'game-hub', act: 'gamehub' },
        { zh: 'Celeste 复刻 + 编辑器', en: 'Celeste Layer', art: 'celeste-layer', act: 'celeste' },
        { zh: 'Cyber Terminal', en: 'Cyber Terminal', art: 'cyber-terminal', act: 'terminal' },
        { zh: '版本日志', en: 'Build Log', art: 'neural-matrix', act: 'changelog' },
        { zh: 'Celeste Wiki', en: 'Celeste Wiki', art: 'wiki', act: 'wiki' }
    ];

    var N = ITEMS.length;
    var STEP = Math.PI * 2 / N;
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    /* 三套封面：粗野用 -brutal（米白点阵 + 黑框 + 黄块），浅色主题用 -light，其余 -cyber */
    function themeSig() {
        var c = document.documentElement.className;
        if (/theme-brutal/.test(c)) return 'brutal';
        return /theme-(paper|sneaker)/.test(c) ? 'light' : 'cyber';
    }
    function srcOf(it) { return 'img/projects/' + it.art + '-' + themeSig() + '.svg'; }

    /* ---- 建卡 ---- */
    var cards = ITEMS.map(function (it, i) {
        var el = document.createElement('article');
        el.className = 'gal-card';
        el.setAttribute('role', 'group');
        el.setAttribute('aria-roledescription', 'slide');
        el.innerHTML = '<img alt="" width="720" height="406">' +
            '<div class="gal-cap"><b></b><span class="gal-open"></span><i></i></div>';
        var img = el.querySelector('img');
        img.src = srcOf(it);
        img.alt = isZh() ? it.zh + ' 预览图' : it.en + ' preview';
        el.querySelector('.gal-cap b').textContent = isZh() ? it.zh : it.en;
        el.querySelector('.gal-open').textContent = isZh() ? '打开 →' : 'open →';
        el.querySelector('.gal-cap i').textContent = ('0' + (i + 1)).slice(-2);
        el.addEventListener('click', function () {
            if (moved) return;
            var at = cards.indexOf(el);
            if (at !== frontIndex()) { goTo(at); return; }
            if (window.__lzxProjectAction) window.__lzxProjectAction(it.act);
        });
        stage.appendChild(el);
        return el;
    });

    var idxEl = document.getElementById('gal-idx');
    var angle = 0, target = 0, timer = null;
    var dragging = false, moved = false, startX = 0, lastX = 0, hovering = false;

    function frontIndex() {
        var a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        return (Math.round(a / STEP) % N + N) % N;
    }
    function goTo(i) {
        var d = i - frontIndex();
        if (d > N / 2) d -= N;
        if (d < -N / 2) d += N;
        target = angle + d * STEP;
        setTimer();
    }
    function stepBy(dir) { target += dir * STEP; setTimer(); }

    function metrics() {
        var w = stage.clientWidth || 900;
        return { RX: Math.min(w * 0.4, 430), RY: Math.max(28, Math.min(w * 0.075, 82)) };
    }

    function paint() {
        var m = metrics(), front = frontIndex(), narrow = stage.clientWidth < 560;
        for (var i = 0; i < N; i++) {
            var a = angle - i * STEP;
            var depth = Math.cos(a), sway = Math.sin(a);
            var k = 0.6 + 0.4 * (depth + 1) / 2;
            var el = cards[i];
            el.style.transform = 'translate(-50%,-50%) translate3d(' + (sway * m.RX).toFixed(2) + 'px,' +
                (depth * m.RY - 8).toFixed(2) + 'px,0) rotateY(' + (-sway * 12).toFixed(2) + 'deg) scale(' + k.toFixed(3) + ')';
            /* 手机宽度放不下整圈，后半圈的卡直接藏掉，只留正面 + 左右两张 */
            var hide = narrow && depth < -0.2;
            /* 前半圈全实（半透明会让后面的卡透上来，像重影），后半圈压到 0.42 当背景层 */
            el.style.opacity = hide ? '0' : (depth < 0 ? '0.42' : '1');
            el.style.pointerEvents = hide ? 'none' : '';
            el.style.zIndex = String(100 + Math.round(depth * 50));
            el.classList.toggle('is-front', i === front);
            el.setAttribute('aria-current', i === front ? 'true' : 'false');
        }
        if (idxEl) idxEl.textContent = ('0' + (front + 1)).slice(-2) + ' / 0' + N;
    }

    function tick() {
        if (reduced) angle = target;
        else {
            angle += (target - angle) * 0.14;
            if (Math.abs(target - angle) < 0.0015) angle = target;
        }
        paint();
        requestAnimationFrame(tick);
    }

    function setTimer() {
        if (timer) clearTimeout(timer);
        if (reduced) return;
        timer = setTimeout(function () {
            if (!hovering && !dragging && !document.hidden) target += STEP;
            setTimer();
        }, 4200);
    }

    /* ---- 拖动：先看有没有真的移动，再抢指针，避免把点击吃掉 ---- */
    stage.addEventListener('pointerdown', function (e) {
        dragging = true; moved = false; startX = lastX = e.clientX;
    });
    stage.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        if (!moved && Math.abs(e.clientX - startX) > 4) {
            moved = true;
            stage.classList.add('is-drag');
            if (stage.setPointerCapture) { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
        }
        if (!moved) return;
        target -= (e.clientX - lastX) * 0.006;
        lastX = e.clientX;
        if (reduced) angle = target;
    });
    function endDrag() {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove('is-drag');
        if (moved) {
            target = Math.round(target / STEP) * STEP;          /* 吸附到最近一格 */
            setTimeout(function () { moved = false; }, 0);      /* 拖动结束后别把下一次点击吃掉 */
        }
        setTimer();
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-gal]'), function (btn) {
        btn.addEventListener('click', function () { stepBy(btn.dataset.gal === 'next' ? 1 : -1); });
    });

    stage.addEventListener('mouseenter', function () { hovering = true; });
    stage.addEventListener('mouseleave', function () { hovering = false; });
    stage.addEventListener('focusin', function () { hovering = true; });
    stage.addEventListener('focusout', function () { hovering = false; });

    var wasSig = themeSig();
    function reskin() {
        var sig = themeSig();
        if (sig === wasSig) return;
        wasSig = sig;
        cards.forEach(function (el, i) {
            var img = el.querySelector('img'), next = srcOf(ITEMS[i]);
            var probe = new Image();
            probe.onload = function () { img.src = next; };
            probe.src = next;
        });
    }

    /* 图全部解码完再显示舞台，避免先刷出一片白卡 */
    Promise.all(cards.map(function (el) {
        var img = el.querySelector('img');
        return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    })).then(function () { stage.classList.add('is-ready'); });

    function relabel() {
        var zh = isZh();
        cards.forEach(function (el, i) {
            var it = ITEMS[i];
            el.querySelector('.gal-cap b').textContent = zh ? it.zh : it.en;
            el.querySelector('.gal-open').textContent = zh ? '打开 →' : 'open →';
            el.querySelector('img').alt = zh ? it.zh + ' 预览图' : it.en + ' preview';
        });
    }
    window.addEventListener('lzx-language-change', relabel);
    window.addEventListener('lzx-theme-change', reskin);
    new MutationObserver(reskin).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    /* 首屏语言是 main.js 后套上去的，lang 一变就跟着换标签 */
    new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    relabel();

    paint();
    requestAnimationFrame(tick);
    setTimer();
})();
