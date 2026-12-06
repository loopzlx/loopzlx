/* oauth.js —— GitHub OAuth 弹窗登录（经 OAuth Worker / Vercel Function 换 token），全站共用（评论 / 排行榜 / 留言板 / 照片墙 / 控制台 / 写文章）。
   服务端把 token 用 postMessage 发回；新版服务端支持多域名（SITE_ORIGIN 逗号分隔，前端把当前 origin 作为 ?origin= 传过去）。
   用法：LZXOAuth.usable(cfg.comments.oauth) / LZXOAuth.login(cfg.comments.oauth) → Promise<token | ''>。
   失败时返回 ''，原因写在 LZXOAuth.lastError / LZXOAuth.reason() 里（'blocked' 弹窗被拦、'closed' 被关掉、'timeout' 超时、'config' 没配、'denied' 服务端拒绝）。
   Token 只返回给调用方，不在这里存储。 */
(function () {
    'use strict';
    var LAST = '';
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
            function end(tok, why) {
                if (done) return;
                done = true; clearInterval(poll); clearTimeout(to);
                window.removeEventListener('message', onMsg);
                try { if (w && !w.closed) w.close(); } catch (e) {}
                if (!tok && why && !LAST) LAST = why;
                resolve(tok || '');
            }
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
    window.LZXOAuth = {
        usable: usable,
        login: login,
        reason: reason,
        get lastError() { return LAST; }
    };
})();
