/* 无 Cookie 访问统计：按需、异步加载不蒜子（busuanzi）公开统计脚本，只展示「本站访问 / 独立访客」两个聚合数。
 * - 不写 cookie，不存 localStorage 标识；脚本本身不含 cookie/localStorage 逻辑（见 tools 文档）。
 * - 隐私开关：localStorage.setItem('lzx.stats', 'off') 后不再加载；window.LZX_ANALYTICS = false 同样跳过。
 * - 本地预览（localhost / 127.0.0.1 / file:）不加载，避免开发时刷高计数。
 * - 统计服务不可用 / 被拦截时，页脚统计块保持隐藏，不出现空格或报错。 */
(function () {
    if (window.LZX_ANALYTICS === false) return;
    if (location.protocol === 'file:') return;
    var host = location.hostname;
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return;
    try { if (localStorage.getItem('lzx.stats') === 'off') return; } catch (e) {}

    function boot() {
        var wrap = document.getElementById('footer-stats');
        if (!wrap) return;
        var timer = null;
        function numeric(id) {
            var el = document.getElementById(id);
            return !!(el && /^\d+$/.test((el.textContent || '').trim()));
        }
        function check() {
            if (numeric('busuanzi_value_site_pv') || numeric('busuanzi_value_site_uv')) {
                if (wrap.hidden) wrap.hidden = false;
                return true;
            }
            return false;
        }
        timer = setInterval(function () {
            if (check() && timer) { clearInterval(timer); timer = null; }
        }, 300);
        setTimeout(function () {
            if (timer) { clearInterval(timer); timer = null; }
            check();
        }, 9000);
        var s = document.createElement('script');
        s.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js';
        s.async = true;
        s.referrerPolicy = 'no-referrer';
        s.onerror = function () {
            if (timer) { clearInterval(timer); timer = null; }
            wrap.hidden = true;
        };
        document.head.appendChild(s);
    }

    if (document.readyState === 'complete') boot();
    else window.addEventListener('load', boot, { once: true });
})();