/* host.js —— WASM 舞台壳
 * 父页（GameHub）把解压后的文件表 postMessage 过来，这里：
 *   1) 注册同目录的 sw.js（scope 就是本目录），
 *   2) 把文件表交给 SW 存进内存，
 *   3) 内层 iframe 指向 ./files/<entry>，SW 按原路径回文件。
 * 这样多文件 Emscripten 包（.wasm / .data / 贴图 / .pak）不用改一行代码就能跑。
 */
(function () {
    'use strict';

    var frame = document.getElementById('stage');
    var reg = null;
    var swReady = false;
    var pending = null;          /* 等 host-ready 的挂载请求 */
    var FILES_API = './files/';

    function toParent(msg) {
        try { parent.postMessage(msg, location.origin); } catch (e) {}
    }

    function status(state, msg) {
        toParent({ type: 'lzx-wasm-status', state: state, msg: msg || '' });
    }

    /* 把文件表交给 SW；MessageChannel 等它回 ack */
    function pushFiles(files, entry) {
        return new Promise(function (resolve, reject) {
            var w = reg && (reg.active || reg.waiting || reg.installing);
            if (!w) { reject(new Error('no service worker')); return; }
            var ch = new MessageChannel();
            var done = false;
            ch.port1.onmessage = function (e) {
                done = true;
                if (e.data && e.data.ok) resolve(e.data.count);
                else reject(new Error('fs push rejected'));
            };
            try {
                w.postMessage({ type: 'lzx-fs-set', files: files, entry: entry }, [ch.port2]);
            } catch (err) { reject(err); return; }
            setTimeout(function () { if (!done) reject(new Error('fs push timeout')); }, 20000);
        });
    }

    function ensureSW() {
        if (swReady) return Promise.resolve();
        if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Service Worker unavailable'));
        return navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
            .then(function (r) {
                reg = r;
                return navigator.serviceWorker.ready;
            })
            .then(function () {
                swReady = true;
                if (reg && reg.active) return reg.active;
                return navigator.serviceWorker.ready.then(function (r2) { return r2.active; });
            })
            .then(function (w) {
                if (w && !reg.active) reg = { active: w };
            });
    }

    function mount(req) {
        var files = req.files || [];
        var entry = req.entry || 'index.html';
        status('booting', 'service worker');
        ensureSW()
            .then(function () { return pushFiles(files, entry); })
            .then(function () {
                /* SW 起来后，内层 iframe 才在它的 scope 里，一定会被接管 */
                frame.src = FILES_API + entry;
                status('ready', String(files.length));
            })
            .catch(function (e) {
                status('error', (e && e.message) || String(e));
            });
    }

    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin) return;
        var d = e.data || {};
        if (d.type === 'lzx-wasm-mount') {
            if (!swReady) pending = d;
            else mount(d);
        } else if (d.type === 'lzx-wasm-reload') {
            try { frame.contentWindow.location.reload(); } catch (err) { frame.src = frame.src; }
        } else if (d.type === 'lzx-wasm-stop') {
            frame.src = 'about:blank';
        }
    });

    frame.addEventListener('load', function () {
        if (!frame.src || frame.src === 'about:blank') return;
        status('frame-loaded', frame.src);
    });

    /* 告诉父页可以发文件表了 */
    status('host-ready');
    ensureSW().then(function () {
        swReady = true;
        if (pending) { var p = pending; pending = null; mount(p); }
        status('sw-ready');
    }).catch(function (e) {
        status('error', (e && e.message) || 'sw register failed');
    });
})();