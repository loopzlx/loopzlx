/* 静态全文页（blog/p/<slug>.html）：记录已读，并在读完「建站实录」全系列时解锁成就。
   独立页有 achievements.js 就直接解锁；在覆盖层 iframe 里则通知父页或写入待解锁队列。 */
(function () {
    var m = /\/p\/([^/?#]+)\.html/.exec(location.pathname);
    if (!m) return;
    var slug = decodeURIComponent(m[1]);
    var read = {};
    try { read = JSON.parse(localStorage.getItem('lzx.blog.read') || '{}') || {}; } catch (e) { read = {}; }
    if (!read[slug]) { read[slug] = Date.now(); try { localStorage.setItem('lzx.blog.read', JSON.stringify(read)); } catch (e) {} }
    function unlock() {
        if (window.LZXAch && window.LZXAch.unlock) { window.LZXAch.unlock('blog-all'); return; }
        try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'lzx-ach', id: 'blog-all' }, location.origin); } catch (e) {}
        try {
            var q = JSON.parse(localStorage.getItem('lzx.ach.pending') || '[]');
            if (q.indexOf('blog-all') < 0) q.push('blog-all');
            localStorage.setItem('lzx.ach.pending', JSON.stringify(q));
        } catch (e) {}
    }
    if (fetch) {
        fetch('../data/posts.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
            var posts = Array.isArray(j) ? j : (j && j.posts) || [];
            var list = posts.filter(function (p) { return p.series === 'buildlog'; });
            if (list.length && list.every(function (p) { return read[p.slug]; })) unlock();
        }).catch(function () {});
    }
})();
