/* oauth.js —— GitHub 登录中心（OAuth 弹窗 / Token 共用，全站唯一登录态存储）。
   服务端把 token 用 postMessage 发回；新版服务端支持多域名（SITE_ORIGIN 逗号分隔，前端把当前 origin 作为 ?origin= 传过去）。
   用法：
     LZXOAuth.usable(cfg.comments.oauth) / LZXOAuth.login(cfg.comments.oauth) → Promise<token | ''>
     LZXOAuth.getToken() / getUser() / setToken(tok[, user]) / setUser(user) / clearToken()
     LZXOAuth.refreshUser() → Promise<user | null>（校验 token 并刷新登录名/头像；401 会自动清除登录态）
     LZXOAuth.onChange(fn) / offChange(fn)：同一标签页与其它标签页的登录态变化都会通知。
   持久化：登录一次后写入 localStorage（键 lzx.gh.auth），关闭浏览器/重开标签页仍然有效，直到用户主动退出或 token 失效。
   旧版分散的 lzx.blog.gh / lzx.write.token 会在首次加载时自动迁移到统一存储。
   安全：token 只保存在本机浏览器，只在请求 api.github.com 时作为 Authorization 头发送，不进存档码。 */
(function () {
    'use strict';
    var KEY = 'lzx.gh.auth';
    var ONLY = 'lzx.gh.onlySession';   /* '1' = 只写在 sessionStorage，关标签页即失效（更安全） */
    var LEGACY = [['localStorage', 'lzx.blog.gh'], ['sessionStorage', 'lzx.blog.gh'], ['localStorage', 'lzx.write.token'], ['sessionStorage', 'lzx.write.token']];
    var API = 'https://api.github.com';
    var LAST = '', memory = null, loaded = false, listeners = [], inflight = {}, inflightUser = null;
    var TEXT = {
        'config': ['OAuth 没配置', 'OAuth is not configured'],
        'blocked': ['弹窗被浏览器拦了', 'the popup was blocked'],
        'closed': ['弹窗被关掉了', 'the popup was closed'],
        'timeout': ['等待超时', 'timed out'],
        'denied': ['授权被拒绝或服务端报错', 'authorisation was denied or the server errored'],
        'origin': ['OAuth 服务不认识当前域名', 'the OAuth service does not know this domain']
    };
    function usable(o) { return !!(o && o.proxy && o.clientId); }
    function reason() {
        var t = TEXT[LAST];
        if (!t) return '';
        var en = /^en\b/i.test(document.documentElement.lang || '') || (document.documentElement.lang || '').indexOf('en') === 0;
        return en ? t[1] : t[0];
    }

    /* ---------- 持久存储 ---------- */
    function onlySession() { try { return localStorage.getItem(ONLY) === '1'; } catch (e) { return false; } }
    function setOnlySession(on) {
        try { localStorage.setItem(ONLY, on ? '1' : '0'); } catch (e) {}
        var raw = null;
        try { raw = sessionStorage.getItem(KEY) || localStorage.getItem(KEY); } catch (e) {}
        if (!raw) return;
        try {
            if (on) { sessionStorage.setItem(KEY, raw); localStorage.removeItem(KEY); }
            else { localStorage.setItem(KEY, raw); sessionStorage.removeItem(KEY); }
        } catch (e) {}
        try { fire(); } catch (e) {}
    }
    function storeGet() {
        /* 选了「仅本会话」就只认 sessionStorage；否则以 localStorage 为准（返回 null 就是真的退出登录） */
        if (onlySession()) { try { return sessionStorage.getItem(KEY); } catch (e) {} }
        try { return localStorage.getItem(KEY); } catch (e) {
            try { return sessionStorage.getItem(KEY); } catch (e2) { return null; }
        }
    }
    function storeSet(raw) {
        /* 「仅本会话」模式：只进 sessionStorage，并把 localStorage 里的旧值清掉 */
        if (onlySession()) {
            try { sessionStorage.setItem(KEY, raw); localStorage.removeItem(KEY); return true; } catch (e) {}
        }
        /* 只在 localStorage 不可用时退回 sessionStorage（隐私模式等），避免同标签页残留旧登录态 */
        try { localStorage.setItem(KEY, raw); return true; } catch (e) {}
        try { sessionStorage.setItem(KEY, raw); } catch (e2) {}
        return false;
    }
    function storeRemove() {
        try { localStorage.removeItem(KEY); } catch (e) {}
        try { sessionStorage.removeItem(KEY); } catch (e) {}
        try { localStorage.removeItem('lzx.blog.gh'); } catch (e) {}
        try { sessionStorage.removeItem('lzx.blog.gh'); } catch (e) {}
        try { localStorage.removeItem('lzx.write.token'); } catch (e) {}
        try { sessionStorage.removeItem('lzx.write.token'); } catch (e) {}
    }
    function readLegacyToken() {
        for (var i = 0; i < LEGACY.length; i++) {
            try {
                var s = LEGACY[i][0] === 'localStorage' ? localStorage : sessionStorage;
                var v = s.getItem(LEGACY[i][1]);
                if (v) return String(v).trim();
            } catch (e) {}
        }
        return '';
    }
    function cleanLegacy() {
        for (var i = 0; i < LEGACY.length; i++) {
            try { (LEGACY[i][0] === 'localStorage' ? localStorage : sessionStorage).removeItem(LEGACY[i][1]); } catch (e) {}
        }
    }
    function normUser(u) {
        if (!u || !u.login) return null;
        return {
            login: String(u.login),
            name: u.name ? String(u.name) : '',
            avatar_url: String(u.avatar_url || u.avatar || '')
        };
    }
    function normState(o) {
        if (!o || !o.token) return null;
        return { token: String(o.token), user: normUser(o.user), at: Number(o.at) || Date.now() };
    }
    function parseRaw(raw) {
        if (!raw) return null;
        try { return normState(JSON.parse(raw)); } catch (e) { return null; }
    }
    /* 读取持久状态；首次加载会把旧版键迁移到新的统一存储 */
    function loadState() {
        var raw = storeGet();
        var st = parseRaw(raw);
        if (st) { memory = st; cleanLegacy(); return st; }
        if (raw) { storeRemove(); }
        var legacy = readLegacyToken();
        if (legacy) {
            st = { token: legacy, user: null, at: Date.now() };
            memory = st;
            storeSet(JSON.stringify(st));
            cleanLegacy();
            return st;
        }
        memory = null;
        return null;
    }
    function getState() {
        if (!loaded) {
            loaded = true;
            loadState();
            if (memory && memory.token && !memory.user) {
                refreshUser().catch(function () {});
            }
        }
        return memory;
    }
    function persist(st) {
        memory = st;
        loaded = true;
        if (st) storeSet(JSON.stringify(st)); else storeRemove();
    }
    function snapshot() {
        var st = getState();
        return { token: st ? st.token : '', user: st && st.user ? { login: st.user.login, name: st.user.name, avatar_url: st.user.avatar_url } : null };
    }
    function fire() {
        var snap = snapshot();
        listeners.slice().forEach(function (f) { try { f(snap); } catch (e) {} });
        try { window.dispatchEvent(new CustomEvent('lzx-auth-change', { detail: snap })); } catch (e) {}
    }

    /* ---------- 读写 API ---------- */
    function getToken() { var st = getState(); return st ? st.token : ''; }
    function getUser() { var st = getState(); return st && st.user ? { login: st.user.login, name: st.user.name, avatar_url: st.user.avatar_url } : null; }
    function setUser(u) {
        var st = getState(); var nu = normUser(u);
        if (!st || !nu) return getUser();
        if (st.user && st.user.login === nu.login && st.user.avatar_url === nu.avatar_url && st.user.name === nu.name) return getUser();
        st = { token: st.token, user: nu, at: st.at || Date.now() };
        persist(st); fire();
        return getUser();
    }
    function setToken(tok, user) {
        tok = String(tok || '').trim();
        if (!tok) { clearToken(); return ''; }
        var cur = getState();
        var nu = normUser(user);
        var next;
        if (cur && cur.token === tok) {
            next = { token: tok, user: nu || cur.user, at: cur.at || Date.now() };
        } else {
            next = { token: tok, user: nu, at: Date.now() };
        }
        var same = cur && cur.token === next.token && ((cur.user && cur.user.login) || '') === ((next.user && next.user.login) || '') && ((cur.user && cur.user.avatar_url) || '') === ((next.user && next.user.avatar_url) || '');
        persist(next);
        if (!same) fire();
        return tok;
    }
    function clearToken() {
        var cur = getState();
        var had = !!(cur && (cur.token || cur.user));
        persist(null);
        /* persist(null) 已经清掉了新键与旧键 */
        if (had) fire();
    }

    /* ---------- 用户信息（校验 token） ---------- */
    function refreshUser(tok) {
        var t = tok ? String(tok) : getToken();
        if (!t) return Promise.resolve(null);
        if (inflightUser && inflightUser.token === t) return inflightUser.p;
        var p = fetch(API + '/user', {
            headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + t },
            cache: 'no-store', referrerPolicy: 'no-referrer'
        }).then(function (r) {
            if (r.status === 401) {
                if (getToken() === t) clearToken();
                return null;
            }
            if (!r.ok) throw new Error('github ' + r.status);
            return r.json();
        }).then(function (u) {
            if (!u) return null;
            var cur = getState();
            if (!cur || cur.token !== t) return null;
            var nu = normUser(u);
            if (!nu) return null;
            var changed = !cur.user || cur.user.login !== nu.login || cur.user.avatar_url !== nu.avatar_url || cur.user.name !== nu.name;
            if (changed) {
                persist({ token: t, user: nu, at: cur.at || Date.now() });
                fire();
            }
            return getUser();
        }).catch(function (e) {
            /* 网络错误/限流不清 token：离线或接口抖动时仍保留登录态 */
            throw e;
        }).finally(function () {
            if (inflightUser && inflightUser.p === p) inflightUser = null;
        });
        inflightUser = { token: t, p: p };
        return p;
    }

    /* ---------- OAuth 弹窗 ---------- */
    function login(o) {
        return new Promise(function (resolve) {
            LAST = '';
            if (!usable(o)) { LAST = 'config'; resolve(''); return; }
            var origin; try { origin = new URL(o.proxy).origin; } catch (e) { LAST = 'config'; resolve(''); return; }
            var url = o.proxy.replace(/\/$/, '') + '/login?client_id=' + encodeURIComponent(o.clientId) + '&origin=' + encodeURIComponent(location.origin);
            var w = null;
            try { w = window.open(url, 'lzx-gh-login', 'width=560,height=700'); } catch (e) { w = null; }
            if (!w) { LAST = 'blocked'; resolve(''); return; }
            var done = false, poll = 0, to = 0;
            function finish(tok, why) {
                if (done) return;
                done = true; clearInterval(poll); clearTimeout(to);
                window.removeEventListener('message', onMsg);
                try { if (w && !w.closed) w.close(); } catch (e) {}
                if (!tok) {
                    if (why && !LAST) LAST = why;
                    resolve('');
                    return;
                }
                /* 一拿到 token 就持久化，随后刷新用户信息；即使 /user 临时失败也保留登录态 */
                setToken(tok);
                refreshUser(tok).catch(function () {}).then(function () {
                    if (!getToken()) { LAST = 'denied'; resolve(''); return; }
                    resolve(tok);
                });
            }
            function end(tok, why) { finish(tok, why); }
            function onMsg(ev) {
                if (ev.origin !== origin || !ev.data || ev.data.type !== 'lzx-blog-oauth') return;
                if (ev.data.error) { LAST = 'denied'; end(''); return; }
                end(ev.data.token ? String(ev.data.token) : '', 'denied');
            }
            window.addEventListener('message', onMsg);
            /* 用户自己关掉弹窗：等 400ms 再看一眼，避免和最后一条 message 抢跑 */
            poll = setInterval(function () { if (w.closed) setTimeout(function () { end('', 'closed'); }, 400); }, 500);
            to = setTimeout(function () { end('', 'timeout'); }, 180000);
        });
    }

    /* ---------- 订阅 ---------- */
    function onChange(f) {
        if (typeof f !== 'function') return function () {};
        listeners.push(f);
        return function () { var i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); };
    }
    function offChange(f) { var i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }

    /* 其它标签页登录/退出：storage 事件同步；同标签页由各模块的写操作直接通知 */
    window.addEventListener('storage', function (ev) {
        if (!ev) return;
        if (ev.key !== KEY && ev.key !== 'lzx.blog.gh' && ev.key !== 'lzx.write.token') return;
        loaded = true;
        var before = memory ? memory.token + '|' + ((memory.user && memory.user.login) || '') : '';
        loadState();
        var after = memory ? memory.token + '|' + ((memory.user && memory.user.login) || '') : '';
        if (before !== after) fire();
        if (memory && memory.token && !memory.user) refreshUser().catch(function () {});
    });

    window.LZXOAuth = {
        usable: usable,
        login: login,
        reason: reason,
        get lastError() { return LAST; },
        getToken: getToken,
        getUser: getUser,
        setToken: setToken,
        setUser: setUser,
        clearToken: clearToken,
        refreshUser: refreshUser,
        onChange: onChange,
        offChange: offChange,
        onlySession: onlySession,
        setOnlySession: setOnlySession,
        snapshot: snapshot,
        fire: fire,
        tokenKey: KEY
    };

    /* 首次加载：迁移旧键；如果只有 token 没有用户缓存，后台补一次 /user */
    try { getState(); } catch (e) {}
})();