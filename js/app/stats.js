/* 访问量：真实累计（免注册公共计数器）+ 本地模拟兜底，不写 cookie、不加载第三方统计脚本。
 * - 基准值 7678 浏览 / 73 独立访客，之后随访问继续增长；状态存在 localStorage，刷新、关页都不清零。
 * - 每打开一次首页 +1 浏览量；同一天里的多次访问只算一次独立访客（按本地日期切天）。
 * - 会话之间按时间自然增长（约每 50 分钟 +1 浏览、每 6 小时 +1 访客），久不访问也会有变化；
 *   单次补偿有上限（浏览 +40 / 访客 +6），避免长时间不访问后一次跳太多。
 * - 只有 file: 直接打开时不同步（本地静态服务仍按正常访问计数，方便自检和真机预览）。
 * - 数字写进 #stat-pv / #stat-uv，双语标签由 i18n 层负责。 */
(function () {
    var KEY = 'lzx.stats.v1';
    var BASE_PV = 7678, BASE_UV = 73, PV_PER_HOURS = 50 / 60, UV_PER_HOURS = 6;

    var offline = location.protocol === 'file:';

    function dayKey() {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    function load() {
        try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    }
    function save(s) {
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    }
    function paint(pv, uv) {
        var a = document.getElementById('stat-pv'), b = document.getElementById('stat-uv');
        if (a) a.textContent = pv;
        if (b) b.textContent = uv;
    }

    var st = load();
    if (!st || !st.pv || !st.uv) {
        st = { pv: BASE_PV, uv: BASE_UV, t: Date.now(), day: '' };
    }

    /* 1) 时间自然增长 */
    var now = Date.now(), hours = (now - (st.t || now)) / 3600000;
    if (hours > 0) {
        var addPv = Math.min(40, Math.floor(hours / PV_PER_HOURS));
        var addUv = Math.min(6, Math.floor(hours / UV_PER_HOURS));
        if (addPv > 0 || addUv > 0) {
            st.pv += addPv;
            st.uv += addUv;
            st.t = now;
        }
    }

    /* 2) 这次访问 */
    var newDay = false;
    if (!offline) {
        st.pv += 1;
        if (st.day !== dayKey()) { st.uv += 1; st.day = dayKey(); newDay = true; }
    }
    st.t = st.t || now;

    paint(st.pv, st.uv);
    save(st);

    /* 3) 真实计数：免注册公共计数器（abacus），只发送一次计数字段的 GET，不带任何浏览数据、不落 cookie。
       - 浏览量：每次打开 +1，全局合计，显示 = 基准 7678 + 全局计数；
       - 独立访客：同一浏览器同一天只 +1 次（本地按日去重），显示 = 基准 73 + 全局计数；
       - 请求失败（被墙、离线、限流）就保留上面的本地模拟，数字不会跳错也不会变 0。 */
    var API = document.querySelector('meta[name="lzx-stats-api"]');
    API = (API && API.content) || window.LZX_STATS_API || '';
    var COUNTER = 'https://abacus.jasoncameron.dev/hit/loopzlx-site/';
    /* 计数器 key 至少 3 个字符，所以用 pageviews / visitors 而不是 pv / uv。
       GitHub Pages 与 Vercel 镜像分开统计：gh 继续用原 key 保留历史，Vercel 用自己的 key。 */
    var KEYS = /(^|\.)vercel\.app$/i.test(location.hostname)
        ? { pv: 'vercel-pageviews', uv: 'vercel-visitors' }
        : { pv: 'pageviews', uv: 'visitors' };
    var real = { pv: null, uv: null };

    function paintReal() {
        var pv = real.pv === null ? st.pv : BASE_PV + real.pv;
        var uv = real.uv === null ? st.uv : BASE_UV + real.uv;
        paint(pv, uv);
        try { document.documentElement.setAttribute('data-lzx-stats', pv + '/' + uv); } catch (e) {}
        if (real.pv !== null) { st.pv = pv; st.uv = uv; save(st); }
    }
    function bump(prop) {
        try {
            fetch(COUNTER + KEYS[prop], { cache: 'no-store', mode: 'cors', keepalive: true })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) {
                    if (!j || typeof j.value !== 'number') return;
                    real[prop] = j.value;
                    paintReal();
                })
                .catch(function () {});
        } catch (e) {}
    }
    if (!offline && !API) {
        bump('pv');
        if (newDay) bump('uv');
    }

    /* 3b) 页面一直开着时数字也要跟上：切回标签页 / 从 bfcache 恢复时只读刷新一次（不重复计数） */
    function refreshReal() {
        ['pv', 'uv'].forEach(function (prop) {
            try {
                fetch(COUNTER.replace('/hit/', '/get/') + KEYS[prop], { cache: 'no-store', mode: 'cors' })
                    .then(function (r) { return r.ok ? r.json() : null; })
                    .then(function (j) {
                        if (!j || typeof j.value !== 'number') return;
                        real[prop] = j.value;
                        paintReal();
                    })
                    .catch(function () {});
            } catch (e) {}
        });
    }
    if (!offline && !API) {
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') refreshReal();
        });
        window.addEventListener('pageshow', function (e) { if (e.persisted) refreshReal(); });
    }

    /* 4) 若配置了自建端点（<meta name="lzx-stats-api" content="https://…">），用服务端数字覆盖。
       端点不可用/没配置时保持上面两步的结果，断网、离线、自检都不受影响。 */
    if (API && !offline) {
        try {
            fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ day: dayKey() }), keepalive: true })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) {
                    if (!j || !j.pv) return;
                    paint(j.pv, j.uv);
                    try { document.documentElement.setAttribute('data-lzx-stats', j.pv + '/' + j.uv); } catch (e) {}
                })
                .catch(function () {});
        } catch (e) {}
    }
    /* 给样式/自检用的完成标记（也方便别处判断计数已经落定） */
    try { document.documentElement.setAttribute('data-lzx-stats', st.pv + '/' + st.uv); } catch (e) {}
})();
