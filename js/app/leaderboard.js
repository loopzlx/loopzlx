/* leaderboard.js —— 全站排行榜（GitHub Issues 当数据库 + GitHub OAuth / Token 登录才能记录）
   结构：评论仓库（blog/data/config.json 的 comments.repo）里每个榜一个 Issue「[lb] <榜 id>」，
        每位玩家一条评论（只改自己那条，更好才更新），正文末尾带 <!--lzx-lb:{...}--> 机器可读标记。
   读：匿名；写：必须登录。登录复用博客评论的同一套（OAuth Worker / Token），Token 不进存档码。
   注意：这是「君子协定」式排行榜——前端成绩无法防篡改，仅用于好友间娱乐；每榜设了合理上限过滤明显作弊值。 */
(function () {
    'use strict';
    var API = 'https://api.github.com', TK = 'lzx.blog.gh', CFG = null, cfgP = null, ME = null;
    var cache = {}, issueCache = {};
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var zh = function () { try { return localStorage.getItem('lzx.lang') !== 'en'; } catch (e) { return true; } };
    var T = function (a, b) { return zh() ? a : b; };

    /* 榜单定义：dir = hi（越大越好）/ lo（越小越好）；max/min 过滤明显作弊值；fmt 显示 */
    var BOARDS = {
        '2048': { name: '2048', dir: 'hi', min: 1, max: 3932100, key: 'gh_2048_best', unit: '' },
        'snake': { name: T('贪吃蛇', 'Snake'), dir: 'hi', min: 1, max: 5000, key: 'gh_snake_best', unit: '' },
        'mines-easy': { name: T('扫雷·初级', 'Mines · Easy'), dir: 'lo', min: 2, max: 999, unit: 's' },
        'mines-medium': { name: T('扫雷·中级', 'Mines · Medium'), dir: 'lo', min: 8, max: 999, unit: 's' },
        'mines-hard': { name: T('扫雷·高级', 'Mines · Hard'), dir: 'lo', min: 25, max: 999, unit: 's' },
        'puzzle-3': { name: T('华容道 3×3', 'Sliding 3×3'), dir: 'lo', min: 2, max: 2000, unit: T(' 步', ' moves') },
        'puzzle-4': { name: T('华容道 4×4', 'Sliding 4×4'), dir: 'lo', min: 10, max: 3000, unit: T(' 步', ' moves') },
        'puzzle-5': { name: T('华容道 5×5', 'Sliding 5×5'), dir: 'lo', min: 25, max: 5000, unit: T(' 步', ' moves') },
        'schulte-3': { name: T('舒尔特 3×3', 'Schulte 3×3'), dir: 'lo', min: 1, max: 600, unit: 's' },
        'schulte-4': { name: T('舒尔特 4×4', 'Schulte 4×4'), dir: 'lo', min: 3, max: 600, unit: 's' },
        'schulte-5': { name: T('舒尔特 5×5', 'Schulte 5×5'), dir: 'lo', min: 6, max: 900, unit: 's' },
        'mem-4': { name: T('记忆翻牌 4 对', 'Memory 4 pairs'), dir: 'lo', min: 4, max: 200, unit: T(' 步', ' moves') },
        'mem-5': { name: T('记忆翻牌 5 对', 'Memory 5 pairs'), dir: 'lo', min: 5, max: 300, unit: T(' 步', ' moves') },
        'reaction': { name: T('反应力', 'Reaction'), dir: 'lo', min: 90, max: 2000, unit: ' ms' },
        'seq': { name: T('序列记忆', 'Sequence'), dir: 'hi', min: 1, max: 60, unit: '' }
    };
    function boardDef(id) {
        if (BOARDS[id]) return BOARDS[id];
        if (/^osu:/.test(id)) return { name: 'osu! ' + id.slice(4), dir: 'hi', min: 1, max: 100000000, unit: '' };
        return null;
    }

    function config() {
        if (cfgP) return cfgP;
        var base = /\/(html|js)\//.test(location.pathname) ? '../../' : '';
        cfgP = fetch(base + 'blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) { CFG = c; return c; });
        return cfgP;
    }
    /* 登录态统一交给 LZXOAuth：全站共用一份持久 token，关闭标签页/浏览器后仍保留 */
    function tok() {
        if (window.LZXOAuth && LZXOAuth.getToken) return LZXOAuth.getToken();
        try { return sessionStorage.getItem(TK) || localStorage.getItem(TK) || ''; } catch (e) { return ''; }
    }
    function setTok(v, remember) {
        if (window.LZXOAuth && LZXOAuth.setToken) { if (v) LZXOAuth.setToken(v); else LZXOAuth.clearToken(); return; }
        try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); if (v) (remember ? localStorage : sessionStorage).setItem(TK, v); } catch (e) {}
    }
    function cachedMe() {
        var u = window.LZXOAuth && LZXOAuth.getUser && LZXOAuth.getUser();
        return u && u.login ? { login: u.login, avatar: u.avatar_url || '' } : null;
    }
    function err(kind, status) { var e = new Error(kind); e.kind = kind; e.status = status; return e; }
    async function gh(path, o) {
        o = o || {};
        var t = tok(), h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
        if (t) h.Authorization = 'Bearer ' + t;
        if (o.body) h['Content-Type'] = 'application/json';
        var key = (!o.method || o.method === 'GET') && !t ? path : '';
        if (key && cache[key] && Date.now() - cache[key].t < 60000) return cache[key].v;
        var r;
        try { r = await fetch(API + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store', referrerPolicy: 'no-referrer' }); }
        catch (e) { throw err('net', 0); }
        if (r.status === 401) { setTok(''); ME = null; throw err('auth', 401); }
        if (r.status === 403 || r.status === 429) throw err(r.headers.get('x-ratelimit-remaining') === '0' ? 'rate' : 'perm', r.status);
        if (r.status === 404 || r.status === 410) throw err('notfound', r.status);
        if (!r.ok) throw err('other', r.status);
        var v = r.status === 204 ? null : await r.json();
        if (key) cache[key] = { t: Date.now(), v: v }; else if (o.method && o.method !== 'GET') cache = {};
        return v;
    }
    function errText(e) {
        var k = e && e.kind;
        return k === 'net' ? T('连不上 GitHub', 'Cannot reach GitHub') : k === 'rate' ? T('GitHub 接口限流，稍后再试', 'GitHub rate limit, retry later')
            : k === 'auth' ? T('登录已失效，请重新登录', 'Session expired, sign in again') : k === 'perm' ? T('没有权限（GitHub 拒绝）', 'Permission denied by GitHub')
            : k === 'notfound' ? T('排行榜仓库不可用', 'Leaderboard repo unavailable') : T('请求失败 ' + ((e && e.status) || ''), 'Request failed ' + ((e && e.status) || ''));
    }

    /* ---------- 登录 ---------- */
    async function me() {
        if (ME) return ME;
        if (!tok()) return null;
        var c = cachedMe();
        if (c) { ME = c; return ME; }
        try {
            var u = await gh('/user');
            ME = { login: u.login, avatar: u.avatar_url };
            if (window.LZXOAuth && LZXOAuth.setUser) LZXOAuth.setUser(u);
        } catch (e) { ME = null; }
        return ME;
    }
    function oauthOk(c) { var o = c && c.comments && c.comments.oauth; return !!(o && o.proxy && o.clientId); }
    async function login() {
        var c = await config(), o = c.comments.oauth || {};
        if (oauthOk(c)) {
            var tk = '';
            if (window.LZXOAuth && LZXOAuth.usable(o)) tk = await LZXOAuth.login(o);
            else {
                tk = await new Promise(function (resolve) {
                    var origin; try { origin = new URL(o.proxy).origin; } catch (e) { resolve(''); return; }
                    var w = window.open(o.proxy.replace(/\/$/, '') + '/login?client_id=' + encodeURIComponent(o.clientId) + '&origin=' + encodeURIComponent(location.origin), 'lzx-gh-login', 'width=560,height=700');
                    if (!w) { resolve(''); return; }
                    var done = false;
                    function end(t) { if (done) return; done = true; window.removeEventListener('message', onMsg); try { w.close(); } catch (e) {} resolve(t || ''); }
                    function onMsg(ev) { if (ev.origin !== origin || !ev.data || ev.data.type !== 'lzx-blog-oauth') return; end(ev.data.token ? String(ev.data.token) : ''); }
                    window.addEventListener('message', onMsg);
                    setInterval(function () { if (w.closed) setTimeout(function () { end(''); }, 400); }, 500);
                    setTimeout(function () { end(''); }, 180000);
                });
            }
            if (tk) { if (!tok()) setTok(tk, false); ME = cachedMe(); var m1 = await me(); fire(); return m1; }
            if (!window.confirm(T('GitHub 登录没有完成' + (window.LZXOAuth && LZXOAuth.reason() ? '（' + LZXOAuth.reason() + '）' : '') + '。改用 Token 登录？', 'GitHub sign-in did not complete' + (window.LZXOAuth && LZXOAuth.reason() ? ' (' + LZXOAuth.reason() + ')' : '') + '. Use a token instead?'))) return null;
        }
        var t = window.prompt(T('当前域名未配置 GitHub OAuth。请粘贴一个对评论仓库有「Issues 读写」权限的 Token（只存在本机浏览器）：', 'OAuth is not configured for this origin. Paste a token with Issues read/write on the comments repo (stays in this browser):'));
        if (!t) return null;
        setTok(t.trim(), false); ME = null;
        var m = await me(); if (!m) setTok(''); fire(); return m;
    }
    function logout() {
        if (window.LZXOAuth && LZXOAuth.clearToken) LZXOAuth.clearToken();
        else setTok('');
        ME = null;
        fire();
    }
    var listeners = [];
    function fire() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
    function onChange(f) { listeners.push(f); }
    /* 任意地方登录/退出（含其它标签页）时，排行榜自动刷新账号状态 */
    if (window.LZXOAuth && LZXOAuth.onChange) {
        LZXOAuth.onChange(function () {
            if (!tok()) { if (ME) { ME = null; fire(); } return; }
            var c = cachedMe();
            if (c) { if (!ME || ME.login !== c.login || ME.avatar !== c.avatar) { ME = c; fire(); } }
            else { ME = null; fire(); }
        });
    }

    /* ---------- 榜单 Issue / 评论 ---------- */
    async function issueFor(board, create) {
        var c = await config(), repo = c.comments.repo, owner = repo.split('/')[0].toLowerCase(), title = '[lb] ' + board;
        if (issueCache[board]) return issueCache[board];
        var q = encodeURIComponent('repo:' + repo + ' in:title "' + title + '" type:issue');
        var r = await gh('/search/issues?q=' + q + '&per_page=10'), hits = (r.items || []).filter(function (i) { return i.title === title; });
        /* 防冒牌：优先仓库主人开的 Issue，其次编号最小的 */
        hits.sort(function (a, b) { var ao = a.user && a.user.login.toLowerCase() === owner ? 0 : 1, bo = b.user && b.user.login.toLowerCase() === owner ? 0 : 1; return ao - bo || a.number - b.number; });
        if (hits.length) { issueCache[board] = hits[0].number; return hits[0].number; }
        if (!create) return 0;
        var made = await gh('/repos/' + repo + '/issues', { method: 'POST', body: { title: title, body: 'LOOPZLX leaderboard · ' + board + '\n\n（自动创建；每位玩家一条评论，仅保留各自最佳成绩。）', labels: ['leaderboard'] } });
        issueCache[board] = made.number; return made.number;
    }
    function parse(c) {
        var m = /<!--lzx-lb:(\{[\s\S]*?\})-->/.exec(c.body || ''); if (!m) return null;
        try { var o = JSON.parse(m[1]); if (typeof o.s !== 'number' || !isFinite(o.s)) return null; return { user: c.user, s: o.s, x: o.x || {}, t: o.t || 0, id: c.id }; } catch (e) { return null; }
    }
    function better(def, a, b) { return def.dir === 'hi' ? a > b : a < b; }
    async function top(board, n) {
        var def = boardDef(board); if (!def) return [];
        var c = await config(), repo = c.comments.repo, num = await issueFor(board, false);
        if (!num) return [];
        var all = [];
        for (var p = 1; p <= 3; p++) {
            var arr = await gh('/repos/' + repo + '/issues/' + num + '/comments?per_page=100&page=' + p);
            all = all.concat(arr || []); if (!arr || arr.length < 100) break;
        }
        var best = {};
        all.forEach(function (cm) {
            var e = parse(cm); if (!e || !cm.user) return;
            if (e.s < def.min || e.s > def.max) return;   /* 过滤明显作弊值 */
            var k = cm.user.login.toLowerCase();
            if (!best[k] || better(def, e.s, best[k].s)) best[k] = e;
        });
        var list = Object.keys(best).map(function (k) { return best[k]; });
        list.sort(function (a, b) { return def.dir === 'hi' ? b.s - a.s : a.s - b.s; });
        return list.slice(0, n || 10);
    }
    function fmt(board, s) {
        var def = boardDef(board) || {}, u = def.unit || '';
        if (/^osu:/.test(board)) return Number(s).toLocaleString();
        if (u === 'ms') return s + ' ms';
        return s + u;
    }
    /* 提交：必须已登录；只更新自己那条，且仅当更好时 */
    async function submit(board, score, extra) {
        var def = boardDef(board); if (!def) return { ok: false, why: 'board' };
        score = Number(score); if (!isFinite(score) || score < def.min || score > def.max) return { ok: false, why: 'range' };
        var m = await me(); if (!m) return { ok: false, why: 'login' };
        var c = await config(), repo = c.comments.repo, num = await issueFor(board, true);
        var ck = 'lzx.lb.cid.' + repo + '.' + board + '.' + m.login, cid = 0; try { cid = +localStorage.getItem(ck) || 0; } catch (e) {}
        var mine = null;
        if (cid) { try { mine = await gh('/repos/' + repo + '/issues/comments/' + cid); } catch (e) { cid = 0; } }
        if (!mine) {
            for (var p = 1; p <= 5 && !mine; p++) {
                var arr = await gh('/repos/' + repo + '/issues/' + num + '/comments?per_page=100&page=' + p);
                (arr || []).forEach(function (cm) { if (!mine && cm.user && cm.user.login === m.login && parse(cm)) mine = cm; });
                if (!arr || arr.length < 100) break;
            }
        }
        var prev = mine && parse(mine);
        if (prev && !better(def, score, prev.s)) return { ok: true, updated: false, best: prev.s };
        var payload = { b: board, s: score, x: extra || {}, t: Date.now() };
        var body = '🏆 **' + def.name.replace(/[*_`]/g, '') + '** · ' + fmt(board, score) + '\n\n<sub>by @' + m.login + ' · LOOPZLX</sub>\n\n<!--lzx-lb:' + JSON.stringify(payload) + '-->';
        if (mine) await gh('/repos/' + repo + '/issues/comments/' + mine.id, { method: 'PATCH', body: { body: body } });
        else { var made = await gh('/repos/' + repo + '/issues/' + num + '/comments', { method: 'POST', body: { body: body } }); try { localStorage.setItem(ck, String(made.id)); } catch (e) {} }
        return { ok: true, updated: true, best: score };
    }

    /* ---------- 通用面板：登录栏 + 前 10 名（谁调用谁放进容器） ---------- */
    function panel(host, board, opts) {
        opts = opts || {};
        var seq = 0;
        async function render() {
            var my = ++seq, def = boardDef(board);
            host.innerHTML = '<div class="lzx-lb"><div class="lzx-lb-bar"></div><div class="lzx-lb-list"><p class="lzx-lb-mut">' + esc(T('加载中…', 'Loading…')) + '</p></div></div>';
            var bar = host.querySelector('.lzx-lb-bar'), list = host.querySelector('.lzx-lb-list');
            var m = await me(); if (my !== seq) return;
            bar.innerHTML = '<strong>🏆 ' + esc((def && def.name) || board) + '</strong><span class="lzx-lb-sp"></span>' +
                (m ? '<span class="lzx-lb-me"><img alt="" src="' + esc(m.avatar) + '&s=40" width="20" height="20" referrerpolicy="no-referrer"> @' + esc(m.login) + '</span><button type="button" data-lb="out">' + esc(T('退出', 'Sign out')) + '</button>'
                    : '<button type="button" data-lb="in"><i class="fab fa-github"></i> ' + esc(T('GitHub 登录以记录成绩', 'Sign in with GitHub to record')) + '</button>');
            bar.onclick = async function (e) {
                var b = e.target.closest('[data-lb]'); if (!b) return;
                if (b.getAttribute('data-lb') === 'out') logout(); else { b.disabled = true; await login(); }
                render();
            };
            try {
                var rows = await top(board, opts.n || 10); if (my !== seq) return;
                list.innerHTML = rows.length ? '<ol>' + rows.map(function (r, i) {
                    var self = m && r.user.login === m.login;
                    return '<li' + (self ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><img alt="" loading="lazy" src="' + esc(r.user.avatar_url) + '&s=40" width="20" height="20" referrerpolicy="no-referrer"><a href="' + esc(r.user.html_url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.user.login) + '</a><em>' + esc(fmt(board, r.s)) + '</em></li>';
                }).join('') + '</ol>' : '<p class="lzx-lb-mut">' + esc(T('还没有人上榜，登录后打出第一个成绩吧。', 'Nobody yet — sign in and set the first score.')) + '</p>';
            } catch (e) { list.innerHTML = '<p class="lzx-lb-mut">' + esc(errText(e)) + ' <button type="button" data-lb="retry">' + esc(T('重试', 'Retry')) + '</button></p>'; list.onclick = function (ev) { if (ev.target.closest('[data-lb=retry]')) render(); }; }
        }
        onChange(function () { if (document.body.contains(host)) render(); });
        render();
        return { refresh: render };
    }

    /* 静默上报：已登录才发，失败只记日志；同一榜同一成绩 30 秒内不重复 */
    var recent = {};
    function report(board, score, extra) {
        var k = board + '|' + score, now = Date.now();
        if (!tok()) return Promise.resolve({ ok: false, why: 'login' });
        if (recent[k] && now - recent[k] < 30000) return Promise.resolve({ ok: false, why: 'dup' });
        recent[k] = now;
        return submit(board, score, extra).then(function (r) {
            if (r && r.ok && r.updated && window.LZX_toast) window.LZX_toast(T('排行榜已更新 🏆', 'Leaderboard updated 🏆'));
            return r;
        }, function (e) { try { console.warn('[lb]', errText(e)); } catch (x) {} return { ok: false, why: 'err' }; });
    }

    window.LZXLB = { boards: BOARDS, def: boardDef, config: config, me: me, login: login, logout: logout, top: top, submit: submit, report: report, panel: panel, onChange: onChange, fmt: fmt, hasToken: function () { return !!tok(); } };
})();
