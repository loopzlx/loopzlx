/* About 页：联系方式（含二维码）· 照片墙（仅站长可传）· 留言板（GitHub Issues，复用 BlogComments）
   权限模型：前端只做 UX 判断，上传 / 删除是否成功由 GitHub 仓库写权限决定；Token 不进存档码。 */
(function () {
    'use strict';
    var API = 'https://api.github.com', TK = 'lzx.write.token';
    var CFG = null, TOKEN = '', ME = '';
    var $ = function (s) { return document.querySelector(s); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var D = {
        zh: { 'nav.contact': '联系', 'nav.photos': '照片墙', 'nav.guest': '留言板', 'nav.home': '← 主页', 'hero.sub': 'UI · Web · Motion。写代码、做游戏、也拍照。欢迎来聊天。',
            'contact.title': '联系我', 'photos.title': '照片墙', 'guest.title': '留言板', 'foot.note': '静态站 · 留言由 GitHub Issues 提供', 'foot.top': '回到顶部 ↑', 'qr.close': '关闭',
            'guest.desc': '留言保存在 GitHub Issues，用 GitHub 账号登录后发布；可以点赞（表情）和回复。默认只显示最新 8 条，其余折叠。',
            'owner.login': '站长登录', 'owner.help': '上传照片仅限站长：需要对本仓库有写权限的 GitHub Token（Contents: Read and write）。权限由 GitHub 校验，Token 只留在你的浏览器，不会进入存档码。',
            'owner.remember': '在此设备记住', 'owner.ok': '验证', 'owner.out': '退出', 'owner.as': '已登录：{x}', 'owner.no': '这个账号不是站长，不能上传。', 'owner.bad': 'Token 无效或已过期。',
            'photos.upload': '上传照片', 'photos.empty': '还没有照片。', 'photos.more': '显示更多（{n}）', 'photos.n': '共 {n} 张', 'photos.up': '正在上传 {i}/{n}…', 'photos.done': '已上传 {n} 张',
            'photos.del': '删除', 'photos.confirm': '确定删除这张照片吗？', 'photos.err': '操作失败：{x}', 'photos.noperm': '没有写权限（GitHub 拒绝）', 'photos.load': '照片加载失败（GitHub 接口暂不可用）。',
            'guest.total': '共 {n} 条留言', 'guest.total0': '还没有留言', 'qr.scan': '扫码打开：{x}', 'qq.note': 'QQ 群号 {n}（可复制）', 'copy': '复制', 'copied': '已复制', 'qr': '二维码' },
        en: { 'nav.contact': 'Contact', 'nav.photos': 'Photos', 'nav.guest': 'Guestbook', 'nav.home': '← Home', 'hero.sub': 'UI · Web · Motion. I code, build games and take photos. Say hi.',
            'contact.title': 'Contact', 'photos.title': 'Photo wall', 'guest.title': 'Guestbook', 'foot.note': 'Static site · messages powered by GitHub Issues', 'foot.top': 'Back to top ↑', 'qr.close': 'Close',
            'guest.desc': 'Messages live in GitHub Issues. Sign in with GitHub to post; you can react (like) and reply. Only the latest 8 show by default — the rest are folded.',
            'owner.login': 'Owner sign-in', 'owner.help': 'Only the owner can upload: needs a GitHub token with write access to this repo (Contents: Read and write). GitHub enforces it; the token stays in this browser and is never part of the save code.',
            'owner.remember': 'Remember on this device', 'owner.ok': 'Verify', 'owner.out': 'Sign out', 'owner.as': 'Signed in: {x}', 'owner.no': 'This account is not the owner; uploads are disabled.', 'owner.bad': 'Token invalid or expired.',
            'photos.upload': 'Upload photos', 'photos.empty': 'No photos yet.', 'photos.more': 'Show more ({n})', 'photos.n': '{n} photos', 'photos.up': 'Uploading {i}/{n}…', 'photos.done': 'Uploaded {n}',
            'photos.del': 'Delete', 'photos.confirm': 'Delete this photo?', 'photos.err': 'Failed: {x}', 'photos.noperm': 'No write permission (rejected by GitHub)', 'photos.load': 'Could not load photos (GitHub API unavailable).',
            'guest.total': '{n} messages in total', 'guest.total0': 'No messages yet', 'qr.scan': 'Scan to open: {x}', 'qq.note': 'QQ group {n} (copyable)', 'copy': 'Copy', 'copied': 'Copied', 'qr': 'QR' }
    };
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
        if (e.target.id === 'ab-lb' || e.target.id === 'ab-lb-x') $('#ab-lb').hidden = true;
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('#ab-qr').hidden = true; $('#ab-lb').hidden = true; } });

    /* ---------- 照片墙 ---------- */
    var PH = [], PH_SHOW = 12, phShown = PH_SHOW, PH_DIR = 'assets/photos';
    function say(txt, kind) { var m = $('#ab-ph-msg'); m.className = 'bl-cm-msg' + (kind ? ' is-' + kind : ''); m.textContent = txt || ''; }
    function getTok() { try { return sessionStorage.getItem(TK) || localStorage.getItem(TK) || ''; } catch (e) { return ''; } }
    function setTok(v, remember) { try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); if (v) (remember ? localStorage : sessionStorage).setItem(TK, v); } catch (e) {} }
    function gh(path, o) {
        o = o || {};
        var h = { Accept: 'application/vnd.github+json' };
        if (TOKEN && o.auth !== false) h.Authorization = 'Bearer ' + TOKEN;
        if (o.body) h['Content-Type'] = 'application/json';
        return fetch(API + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store', referrerPolicy: 'no-referrer' }).then(function (r) {
            if (r.status === 404) return null;
            if (r.status === 401 || r.status === 403 || r.status === 422) { var e = new Error(String(r.status)); e.status = r.status; throw e; }
            if (!r.ok) { var e2 = new Error(String(r.status)); e2.status = r.status; throw e2; }
            return r.status === 204 ? {} : r.json();
        });
    }
    function isOwner() { return !!TOKEN && !!ME && ME.toLowerCase() === (CFG.author || 'loopzlx').toLowerCase(); }
    function renderWall() {
        var wall = $('#ab-wall'), more = $('#ab-ph-more');
        $('#ab-ph-n').textContent = PH.length ? t('photos.n', { n: PH.length }) : '';
        if (!PH.length) { wall.innerHTML = '<p class="bl-muted">' + esc(t('photos.empty')) + '</p>'; more.hidden = true; return; }
        wall.innerHTML = PH.slice(0, phShown).map(function (p, i) {
            return '<figure class="ab-ph" data-i="' + i + '"><button type="button" class="ab-ph-b" data-open="' + i + '" aria-label="photo ' + (i + 1) + '"><img loading="lazy" decoding="async" alt="" src="' + esc(p.download_url) + '" data-fb="../../' + esc(PH_DIR + '/' + p.name) + '"></button>' +
                (isOwner() ? '<button type="button" class="ab-ph-del bl-btn" data-del="' + i + '">' + esc(t('photos.del')) + '</button>' : '') + '</figure>';
        }).join('');
        wall.querySelectorAll('img').forEach(function (im) { im.addEventListener('error', function () { var fb = im.getAttribute('data-fb'); if (fb && im.src.indexOf(fb.replace('../../', '')) < 0) { im.removeAttribute('data-fb'); im.src = fb; } }); });
        var left = PH.length - phShown; more.hidden = left <= 0; if (left > 0) more.textContent = t('photos.more', { n: left });
    }
    async function loadPhotos() {
        try {
            var arr = await gh('/repos/' + CFG.repo + '/contents/' + PH_DIR + '?ref=main', { auth: false });
            PH = (arr || []).filter(function (f) { return f.type === 'file' && /\.(webp|jpe?g|png|gif|avif)$/i.test(f.name); }).sort(function (a, b) { return a.name < b.name ? 1 : -1; });
            say('', ''); renderWall();
        } catch (e) { say(t('photos.load'), 'bad'); renderWall(); }
    }
    document.addEventListener('click', async function (e) {
        var o = e.target.closest('[data-open]');
        if (o) { var p = PH[+o.getAttribute('data-open')]; if (p) { $('#ab-lb-img').src = p.download_url; $('#ab-lb').hidden = false; } return; }
        var d = e.target.closest('[data-del]');
        if (d && isOwner()) {
            var ph = PH[+d.getAttribute('data-del')]; if (!ph || !confirm(t('photos.confirm'))) return;
            try { await gh('/repos/' + CFG.repo + '/contents/' + PH_DIR + '/' + encodeURIComponent(ph.name), { method: 'DELETE', body: { message: 'photos: 删除 ' + ph.name, sha: ph.sha, branch: 'main' } }); PH = PH.filter(function (x) { return x !== ph; }); renderWall(); }
            catch (er) { say(er.status === 403 || er.status === 401 ? t('photos.noperm') : t('photos.err', { x: er.message }), 'bad'); }
        }
    });
    $('#ab-ph-more').onclick = function () { phShown += PH_SHOW; renderWall(); };
    function shrink(file, max) {
        return new Promise(function (res) {
            var img = new Image(), url = URL.createObjectURL(file);
            img.onload = function () {
                var s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                c.toBlob(function (b) { res(b || file); }, 'image/webp', 0.84);
            };
            img.onerror = function () { URL.revokeObjectURL(url); res(file); };
            img.src = url;
        });
    }
    function b64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = rej; r.readAsDataURL(blob); }); }
    async function upload(files) {
        if (!isOwner()) return;
        var list = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); }), ok = 0;
        for (var i = 0; i < list.length; i++) {
            say(t('photos.up', { i: i + 1, n: list.length }), '');
            try {
                var blob = await shrink(list[i], 2000), ext = (blob.type || '').indexOf('webp') >= 0 ? 'webp' : ((list[i].type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'));
                var name = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '.' + ext;
                await gh('/repos/' + CFG.repo + '/contents/' + PH_DIR + '/' + name, { method: 'PUT', body: { message: 'photos: 上传 ' + name, content: await b64(blob), branch: 'main' } });
                ok++;
            } catch (er) { say(er.status === 403 || er.status === 401 ? t('photos.noperm') : t('photos.err', { x: er.message }), 'bad'); break; }
        }
        if (ok) { say(t('photos.done', { n: ok }), 'ok'); phShown = Math.max(phShown, PH_SHOW); await loadPhotos(); say(t('photos.done', { n: ok }), 'ok'); }
    }
    $('#ab-file').onchange = function () { upload(this.files); this.value = ''; };
    function renderOwner() {
        var own = isOwner();
        $('#ab-upload').hidden = !own; $('#ab-owner-btn').hidden = own; if (own) $('#ab-tok').hidden = true;
        $('#ab-owner-as').textContent = own ? t('owner.as', { x: ME }) : '';
        renderWall();
    }
    async function checkOwner() {
        TOKEN = getTok(); ME = '';
        if (TOKEN) { try { var u = await gh('/user'); ME = (u && u.login) || ''; if (!isOwner()) { say(t('owner.no'), 'bad'); TOKEN = ''; setTok('', false); } } catch (e) { TOKEN = ''; setTok('', false); say(t('owner.bad'), 'bad'); } }
        renderOwner();
    }
    $('#ab-owner-btn').onclick = function () { var f = $('#ab-tok'); f.hidden = !f.hidden; if (!f.hidden) $('#ab-tokin').focus(); };
    $('#ab-tok').onsubmit = function (ev) {
        ev.preventDefault(); var v = $('#ab-tokin').value.trim(); if (!v) return;
        setTok(v, $('#ab-rem').checked); $('#ab-tokin').value = ''; checkOwner();
    };
    $('#ab-out').onclick = function () { setTok('', false); TOKEN = ''; ME = ''; renderOwner(); };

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
    $('#ab-lang').onclick = function () { lang = lang === 'en' ? 'zh' : 'en'; BlogI18n.set(lang); applyI18n(); renderLinks(); renderOwner(); if (guest) { guest.destroy(); $('#ab-guest').innerHTML = ''; mountGuest(); } };
    fetch('../../blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) {
        CFG = c; applyI18n(); renderLinks(); mountGuest(); loadPhotos().then(checkOwner);
    }).catch(function () { say('config load failed', 'bad'); });
})();
