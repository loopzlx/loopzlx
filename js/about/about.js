/* About 页：联系方式（含二维码）· 留言板（GitHub Issues，复用 BlogComments） */
(function () {
    'use strict';
    var CFG = null;
    var $ = function (s) { return document.querySelector(s); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var D = {
        zh: { 'nav.now': '近况', 'nav.contact': '联系', 'nav.guest': '留言板', 'nav.home': '← 主页', 'hero.sub': 'UI · Web · Motion。写代码、做游戏、也拍照。欢迎来聊天。',
            'now.title': '最近在做什么', 'now.updated': '更新于 2026-12',
            'now.1': '给 LOOPZLX 持续加功能：照片墙分类、博客系列，还有各种没人注意的小细节。',
            'now.2': '维护 GameHub：osu! 和 Celeste 的 Web 复刻，手感与细节都尽量贴近原版。',
            'now.3': '整理 Celeste Wiki 和站内工具集，顺手写点建站笔记。',
            'now.4': '听歌、打 osu!，偶尔出门拍两张。',
            'contact.title': '联系我', 'guest.title': '留言板', 'foot.note': '静态站 · 留言由 GitHub Issues 提供', 'foot.top': '回到顶部 ↑', 'qr.close': '关闭',
            'guest.desc': '留言保存在 GitHub Issues，用 GitHub 账号登录后发布；可以点赞（表情）和回复。默认只显示最新 8 条，其余折叠。',
            'guest.total': '共 {n} 条留言', 'guest.total0': '还没有留言', 'qr.scan': '扫码打开：{x}', 'qq.note': 'QQ 群号 {n}（可复制）', 'copy': '复制', 'copied': '已复制', 'qr': '二维码',
            'guest.note': '访问提示：GitHub Pages 波动时可改用镜像 loopzlx.vercel.app；GitHub 登录不可用时，可在评论区改用个人 GitHub Token 兜底（只保存在本机浏览器）。' },
        en: { 'nav.now': 'Now', 'nav.contact': 'Contact', 'nav.guest': 'Guestbook', 'nav.home': '← Home', 'hero.sub': 'UI · Web · Motion. I code, build games and take photos. Say hi.',
            'now.title': 'What I\'m doing now', 'now.updated': 'Updated Dec 2026',
            'now.1': 'Shipping small things on LOOPZLX: photo-wall filters, blog series, and lots of details nobody notices.',
            'now.2': 'Maintaining GameHub — web recreations of osu! and Celeste, as faithful to the originals as I can make them.',
            'now.3': 'Tidying up the Celeste Wiki and the tools suite, and writing notes about building this site.',
            'now.4': 'Listening to music, playing osu!, and taking the occasional photo.',
            'contact.title': 'Contact', 'guest.title': 'Guestbook', 'foot.note': 'Static site · messages powered by GitHub Issues', 'foot.top': 'Back to top ↑', 'qr.close': 'Close',
            'guest.desc': 'Messages live in GitHub Issues. Sign in with GitHub to post; you can react (like) and reply. Only the latest 8 show by default — the rest are folded.',
            'guest.total': '{n} messages in total', 'guest.total0': 'No messages yet', 'qr.scan': 'Scan to open: {x}', 'qq.note': 'QQ group {n} (copyable)', 'copy': 'Copy', 'copied': 'Copied', 'qr': 'QR',
            'guest.note': 'Tip: if GitHub Pages is slow or down, use the mirror loopzlx.vercel.app. If GitHub sign-in is unavailable, use a personal GitHub token in the comments (stored only in this browser).' }
    };
    /* 站内覆盖层内嵌：?embed=1 隐藏自带头栏（关闭交给父页面的 ✕ / ESC），?lang= 指定语言 */
    var Q = new URLSearchParams(location.search);
    if (Q.get('embed') === '1') document.body.classList.add('ab-embed');
    if (Q.get('lang') && window.BlogI18n) { try { BlogI18n.set(Q.get('lang')); } catch (e) {} }
    var lang = (window.BlogI18n && BlogI18n.lang) || 'zh';
    function t(k, v) { var s = (D[lang] && D[lang][k]) || D.zh[k] || k; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
    function applyI18n() {
        document.querySelectorAll('[data-i]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i')); });
        $('#ab-lang').textContent = lang === 'en' ? '中文' : 'EN';
        document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    }

    /* ---------- 联系方式 ---------- */
    var LINKS = [
        { id: 'github', ico: 'fab fa-github', name: 'GitHub', sub: '@loopzlx', url: 'https://github.com/loopzlx' },
        { id: 'telegram', ico: 'fab fa-telegram', name: 'Telegram', sub: 't.me/loopzlx', url: 'https://t.me/loopzlx', qr: true },
        { id: 'discord', ico: 'fab fa-discord', name: 'Discord', sub: 'discord.gg/f9k7yhzU', url: 'https://discord.gg/f9k7yhzU', qr: true },
        { id: 'qq', ico: 'fab fa-qq', name: 'QQ 群', sub: '1060317160', url: 'https://qm.qq.com/q/Z4yZlTfagy', qr: true, copy: '1060317160' },
        { id: 'x', ico: 'fab fa-x-twitter', name: 'X', sub: '@LoopelZ', url: 'https://x.com/LoopelZ' },
        { id: 'youtube', ico: 'fab fa-youtube', name: 'YouTube', sub: '@loopelzeta', url: 'https://youtube.com/@loopelzeta' },
        { id: 'bilibili', ico: 'fa-brands fa-bilibili', name: 'Bilibili', sub: 'UID 3546616348806078', url: 'https://space.bilibili.com/3546616348806078' },
        { id: 'bluesky', ico: 'fab fa-bluesky', name: 'Bluesky', sub: 'loopelx.bsky.social', url: 'https://bsky.app/profile/loopelx.bsky.social' }
    ];
    function renderLinks() {
        $('#ab-links').innerHTML = LINKS.map(function (l) {
            return '<div class="ab-link" data-id="' + l.id + '"><a class="ab-link-a" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer"><i class="' + l.ico + '" aria-hidden="true"></i>' +
                '<span><b>' + esc(l.name) + '</b><small>' + esc(l.sub) + '</small></span><em>↗</em></a>' +
                '<span class="ab-link-act">' + (l.copy ? '<button type="button" class="bl-btn" data-copy="' + esc(l.copy) + '">' + esc(t('copy')) + '</button>' : '') +
                (l.qr ? '<button type="button" class="bl-btn" data-qr="' + esc(l.url) + '" data-name="' + esc(l.name) + '">' + esc(t('qr')) + '</button>' : '') + '</span></div>';
        }).join('');
        $('#ab-qq-note').textContent = t('qq.note', { n: '1060317160' });
    }
    function showQR(url, name) {
        var svg = window.LZXQR && LZXQR.svg(url);
        $('#ab-qr-svg').innerHTML = svg || '<p class="bl-muted">QR unavailable</p>';
        $('#ab-qr-t').textContent = t('qr.scan', { x: name });
        $('#ab-qr').hidden = false; $('#ab-qr-x').focus();
    }
    document.addEventListener('click', function (e) {
        var q = e.target.closest('[data-qr]'); if (q) { showQR(q.getAttribute('data-qr'), q.getAttribute('data-name')); return; }
        var c = e.target.closest('[data-copy]');
        if (c) { var v = c.getAttribute('data-copy'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { c.textContent = t('copied'); setTimeout(function () { c.textContent = t('copy'); }, 1400); }, function () { window.prompt('', v); }); return; }
        if (e.target.id === 'ab-qr' || e.target.id === 'ab-qr-x') $('#ab-qr').hidden = true;
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#ab-qr').hidden = true; });

    /* ---------- 留言板 ---------- */
    var guest = null;
    function mountGuest() {
        if (!window.BlogComments || !CFG.comments || !CFG.comments.repo) { $('#ab-guest').innerHTML = '<p class="bl-muted">—</p>'; return; }
        var url = (CFG.site || location.origin + '/') + 'html/about/about.html#guestbook';
        guest = BlogComments.mount($('#ab-guest'), { slug: 'guestbook', title: lang === 'en' ? 'Guestbook' : '留言板', url: url }, CFG, {
            visible: 8,
            onCount: function (n) { $('#ab-total').textContent = n ? t('guest.total', { n: n }) : t('guest.total0'); }
        });
        setTimeout(function () { if (!$('#ab-total').textContent) $('#ab-total').textContent = t('guest.total0'); }, 1500);
    }

    /* ---------- 启动 ---------- */
    var sel = $('#ab-theme');
    function curTheme() { var m = (document.documentElement.className.match(/theme-[a-z-]+/) || [])[0]; return m || 'theme-cyber'; }
    sel.value = curTheme();
    sel.onchange = function () {
        document.documentElement.className = document.documentElement.className.replace(/\btheme-[a-z-]+/g, '').trim() + ' ' + sel.value;
        try { localStorage.setItem('theme', sel.value); } catch (e) {}
    };
    $('#ab-lang').onclick = function () { lang = lang === 'en' ? 'zh' : 'en'; BlogI18n.set(lang); applyI18n(); renderLinks(); if (guest) { guest.destroy(); $('#ab-guest').innerHTML = ''; mountGuest(); } };
    fetch('../../blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) {
        CFG = c; applyI18n(); renderLinks(); mountGuest();
    }).catch(function () { /* config 加载失败不影响联系链接展示 */ });
})();
