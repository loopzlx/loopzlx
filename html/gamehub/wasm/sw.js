/* sw.js —— WASM 虚拟文件服务（scope: html/gamehub/wasm/）
 *
 * 只拦 <scope>/files/** ：把父页传来的 zip 内容按原路径回给游戏，
 * 这样 Emscripten 用的相对路径（game.wasm、game.data、assets/…）不用改。
 * 站点根目录还有自己的 sw.js（预缓存站内资源），两个 SW 按 scope 分工，互不覆盖。
 */
'use strict';

var FILES = new Map();          /* path -> ArrayBuffer */
var ENTRY = 'index.html';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'lzx-fs-set') {
        FILES.clear();
        (d.files || []).forEach(function (f) {
            if (!f || !f.path) return;
            FILES.set(String(f.path).replace(/^\/+/, ''), f.data);
        });
        if (d.entry) ENTRY = String(d.entry).replace(/^\/+/, '');
        if (e.ports && e.ports[0]) e.ports[0].postMessage({ ok: true, count: FILES.size });
    } else if (d.type === 'lzx-fs-clear') {
        FILES.clear();
        if (e.ports && e.ports[0]) e.ports[0].postMessage({ ok: true, count: 0 });
    }
});

var MIME = {
    html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
    js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8',
    wasm: 'application/wasm', data: 'application/octet-stream',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon',
    mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
    ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
    pak: 'application/octet-stream', zip: 'application/zip', bin: 'application/octet-stream',
    txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8'
};

function mimeOf(path) {
    var m = /\.([a-z0-9]+)$/i.exec(path);
    return (m && MIME[m[1].toLowerCase()]) || 'application/octet-stream';
}

self.addEventListener('fetch', function (e) {
    var url = new URL(e.request.url);
    var i = url.pathname.indexOf('/files/');
    if (i < 0) return;                       /* 不是虚拟文件，交给网络 */
    var rel = decodeURIComponent(url.pathname.slice(i + '/files/'.length));
    if (!rel || rel.slice(-1) === '/') rel += ENTRY;
    var buf = FILES.get(rel);
    if (!buf) {
        e.respondWith(new Response('lzx-wasm: not found — ' + rel, {
            status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
        }));
        return;
    }
    e.respondWith(new Response(buf, {
        status: 200,
        headers: { 'content-type': mimeOf(rel), 'cache-control': 'no-store' }
    }));
});