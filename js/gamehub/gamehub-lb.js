/* gamehub-lb.js —— GameHub 排行榜接线：GH.lb.report、lz_* 成绩监听、RANK 视图 */
(function () {
    'use strict';
    var GH = window.GH; if (!GH) return;
    GH.lb = {
        report: function (board, score, extra) {
            if (!window.LZXLB) return Promise.resolve(null);
            return LZXLB.report(board, score, extra).then(function (r) { if (r && r.ok && r.updated && GH.log) GH.log('RANK · ' + board + ' · ' + score); return r; });
        }
    };

    /* BRAIN / REFLEX 在刷新个人最佳时写 lz_* 键：在这里监听并按键名映射到榜 */
    var mapKey = function (k, raw) {
        var m, v;
        try { v = JSON.parse(raw); } catch (e) { return null; }
        if ((m = /^lz_pz_(\d)$/.exec(k))) return v && v.moves ? ['puzzle-' + m[1], v.moves, { sec: v.sec }] : null;
        if ((m = /^lz_sc_(\d)$/.exec(k))) return ['schulte-' + m[1], v];
        if ((m = /^lz_mem_(\d)$/.exec(k))) return ['mem-' + m[1], v];
        if (k === 'lz_reaction_best') return ['reaction', v];
        if (k === 'lz_aim_20') return ['aim-20', v];
        if (k === 'lz_seq_best') return ['seq', v];
        return null;
    };
    if (!window.__lzxLbHook) {
        window.__lzxLbHook = true;
        var orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
            orig.apply(this, arguments);
            try { if (this === window.localStorage && !window.__lzxImporting && /^lz_(pz|sc|mem|reaction|aim|seq)/.test(k)) { var r = mapKey(k, v); if (r && GH.lb) GH.lb.report(r[0], r[1], r[2]); } } catch (e) {}
        };
    }

    /* RANK 视图 */
    var sel = document.getElementById('gh-rank-sel'), host = document.getElementById('gh-rank-host'), pnl = null;
    function draw() { if (!window.LZXLB || !sel || !host) return; pnl = LZXLB.panel(host, sel.value, { n: 10 }); }
    if (sel && window.LZXLB) {
        sel.innerHTML = Object.keys(LZXLB.boards).map(function (k) { return '<option value="' + k + '">' + LZXLB.boards[k].name + '</option>'; }).join('');
        sel.onchange = draw;
        var obs = new MutationObserver(function () { var v = document.getElementById('gh-rank'); if (v && v.classList.contains('is-on') && !host.firstChild) draw(); });
        var v0 = document.getElementById('gh-rank'); if (v0) obs.observe(v0, { attributes: true, attributeFilter: ['class'] });
    }
})();
