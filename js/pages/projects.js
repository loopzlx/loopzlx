/* projects.js —— 作品列表页与详情页渲染（HTML 由 js/pages/projects-data.js 驱动）
 * 两页共用：<script src="projects-data.js"> + 本文件；语言按钮 #st-lang 与站点共用 localStorage['lzx.lang']。 */
(function () {
    'use strict';

    var P = window.LZX_PROJECTS || [];
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var lang = 'en';
    try { lang = localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) {}

    var S = {
        index: {
            zh: {
                title: '作品 · Projects · LOOPZLX',
                desc: 'LOOPZLX 的八个网页作品：osu! 内核、GameHub、蔚蓝复刻、蔚蓝百科、工具箱、博客、字符引擎、存档码。全部纯静态，无框架。',
                eyebrow: 'INDEX // ' + pad(P.length) + ' 项作品',
                h1: '做过的东西。',
                lead: '全部是纯静态、无框架、无外部 CDN 的网页应用。点进任意一项看截图、技术栈和实现细节，也可以直接在站内打开试用。',
                stats: [['08', '个项目'], ['100%', '静态前端'], ['0', '个框架']],
                caseLink: '查看详情',
                open: '站内打开 ↗',
                foot: '每个项目都在这台站点里跑着。'
            },
            en: {
                title: 'Projects · LOOPZLX',
                desc: 'Eight browser projects by LOOPZLX: osu! Kernel, GameHub, Celeste Layer, Celeste Wiki, Tools Suite, Blog, Glyph Engine and Save Code. All static, no framework.',
                eyebrow: 'INDEX // ' + pad(P.length) + ' PROJECTS',
                h1: 'Things I build.',
                lead: 'Everything here is a static web app: no framework, no external CDN, no backend. Open any project for the write-up, stack and implementation notes — or launch it right in the site.',
                stats: [[pad(P.length), 'projects'], ['100%', 'static front-end'], ['0', 'frameworks']],
                caseLink: 'View case',
                open: 'Open live ↗',
                foot: 'Every project here is running on this site.'
            }
        },
        detail: {
            zh: {
                all: '← 全部作品',
                home: '← 主页',
                notFound: '没有找到这个项目',
                backIndex: '返回作品列表',
                overview: '概览',
                highlights: '亮点',
                specs: '实现细节',
                stack: '技术栈',
                console: '在控制台输入',
                copied: '已复制 ✓',
                copy: '点击复制',
                prev: '上一个',
                next: '下一个',
                year: '年份',
                role: '角色',
                status: '状态',
                views: '阅读',
                inAction: '实机画面',
                fromBlog: '相关文章',
                index: '作品'
            },
            en: {
                all: '← All projects',
                home: '← Home',
                notFound: 'Project not found',
                backIndex: 'Back to projects',
                overview: 'Overview',
                highlights: 'Highlights',
                specs: 'Under the hood',
                stack: 'Stack',
                console: 'TRY IN CONSOLE',
                copied: 'COPIED ✓',
                copy: 'click to copy',
                prev: 'Previous',
                next: 'Next',
                year: 'Year',
                role: 'Role',
                status: 'Status',
                views: 'Views',
                inAction: 'In action',
                fromBlog: 'From the blog',
                index: 'Projects'
            }
        }
    };

    function pad(n) { return String(n).length < 2 ? '0' + n : String(n); }
    function tr(o) { return !o ? '' : (typeof o === 'string' ? o : (o[lang] || o.en || '')); }
    function cur() { return S[page][lang] || S[page].en; }
    function toneOf(p) { return p.tone || 'live'; }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }
    function pickCover(p) {
        var cls = document.documentElement.className || '';
        if (/\btheme-(paper|sneaker)\b/.test(cls) && p.coverLight) return p.coverLight;
        if (/\btheme-brutal\b/.test(cls) && p.coverBrutal) return p.coverBrutal;
        return p.cover;
    }
    function pathToRoot() { return '../../'; }
    function detailHref(id) { return 'project-' + encodeURIComponent(id) + '.html'; }
    var OPENMODE_KEY = 'lzx.project.openMode';
    function getOpenMode() { try { return localStorage.getItem(OPENMODE_KEY) === 'tab' ? 'tab' : 'embed'; } catch (e) { return 'embed'; } }
    function setOpenMode(m) { try { localStorage.setItem(OPENMODE_KEY, m === 'tab' ? 'tab' : 'embed'); } catch (e) {} }
    function setMeta(sel, attr, val) {
        var el = document.head.querySelector(sel);
        if (!el) {
            el = document.createElement('meta');
            var m = /^meta\[(property|name)="([^"]+)"\]$/.exec(sel);
            if (m) el.setAttribute(m[1], m[2]);
            document.head.appendChild(el);
        }
        el.setAttribute(attr, val);
    }
    function syncShareMeta(p) {
        var url = new URL(detailHref(p.id), location.href).href;
        var img = new URL('../../assets/og/project-' + encodeURIComponent(p.id) + '.png', location.href).href;
        var title = tr(p.title) + ' · Projects · LOOPZLX';
        var desc = tr(p.tagline);
        var can = document.head.querySelector('link[rel="canonical"]');
        if (!can) { can = document.createElement('link'); can.rel = 'canonical'; document.head.appendChild(can); }
        can.href = url;
        setMeta('meta[property="og:title"]', 'content', title);
        setMeta('meta[property="og:description"]', 'content', desc);
        setMeta('meta[property="og:url"]', 'content', url);
        setMeta('meta[property="og:image"]', 'content', img);
        setMeta('meta[name="twitter:title"]', 'content', title);
        setMeta('meta[name="twitter:description"]', 'content', desc);
        setMeta('meta[name="twitter:image"]', 'content', img);
    }
    function markProjectSeen(p) {
        var seen = {};
        try { seen = JSON.parse(localStorage.getItem('lzx.projects.seen') || '{}') || {}; } catch (e) { seen = {}; }
        if (!seen[p.id]) { seen[p.id] = Date.now(); try { localStorage.setItem('lzx.projects.seen', JSON.stringify(seen)); } catch (e) {} }
        var all = P.every(function (x) { return !!seen[x.id]; });
        if (!all) return;
        if (window.LZXAch && window.LZXAch.unlock) { window.LZXAch.unlock('projects-all'); return; }
        try {
            var q = JSON.parse(localStorage.getItem('lzx.ach.pending') || '[]');
            if (q.indexOf('projects-all') < 0) q.push('projects-all');
            localStorage.setItem('lzx.ach.pending', JSON.stringify(q));
        } catch (e) {}
    }

    var page = document.body.getAttribute('data-page') === 'project' ? 'detail' : 'index';
    var isEmbed = false;
    try { isEmbed = new URLSearchParams(location.search).get('embed') === '1'; } catch (e) {}
    if (isEmbed) document.body.classList.add('is-embed');

    function applyChrome() {
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
        var c = cur();
        document.title = c.title || document.title;
        var md = document.querySelector('meta[name="description"]');
        if (md && c.desc) md.setAttribute('content', c.desc);
        document.querySelectorAll('[data-pr-i]').forEach(function (el) {
            var s = c[el.getAttribute('data-pr-i')];
            if (s != null) el.textContent = s;
        });
        var btn = document.getElementById('st-lang');
        if (btn) btn.textContent = lang === 'en' ? '中文' : 'EN';
        /* 文章标题里 body 的 data-lang 供样式用 */
        document.body.setAttribute('data-lang', lang);
    }

    function coverImg(p, cls) {
        return '<img src="../../' + esc(pickCover(p)) + '" alt="" loading="lazy" width="600" height="400" class="' + cls + '">';
    }

    /* ---------------- 列表页 ---------------- */
    function renderIndex() {
        var list = document.getElementById('pr-list');
        if (!list) return;
        var c = cur();
        var stats = document.getElementById('pr-stats');
        if (stats) {
            stats.innerHTML = c.stats.map(function (s) {
                return '<div class="pr-stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>';
            }).join('');
        }
        list.innerHTML = P.map(function (p) {
            var tags = p.stack.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
            return '<a class="pr-row" href="' + detailHref(p.id) + '" data-pid="' + esc(p.id) + '" aria-haspopup="dialog">' +
                '<span class="pr-num">' + esc(p.num) + '</span>' +
                '<div class="pr-row-main">' +
                    '<div class="pr-row-top"><span class="pr-kicker">' + esc(tr(p.kicker)) + '</span>' +
                        '<span class="pr-status is-' + toneOf(p) + '"><i></i>' + esc(tr(p.status)) + '</span></div>' +
                    '<h2>' + esc(tr(p.title)) + '<em>' + esc(lang === 'zh' ? p.title.en : p.title.zh) + '</em></h2>' +
                    '<p>' + esc(tr(p.tagline)) + '</p>' +
                    '<div class="pr-tags">' + tags + '</div>' +
                '</div>' +
                '<figure class="pr-row-cover">' + coverImg(p, '') + '</figure>' +
                '<span class="pr-row-go" aria-hidden="true">→</span>' +
            '</a>';
        }).join('');
        var foot = document.getElementById('pr-foot');
        if (foot) foot.textContent = c.foot;
        list.onclick = function (e) {
            var a = e.target && e.target.closest ? e.target.closest('.pr-row') : null;
            if (!a) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            var id = a.getAttribute('data-pid');
            if (getOpenMode() === 'tab') {
                window.open(detailHref(id), '_blank', 'noopener,noreferrer');
                return;
            }
            openProject(id, { push: true });
        };
    }

    /* ---------------- 详情页 ---------------- */
    function renderDetail() {
        var root = document.getElementById('pr-detail');
        if (!root) return;
        var c = cur();
        var q = '';
        try { q = new URLSearchParams(location.search).get('id') || ''; } catch (e) {}
        if (!q) q = document.body.getAttribute('data-pid') || '';
        if (!q) { var mm = /\/project-([a-z0-9-]+)\.html$/i.exec(location.pathname); if (mm) q = mm[1]; }
        var p = null, idx = -1;
        for (var i = 0; i < P.length; i++) if (P[i].id === q) { p = P[i]; idx = i; break; }
        if (!p) {
            root.innerHTML = '<div class="pr-miss"><h1>' + esc(c.notFound) + '</h1><p><a class="pr-btn pri" href="projects.html">' + esc(c.backIndex) + '</a></p></div>';
            return;
        }
        document.title = tr(p.title) + ' · Projects · LOOPZLX';
        var md = document.querySelector('meta[name="description"]');
        if (md) md.setAttribute('content', tr(p.tagline));
        syncShareMeta(p);
        markProjectSeen(p);
        if (window.parent && window.parent !== window) {
            try { window.parent.postMessage({ type: 'lzx-project-win', id: p.id }, location.origin); } catch (e) {}
        }
        var prev = P[(idx - 1 + P.length) % P.length], next = P[(idx + 1) % P.length];
        var links = [p.primary].concat(p.links || []).filter(Boolean);

        var ctaHtml = links.map(function (l, k) {
            var ext = l.ext ? ' target="_blank" rel="noopener noreferrer"' : '';
            return '<a class="pr-btn' + (k === 0 ? ' pri' : '') + '" href="' + esc(l.href) + '"' + ext + '>' + esc(tr(l.label)) + (l.ext ? ' ↗' : '') + '</a>';
        }).join('');

        var hlHtml = p.highlights.map(function (h, n) {
            return '<li><span class="pr-hl-n">' + pad(n + 1) + '</span><div><h3>' + esc(tr(h.t)) + '</h3><p>' + esc(tr(h.d)) + '</p></div></li>';
        }).join('');

        var specHtml = p.specs.map(function (s) {
            return '<div class="pr-spec-row"><dt>' + esc(tr(s.k)) + '</dt><dd>' + esc(tr(s.v)) + '</dd></div>';
        }).join('');

        var stackHtml = p.stack.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');

        root.innerHTML =
            '<div class="pr-crumb"><a href="projects.html">' + esc(c.all) + '</a>' +
                '<span>' + esc(p.num) + ' / ' + pad(P.length) + ' · ' + esc(tr(p.kicker)) + '</span></div>' +
            '<header class="pr-hero">' +
                '<span class="pr-eyebrow">' + esc(tr(p.kicker)) + '</span>' +
                '<h1>' + esc(tr(p.title)) + '</h1>' +
                '<p class="pr-tagline">' + esc(tr(p.tagline)) + '</p>' +
                '<dl class="pr-meta">' +
                    '<div><dt>' + esc(c.year) + '</dt><dd>' + esc(p.year) + '</dd></div>' +
                    '<div><dt>' + esc(c.role) + '</dt><dd>' + esc(tr(p.role)) + '</dd></div>' +
                    '<div><dt>' + esc(c.status) + '</dt><dd class="pr-live is-' + toneOf(p) + '"><i></i>' + esc(tr(p.status)) + '</dd></div>' +
                    '<div class="pr-meta-views" hidden><dt>' + esc(c.views) + '</dt><dd id="pr-views" data-project="' + esc(p.id) + '"></dd></div>' +
                '</dl>' +
            '</header>' +
            '<figure class="pr-cover">' + coverImg(p, 'pr-cover-img') + '</figure>' +
            '<div class="pr-cols">' +
                '<div class="pr-body">' +
                    '<section class="pr-sec"><h2>' + esc(c.overview) + '</h2>' +
                        (p.overview[lang] || p.overview.en).map(function (par) { return '<p>' + esc(par) + '</p>'; }).join('') +
                    '</section>' +
                    (p.shot ? '<figure class="pr-shot"><img src="../../' + esc(p.shot) + '" alt="' + esc(tr(p.shotCap) || tr(p.title)) + '" loading="lazy" decoding="async" width="1280" height="800">' +
                        '<figcaption><span><i></i>' + esc(c.inAction) + (tr(p.shotCap) ? ' · ' + esc(tr(p.shotCap)) : '') + '</span><em>1280 × 800</em></figcaption></figure>' : '') +
                    '<section class="pr-sec"><h2>' + esc(c.highlights) + '</h2><ol class="pr-hl">' + hlHtml + '</ol></section>' +
                    '<section class="pr-sec"><h2>' + esc(c.specs) + '</h2><dl class="pr-spec">' + specHtml + '</dl></section>' +
                    '<div id="pr-posts"></div>' +
                '</div>' +
                '<aside class="pr-aside">' +
                    '<div class="pr-card pr-actions">' + ctaHtml + '</div>' +
                    '<div class="pr-card"><h3>' + esc(c.stack) + '</h3><div class="pr-tags">' + stackHtml + '</div></div>' +
                    (p.cmd ? '<button type="button" class="pr-card pr-cmd" id="pr-cmd" data-cmd="' + esc(p.cmd) + '">' +
                        '<span>' + esc(c.console) + '</span><code>' + esc(p.cmd) + '</code><em>' + esc(c.copy) + '</em></button>' : '') +
                '</aside>' +
            '</div>' +
            '<nav class="pr-pn" aria-label="Projects">' +
                '<a href="' + detailHref(prev.id) + '" class="pr-pn-prev"><small>← ' + esc(c.prev) + '</small><b>' + esc(tr(prev.title)) + '</b></a>' +
                '<a href="' + detailHref(next.id) + '" class="pr-pn-next"><small>' + esc(c.next) + ' →</small><b>' + esc(tr(next.title)) + '</b></a>' +
            '</nav>';

        if (isEmbed) root.addEventListener('click', function (e) {
            var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            if (!a) return;
            var h = a.getAttribute('href') || '';
            if (/^project-/.test(h) || h.charAt(0) === '#' || a.target === '_blank') return;
            e.preventDefault();
            try { window.open(a.href, '_blank', 'noopener,noreferrer'); } catch (err) {}
        });
        initViews(p);
        initRelated(p);

        var cmd = document.getElementById('pr-cmd');
        if (cmd) cmd.addEventListener('click', function () {
            var text = cmd.getAttribute('data-cmd') || '';
            var em = cmd.querySelector('em');
            function done() {
                if (!em) return;
                em.textContent = c.copied;
                setTimeout(function () { em.textContent = c.copy; }, 1600);
            }
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
                else done();
            } catch (e) { done(); }
        });
    }

    /* 阅读量：复用博客的 views 代理；失败或没有数据就整项隐藏，不显示 0 或占位 */
    function initViews(p) {
        var el = document.getElementById('pr-views');
        if (!el) return;
        var hide = function () { var box = el.closest('.pr-meta-views'); if (box) box.hidden = true; };
        fetch('../../blog/data/config.json', { cache: 'force-cache' })
            .then(function (r) { if (!r.ok) throw 0; return r.json(); })
            .then(function (cfg) {
                var proxy = cfg && cfg.views && cfg.views.proxy;
                if (!proxy) throw 0;
                var slug = 'project-' + p.id;
                return fetch(proxy + '?slugs=' + encodeURIComponent(slug), { cache: 'no-store' })
                    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
                    .then(function (d) {
                        var n = d && d[slug];
                        if (typeof n !== 'number' || n <= 0) { hide(); return; }
                        if (!document.body.contains(el)) return;
                        var box = el.closest('.pr-meta-views'); if (box) box.hidden = false;
                        el.textContent = n.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US');
                        try {
                            if (!sessionStorage.getItem('lzx.pjseen.' + slug)) {
                                sessionStorage.setItem('lzx.pjseen.' + slug, '1');
                                fetch(proxy, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: slug }) }).catch(function () {});
                            }
                        } catch (e) {}
                    });
            })
            .catch(hide);
    }

    /* 相关文章：项目可指定 slug 列表，否则退化为博客最新两篇 */
    function initRelated(p) {
        var holder = document.getElementById('pr-posts');
        if (!holder) return;
        var c = cur();
        fetch('../../blog/data/posts.json', { cache: 'force-cache' })
            .then(function (r) { if (!r.ok) throw 0; return r.json(); })
            .then(function (d) {
                var posts = d.posts || [], picked = [];
                if (p.posts && p.posts.length) {
                    p.posts.forEach(function (slug) {
                        for (var i = 0; i < posts.length; i++) if (posts[i].slug === slug) { picked.push(posts[i]); break; }
                    });
                }
                if (!picked.length) picked = posts.slice(0, 2);
                if (!picked.length || !document.body.contains(holder)) return;
                holder.innerHTML = '<section class="pr-sec pr-posts-sec"><h2>' + esc(c.fromBlog) + '</h2><div class="pr-posts">' +
                    picked.map(function (x) {
                        return '<a class="pr-post" href="../../blog/p/' + encodeURIComponent(x.slug) + '.html"><small>' + esc(x.category) + ' · ' + esc(x.date) + '</small><b>' + esc(x.title) + '</b><span aria-hidden="true">↗</span></a>';
                    }).join('') + '</div></section>';
            })
            .catch(function () {});
    }

    /* ---------------- 站内项目窗口：列表页点击不跳转，详情用同源 iframe 引入；顶栏提供新标签页打开 ---------------- */
    var win = null, winId = '', winFocusBack = null, winOpen = false;
    function findProject(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
    function embedLabels() {
        return lang === 'zh'
            ? { kicker: '项目', ext: '新标签页 ↗', close: '关闭', dialog: '项目详情' }
            : { kicker: 'PROJECT', ext: 'New tab ↗', close: 'Close', dialog: 'Project details' };
    }
    function ensureWin() {
        if (win) return win;
        win = document.createElement('div');
        win.className = 'pr-win';
        win.setAttribute('role', 'dialog');
        win.setAttribute('aria-modal', 'true');
        win.setAttribute('aria-labelledby', 'pr-win-title');
        win.innerHTML = '<div class="pr-win-box"><div class="pr-win-bar">' +
            '<b class="pr-win-kicker"></b><span class="pr-win-title" id="pr-win-title"></span>' +
            '<div class="pr-openmode" role="group"><span class="pr-openmode-label"></span>' +
              '<button type="button" data-mode="embed"></button><button type="button" data-mode="tab"></button></div>' +
            '<button type="button" class="pr-win-lang"></button>' +
            '<a class="pr-win-ext" target="_blank" rel="noopener noreferrer"></a>' +
            '<button type="button" class="pr-win-x">✕</button></div>' +
            '<iframe class="pr-win-frame" loading="lazy"></iframe></div>';
        document.body.appendChild(win);
        win.addEventListener('click', function (e) { if (e.target === win) closeProject(true); });
        win.querySelector('.pr-win-x').addEventListener('click', function () { closeProject(true); });
        win.querySelector('.pr-win-lang').addEventListener('click', function () {
            lang = lang === 'en' ? 'zh' : 'en';
            try { localStorage.setItem('lzx.lang', lang); } catch (e) {}
            render();
            if (winOpen) openProject(winId, { push: false, reload: true });
        });
        win.querySelectorAll('.pr-openmode button').forEach(function (b) {
            b.addEventListener('click', function () { setOpenMode(b.getAttribute('data-mode')); syncOpenMode(); });
        });
        return win;
    }
    function setPageInert(on) {
        var els = document.querySelectorAll('.pr-main, .bl-top');
        for (var i = 0; i < els.length; i++) {
            if (on) els[i].setAttribute('inert', ''); else els[i].removeAttribute('inert');
        }
    }
    function syncOpenMode() {
        if (!win) return;
        var zh = lang === 'zh', curMode = getOpenMode();
        var label = win.querySelector('.pr-openmode-label');
        var be = win.querySelector('.pr-openmode button[data-mode="embed"]');
        var bt = win.querySelector('.pr-openmode button[data-mode="tab"]');
        if (label) label.textContent = zh ? '打开方式' : 'OPEN AS';
        if (be) { be.textContent = zh ? '站内' : 'Inline'; be.setAttribute('aria-pressed', curMode === 'embed' ? 'true' : 'false'); be.classList.toggle('is-on', curMode === 'embed'); be.title = zh ? '点击项目在站内窗口直接引入' : 'Open projects inline in this window'; }
        if (bt) { bt.textContent = zh ? '新标签' : 'New tab'; bt.setAttribute('aria-pressed', curMode === 'tab' ? 'true' : 'false'); bt.classList.toggle('is-on', curMode === 'tab'); bt.title = zh ? '点击项目直接在新标签页打开' : 'Open projects in a new browser tab'; }
    }
    function openProject(id, opts) {
        opts = opts || {};
        var p = findProject(id);
        if (!p) return false;
        var w = ensureWin(), L = embedLabels();
        syncOpenMode();
        if (!winOpen) winFocusBack = document.activeElement;
        var changed = id !== winId || !!opts.reload;
        winId = id;
        w.setAttribute('aria-label', L.dialog);
        w.querySelector('.pr-win-kicker').textContent = L.kicker + ' // ' + p.num;
        w.querySelector('.pr-win-title').textContent = tr(p.title);
        var ext = w.querySelector('.pr-win-ext');
        ext.href = detailHref(id);
        ext.textContent = L.ext;
        ext.setAttribute('aria-label', tr(p.title) + ' — ' + L.ext);
        var lb = w.querySelector('.pr-win-lang');
        lb.textContent = lang === 'en' ? '中文' : 'EN';
        lb.setAttribute('aria-label', lang === 'en' ? '切换到中文' : 'Switch to English');
        var x = w.querySelector('.pr-win-x');
        x.setAttribute('aria-label', L.close);
        var f = w.querySelector('.pr-win-frame');
        f.title = tr(p.title);
        var src = detailHref(id) + '?embed=1&lang=' + lang;
        if (changed && f.getAttribute('src') !== src) f.setAttribute('src', src);
        if (!winOpen) {
            winOpen = true;
            w.classList.add('open');
            document.documentElement.classList.add('pr-win-open');
            setPageInert(true);
            setTimeout(function () { if (winOpen && win) win.querySelector('.pr-win-x').focus(); }, 30);
        }
        document.title = tr(p.title) + ' · Projects · LOOPZLX';
        var url = new URL(location.href);
        url.searchParams.set('project', id);
        history.replaceState({ prWin: id }, '', url.href);
        return true;
    }
    function closeProject(touchUrl) {
        if (!winOpen) return;
        winOpen = false; winId = '';
        if (win) win.classList.remove('open');
        document.documentElement.classList.remove('pr-win-open');
        setPageInert(false);
        document.title = (S.index[lang] || S.index.en).title || document.title;
        if (touchUrl !== false) {
            var url = new URL(location.href);
            url.searchParams.delete('project');
            history.replaceState(null, '', url.href);
        }
        var back = winFocusBack; winFocusBack = null;
        if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) {} }
    }
    function getParam(k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } }
    if (page === 'index') {
        window.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && winOpen) closeProject(true);
        });
        window.addEventListener('popstate', function () {
            var id = getParam('project');
            if (id && findProject(id)) openProject(id, { push: false });
            else closeProject(false);
        });
        window.addEventListener('message', function (e) {
            if (e.origin !== location.origin || !e.data || e.data.type !== 'lzx-project-win') return;
            if (winOpen && e.data.id && findProject(e.data.id) && e.data.id !== winId) openProject(e.data.id, { push: false });
        });
    }

    function render() {
        applyChrome();
        if (page === 'index') renderIndex(); else renderDetail();
    }

    function boot() {
        render();
        if (page === 'index') {
            var pid = getParam('project');
            if (pid && findProject(pid)) openProject(pid, { push: false });
        }
        var btn = document.getElementById('st-lang');
        if (btn) btn.addEventListener('click', function () {
            lang = lang === 'en' ? 'zh' : 'en';
            try { localStorage.setItem('lzx.lang', lang); } catch (e) {}
            render();
            if (page === 'index' && winOpen) openProject(winId, { push: false, reload: true });
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();