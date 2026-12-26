/* index.html 启动动画（原内联脚本，外置以配合 CSP script-src 'self'） */
(function () {
    var boot = document.getElementById('boot');
    var fill = document.getElementById('boot-fill');
    var pct = document.getElementById('boot-pct');
    var step = document.getElementById('boot-step');
    var clock = document.getElementById('boot-clock');

    /* UTC 时钟：和主页右上角同一个口径 */
    function tick() {
        var d = new Date();
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        clock.textContent = p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) + ' UTC';
    }
    tick(); setInterval(tick, 1000);

    /* 右侧读数填真值，不做假数据 */
    var setText = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    setText('sp-vp', window.innerWidth + '×' + window.innerHeight + ' @' + (window.devicePixelRatio || 1) + 'x');
    var th = 'cyber';
    try { var _tm = localStorage.getItem('theme') || 'theme-cyber'; th = _tm === 'auto' ? 'auto' : _tm.replace('theme-', '').replace('-pink', ''); } catch (e) {}
    setText('sp-theme', th);
    var lg = 'en';
    try { lg = localStorage.getItem('lzx.lang') || 'en'; } catch (e) {}
    setText('sp-lang', lg);
    setText('sp-time', new Date().toLocaleTimeString('en-GB', { hour12: false }));
    setText('sp-mods', String(document.scripts.length) + ' js / 1 css');

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var STEPS = [[0, 'initializing'], [26, 'loading fonts'], [54, 'mounting modules'],
                 [78, 'preparing interface'], [99, 'ready']];
    var t0 = performance.now(), DUR = reduce ? 320 : 1150, done = false;

    function go() {
        var p = Math.min(100, (performance.now() - t0) / DUR * 100);
        /* 前段跑得快、尾段收住，读起来像真在加载 */
        var eased = p < 100 ? 100 * (1 - Math.pow(1 - p / 100, 1.7)) : 100;
        fill.style.width = eased.toFixed(1) + '%';
        pct.textContent = Math.round(eased) + '%';
        for (var i = STEPS.length - 1; i >= 0; i--) if (eased >= STEPS[i][0]) { step.textContent = STEPS[i][1]; break; }
        if (p >= 100) { finish(); return; }
        requestAnimationFrame(go);
    }

    function finish() {
        if (done) return; done = true;
        boot.classList.add('done');
        fill.style.width = '100%';
        pct.textContent = '100%';
        step.textContent = 'enter';
        setTimeout(function () {
            boot.classList.add('out');
            setTimeout(function () { window.location.replace('load.html'); }, reduce ? 0 : 260);
        }, reduce ? 0 : 220);
    }

    requestAnimationFrame(go);
    /* 兜底：任何情况下 4s 必须走 */
    setTimeout(finish, 4000);
})();
