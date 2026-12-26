/* Blog 评论：GitHub Issues 当数据库（每篇文章一个 Issue，评论 = Issue 评论）。
   读：匿名调用 REST API（60 次/小时，带 5 分钟会话缓存，用 vnd.github.html+json 直接拿 GitHub 渲染好的安全 HTML，再过一遍 DOMPurify）。
   写：以访客自己的 GitHub 身份——Token 登录（fine-grained PAT）或可选的 OAuth Worker；没登录就给「在 GitHub 上评论」链接。
   登录态统一由 LZXOAuth 持久保存在 localStorage（登录一次后长期有效，全站共用），只发往 api.github.com，**不会进入存档码**。 */
(function () {
    'use strict';
    var API = 'https://api.github.com';
    var TK = 'lzx.blog.gh';            /* token 存储键 */
    var MAXLEN = 4000, COOLDOWN = 20;  /* 字数上限 / 两次发送间隔（秒，纯前端礼貌限制，真正的限流在 GitHub） */
    /* 反垃圾：honeypot + 频率窗口 + 链接数上限 + 重复内容检测。都是纯前端威慑，不替代 GitHub 登录与仓库权限。 */
    var MAX_LINKS = 3, FLOOD_MAX = 5, FLOOD_WINDOW = 10 * 60 * 1000, DUP_WINDOW = 10 * 60 * 1000;
    var t = function (k, v) { return window.BlogI18n.t(k, v); };
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var safeHtml = function (h) { return window.DOMPurify ? DOMPurify.sanitize(h, { ADD_ATTR: ['target'] }) : esc(h); };

    /* ---------- 存储：全站统一走 LZXOAuth（旧键仅作极旧缓存兜底） ---------- */
    function getToken() {
        if (window.LZXOAuth && LZXOAuth.getToken) return LZXOAuth.getToken();
        try { return sessionStorage.getItem(TK) || localStorage.getItem(TK) || ''; } catch (e) { return ''; }
    }
    function setToken(tok) {
        if (window.LZXOAuth && LZXOAuth.setToken) { if (tok) LZXOAuth.setToken(tok); else LZXOAuth.clearToken(); return; }
        try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); if (tok) localStorage.setItem(TK, tok); } catch (e) {}
    }
    function clearToken() {
        if (window.LZXOAuth && LZXOAuth.clearToken) { LZXOAuth.clearToken(); return; }
        try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); } catch (e) {}
    }
    function setUser(u) { if (window.LZXOAuth && LZXOAuth.setUser) LZXOAuth.setUser(u); }
    function userFromStore() {
        var u = window.LZXOAuth && LZXOAuth.getUser && LZXOAuth.getUser();
        return u && u.login ? { login: u.login, avatar_url: u.avatar_url || '' } : null;
    }

    /* ---------- API ---------- */
    function ApiError(kind, status, extra) { var e = new Error(kind); e.kind = kind; e.status = status; e.extra = extra; return e; }
    var cache = {};
    /* 持久兜底：匿名读 GitHub API 会被限流（403 / x-ratelimit-remaining: 0）或断网，
       把上次成功的 GET 结果写进 sessionStorage（12 小时内有效），失败时拿它顶上，页面不再空成「加载中」 */
    var PK = 'lzx.gh.cache:', PK_TTL = 12 * 3600 * 1000;
    function storedGet(key) {
        if (!key) return null;
        try {
            var raw = sessionStorage.getItem(PK + key);
            if (!raw) return null;
            var o = JSON.parse(raw);
            if (!o || !o.v || Date.now() - o.t > PK_TTL) return null;
            return o.v;
        } catch (e) { return null; }
    }
    function storedPut(key, v) {
        if (!key) return;
        try { sessionStorage.setItem(PK + key, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
    }
    /* 出错时优先返回持久缓存（标 stale），没有缓存再抛原错误 */
    function fallbackOr(key, err) {
        var fb = storedGet(key);
        if (fb) { fb.stale = true; cache[key] = { t: Date.now(), v: fb }; return fb; }
        throw err;
    }
    async function gh(path, o) {
        o = o || {};
        var method = o.method || 'GET', tok = getToken();
        var key = method === 'GET' && !tok ? path + '|' + (o.html ? 'h' : '') : '';
        if (key && cache[key] && Date.now() - cache[key].t < 300000) return cache[key].v;
        var headers = { 'Accept': o.html ? 'application/vnd.github.full+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
        if (tok) headers.Authorization = 'Bearer ' + tok;
        if (o.body) headers['Content-Type'] = 'application/json';
        var res;
        try { res = await fetch(API + path, { method: method, headers: headers, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store', referrerPolicy: 'no-referrer' }); }
        catch (e) { return fallbackOr(key, ApiError('net', 0)); }
        if (res.status === 204) return { data: null, link: '' };
        if (!res.ok) {
            if (res.status === 401) { clearToken(); throw ApiError('auth', 401); }
            if (res.status === 403 || res.status === 429) {
                var rem = res.headers.get('x-ratelimit-remaining'), reset = res.headers.get('x-ratelimit-reset');
                if (rem === '0' || res.status === 429) return fallbackOr(key, ApiError('rate', res.status, reset ? new Date(reset * 1000) : null));
                return fallbackOr(key, ApiError('perm', 403));
            }
            if (res.status === 404 || res.status === 410 || res.status === 422) throw ApiError('notfound', res.status);
            return fallbackOr(key, ApiError('other', res.status));
        }
        var v = { data: await res.json(), link: res.headers.get('link') || '' };
        if (key) { cache[key] = { t: Date.now(), v: v }; storedPut(key, v); }
        else if (method !== 'GET') cache = {};
        return v;
    }
    function lastPage(link) { var m = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link || ''); return m ? +m[1] : 0; }
    function errText(e) {
        var k = e && e.kind;
        if (k === 'net') return t('c.err.net');
        if (k === 'rate') return t('c.err.rate', { t: e.extra ? e.extra.toLocaleTimeString() : '…' });
        if (k === 'notfound') return t('c.err.repo');
        if (k === 'auth') return t('c.err.auth');
        if (k === 'perm') return t('c.err.perm');
        return t('c.err.other', { x: (e && e.status) || '?' });
    }
    function ago(iso) {
        var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
        if (s < 60) return t('time.now');
        if (s < 3600) return t('time.m', { n: Math.floor(s / 60) });
        if (s < 86400) return t('time.h', { n: Math.floor(s / 3600) });
        if (s < 86400 * 30) return t('time.d', { n: Math.floor(s / 86400) });
        return new Date(iso).toLocaleDateString(window.BlogI18n.lang === 'en' ? 'en-US' : 'zh-CN');
    }

    /* ---------- 组件 ---------- */
    function mount(el, post, cfg, opts) {
        replyCfg = cfg.comments || cfg;
        var C = cfg.comments, repo = C.repo, pageSize = C.pageSize || 20;
        var step = (opts && opts.visible) || 0, shown = step;
        var S = { issue: 0, count: 0, order: 'desc', next: 0, loading: false, me: null, replyTo: '', busy: false, seq: 0 };
        var postUrl = post.url || (location.origin + location.pathname.replace(/index\.html$/, '') + '#/post/' + post.slug);
        var titleOf = C.titlePrefix + post.slug;
        var issueUrl = function () { return S.issue ? 'https://github.com/' + repo + '/issues/' + S.issue : 'https://github.com/' + repo + '/issues/new?title=' + encodeURIComponent(titleOf) + '&body=' + encodeURIComponent(postUrl); };
        var draftKey = 'lzx.blog.draft.' + post.slug;

        el.innerHTML =
            '<section class="bl-cm" aria-labelledby="bl-cm-h">' +
            '<div class="bl-cm-head"><h2 id="bl-cm-h">' + esc(t('c.title')) + ' <small id="bl-cm-n"></small></h2>' +
            '<div class="bl-cm-sort" role="group"><button type="button" data-o="desc" class="is-on">' + esc(t('c.sort.desc')) + '</button><button type="button" data-o="asc">' + esc(t('c.sort.asc')) + '</button></div></div>' +
            '<div class="bl-cm-auth" id="bl-cm-auth"></div>' +
            '<div class="bl-cm-edit" id="bl-cm-edit"></div>' +
            '<div class="bl-cm-msg" id="bl-cm-msg" role="status" aria-live="polite"></div>' +
            '<ol class="bl-cm-list" id="bl-cm-list"></ol>' +
            '<button type="button" class="bl-btn bl-cm-more" id="bl-cm-more" hidden>' + esc(t('c.more')) + '</button></section>';
        var $ = function (id) { return el.querySelector('#' + id); };
        var listEl = $('bl-cm-list'), msgEl = $('bl-cm-msg'), moreBtn = $('bl-cm-more');
        var say = function (txt, kind, retry) {
            msgEl.className = 'bl-cm-msg' + (kind ? ' is-' + kind : '');
            msgEl.innerHTML = txt ? esc(txt) + (retry ? ' <button type="button" class="bl-link" data-retry>' + esc(t('c.retry')) + '</button>' : '') + (kind === 'bad' ? ' <a class="bl-link" target="_blank" rel="noopener noreferrer" href="' + esc(issueUrl()) + '">' + esc(t('c.open')) + '</a>' : '') : '';
            var r = msgEl.querySelector('[data-retry]'); if (r) r.onclick = retry;
        };

        /* —— 登录态同步：任意位置登录/退出、其它标签页切换后自动更新本组件 —— */
        var meSeq = 0;
        function syncMe(force) {
            var tk = getToken();
            if (!tk) {
                meSeq++;
                if (S.me) { S.me = null; renderAuth(); renderEditor(); renderList(true); }
                return;
            }
            var cu = userFromStore();
            if (cu && !force) {
                if (!S.me || S.me.login !== cu.login || S.me.avatar_url !== cu.avatar_url) {
                    S.me = cu; renderAuth(); renderEditor(); renderList(); checkReplies(S.me);
                }
                return;
            }
            var my = ++meSeq;
            var p = (window.LZXOAuth && LZXOAuth.refreshUser) ? LZXOAuth.refreshUser() : gh('/user').then(function (r) { return r.data; });
            p.then(function (u) {
                if (my !== meSeq) return;
                if (!u || !u.login) { S.me = null; renderAuth(); renderEditor(); renderList(true); return; }
                S.me = { login: u.login, avatar_url: u.avatar_url || '' };
                setUser(u);
                renderAuth(); renderEditor(); renderList(); checkReplies(S.me);
            }).catch(function (e) {
                if (my !== meSeq) return;
                if (e && e.kind === 'net') { if (S.me) { renderAuth(); renderEditor(); } return; }
                if (!getToken()) { S.me = null; renderAuth(); renderEditor(); renderList(true); }
                else if (force && S.me) say(errText(e), 'bad');
            });
        }

        /* —— 登录栏 —— */
        function renderAuth() {
            var a = $('bl-cm-auth'), oauth = C.oauth || {}, oauthOk = !!(oauth.proxy && oauth.clientId);
            if (S.me) {
                a.innerHTML = '<img class="bl-av" alt="" src="' + esc(S.me.avatar_url) + '&s=64" referrerpolicy="no-referrer"><span>' + esc(t('c.as', { x: S.me.login })) + '</span> <button type="button" class="bl-link" id="bl-cm-out">' + esc(t('c.logout')) + '</button>';
                $('bl-cm-out').onclick = function () { clearToken(); S.me = null; renderAuth(); renderEditor(); renderList(true); };
                return;
            }
            a.innerHTML = '<strong>' + esc(t('c.login.title')) + '</strong>' +
                '<p class="bl-cm-auth-hint">' + esc(t('c.login.hint')) + '</p>' +
                '<div class="bl-cm-auth-btns">' +
                '<a class="bl-btn bl-btn-pri" target="_blank" rel="noopener noreferrer" href="' + esc(issueUrl()) + '"><i class="fab fa-github"></i> ' + esc(t('c.login.gh')) + '</a>' +
                (oauthOk ? '<button type="button" class="bl-btn" id="bl-cm-oauth"><i class="fab fa-github"></i> ' + esc(t('c.login.oauth')) + '</button>' : '') +
                '<button type="button" class="bl-btn" id="bl-cm-tokbtn">' + esc(t('c.login.token')) + '</button></div>' +
                '<form class="bl-cm-tok" id="bl-cm-tok" hidden autocomplete="off"><p>' + esc(t('c.token.help')) + ' <a class="bl-link" target="_blank" rel="noopener noreferrer" href="https://github.com/settings/personal-access-tokens/new">' + esc(t('c.token.create')) + '</a></p>' +
                '<input type="password" id="bl-cm-tokin" placeholder="' + esc(t('c.token.ph')) + '" autocomplete="off" spellcheck="false">' +
                '<p class="bl-chk bl-chk-note">' + esc(t('c.token.remember')) + '</p>' +
                '<button class="bl-btn bl-btn-pri" type="submit">' + esc(t('c.token.ok')) + '</button></form>';
            var b = $('bl-cm-tokbtn'), f = $('bl-cm-tok');
            b.onclick = function () { f.hidden = !f.hidden; if (!f.hidden) $('bl-cm-tokin').focus(); };
            f.onsubmit = async function (ev) {
                ev.preventDefault();
                var tok = $('bl-cm-tokin').value.trim(); if (!tok) return;
                setToken(tok);
                try {
                    var u = (window.LZXOAuth && LZXOAuth.refreshUser) ? await LZXOAuth.refreshUser() : (await gh('/user')).data;
                    if (!u || !u.login) throw ApiError('auth', 401);
                    S.me = { login: u.login, avatar_url: u.avatar_url || '' };
                    setUser(u);
                    syncMe(false);
                    renderAuth(); renderEditor(); renderList(true); say('', ''); checkReplies(S.me);
                } catch (e) { clearToken(); S.me = null; renderAuth(); renderEditor(); renderList(true); say(e.kind === 'auth' || (e && e.status === 401) ? t('c.token.bad') : errText(e), 'bad'); }
            };
            var o = $('bl-cm-oauth');
            if (o) o.onclick = function () { oauthPopup(oauth, function (tok) { if (getToken() !== tok) setToken(tok); syncMe(false); say('', ''); }); };
        }
        function oauthPopup(oauth, done) {
            if (window.LZXOAuth && LZXOAuth.usable(oauth)) {
                LZXOAuth.login(oauth).then(function (tok) {
                    if (tok) { done(tok); return; }
                    say(t('c.err.oauth') + '（' + (LZXOAuth.reason() || '?') + '）', 'bad');
                });
                return;
            }
            var origin; try { origin = new URL(oauth.proxy).origin; } catch (e) { return; }
            var w = window.open(oauth.proxy.replace(/\/$/, '') + '/login?client_id=' + encodeURIComponent(oauth.clientId) + '&origin=' + encodeURIComponent(location.origin), 'lzx-gh-login', 'width=560,height=700');
            function onMsg(ev) {
                if (ev.origin !== origin || !ev.data || ev.data.type !== 'lzx-blog-oauth') return;
                window.removeEventListener('message', onMsg);
                if (ev.data.token) done(String(ev.data.token));
                try { w && w.close(); } catch (e) {}
            }
            window.addEventListener('message', onMsg);
        }

        /* —— 编辑器 —— */
        function renderEditor() {
            var ed = $('bl-cm-edit');
            if (!S.me) { ed.innerHTML = ''; return; }
            var saved = ''; try { saved = localStorage.getItem(draftKey) || ''; } catch (e) {}
            ed.innerHTML =
                '<div class="bl-cm-tabs" role="tablist"><button type="button" role="tab" class="is-on" data-tab="w">' + esc(t('c.write')) + '</button><button type="button" role="tab" data-tab="p">' + esc(t('c.preview')) + '</button><span class="bl-cm-count" id="bl-cm-cnt"></span></div>' +
                '<textarea id="bl-cm-ta" maxlength="' + MAXLEN + '" placeholder="' + esc(t('c.ph')) + '" rows="5"></textarea>' +
                '<div class="bl-cm-pv bl-md" id="bl-cm-pv" hidden></div>' +
                /* honeypot：真实用户看不到也不会填，机器人批量填表时会中招；提交时发现非空就静默丢弃 */
                '<div class="bl-hp" aria-hidden="true"><label>Website<input type="text" id="bl-cm-hp" tabindex="-1" autocomplete="off" spellcheck="false"></label></div>' +
                '<div class="bl-cm-actions"><span class="bl-cm-hint" id="bl-cm-hint"></span><button type="button" class="bl-btn bl-btn-pri" id="bl-cm-send">' + esc(t('c.submit')) + '</button></div>';
            var ta = $('bl-cm-ta'), pv = $('bl-cm-pv'), cnt = $('bl-cm-cnt'), send = $('bl-cm-send'), hint = $('bl-cm-hint');
            ta.value = saved;
            var upd = function () { cnt.textContent = ta.value.length + ' / ' + MAXLEN; };
            upd();
            var dt = 0;
            ta.addEventListener('input', function () {
                upd(); clearTimeout(dt);
                dt = setTimeout(function () { try { ta.value ? localStorage.setItem(draftKey, ta.value) : localStorage.removeItem(draftKey); hint.textContent = ta.value ? t('c.draft') : ''; } catch (e) {} }, 600);
            });
            ta.addEventListener('keydown', function (ev) { if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); send.click(); } });
            ed.querySelectorAll('[data-tab]').forEach(function (b) {
                b.onclick = function () {
                    var p = b.getAttribute('data-tab') === 'p';
                    ed.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
                    ta.hidden = p; pv.hidden = !p;
                    if (p) pv.innerHTML = ta.value.trim() ? safeHtml(marked.parse(ta.value, { gfm: true, breaks: true })) : '<p class="bl-muted">—</p>';
                };
            });
            send.onclick = async function () {
                var body = ta.value.trim();
                if (!body) { say(t('c.empty'), 'bad'); return; }
                if (body.length > MAXLEN) { say(t('c.toolong', { n: MAXLEN }), 'bad'); return; }
                var hp = $('bl-cm-hp');
                if (hp && hp.value.trim()) {      /* honeypot 命中：假装成功，不请求 GitHub */
                    ta.value = ''; upd(); try { localStorage.removeItem(draftKey); } catch (e) {}
                    say(t('c.posted'), 'ok');
                    return;
                }
                /* 去掉零宽字符后再做重复/链接检查，避免用不可见字符绕过 */
                var norm = body.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
                var links = (body.match(/https?:\/\/|www\./gi) || []).length;
                if (links > MAX_LINKS && !(S.me && repo.split('/')[0].toLowerCase() === String(S.me.login || '').toLowerCase())) {
                    say(t('c.spam'), 'bad'); return;
                }
                var now = Date.now();
                var log = [];
                try { log = JSON.parse(localStorage.getItem('lzx.blog.postlog') || '[]'); if (!Array.isArray(log)) log = []; } catch (e) { log = []; }
                log = log.filter(function (x) { return typeof x === 'number' && now - x < FLOOD_WINDOW; });
                if (log.length >= FLOOD_MAX) { say(t('c.flood'), 'bad'); return; }
                var lastBody = null;
                try { lastBody = JSON.parse(localStorage.getItem('lzx.blog.lastbody') || 'null'); } catch (e) { lastBody = null; }
                var hash = 0;
                for (var hi = 0; hi < norm.length; hi++) hash = ((hash << 5) - hash + norm.charCodeAt(hi)) | 0;
                if (lastBody && lastBody.h === hash && now - lastBody.t < DUP_WINDOW) { say(t('c.dupe'), 'bad'); return; }
                var last = 0; try { last = +localStorage.getItem('lzx.blog.lastpost') || 0; } catch (e) {}
                var wait = Math.ceil(COOLDOWN - (now - last) / 1000);
                if (wait > 0) { say(t('c.cooldown', { n: wait }), 'bad'); return; }
                if (S.busy) return; S.busy = true; send.disabled = true; send.textContent = t('c.sending');
                try {
                    if (!S.issue) {
                        var made = await gh('/repos/' + repo + '/issues', { method: 'POST', body: { title: titleOf, body: postUrl + '\n\n_' + post.title + '_', labels: [C.label] } });
                        S.issue = made.data.number; try { sessionStorage.setItem('lzx.blog.issue.' + post.slug, S.issue); } catch (e) {}
                    }
                    await gh('/repos/' + repo + '/issues/' + S.issue + '/comments', { method: 'POST', body: { body: body } });
                    ta.value = ''; upd(); try {
                        localStorage.removeItem(draftKey);
                        localStorage.setItem('lzx.blog.lastpost', String(Date.now()));
                        log.push(Date.now()); localStorage.setItem('lzx.blog.postlog', JSON.stringify(log.slice(-FLOOD_MAX)));
                        localStorage.setItem('lzx.blog.lastbody', JSON.stringify({ h: hash, t: Date.now() }));
                    } catch (e) {}
                    S.replyTo = ''; say(t('c.posted'), 'ok'); await reload();
                } catch (e) { say(errText(e), 'bad'); if (e.kind === 'auth') { S.me = null; renderAuth(); renderEditor(); } }
                S.busy = false; send.disabled = false; send.textContent = t('c.submit');
            };
        }

        /* —— 评论列表 —— */
        var items = [];
        function reactionBtns(c) {
            var r = c.reactions || {};
            return [['+1', '👍'], ['heart', '❤️'], ['laugh', '😄'], ['hooray', '🎉']].map(function (p) {
                return '<button type="button" class="bl-react" data-react="' + p[0] + '" data-id="' + c.id + '" title="' + p[0] + '">' + p[1] + (r[p[0]] ? ' <b>' + r[p[0]] + '</b>' : '') + '</button>';
            }).join('');
        }
        function renderItem(c) {
            var u = c.user || { login: 'ghost', avatar_url: '', html_url: '#' };
            var mine = S.me && S.me.login === u.login, owner = S.me && repo.split('/')[0].toLowerCase() === S.me.login.toLowerCase();
            var badge = c.author_association === 'OWNER' ? '<span class="bl-badge">' + esc(t('c.badge.owner')) + '</span>' : (c.author_association === 'MEMBER' || c.author_association === 'COLLABORATOR') ? '<span class="bl-badge bl-badge-2">' + esc(t('c.badge.member')) + '</span>' : '';
            var edited = c.updated_at !== c.created_at ? ' <em class="bl-muted">· ' + esc(t('c.edited')) + '</em>' : '';
            return '<li class="bl-c" id="bl-c-' + c.id + '" data-id="' + c.id + '" data-login="' + esc(u.login) + '">' +
                '<a href="' + esc(u.html_url) + '" target="_blank" rel="noopener noreferrer"><img class="bl-av" loading="lazy" alt="" src="' + esc(u.avatar_url) + '&s=80" referrerpolicy="no-referrer"></a>' +
                '<div class="bl-c-main"><div class="bl-c-meta"><a class="bl-c-name" href="' + esc(u.html_url) + '" target="_blank" rel="noopener noreferrer">' + esc(u.login) + '</a>' + badge +
                '<a class="bl-muted" href="' + esc(c.html_url) + '" target="_blank" rel="noopener noreferrer"><time datetime="' + esc(c.created_at) + '">' + esc(ago(c.created_at)) + '</time></a>' + edited + '</div>' +
                '<div class="bl-md bl-c-body">' + safeHtml(c.body_html || esc(c.body || '')) + '</div>' +
                '<div class="bl-c-act">' + reactionBtns(c) + '<span class="bl-sp"></span>' +
                '<button type="button" class="bl-link" data-act="reply">' + esc(t('c.reply')) + '</button>' +
                (mine ? '<button type="button" class="bl-link" data-act="edit">' + esc(t('c.edit')) + '</button>' : '') +
                (mine || owner ? '<button type="button" class="bl-link" data-act="del">' + esc(t('c.delete')) + '</button>' : '') +
                '<a class="bl-link" target="_blank" rel="noopener noreferrer" href="' + esc(c.html_url) + '">' + esc(t('c.report')) + '</a></div></div></li>';
        }
        function renderList(keepScroll) {
            if (!items.length) { listEl.innerHTML = S.loading ? '' : '<li class="bl-muted bl-c-empty">' + esc(S.issue ? t('c.none') : (S.me ? t('c.noissue') : t('c.none'))) + '</li>'; return; }
            listEl.innerHTML = (shown ? items.slice(0, shown) : items).map(renderItem).join('');
            updateMore();
        }
        function hasMorePages() { return S.order === 'desc' ? S.next >= 1 : S.next <= S.pages; }
        function updateMore() {
            var hidden = shown ? Math.max(0, items.length - shown) : 0;
            var left = hidden + (hasMorePages() && S.pages ? Math.max(0, S.count - items.length) : 0);
            moreBtn.hidden = !(hidden || (S.issue && S.pages && hasMorePages()));
            if (!moreBtn.hidden) moreBtn.textContent = t('c.more') + (shown && left ? ' (' + left + ')' : '');
        }
        listEl.addEventListener('click', async function (ev) {
            var li = ev.target.closest('.bl-c'); if (!li) return;
            var id = li.getAttribute('data-id'), c = items.filter(function (x) { return String(x.id) === id; })[0];
            var rb = ev.target.closest('[data-react]');
            if (rb) {
                if (!S.me) { say(t('c.login.title'), 'bad'); return; }
                try {
                    var r = await gh('/repos/' + repo + '/issues/comments/' + id + '/reactions', { method: 'POST', body: { content: rb.getAttribute('data-react') } });
                    var k = rb.getAttribute('data-react'); c.reactions = c.reactions || {};
                    if (r.data && r.data.id && r.data.created_at && Date.now() - new Date(r.data.created_at).getTime() > 5000) { await gh('/repos/' + repo + '/issues/comments/' + id + '/reactions/' + r.data.id, { method: 'DELETE' }); c.reactions[k] = Math.max(0, (c.reactions[k] || 1) - 1); }
                    else c.reactions[k] = (c.reactions[k] || 0) + 1;
                    li.outerHTML = renderItem(c);
                } catch (e) { say(errText(e), 'bad'); }
                return;
            }
            var act = ev.target.closest('[data-act]'); if (!act || !c) return;
            var a = act.getAttribute('data-act');
            if (a === 'reply') {
                if (!S.me) { say(t('c.login.title'), 'bad'); $('bl-cm-auth').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
                var ta = $('bl-cm-ta'); if (!ta) return;
                var q = String(c.body || '').split('\n').filter(function (l) { return !/^>/.test(l); }).join('\n').trim().slice(0, 240).split('\n').map(function (l) { return '> ' + l; }).join('\n');
                ta.value = (ta.value ? ta.value + '\n\n' : '') + '@' + c.user.login + '\n' + q + '\n\n'; ta.hidden = false;
                ta.dispatchEvent(new Event('input')); ta.focus(); ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (a === 'del') {
                if (!confirm(t('c.confirmdel'))) return;
                try { await gh('/repos/' + repo + '/issues/comments/' + id, { method: 'DELETE' }); say(t('c.deleted'), 'ok'); await reload(); } catch (e) { say(errText(e), 'bad'); }
            } else if (a === 'edit') {
                var body = li.querySelector('.bl-c-body');
                body.innerHTML = '<textarea class="bl-cm-editta" rows="4" maxlength="' + MAXLEN + '"></textarea><div class="bl-cm-actions"><button type="button" class="bl-btn" data-x="c">' + esc(t('c.cancel')) + '</button><button type="button" class="bl-btn bl-btn-pri" data-x="s">' + esc(t('c.save')) + '</button></div>';
                var eta = body.querySelector('textarea'); eta.value = c.body || ''; eta.focus();
                body.querySelector('[data-x=c]').onclick = function () { li.outerHTML = renderItem(c); };
                body.querySelector('[data-x=s]').onclick = async function () {
                    var v = eta.value.trim(); if (!v) return;
                    try { var r = await gh('/repos/' + repo + '/issues/comments/' + id, { method: 'PATCH', body: { body: v }, html: true }); c.body = v; c.body_html = r.data.body_html; c.updated_at = r.data.updated_at; li.outerHTML = renderItem(c); }
                    catch (e) { say(errText(e), 'bad'); }
                };
            }
        });

        /* —— 加载 —— */
        async function resolveIssue() {
            if (S.issue) return S.issue;
            try { S.issue = +sessionStorage.getItem('lzx.blog.issue.' + post.slug) || 0; } catch (e) {}
            if (!S.issue && post.issue) S.issue = post.issue;
            if (S.issue) return S.issue;
            var q = encodeURIComponent('repo:' + repo + ' in:title "' + titleOf + '" type:issue');
            var r = await gh('/search/issues?q=' + q + '&per_page=5');
            var hit = (r.data.items || []).filter(function (i) { return i.title === titleOf; })[0];
            if (hit) { S.issue = hit.number; try { sessionStorage.setItem('lzx.blog.issue.' + post.slug, S.issue); } catch (e) {} }
            return S.issue;
        }
        async function loadPage(page) {
            var r = await gh('/repos/' + repo + '/issues/' + S.issue + '/comments?per_page=' + pageSize + '&page=' + page, { html: true });
            var arr = r.data || []; return S.order === 'desc' ? arr.slice().reverse() : arr;
        }
        /* 折叠模式下：已加载条数不够 visible 时自动补下一页，保证首屏就是满 8 条 */
        async function topUp(my) {
            while (shown && items.length < shown && S.issue && S.pages && hasMorePages()) {
                var more = await loadPage(S.next); if (my !== undefined && my !== S.seq) return;
                items = items.concat(more); S.next += S.order === 'desc' ? -1 : 1;
            }
        }
        async function reload() {
            var my = ++S.seq; items = []; shown = step; S.loading = true; S.next = 0; moreBtn.hidden = true; say(t('c.loading'), ''); renderList();
            try {
                await resolveIssue();
                if (my !== S.seq) return;
                if (!S.issue) { S.loading = false; $('bl-cm-n').textContent = ''; say('', ''); renderList(); return; }
                var meta = await gh('/repos/' + repo + '/issues/' + S.issue);
                S.count = meta.data.comments || 0; if (opts && opts.onCount) opts.onCount(S.count); $('bl-cm-n').textContent = '· ' + t('c.count', { n: S.count });
                var pages = Math.max(1, Math.ceil(S.count / pageSize));
                S.pages = pages; S.next = S.order === 'desc' ? pages : 1;
                if (S.count === 0) { S.loading = false; say('', ''); renderList(); return; }
                items = await loadPage(S.next); S.next += S.order === 'desc' ? -1 : 1;
                if (my !== S.seq) return;
                await topUp(my); if (my !== S.seq) return;
                S.loading = false; say('', ''); renderList();
                updateMore();
            } catch (e) { S.loading = false; say(errText(e), 'bad', reload); renderList(); }
        }
        moreBtn.onclick = async function () {
            if (shown && items.length > shown) { shown += step; renderList(); if (items.length < shown && hasMorePages()) { try { await topUp(); renderList(); } catch (e) { say(errText(e), 'bad'); } } return; }
            moreBtn.disabled = true;
            try { var more = await loadPage(S.next); items = items.concat(more); S.next += S.order === 'desc' ? -1 : 1; if (shown) shown += step; await topUp(); renderList(); }
            catch (e) { say(errText(e), 'bad'); }
            moreBtn.disabled = false;
        };
        el.querySelectorAll('.bl-cm-sort button').forEach(function (b) {
            b.onclick = function () { S.order = b.getAttribute('data-o'); el.querySelectorAll('.bl-cm-sort button').forEach(function (x) { x.classList.toggle('is-on', x === b); }); reload(); };
        });

        /* —— 启动 —— */
        S.me = userFromStore();
        renderAuth(); renderEditor();
        var unsubAuth = (window.LZXOAuth && LZXOAuth.onChange) ? LZXOAuth.onChange(function () { syncMe(false); }) : null;
        if (getToken()) {
            if (S.me) checkReplies(S.me);
            syncMe(false);
        }
        reload();
        return { reload: reload, destroy: function () { S.seq++; if (unsubAuth) { unsubAuth(); unsubAuth = null; } } };
    }

    /* ---------- 登录后回复提醒：检查别人评论里 @我 的记录，右下角提示 2 秒后渐隐 ---------- */
    var replyCfg = null, replyCheckedFor = '';
    function replyToastCreate() {
        var el = document.getElementById('bl-reply-toast');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'bl-reply-toast'; el.className = 'bl-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
        return el;
    }
    function showReplyToast(list, repo) {
        if (!list || !list.length) return;
        var zh = !(window.BlogI18n && window.BlogI18n.lang === 'en');
        var c = list[list.length - 1], u = (c.user && c.user.login) || '?';
        var body = String(c.body || '').replace(/<!--[\s\S]*?-->/g, '').replace(/@[\w-]+/g, '').replace(/[\r\n]+/g, ' ').trim();
        if (body.length > 54) body = body.slice(0, 54) + '…';
        var more = list.length > 1 ? (zh ? ' 等 ' + list.length + ' 条新回复' : ' and ' + (list.length - 1) + ' more') : '';
        var el = replyToastCreate();
        el.style.display = '';
        el.innerHTML = '<a class="bl-toast-link" target="_blank" rel="noopener noreferrer">' +
            '<img class="bl-toast-av" alt="" loading="lazy" referrerpolicy="no-referrer">' +
            '<span class="bl-toast-txt"><b></b><small></small></span></a>' +
            '<button type="button" class="bl-toast-x" aria-label="' + (zh ? '关闭' : 'Close') + '">✕</button>';
        var a = el.querySelector('a');
        a.href = c.html_url || ('https://github.com/' + repo + '/issues');
        var av = el.querySelector('img');
        if (c.user && c.user.avatar_url) av.src = c.user.avatar_url + (c.user.avatar_url.indexOf('?') >= 0 ? '&' : '?') + 's=64'; else av.remove();
        el.querySelector('b').textContent = '@' + u + (zh ? ' 回复了你' : ' replied to you') + more;
        el.querySelector('small').textContent = body || (zh ? '点击查看回复' : 'Open reply');
        el.querySelector('.bl-toast-x').onclick = function (e) { e.preventDefault(); e.stopPropagation(); dismissToast(el); };
        el.classList.remove('is-out', 'is-on');
        void el.offsetWidth;
        el.classList.add('is-on');
        clearTimeout(el._t1); clearTimeout(el._t2);
        el._t1 = setTimeout(function () { dismissToast(el); }, 2000);
    }
    function dismissToast(el) {
        if (!el) return;
        el.classList.remove('is-on');
        el.classList.add('is-out');
        clearTimeout(el._t2);
        el._t2 = setTimeout(function () { el.classList.remove('is-out'); el.innerHTML = ''; el.style.display = 'none'; }, 700);
    }
    async function checkReplies(me) {
        if (!me || !me.login || !replyCfg || !replyCfg.repo) return;
        var login = String(me.login), low = login.toLowerCase();
        if (replyCheckedFor === low) return;
        replyCheckedFor = low;
        var repo = replyCfg.repo;
        try {
            var r = await gh('/repos/' + repo + '/issues/comments?sort=created&direction=desc&per_page=100');
            var arr = r.data || [];
            var re = new RegExp('(^|[^A-Za-z0-9_-])@' + login.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9_-])', 'i');
            var hits = arr.filter(function (c) {
                if (!c || !c.user || String(c.user.login || '').toLowerCase() === low) return false;
                return re.test(String(c.body || ''));
            });
            if (!hits.length) return;
            var sk = 'lzx.blog.replyseen.' + low, since = 0;
            try { since = +localStorage.getItem(sk) || 0; } catch (e) {}
            var newest = Math.max.apply(null, hits.map(function (c) { return +new Date(c.created_at) || 0; }));
            var fresh = since ? hits.filter(function (c) { return (+new Date(c.created_at) || 0) > since; }) : hits.slice(0, 1);
            try { localStorage.setItem(sk, String(Math.max(since, newest))); } catch (e) {}
            if (fresh.length) showReplyToast(fresh, repo);
        } catch (e) { /* 静默失败：不打扰阅读 */ }
    }

    /* 博客任意页面（含首页/文章）：只要本地有登录态就检查一次 @我 的回复，和评论区挂载互不重复；
       登录/退出（含在其它标签页或主页登录）时自动跟上，无需刷新页面 */
    var replyWatchBound = false;
    async function bootReplies(cfg) {
        if (!replyCfg && cfg) replyCfg = cfg.comments || cfg;
        async function bootCheck() {
            if (!getToken()) return;
            var u = userFromStore();
            if (u && u.login) {
                try { await checkReplies(u); } catch (e) {}
                if (window.LZXOAuth && LZXOAuth.refreshUser) LZXOAuth.refreshUser().catch(function () {});
                return;
            }
            try {
                var r = (window.LZXOAuth && LZXOAuth.refreshUser) ? await LZXOAuth.refreshUser() : (await gh('/user')).data;
                if (r && r.login) { setUser(r); await checkReplies(r); }
            } catch (e) {}
        }
        if (window.LZXOAuth && LZXOAuth.onChange && !replyWatchBound) {
            replyWatchBound = true;
            LZXOAuth.onChange(function () { if (getToken()) bootCheck(); });
        }
        await bootCheck();
    }
    window.BlogComments = { mount: mount, _gh: gh, checkReplies: checkReplies, bootReplies: bootReplies };
})();
