/* Blog 页面：哈希路由 #/ · #/post/<slug> · #/cat/<x> · #/tag/<x> · #/search/<q> · #/friends（?p=N 分页）。纯静态，GitHub Pages 友好。 */
(function () {
    'use strict';
    var I = window.BlogI18n, t = I.t;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var main = $('#bl-main'), CFG = null, POSTS = [], comments = null, FAV = 'lzx.blog.fav';
    /* 图片加载失败处理：页面 CSP script-src 'self' 不允许内联 onerror，改在容器上捕获 error 事件 */
    if (main) main.addEventListener('error', function (ev) {
        var img = ev.target;
        if (!img || img.tagName !== 'IMG') return;
        if (img.hasAttribute('data-err-remove')) img.remove();
        else if (img.hasAttribute('data-err-broken')) img.classList.add('is-broken');
    }, true);

    /* ---------- 工具 ---------- */
    function fmtDate(d) { var x = new Date(d + 'T00:00:00'); return x.toLocaleDateString(I.lang === 'en' ? 'en-US' : 'zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }); }
    function fmtAgo(d) {
        var t0 = new Date(d + 'T00:00:00').getTime(), diff = Date.now() - t0;
        if (!(diff > 0)) return '';
        var day = 864e5, n;
        if (diff < 36e5) return I.lang === 'en' ? 'just now' : '刚刚';
        if (diff < day) { n = Math.round(diff / 36e5); return I.lang === 'en' ? n + ' h ago' : n + ' 小时前'; }
        n = Math.round(diff / day);
        if (n < 31) return I.lang === 'en' ? n + (n === 1 ? ' day ago' : ' days ago') : n + ' 天前';
        n = Math.round(diff / (30 * day));
        if (n < 13) return I.lang === 'en' ? n + ' mo ago' : n + ' 个月前';
        return I.lang === 'en' ? Math.round(diff / (365 * day)) + ' y ago' : Math.round(diff / (365 * day)) + ' 年前';
    }
    var VIEWS = {};
    /* 阅读量：abacus 公共计数器（按文章 slug 分 key），不依赖自家 Vercel 接口；失败就不显示，不影响正文 */
    var VIEW_BASE = 'https://abacus.jasoncameron.dev';
    function viewNs() { return (CFG && CFG.views && CFG.views.namespace) || 'loopzlx-blog'; }
    function fillViews() {
        var els = [].slice.call(document.querySelectorAll('[data-views]'));
        if (!els.length) return;
        var slugs = [], seen = {};
        els.forEach(function (el) { var s = el.getAttribute('data-views'); if (s && !seen[s]) { seen[s] = 1; slugs.push(s); } });
        slugs.forEach(function (slug) {
            fetch(VIEW_BASE + '/get/' + viewNs() + '/' + encodeURIComponent(slug), { cache: 'no-store' })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) {
                    if (!j || typeof j.value !== 'number' || j.value <= 0) return;
                    VIEWS[slug] = j.value;
                    els.forEach(function (el) {
                        if (el.getAttribute('data-views') !== slug) return;
                        el.textContent = '· ' + (I.lang === 'en' ? j.value + ' views' : j.value + ' 次阅读');
                    });
                }).catch(function () {});
        });
    }
    function hitView(slug) {
        if (!slug || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;   /* 本地预览不污染真实计数 */
        try { if (sessionStorage.getItem('lzx.blog.seen.' + slug)) return; sessionStorage.setItem('lzx.blog.seen.' + slug, '1'); } catch (e) {}
        fetch(VIEW_BASE + '/hit/' + viewNs() + '/' + encodeURIComponent(slug), { cache: 'no-store', keepalive: true }).catch(function () {});
    }
    function getFav() { try { return JSON.parse(localStorage.getItem(FAV) || '[]'); } catch (e) { return []; } }
    function jget(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
    function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    var SERIES = { buildlog: { zh: '建站实录', en: 'Building LOOPZLX' } };
    function seriesOf(p) {
        if (!p.series) return [];
        return POSTS.filter(function (x) { return x.series === p.series; })
            .sort(function (a, b) { return ((a.series_order || 99) - (b.series_order || 99)) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || (a.slug < b.slug ? -1 : 1); });
    }
    function seriesHtml(p) {
        var list = seriesOf(p);
        if (list.length < 2) return '';
        var nm = SERIES[p.series] ? SERIES[p.series][I.lang === 'en' ? 'en' : 'zh'] : p.series;
        return '<section class="bl-series"><h2>' + esc(t('post.series')) + ' · ' + esc(nm) + '<small>' + esc(t('post.series.n', { n: list.length })) + '</small></h2><ol>' +
            list.map(function (x, i) { return '<li' + (x.slug === p.slug ? ' class="is-cur"' : '') + '><a href="#/post/' + esc(x.slug) + '"><b>' + ('0' + (i + 1)).slice(-2) + '</b><span>' + esc(x.title) + '</span></a></li>'; }).join('') + '</ol></section>';
    }
    function seriesIndexHtml() {
        var read = jget('lzx.blog.read');
        return Object.keys(SERIES).map(function (k) {
            var list = POSTS.filter(function (x) { return x.series === k; })
                .sort(function (a, b) { return ((a.series_order || 99) - (b.series_order || 99)) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0); });
            if (list.length < 2) return '';
            var nm = SERIES[k] ? SERIES[k][I.lang === 'en' ? 'en' : 'zh'] : k;
            var n = list.filter(function (x) { return read[x.slug]; }).length;
            return '<section class="bl-series bl-series-index"><h2>' + esc(t('post.series')) + ' · ' + esc(nm) +
                '<small>' + esc(t('post.series.n', { n: list.length })) + ' · ' + esc(t('post.series.read', { n: n, total: list.length })) + '</small></h2><ol>' +
                list.map(function (x, i) {
                    return '<li' + (read[x.slug] ? ' class="is-read"' : '') + '><a href="#/post/' + esc(x.slug) + '"><b>' + ('0' + (i + 1)).slice(-2) + '</b><span>' + esc(x.title) + '</span>' + (read[x.slug] ? '<em aria-hidden="true">✓</em>' : '') + '</a></li>';
                }).join('') + '</ol></section>';
        }).join('');
    }
    function related(p) {
        return POSTS.filter(function (x) { return x.slug !== p.slug; }).map(function (x) {
            var s = x.tags.filter(function (g) { return p.tags.indexOf(g) >= 0; }).length * 2 + (x.category === p.category ? 1 : 0); return { x: x, s: s };
        }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s || (a.x.date < b.x.date ? 1 : -1); }).slice(0, 3).map(function (r) { return r.x; });
    }
    function setFav(a) { try { localStorage.setItem(FAV, JSON.stringify(a)); } catch (e) {} }
    function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
    function slugify(s) { return String(s).toLowerCase().trim().replace(/[^\w一-鿿]+/g, '-').replace(/^-+|-+$/g, '') || 'section'; }
    /* ---------- 按需加载：首屏只拉列表需要的，正文渲染器与评论等看文章时才下载 ---------- */
    var VENDOR = ['../js/vendor/marked.min.js', '../js/vendor/purify.min.js', '../js/vendor/highlight.min.js'];
    var COMMENTS = ['../js/app/oauth.js', '../js/blog/blog-comments.js'];
    var _pVendor = null, _pComments = null;
    function loadSeq(list) {
        return list.reduce(function (p, src) {
            return p.then(function () {
                return new Promise(function (res, rej) {
                    var s = document.createElement('script');
                    s.src = src; s.async = false;
                    s.onload = function () { res(); };
                    s.onerror = function () { rej(new Error(src)); };
                    document.head.appendChild(s);
                });
            });
        }, Promise.resolve());
    }
    function ensureVendor() { return _pVendor || (_pVendor = loadSeq(VENDOR).catch(function (e) { _pVendor = null; throw e; })); }
    function ensureComments() { return _pComments || (_pComments = loadSeq(COMMENTS).catch(function (e) { _pComments = null; })); }
    function fetchJSON(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    function setTitle(s) { document.title = (s ? s + ' · ' : '') + (CFG ? CFG.title : 'LOOPZLX Blog'); }
    function parseHash() {
        var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), q = {};
        if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (p) { var kv = p.split('='); q[kv[0]] = decodeURIComponent(kv[1] || ''); }); h = h.slice(0, qi); }
        var seg = h.split('/').filter(Boolean).map(decodeURIComponent);
        return { seg: seg, q: q };
    }
    function link(parts, q) { return '#/' + parts.map(encodeURIComponent).join('/') + (q && q.p > 1 ? '?p=' + q.p : ''); }
    function cover(p) {
        var inner = p.cover ? '<img loading="lazy" alt="" src="' + esc(p.cover) + '" data-err-remove>' : '';
        return '<div class="bl-cover" style="--h:' + hue(p.slug) + '">' + inner + '<span>' + esc(p.title.slice(0, 1)) + '</span></div>';
    }
    function featureCard(p) {
        var zh = !(window.BlogI18n && window.BlogI18n.lang === 'en');
        return '<article class="bl-feature"><a class="bl-feature-link" href="#/post/' + esc(p.slug) + '">' + cover(p) +
            '<div class="bl-feature-body"><div class="bl-meta"><span class="bl-pin">' + (zh ? '最新' : 'Latest') + '</span>' +
            '<span class="bl-chip bl-chip-cat">' + esc(p.category) + '</span>' +
            '<time>' + esc(fmtDate(p.date)) + '</time><span>· ' + esc(t('post.min', { n: p.minutes })) + '</span></div>' +
            '<h2>' + esc(p.title) + '</h2><p>' + esc(p.description) + '</p>' +
            '<span class="bl-feature-more">' + (zh ? '阅读全文' : 'Read article') + ' <i aria-hidden="true">→</i></span></div></a></article>';
    }
    function card(p) {
        return '<article class="bl-card' + (p.pinned ? ' is-pinned' : '') + '"><a class="bl-card-link" href="#/post/' + esc(p.slug) + '">' + cover(p) +
            '<div class="bl-card-body"><div class="bl-meta">' + (p.pinned ? '<span class="bl-pin">' + esc(t('list.pinned')) + '</span>' : '') + (p.draft ? '<span class="bl-pin">' + esc(t('list.draft')) + '</span>' : '') +
            '<time>' + esc(fmtDate(p.date)) + '</time><span>· ' + esc(t('post.min', { n: p.minutes })) + '</span>' + (fmtAgo(p.date) ? '<span>· ' + esc(fmtAgo(p.date)) + '</span>' : '') + '<span class="bl-views" data-views="' + esc(p.slug) + '"></span></div>' +
            '<h2>' + esc(p.title) + '</h2><p>' + esc(p.description) + '</p></div></a>' +
            '<div class="bl-chips"><a class="bl-chip bl-chip-cat" href="#/cat/' + encodeURIComponent(p.category) + '">' + esc(p.category) + '</a>' +
            p.tags.map(function (x) { return '<a class="bl-chip" href="#/tag/' + encodeURIComponent(x) + '">#' + esc(x) + '</a>'; }).join('') + '</div></article>';
    }

    /* ---------- 列表页 ---------- */
    function renderList(route) {
        var seg = route.seg, page = Math.max(1, +route.q.p || 1), per = CFG.perPage || 8, kind = seg[0], val = seg[1] || '';
        var list = POSTS.slice();
        var filterTxt = '';
        if (kind === 'cat') { list = list.filter(function (p) { return p.category === val; }); filterTxt = t('list.filter.cat', { x: val }); }
        else if (kind === 'tag') { list = list.filter(function (p) { return p.tags.indexOf(val) >= 0; }); filterTxt = t('list.filter.tag', { x: val }); }
        else if (kind === 'search') {
            var qs = val.toLowerCase().split(/\s+/).filter(Boolean);
            list = list.filter(function (p) { var hay = (p.title + ' ' + p.description + ' ' + p.category + ' ' + p.tags.join(' ') + ' ' + p.text).toLowerCase(); return qs.every(function (w) { return hay.indexOf(w) >= 0; }); });
            filterTxt = t('list.filter.q', { x: val });
        }
        var pages = Math.max(1, Math.ceil(list.length / per)); if (page > pages) page = pages;
        var slice = list.slice((page - 1) * per, page * per);
        var feature = (!kind && page === 1 && slice.length) ? slice[0] : null;
        var rest = feature ? slice.slice(1) : slice;
        var cats = {}, tags = {};
        POSTS.forEach(function (p) { cats[p.category] = (cats[p.category] || 0) + 1; p.tags.forEach(function (x) { tags[x] = (tags[x] || 0) + 1; }); });
        var base = kind ? [kind, val] : [];
        var pager = pages > 1 ? '<nav class="bl-pager" aria-label="pagination">' +
            (page > 1 ? '<a class="bl-btn" href="' + link(base, { p: page - 1 }) + '">← ' + esc(t('page.prev')) + '</a>' : '<span></span>') +
            '<span class="bl-muted">' + esc(t('page.of', { p: page, n: pages })) + '</span>' +
            (page < pages ? '<a class="bl-btn" href="' + link(base, { p: page + 1 }) + '">' + esc(t('page.next')) + ' →</a>' : '<span></span>') + '</nav>' : '';
        var seriesBlock = (!kind && page === 1) ? seriesIndexHtml() : '';
        main.innerHTML =
            '<div class="bl-layout"><section class="bl-posts" aria-label="' + esc(t('list.title')) + '">' +
            '<div class="bl-listhead"><h1>' + esc(filterTxt || t('list.title')) + '</h1><span class="bl-muted">' + esc(t('list.count', { n: list.length })) + '</span> <a class="bl-link" href="#/archive">' + esc(t('arch.link')) + '</a>' +
            (filterTxt ? ' <a class="bl-link" href="#/">' + esc(t('list.clear')) + '</a>' : '') + '</div>' +
            seriesBlock +
            (feature ? featureCard(feature) : '') +
            (rest.length ? '<div class="bl-grid">' + rest.map(card).join('') + '</div>' : (!feature ? '<p class="bl-state">' + esc(POSTS.length ? t('state.noresult') : t('state.empty')) + '</p>' : '')) + pager + '</section>' +
            '<aside class="bl-side"><form class="bl-search" role="search" id="bl-sf"><input type="search" id="bl-q" placeholder="' + esc(t('list.search')) + '" value="' + esc(kind === 'search' ? val : '') + '" aria-label="' + esc(t('list.search')) + '"><button class="bl-btn" type="submit" aria-label="search"><i class="fas fa-magnifying-glass"></i></button></form>' +
            '<h3>' + esc(t('list.cats')) + '</h3><ul class="bl-catlist"><li><a href="#/"' + (!kind ? ' class="is-on"' : '') + '>' + esc(t('list.all')) + ' <b>' + POSTS.length + '</b></a></li>' +
            Object.keys(cats).sort().map(function (c) { return '<li><a href="#/cat/' + encodeURIComponent(c) + '"' + (kind === 'cat' && val === c ? ' class="is-on"' : '') + '>' + esc(c) + ' <b>' + cats[c] + '</b></a></li>'; }).join('') + '</ul>' +
            '<h3>' + esc(t('list.tags')) + '</h3><div class="bl-chips">' + Object.keys(tags).sort().map(function (x) { return '<a class="bl-chip' + (kind === 'tag' && val === x ? ' is-on' : '') + '" href="#/tag/' + encodeURIComponent(x) + '">#' + esc(x) + '</a>'; }).join('') + '</div></aside></div>';
        fillViews();
        $('#bl-sf').onsubmit = function (e) { e.preventDefault(); var v = $('#bl-q').value.trim(); location.hash = v ? '#/search/' + encodeURIComponent(v) : '#/'; };
        setTitle(filterTxt);
    }

    /* ---------- 文章页 ---------- */
    var renderer = null;
    function md(src) {
        var used = {};
        var r = new marked.Renderer();
        r.heading = function (a, b, c) {
            var text = typeof a === 'object' ? a.text : a, depth = typeof a === 'object' ? a.depth : b;
            var inner = typeof a === 'object' && this.parser ? this.parser.parseInline(a.tokens) : text;
            var id = slugify(String(text).replace(/<[^>]+>/g, '')); if (used[id]) id += '-' + (++used[id]); else used[id] = 1;
            return '<h' + depth + ' id="' + id + '">' + inner + '<a class="bl-anchor" href="#' + id + '" aria-hidden="true" tabindex="-1" data-anchor="' + id + '">#</a></h' + depth + '>';
        };
        r.code = function (a, b) {
            var code = typeof a === 'object' ? a.text : a, lang = (typeof a === 'object' ? a.lang : b) || '';
            lang = String(lang).split(/\s/)[0]; var out;
            try { out = lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : esc(code); } catch (e) { out = esc(code); }
            return '<div class="bl-code"><div class="bl-code-bar"><span>' + esc(lang || 'text') + '</span><button type="button" data-copy>' + esc(t('code.copy')) + '</button></div><pre><code class="hljs">' + out + '</code></pre></div>';
        };
        r.link = function (a, b, c) {
            var href = typeof a === 'object' ? a.href : a, title = typeof a === 'object' ? a.title : b, txt = typeof a === 'object' && this.parser ? this.parser.parseInline(a.tokens) : c;
            var ext = /^https?:/i.test(href);
            return '<a href="' + esc(href) + '"' + (title ? ' title="' + esc(title) + '"' : '') + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + txt + '</a>';
        };
        r.image = function (a, b, c) {
            var href = typeof a === 'object' ? a.href : a, alt = typeof a === 'object' ? a.text : c;
            return '<img loading="lazy" decoding="async" alt="' + esc(alt || '') + '" src="' + esc(href) + '" data-err-broken>';
        };
        return DOMPurify.sanitize(marked.parse(src, { gfm: true, renderer: r }), { ADD_ATTR: ['target', 'loading', 'decoding', 'data-anchor', 'data-copy'], FORBID_TAGS: ['style', 'iframe', 'form'], FORBID_ATTR: ['onerror', 'onclick'] });
    }
    async function renderPost(slug) {
        var i = POSTS.findIndex(function (p) { return p.slug === slug; });
        if (i < 0) { main.innerHTML = '<p class="bl-state">' + esc(t('state.404')) + '</p><p class="bl-state"><a class="bl-btn" href="#/">' + esc(t('post.back')) + '</a></p>'; setTitle(''); return; }
        var p = POSTS[i], prev = POSTS[i + 1], next = POSTS[i - 1];
        main.innerHTML = '<p class="bl-state">' + esc(t('state.loading')) + '</p>';
        var src; try { var r = await fetch('posts/' + encodeURIComponent(slug) + '.md', { cache: 'no-cache' }); if (!r.ok) throw 0; src = await r.text(); } catch (e) { main.innerHTML = '<p class="bl-state">' + esc(t('state.error')) + '</p>'; return; }
        try { await ensureVendor(); } catch (e) { main.innerHTML = '<p class="bl-state">' + esc(t('state.error')) + '</p>'; return; }
        var html = md(src), faved = getFav().indexOf(slug) >= 0;
        main.innerHTML =
            '<div class="bl-layout bl-layout-post"><article class="bl-article"><a class="bl-link" href="#/">' + esc(t('post.back')) + '</a>' +
            '<header class="bl-ahead"><div class="bl-chips"><a class="bl-chip bl-chip-cat" href="#/cat/' + encodeURIComponent(p.category) + '">' + esc(p.category) + '</a>' + p.tags.map(function (x) { return '<a class="bl-chip" href="#/tag/' + encodeURIComponent(x) + '">#' + esc(x) + '</a>'; }).join('') + '</div>' +
            '<h1>' + esc(p.title) + '</h1><div class="bl-meta"><time>' + esc(fmtDate(p.date)) + '</time><span>· ' + esc(t('post.min', { n: p.minutes })) + '</span>' + (fmtAgo(p.date) ? '<span>· ' + esc(fmtAgo(p.date)) + '</span>' : '') + '<span class="bl-views" data-views="' + esc(p.slug) + '"></span>' +
            (p.updated !== p.date ? '<span>· ' + esc(t('post.updated', { d: fmtDate(p.updated) })) + '</span>' : '') + '<span>· ' + esc(t('post.lang', { x: p.lang })) + '</span></div>' +
            '<div class="bl-actions"><button type="button" class="bl-btn" id="bl-share"><i class="fas fa-link"></i> ' + esc(t('post.share')) + '</button><button type="button" class="bl-btn' + (faved ? ' is-on' : '') + '" id="bl-fav"><i class="fas fa-star"></i> ' + esc(t(faved ? 'post.faved' : 'post.fav')) + '</button><span class="bl-fs" role="group" aria-label="字号"><button type="button" class="bl-btn" id="bl-fs-dec" aria-label="缩小字号">A−</button><button type="button" class="bl-btn" id="bl-fs-inc" aria-label="放大字号">A+</button></span></div></header>' +
            '<div class="bl-md" id="bl-body">' + html + '</div>' +
            seriesHtml(p) +
            '<nav class="bl-pn" aria-label="prev next">' + (prev ? '<a href="#/post/' + esc(prev.slug) + '"><small>← ' + esc(t('post.prev')) + '</small><span>' + esc(prev.title) + '</span></a>' : '<span></span>') + (next ? '<a class="is-next" href="#/post/' + esc(next.slug) + '"><small>' + esc(t('post.next')) + ' →</small><span>' + esc(next.title) + '</span></a>' : '<span></span>') + '</nav>' +
            (function () { var rel = related(p); return rel.length ? '<section class="bl-rel"><h2>' + esc(t('post.related')) + '</h2><div class="bl-pn">' + rel.map(function (x) { return '<a href="#/post/' + esc(x.slug) + '"><small>' + esc(x.category) + '</small><span>' + esc(x.title) + '</span></a>'; }).join('') + '</div></section>' : ''; })() +
            '<div id="bl-comments"></div></article>' +
            '<aside class="bl-side bl-toc-wrap"><details class="bl-toc" open><summary>' + esc(t('post.toc')) + '</summary><ul id="bl-toc"></ul></details></aside></div>';
        fillViews(); hitView(slug);
        (function () {
            var FS = [15, 16, 17, 18, 19], fk = 'lzx.blog.fs', idx = Math.max(0, Math.min(4, +jget(fk) || 1));
            function applyFs() { document.documentElement.style.setProperty('--bl-fs', FS[idx] + 'px'); var a = $('#bl-fs-dec'), b = $('#bl-fs-inc'); if (a) a.disabled = idx === 0; if (b) b.disabled = idx === FS.length - 1; }
            applyFs();
            var fd = $('#bl-fs-dec'), fi = $('#bl-fs-inc');
            if (fd) fd.onclick = function () { idx = Math.max(0, idx - 1); jset(fk, idx); applyFs(); };
            if (fi) fi.onclick = function () { idx = Math.min(FS.length - 1, idx + 1); jset(fk, idx); applyFs(); };
        })();
        (function () {
            var rd = jget('lzx.blog.read'); rd[slug] = Date.now(); jset('lzx.blog.read', rd);
            (function () {
                var list = POSTS.filter(function (x) { return x.series === 'buildlog'; });
                if (!list.length || !list.every(function (x) { return rd[x.slug]; })) return;
                if (window.LZXAch && window.LZXAch.unlock) { window.LZXAch.unlock('blog-all'); return; }
                try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'lzx-ach', id: 'blog-all' }, location.origin); } catch (e) {}
                try {
                    var q = JSON.parse(localStorage.getItem('lzx.ach.pending') || '[]');
                    if (q.indexOf('blog-all') < 0) q.push('blog-all');
                    localStorage.setItem('lzx.ach.pending', JSON.stringify(q));
                } catch (e) {}
            })();
            var saved = +jget('lzx.blog.pos')[slug] || 0;
            if (saved > 0.05 && saved < 0.95) {
                var rb = document.createElement('button'); rb.type = 'button'; rb.className = 'bl-btn bl-resume'; rb.textContent = t('post.resume', { n: Math.round(saved * 100) });
                rb.onclick = function () { var h = document.documentElement.scrollHeight - innerHeight; window.scrollTo({ top: h * saved, behavior: 'smooth' }); rb.remove(); };
                $('#bl-body').insertAdjacentElement('beforebegin', rb);
            }
            var tm = 0; function save() { clearTimeout(tm); tm = setTimeout(function () {
                if (location.hash.indexOf('#/post/' + slug) !== 0) { window.removeEventListener('scroll', save); return; }
                var h = document.documentElement.scrollHeight - innerHeight; if (h <= 0) return;
                var body = $('#bl-body'); if (!body) return; var r = Math.min(1, Math.max(0, scrollY / h));
                var ps = jget('lzx.blog.pos'); ps[slug] = Math.round(r * 1000) / 1000; jset('lzx.blog.pos', ps);
            }, 400); }
            window.addEventListener('scroll', save, { passive: true });
        })();
        setTitle(p.title);
        var md_ = $('#bl-body'), toc = $('#bl-toc'), hs = md_.querySelectorAll('h2,h3');
        toc.innerHTML = Array.prototype.map.call(hs, function (h) { return '<li class="l' + h.tagName.slice(1) + '"><a href="#" data-to="' + h.id + '">' + esc(h.childNodes[0].textContent) + '</a></li>'; }).join('');
        if (!hs.length) $('.bl-toc-wrap').hidden = true;
        /* 目录高亮：跟随当前滚动位置标记正在读的小节 */
        if (hs.length && 'IntersectionObserver' in window) {
            var tocLinks = {}, visible = {};
            Array.prototype.forEach.call(toc.querySelectorAll('a[data-to]'), function (a) { tocLinks[a.getAttribute('data-to')] = a; });
            function mark(id) {
                Object.keys(tocLinks).forEach(function (k) { tocLinks[k].classList.toggle('is-on', k === id); });
            }
            var io = new IntersectionObserver(function (es) {
                es.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
                var first = null;
                Array.prototype.some.call(hs, function (h) { if (visible[h.id]) { first = h.id; return true; } return false; });
                if (first) mark(first);
            }, { rootMargin: '-72px 0px -70% 0px', threshold: 0 });
            Array.prototype.forEach.call(hs, function (h) { io.observe(h); });
            main._tocIO = io;
        }
        if (matchMedia('(max-width: 980px)').matches) $('.bl-toc').removeAttribute('open');   /* 手机上目录默认折叠 */
        main.onclick = function (e) {
            var a = e.target.closest('[data-to],[data-anchor]');
            if (a) { e.preventDefault(); var el = document.getElementById(a.getAttribute('data-to') || a.getAttribute('data-anchor')); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
            var cb = e.target.closest('[data-copy]');
            if (cb) { var code = cb.closest('.bl-code').querySelector('code').innerText; navigator.clipboard && navigator.clipboard.writeText(code).then(function () { cb.textContent = t('code.copied'); setTimeout(function () { cb.textContent = t('code.copy'); }, 1400); }); }
        };
        $('#bl-share').onclick = function () { var b = this; navigator.clipboard && navigator.clipboard.writeText(location.href.split('#')[0].replace(/[^/]*$/, '') + 'p/' + slug + '.html').then(function () { b.lastChild.textContent = ' ' + t('post.copied'); setTimeout(function () { b.lastChild.textContent = ' ' + t('post.share'); }, 1400); }); };
        $('#bl-fav').onclick = function () {
            var f = getFav(), k = f.indexOf(slug); if (k >= 0) f.splice(k, 1); else f.push(slug); setFav(f);
            this.classList.toggle('is-on', k < 0); this.lastChild.textContent = ' ' + t(k < 0 ? 'post.faved' : 'post.fav');
        };
        /* 评论区：脚本还没下就先去拉，拉回来再挂（正文已经能读，不阻塞） */
        if (CFG.comments && CFG.comments.repo) ensureComments().then(function () {
            var box = document.getElementById('bl-comments');   /* 脚本回来时可能已经切走了，重新取一次并判空 */
            if (window.BlogComments && box) comments = BlogComments.mount(box, p, CFG, {});
        });
    }

    /* ---------- 友链 ---------- */
    async function renderFriends() {
        var data = { friends: [] }; try { data = await fetchJSON('data/friends.json'); } catch (e) {}
        var ok = (data.friends || []).filter(function (f) { return f.status === 'approved' && /^https?:\/\//i.test(f.url); });
        var f = CFG.friends || {}, body = '**Name**: \n**URL**: \n**Avatar**: \n**Description**: \n\n- [ ] ' + (I.lang === 'en' ? 'My site links to loopzlx' : '我的站点已添加本站链接');
        var apply = f.applyRepo ? 'https://github.com/' + f.applyRepo + '/issues/new?labels=' + encodeURIComponent(f.applyLabel || 'friend-link') + '&title=' + encodeURIComponent('[friend] ') + '&body=' + encodeURIComponent(body) : '';
        main.innerHTML = '<section class="bl-friends"><h1>' + esc(t('friends.title')) + '</h1>' +
            (ok.length ? '<div class="bl-fgrid">' + ok.map(function (x) {
                var av = x.avatar && /^https?:\/\/|^\.{0,2}\//i.test(x.avatar) ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(x.avatar) + '" data-err-remove>' : '';
                return '<a class="bl-friend" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer"><span class="bl-fav" style="--h:' + hue(x.name) + '">' + av + '<b>' + esc(x.name.slice(0, 1)) + '</b></span><span><strong>' + esc(x.name) + '</strong><small>' + esc(x.description || '') + '</small></span></a>';
            }).join('') + '</div>' : '<p class="bl-state">' + esc(t('friends.empty')) + '</p>') +
            '<div class="bl-apply"><h2>' + esc(t('friends.apply.title')) + '</h2><p>' + esc(t('friends.apply.desc')) + '</p>' + (apply ? '<a class="bl-btn bl-btn-pri" target="_blank" rel="noopener noreferrer" href="' + esc(apply) + '"><i class="fab fa-github"></i> ' + esc(t('friends.apply.btn')) + '</a>' : '') + '</div></section>';
        setTitle(t('friends.title'));
    }

    /* ---------- 路由 ---------- */
    function renderArchive() {
        var by = {}, tags = {};
        POSTS.forEach(function (p) { var k = p.date.slice(0, 7); (by[k] = by[k] || []).push(p); p.tags.forEach(function (x) { tags[x] = (tags[x] || 0) + 1; }); });
        main.innerHTML = '<section class="bl-friends bl-archive"><div class="bl-listhead"><h1>' + esc(t('arch.title')) + '</h1><span class="bl-muted">' + esc(t('list.count', { n: POSTS.length })) + '</span> <a class="bl-link" href="#/">' + esc(t('post.back')) + '</a></div>' +
            '<h3>' + esc(t('arch.tags')) + '</h3><div class="bl-chips">' + Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a] || a.localeCompare(b); }).map(function (x) { return '<a class="bl-chip" href="#/tag/' + encodeURIComponent(x) + '">#' + esc(x) + ' <b>' + tags[x] + '</b></a>'; }).join('') + '</div>' +
            Object.keys(by).sort().reverse().map(function (k) { return '<h3 class="bl-arch-m">' + esc(k) + ' <small>' + by[k].length + '</small></h3><ul class="bl-arch">' + by[k].map(function (p) { return '<li><time>' + esc(p.date.slice(5)) + '</time><a href="#/post/' + esc(p.slug) + '">' + esc(p.title) + '</a></li>'; }).join('') + '</ul>'; }).join('') + '</section>';
        document.title = t('arch.title') + ' · LOOPZLX Blog';
    }
    function route() {
        if (comments && comments.destroy) comments.destroy(); comments = null; main.onclick = null;
        if (main._tocIO) { main._tocIO.disconnect(); main._tocIO = null; }
        var r = parseHash(), s = r.seg[0];
        document.querySelectorAll('.bl-nav a').forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-route') === (s === 'friends' ? 'friends' : 'list')); });
        I.apply(document.querySelector('.bl-top'));
        if (s === 'write') { location.replace('write.html'); return; }
        if (s === 'post' && r.seg[1]) renderPost(r.seg[1]);
        else if (s === 'friends') renderFriends();
        else if (s === 'archive') renderArchive();
        else renderList(r);
        if (s !== 'post' || !location.hash.split('#')[2]) window.scrollTo(0, 0);
        I.apply(document.querySelector('.bl-foot'));
    }

    /* ---------- 顶栏：主题 / 语言 / 进度条 ---------- */
    var themeSel = $('#bl-theme');
    function curTheme() { var m = (document.documentElement.className.match(/theme-[a-z-]+/) || [])[0]; return m || 'theme-cyber'; }
    themeSel.value = curTheme();
    themeSel.onchange = function () {
        document.documentElement.className = document.documentElement.className.replace(/\btheme-[a-z-]+/g, '').trim() + ' ' + themeSel.value;
        try { localStorage.setItem('theme', themeSel.value); } catch (e) {}
    };
    window.addEventListener('storage', function (e) { if (e.key === 'theme' && e.newValue) { document.documentElement.className = document.documentElement.className.replace(/\btheme-[a-z-]+/g, '').trim() + ' ' + e.newValue; themeSel.value = e.newValue; } });
    $('#bl-lang').onclick = function () { I.set(I.lang === 'en' ? 'zh' : 'en'); route(); };
    $('#bl-totop').onclick = function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    var bar = $('#bl-progress');
    window.addEventListener('scroll', function () { var h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; }, { passive: true });

    /* ---------- 图片灯箱：点击文章内图片放大，Esc / 点空白关闭（手机可双指缩放） ---------- */
    document.addEventListener('click', function (e) {
        var im = e.target.closest && e.target.closest('.bl-md img');
        if (!im || im.closest('a')) return;
        e.preventDefault();
        var lb = document.createElement('div'); lb.id = 'bl-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', im.alt || 'image');
        var big = document.createElement('img'); big.src = im.currentSrc || im.src; big.alt = im.alt || '';
        lb.appendChild(big); lb.onclick = function () { lb.remove(); }; document.body.appendChild(lb);
    });

    /* ---------- /write 指令：任意位置敲 /write 进发布页 ---------- */
    var buf = '';
    document.addEventListener('keydown', function (e) {
        var el = e.target || {};
        var tag = String(el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable) return;
        if (e.key === 'Escape' && document.getElementById('bl-lb')) { document.getElementById('bl-lb').remove(); return; }
        if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) { buf = ''; return; }
        buf = (buf + e.key.toLowerCase()).slice(-6);
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
            if (e.key === 's') { var q = $('#bl-q'); if (q) { e.preventDefault(); q.focus(); return; } }
            if (e.key === 'j' || e.key === 'k') {
                var a = e.key === 'j' ? document.querySelector('nav.bl-pn a.is-next') : document.querySelector('nav.bl-pn a:not(.is-next)');
                if (a) { e.preventDefault(); location.hash = a.getAttribute('href'); return; }
            }
        }
        if (buf === '/write') { buf = ''; e.preventDefault(); location.href = 'write.html'; }
    });

    /* 被主页以 iframe 内嵌时：标记一下，隐藏会跳出去的按钮 */
    if (window.top !== window.self) {
        document.body.classList.add('is-embedded');
        var bk = $('#bl-back');
        if (bk) {
            bk.classList.remove('is-hidden');
            bk.onclick = function (e) { e.preventDefault(); try { parent.postMessage({ type: 'lzx-overlay-close' }, location.origin); } catch (x) {} };
        }
    }

    /* ---------- 启动 ---------- */
    I.apply();
    Promise.all([fetchJSON('data/config.json'), fetchJSON('data/posts.json')]).then(function (r) {
        CFG = r[0]; POSTS = (r[1].posts || []);
        if (window.BlogComments && BlogComments.bootReplies) BlogComments.bootReplies(CFG);
        window.addEventListener('hashchange', route); route();
    }).catch(function () { main.innerHTML = '<p class="bl-state">' + esc(t('state.error')) + '</p>'; });
})();
