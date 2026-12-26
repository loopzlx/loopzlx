/* savecode.js —— v5.2
 * 存档码（导出/导入/合并）、/diag 自检、关于面板、无障碍补丁
 * 依赖：无（可选 window.LZXAch / window.CyberTheme）
 */
(function () {
    'use strict';
  /* 语言：控制台整体跟随站点语言（localStorage 的 lzx.lang），L(中文, English) */
  function LANG() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
  function L(zh, en) { return LANG() === 'zh' ? zh : (en == null ? zh : en); }
  /* 写入 innerHTML 前转义（名称 / 段位 / 币种码等可能来自存档码、分享链接或外部接口） */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    if (window.LZXTool) return;

    var T = window.LZXTool = {};
    var VERSION = '1.0';

    /* ============================== 白名单 ============================== */
    /* 会被打包进存档码的 key（成绩、进度、偏好）；临时缓存类一律排除 */
    var KEYS = [
        'osu.best.v2', 'osu.board.v1', 'osu.history.v1', 'osu_settings', 'osu_keybinds', 'osu.profile', 'osu.skin', 'osu_lang', 'osu_local_favorites_v1', 'osu_local_recent_v1', 'osu.replay.v1', 'osu_modes_played_v1', 'lzx.osu.modes',
        'celeste.pb.v1', 'celeste.custom.v1', 'celeste.lib.v1', 'celeste.settings.v2', 'celeste.keys.v1',
        'gh_2048_best', 'gh_2048_save_v1', 'gh_snake_best', 'gh_snake_save_v1', 'gh_mines_best', 'gh_mines_save_v1', 'gh_lang',
        'lzx.ach.v1', 'lzx.ach.seen', 'lzx.ach.total', 'lzx.blog.fav', 'lzx.blog.read', 'lzx.blog.pos', 'lz_reaction_best', 'lz_seq_best',
        'lzx.theme', 'theme', 'lzx.motion', 'lzx.lowpower', 'lzx.visits', 'lzx.lang', 'lzx.hist', 'lzx.lastview', 'lzx.rememberview', 'lzx.uid', 'site_lang', 'lang'
    ];
    var PREFIX_KEYS = ['lz_pz_', 'lz_sc_', 'lz_mem_', 'lz_aim_', 'lzx.ach.cnt.', 'osu.best.v2.', 'osu.board.v1.', 'osu.history.v1.'];
    /* 体积大、可选的（默认勾选） */
    var HEAVY = ['celeste.custom.v1', 'celeste.lib.v1', 'osu.board.v1', 'osu.replay.v1'];

    function isKey(k) {
        if (KEYS.indexOf(k) >= 0) return true;
        for (var i = 0; i < PREFIX_KEYS.length; i++) if (k.indexOf(PREFIX_KEYS[i]) === 0) return true;
        return false;
    }

    function collect(includeHeavy) {
        var d = {};
        try {
            for (var i = 0; i < localStorage.length; i++) {
                var k = localStorage.key(i);
                if (!isKey(k) || /(^|\.)cache|__lzx_probe/i.test(k)) continue;
                if (!includeHeavy && HEAVY.indexOf(k) >= 0) continue;
                var v = localStorage.getItem(k);
                if (v != null) d[k] = v;
            }
        } catch (e) {}
        return d;
    }

    /* ============================== 编码 ============================== */
    function b64u(u8) {
        var s = '', i;
        for (i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
        return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function unb64u(str) {
        str = str.replace(/-/g, '+').replace(/_/g, '/');
        while (str.length % 4) str += '=';
        var s = atob(str), u8 = new Uint8Array(s.length), i;
        for (i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
        return u8;
    }
    function fnv(s) {
        var h = 0x811c9dc5;
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
        return ('0000000' + h.toString(16)).slice(-8);
    }

    async function pack(obj) {
        var json = JSON.stringify(obj);
        var bytes = new TextEncoder().encode(json);
        var gz = null;
        try {
            if (typeof CompressionStream === 'function') {
                var st = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
                gz = new Uint8Array(await new Response(st).arrayBuffer());
            }
        } catch (e) { gz = null; }
        var prefix = gz ? 'LZX1G' : 'LZX1R';
        return prefix + '-' + b64u(gz || bytes) + '-' + fnv(json);
    }

    /* 可选口令加密：PBKDF2(SHA-256, 150k 次) → AES-GCM；密文再包一层 LZX1E-<b64url(salt|iv|密文)>-<校验> */
    async function deriveKey(pass, salt) {
        var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function encryptCode(code, pass) {
        if (!(window.crypto && crypto.subtle)) throw new Error(L('当前环境不支持加密（需要 https 或 localhost）', 'Encryption is unavailable here (needs https or localhost)'));
        var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
        var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await deriveKey(pass, salt), new TextEncoder().encode(code)));
        var all = new Uint8Array(28 + ct.length); all.set(salt, 0); all.set(iv, 16); all.set(ct, 28);
        var b = b64u(all);
        return 'LZX1E-' + b + '-' + fnv(b);
    }
    async function decryptCode(code, pass) {
        var m = code.match(/^LZX1E-([A-Za-z0-9_-]+)-([0-9a-f]{8})$/);
        if (!m || fnv(m[1]) !== m[2]) throw new Error(L('加密存档码已损坏或被截断', 'The encrypted save is corrupt or truncated'));
        if (!pass) throw new Error(L('这是加密存档，请先在「口令」框里填入口令', 'This save is encrypted — fill the passphrase box first'));
        var all = unb64u(m[1]);
        try {
            var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28) }, await deriveKey(pass, all.slice(0, 16)), all.slice(28));
            return new TextDecoder().decode(pt);
        } catch (e) { throw new Error(L('口令不对（或存档被改动过）', 'Wrong passphrase (or the save was modified)')); }
    }
    function isEncrypted(code) { return /^\s*LZX1E-/.test(String(code || '')); }

    async function unpack(code, pass) {
        code = String(code || '').replace(/\s+/g, '');
        if (isEncrypted(code)) code = await decryptCode(code, pass);
        var m = code.match(/^LZX1([GR])-([A-Za-z0-9_-]+)-([0-9a-f]{8})$/);
        if (!m) throw new Error(L('格式不对（应以 LZX1G- / LZX1R- 开头，末尾 8 位校验）', 'Bad format (should start with LZX1G- / LZX1R- and end with 8 checksum chars)'));
        var u8 = unb64u(m[2]), text;
        if (m[1] === 'G') {
            if (typeof DecompressionStream !== 'function') throw new Error(L('当前浏览器不支持解压，请用 Chrome', 'This browser cannot decompress — please use Chrome'));
            var st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
            text = await new Response(st).text();
        } else {
            text = new TextDecoder().decode(u8);
        }
        if (fnv(text) !== m[3]) throw new Error(L('校验失败：存档码可能被截断或改动过', 'Checksum failed: the save may be truncated or modified'));
        var obj = JSON.parse(text);
        if (!obj || obj.app !== 'lzx' || !obj.data) throw new Error(L('这不是 LOOPZLX 的存档码', 'This is not a LOOPZLX save'));
        if (obj.v > 2) throw new Error(L('存档版本过高（v', 'Save version too new (v') + obj.v + L('），请用更新的站点导入', ') — import it on a newer build'));
        return obj;
    }

    /* ============================== 合并 ============================== */
    function numMax(a, b) {
        var x = parseFloat(a), y = parseFloat(b);
        if (!isFinite(x)) return b;
        if (!isFinite(y)) return a;
        return x >= y ? a : b;
    }
    function numMin(a, b) {
        var x = parseFloat(a), y = parseFloat(b);
        if (!isFinite(x)) return b;
        if (!isFinite(y)) return a;
        return x <= y ? a : b;
    }
    function jsonTry(s) { try { return JSON.parse(s); } catch (e) { return null; } }

    /* 返回 { value, action: 'write'|'keep' } */
    function mergeValue(key, local, incoming) {
        if (local == null) return { value: incoming, action: 'write' };
        if (/settings|keybind|skin|lang|theme|motion|lowpower|profile|favorites|recent|lastview|rememberview/.test(key)) return { value: incoming, action: 'write' };

        /* 纯数字型最佳值 */
        if (/^gh_(2048|snake|mines)_best$/.test(key) || key === 'lzx.ach.total') {
            var w = numMax(local, incoming);
            return { value: w === local ? local : incoming, action: w === local ? 'keep' : 'write' };
        }

        /* GameHub 脑力 / 反应：数值越小越好（用时、步数、毫秒），序列记忆越大越好；华容道是 {moves, sec} */
        if (/^lz_(sc|mem|aim)_\d+$/.test(key) || key === 'lz_reaction_best') {
            var na = parseFloat(local), nb = parseFloat(incoming);
            if (!isFinite(nb)) return { value: local, action: 'keep' };
            return (!isFinite(na) || nb < na) ? { value: incoming, action: 'write' } : { value: local, action: 'keep' };
        }
        if (key === 'lz_seq_best') { var w2 = numMax(local, incoming); return { value: w2 === local ? local : incoming, action: w2 === local ? 'keep' : 'write' }; }
        if (/^lz_pz_\d+$/.test(key)) {
            var pa = jsonTry(local), pb = jsonTry(incoming);
            return (pb && pb.moves && (!pa || !pa.moves || pb.moves < pa.moves)) ? { value: incoming, action: 'write' } : { value: local, action: 'keep' };
        }

        var lo = jsonTry(local), inc = jsonTry(incoming);

        /* Blog 收藏：文章 slug 数组，取并集（Token 绝不进存档码，评论草稿也不进） */
        if (key === 'lzx.blog.fav' && Array.isArray(lo) && Array.isArray(inc)) {
            var u = lo.slice(), ch = false;
            inc.forEach(function (x) { if (typeof x === 'string' && u.indexOf(x) < 0) { u.push(x); ch = true; } });
            return { value: JSON.stringify(u), action: ch ? 'write' : 'keep' };
        }

        /* osu PB：{beatmapKey: score} */
        if (key === 'osu.best.v2' && lo && inc && typeof lo === 'object' && typeof inc === 'object') {
            var merged = {}, changed = false, k;
            for (k in lo) merged[k] = lo[k];
            for (k in inc) {
                if (!(k in merged)) { merged[k] = inc[k]; changed = true; }
                else {
                    var a = merged[k], b = inc[k];
                    var sa = typeof a === 'object' ? (a.score || a.s || 0) : a;
                    var sb = typeof b === 'object' ? (b.score || b.s || 0) : b;
                    if (parseFloat(sb) > parseFloat(sa)) { merged[k] = b; changed = true; }
                }
            }
            return { value: JSON.stringify(merged), action: changed ? 'write' : 'keep' };
        }

        /* Celeste PB：{关卡: 时间}，越小越好 */
        if (key === 'celeste.pb.v1' && lo && inc && typeof lo === 'object' && typeof inc === 'object') {
            var m2 = {}, c2 = false, kk;
            for (kk in lo) m2[kk] = lo[kk];
            for (kk in inc) {
                if (!(kk in m2)) { m2[kk] = inc[kk]; c2 = true; }
                else if (numMin(m2[kk], inc[kk]) === inc[kk] && inc[kk] !== m2[kk]) { m2[kk] = inc[kk]; c2 = true; }
            }
            return { value: JSON.stringify(m2), action: c2 ? 'write' : 'keep' };
        }

        /* osu 本地榜：数组，按分数去重取前 10 */
        if (key === 'osu.board.v1' && Array.isArray(lo) && Array.isArray(inc)) {
            var all = lo.concat(inc).filter(function (x) { return x && (x.score || x.s); });
            var seen = {}, out = [];
            all.sort(function (p, q) { return (q.score || q.s || 0) - (p.score || p.s || 0); });
            for (var j = 0; j < all.length && out.length < 10; j++) {
                var sig = (all[j].beatmap || all[j].mod || '') + '|' + (all[j].score || all[j].s);
                if (seen[sig]) continue;
                seen[sig] = 1; out.push(all[j]);
            }
            var nLocal = lo.length, nOut = out.length;
            return { value: JSON.stringify(out), action: nOut > nLocal ? 'write' : 'keep' };
        }

        /* 成就：对象并集，保留更早的解锁时间 */
        if ((key === 'lzx.ach.v1' || key === 'lzx.ach.seen') && lo && inc && typeof lo === 'object') {
            var m3 = {}, c3 = false, k3;
            for (k3 in lo) m3[k3] = lo[k3];
            for (k3 in inc) {
                if (!(k3 in m3)) { m3[k3] = inc[k3]; c3 = true; }
                else if (inc[k3] && lo[k3] && String(inc[k3]) < String(lo[k3])) { m3[k3] = inc[k3]; c3 = true; }
                else if (!lo[k3] && inc[k3]) { m3[k3] = inc[k3]; c3 = true; }
            }
            return { value: JSON.stringify(m3), action: c3 ? 'write' : 'keep' };
        }

        /* 自制图 / 图库：按 name 去重，本地优先 */
        if ((key === 'celeste.custom.v1' || key === 'celeste.lib.v1') && Array.isArray(lo) && Array.isArray(inc)) {
            var names = {}, add = 0;
            lo.forEach(function (x) { if (x && x.name) names[x.name] = 1; });
            var res = lo.slice();
            inc.forEach(function (x) {
                if (!x) return;
                if (x.name && names[x.name]) return;
                if (x.name) names[x.name] = 1;
                res.push(x); add++;
            });
            return { value: JSON.stringify(res), action: add ? 'write' : 'keep' };
        }

        /* 其它（设置/主题/提醒）：保留本机 */
        return { value: local, action: 'keep' };
    }

    /* osu 曲库在 IndexedDB：可选加入存档码（Blob 转 dataURL，恢复为 Blob） */
    function blobToDataURL(blob) {
        if (!blob) return Promise.resolve(null);
        return new Promise(function (resolve, reject) {
            var fr = new FileReader(); fr.onload = function () { resolve(fr.result); }; fr.onerror = function () { reject(fr.error); }; fr.readAsDataURL(blob);
        });
    }
    function dataURLToBlob(data) {
        if (!data) return null;
        var m = String(data).match(/^data:([^;,]+)?;base64,(.*)$/); if (!m) return null;
        var raw = atob(m[2]), bytes = new Uint8Array(raw.length); for (var i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
        return new Blob([bytes], {type:m[1] || 'application/octet-stream'});
    }
    function readOsuLibrary() {
        return new Promise(function (resolve) {
            if (!window.indexedDB) return resolve([]);
            var req = indexedDB.open('loopzlx-osu', 1);
            req.onerror = function () { resolve([]); };
            req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('library')) req.result.createObjectStore('library', {keyPath:'id'}); };
            req.onsuccess = function () { var d=req.result; try { var tx=d.transaction('library','readonly'), get=tx.objectStore('library').getAll(); get.onsuccess=async function(){
                var list=get.result||[]; try { for(var i=0;i<list.length;i++){list[i].audioBlobData=await blobToDataURL(list[i].audioBlob);list[i].bgBlobData=await blobToDataURL(list[i].bgBlob);delete list[i].audioBlob;delete list[i].bgBlob;} resolve(list); } catch(e){resolve([]);} d.close();
            }; get.onerror=function(){resolve([]);d.close();}; } catch(e){resolve([]);d.close();} };
        });
    }
    function writeOsuLibrary(list) {
        if (!Array.isArray(list) || !list.length || !window.indexedDB) return Promise.resolve(0);
        return new Promise(function(resolve){ var req=indexedDB.open('loopzlx-osu',1); req.onerror=function(){resolve(0);}; req.onupgradeneeded=function(){if(!req.result.objectStoreNames.contains('library'))req.result.createObjectStore('library',{keyPath:'id'});}; req.onsuccess=function(){var d=req.result;try{var tx=d.transaction('library','readwrite'),s=tx.objectStore('library'),n=0;list.forEach(function(rec){var x=Object.assign({},rec);x.audioBlob=dataURLToBlob(x.audioBlobData);x.bgBlob=dataURLToBlob(x.bgBlobData);delete x.audioBlobData;delete x.bgBlobData;s.put(x);n++;});tx.oncomplete=function(){d.close();resolve(n);};tx.onerror=function(){d.close();resolve(0);};}catch(e){d.close();resolve(0);}}; });
    }

    /* ============================== 导出 / 导入 API ============================== */
    /* ---- 分享链接（二维码已移除：直接导出 save.txt）---- */
    /* 存档放在 URL 的 # 片段里：片段不会随请求发给任何服务器，只有打开链接的浏览器能读到 */
    T.shareLink = function (code) { return location.href.split('#')[0].split('?')[0] + '#lzx=' + code; };

    T.exportCode = async function (includeHeavy, pass) {
        var data = collect(includeHeavy !== false);
        var library = includeHeavy !== false ? await readOsuLibrary() : [];
        var count = Object.keys(data).length + (library.length ? 1 : 0);
        if (!count) throw new Error(L('本地还没有任何存档', 'There is nothing saved locally yet'));
        var code = await pack({ v: 2, at: Date.now(), app: 'lzx', ver: VERSION, data: data, osuLibrary: library });
        if (pass) code = await encryptCode(code, pass);
        return { code: code, count: count, libraryCount: library.length, bytes: code.length, encrypted: !!pass };
    };

    T.isEncrypted = isEncrypted;
    T.inspectCode = async function (code, pass) {
        var obj = await unpack(code, pass);
        var data = obj.data, keys = Object.keys(data).filter(isKey), heavy = 0;
        keys.forEach(function (k) { if (HEAVY.indexOf(k) >= 0) heavy++; });
        return { at: obj.at, keys: keys, heavy: heavy, libraryCount: (obj.osuLibrary || []).length, ver: obj.ver };
    };

    /* apply=true 才真正写入；否则只返回预览 */
    /* 导入前自动把本机当前存档（不含大件）留一份快照，可用 T.undoImport() 一键恢复 */
    var BACKUP_KEY = 'lzx.backup.v1';
    T.lastBackup = function () {
        try { var b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null'); return b && b.data ? { at: b.at, count: Object.keys(b.data).length } : null; } catch (e) { return null; }
    };
    T.undoImport = function () {
        var b; try { b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null'); } catch (e) {}
        if (!b || !b.data) throw new Error(L('没有可撤销的导入快照', 'No import snapshot to undo'));
        Object.keys(b.data).forEach(function (k) { if (isKey(k)) try { localStorage.setItem(k, b.data[k]); } catch (e) {} });
        (b.added || []).forEach(function (k) { if (isKey(k)) try { localStorage.removeItem(k); } catch (e) {} });
        try { localStorage.removeItem(BACKUP_KEY); } catch (e) {}
        return Object.keys(b.data).length;
    };
    T.importCode = async function (code, apply, pass) {
        var obj = await unpack(code, pass);
        var rawData = obj.data || {}, data = {}, writes = [], keeps = [], k;
        /* 只收白名单 key + 字符串值，防止存档码往 localStorage 写任意键 */
        Object.keys(rawData).forEach(function (key) {
            if (isKey(key) && typeof rawData[key] === 'string') data[key] = rawData[key];
        });
        var current = {};
        for (k in data) current[k] = localStorage.getItem(k);
        for (k in data) {
            var r = mergeValue(k, current[k], data[k]);
            (r.action === 'write' ? writes : keeps).push(k);
        }
        if (apply) {
            try {
                var snap = collect(false), added = writes.filter(function (key) { return current[key] == null; });
                localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), data: snap, added: added }));
            } catch (e) {}
            writes.forEach(function (key) {
                var r = mergeValue(key, current[key], data[key]);
                try { localStorage.setItem(key, r.value); } catch (e) {}
            });
            /* 设置类 / 偏好类从存档同步；PB 与计数仍按合并规则 */
            Object.keys(data).forEach(function(key){ if (/settings|keybind|skin|lang|theme|motion|lowpower|profile|favorites|recent|lastview|rememberview/i.test(key) && data[key] != null) { try{localStorage.setItem(key,data[key]);}catch(e){} } });
        }
        var libCount = 0; if (apply && obj.osuLibrary && obj.osuLibrary.length) libCount = await writeOsuLibrary(obj.osuLibrary);
        return { writes: writes, keeps: keeps, total: Object.keys(data).length, libraryCount: libCount, incomingLibraryCount: (obj.osuLibrary || []).length };
    };

    /* ============================== 自检 /diag ============================== */
    function bytesOfStorage() {
        var n = 0;
        try {
            for (var i = 0; i < localStorage.length; i++) {
                var k = localStorage.key(i);
                n += k.length + (localStorage.getItem(k) || '').length;
            }
        } catch (e) {}
        return n;
    }
    function kb(n) { return (n / 1024).toFixed(1) + ' KB'; }

    function measureFps() {
        return new Promise(function (resolve) {
            var frames = 0, t0 = performance.now();
            function tick() {
                frames++;
                if (performance.now() - t0 >= 700) resolve(Math.round(frames * 1000 / (performance.now() - t0)));
                else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
            setTimeout(function () { resolve(Math.round(frames * 1000 / (performance.now() - t0))); }, 900);
        });
    }

    var errCount = 0, errLast = '';
    window.addEventListener('error', function (e) { errCount++; errLast = (e.message || '') + ' @ ' + (e.filename || '').split('/').pop() + ':' + (e.lineno || 0); });
    window.addEventListener('unhandledrejection', function (e) { errCount++; errLast = 'promise: ' + String(e.reason).slice(0, 80); });

    T.diag = async function () {
        var rows = [], ok = 0, bad = 0;
        function add(name, state, detail) {
            rows.push({ name: name, state: state, detail: detail || '' });
            if (state === 'ok') ok++; else if (state === 'fail') bad++;
        }

        /* 1. 存储 */
        try { localStorage.setItem('__lzx_probe', '1'); localStorage.removeItem('__lzx_probe'); add('localStorage', 'ok', kb(bytesOfStorage())); }
        catch (e) { add('localStorage', 'fail', L('不可写（可能是隐私模式 / 配额满）', 'not writable (private mode / quota full)')); }

        /* 2. 模块 */
        [['osu', window.OsuWarp], ['gamehub', window.GameHubWarp], ['celeste', window.CelesteWarp], ['achievements', window.LZXAch], ['theme', window.CyberTheme], ['player', window.CyberAudioPlayer]].forEach(function (p) {
            add('module:' + p[0], p[1] ? 'ok' : 'fail', p[1] ? '' : L('未挂载', 'not mounted'));
        });

        /* 3. Service Worker / 离线 */
        if ('serviceWorker' in navigator) {
            try {
                var regs = await navigator.serviceWorker.getRegistrations();
                add('serviceWorker', regs.length ? 'ok' : 'warn', regs.length ? (navigator.serviceWorker.controller ? 'controlling' : 'registered') : L('未注册（file:// 下正常）', 'not registered (normal on file://)'));
            } catch (e) { add('serviceWorker', 'warn', L('查询失败', 'query failed')); }
        } else add('serviceWorker', 'warn', L('浏览器不支持', 'not supported'));

        /* 4. 渲染性能 */
        try {
            var fps = await measureFps();
            var headless = /HeadlessChrome/.test(navigator.userAgent);
            add('fps', fps >= 50 ? 'ok' : (fps >= 30 ? 'warn' : (headless ? 'warn' : 'fail')),
                fps + ' fps' + (fps < 30 && headless ? L('（无头/后台环境偏低属正常）', ' (low in headless/background is normal)') : ''));
        } catch (e) { add('fps', 'warn', L('无法测量', 'cannot measure')); }

        /* 5. 资源版本与缺失 */
        try {
            var res = performance.getEntriesByType('resource') || [];
            var ver = '0';
            res.forEach(function (r) {
                var m = r.name.match(/\?v=([0-9.]+)/);
                if (m && (parseFloat(m[1]) || 0) > (parseFloat(ver) || 0)) ver = m[1];
            });
            add('assetVersion', ver === '0' ? 'warn' : 'ok', 'v=' + (ver === '0' ? L('未标注', 'unversioned') : ver) + ' · ' + res.length + L(' 资源', ' assets'));
            var failed = res.filter(function (r) { return r.transferSize === 0 && r.duration > 0 && /\.js|\.css/.test(r.name); });
            if (failed.length) add('missingAssets', 'warn', failed.length + L(' 个脚本/样式未取到', ' scripts/styles failed to load'));
        } catch (e) {}

        /* 6. 运行时错误 */
        add('runtimeErrors', errCount === 0 ? 'ok' : 'fail', errCount ? (errCount + ' 次 · ' + errLast) : '0');

        /* 7. 存档体积 */
        try {
            var heavy = 0;
            HEAVY.forEach(function (k) { heavy += (localStorage.getItem(k) || '').length; });
            add('saveFootprint', heavy > 300000 ? 'warn' : 'ok', L('存档码源 ', 'save source ') + kb(bytesOfStorage()) + L(' / 大件 ', ' / heavy ') + kb(heavy));
        } catch (e) {}

        /* 8. 环境 */
        var ua = navigator.userAgent;
        var envName = 'browser';
        if (/Edg\/([0-9.]+)/.test(ua)) envName = 'Edge ' + RegExp.$1;
        else if (/Chrome\/([0-9.]+)/.test(ua)) envName = 'Chrome ' + RegExp.$1;
        else if (/Firefox\/([0-9.]+)/.test(ua)) envName = 'Firefox ' + RegExp.$1;
        else if (/Version\/([0-9.]+).*Safari/.test(ua)) envName = 'Safari ' + RegExp.$1;
        add('env', 'ok', envName + ' · ' + window.innerWidth + '×' + window.innerHeight);

        return { rows: rows, ok: ok, bad: bad, at: Date.now() };
    };

    /* ============================== 面板 UI ============================== */
    var wrap = null, curTab = 'about';

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
    }

    function build() {
        wrap = el('div', 'lzx-tool');
        wrap.hidden = true;
        wrap.innerHTML =
            '<div class="lzx-tool-box">' +
            '  <div class="lzx-tool-head">' +
            '    <b class="lzx-co-title">CONSOLE</b>' +
            '    <div class="lzx-tool-tabs">' +
            '      <button data-tab="about" class="on">' + L('概览', 'Overview') + '</button>' +
            '      <button data-tab="look">' + L('外观', 'Look') + '</button>' +
            '      <button data-tab="load">' + L('预加载', 'Preload') + '</button>' +
            '      <button data-tab="save">' + L('存档', 'Save') + '</button>' +
            '      <button data-tab="account">' + L('账号', 'Account') + '</button>' +
            '      <button data-tab="data">' + L('数据', 'Data') + '</button>' +
            '      <button data-tab="diag">' + L('自检', 'Diag') + '</button>' +
            '    </div>' +
            '    <button class="lzx-tool-full" aria-label="全屏" title="全屏 / 退出全屏">⛶</button>' +
            '    <button class="lzx-tool-x" aria-label="' + L('关闭', 'Close') + '">×</button>' +
            '  </div>' +
            '  <div class="lzx-tool-body"></div>' +
            '</div>';
        document.body.appendChild(wrap);

        wrap.addEventListener('click', function (e) {
            if (e.target === wrap) close();
            var tabBtn = e.target.closest('[data-tab]');
            if (tabBtn) switchTab(tabBtn.getAttribute('data-tab'));
            if (e.target.closest('.lzx-tool-x')) close();
            if (e.target.closest('.lzx-tool-full')) toggleFull();
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !wrap.hidden) close(); });

        /* 切语言时同步分区名，并就地重画当前分区（存档面板保留已填内容） */
        window.addEventListener('lzx-language-change', function () {
            if (wrap) {
                var LAB = { about: ['概览', 'Overview'], look: ['外观', 'Look'], load: ['预加载', 'Preload'], save: ['存档', 'Save'],
                            account: ['账号', 'Account'], data: ['数据', 'Data'], diag: ['自检', 'Diag'] };
                wrap.querySelectorAll('.lzx-tool-tabs button').forEach(function (b) {
                    var pair = LAB[b.getAttribute('data-tab')]; if (pair) b.textContent = L(pair[0], pair[1]);
                });
                var xb = wrap.querySelector('.lzx-tool-x'); if (xb) xb.setAttribute('aria-label', L('关闭', 'Close'));
            }
            if (wrap && !wrap.hidden) rerender();
        });

        /* 控制台固定全屏覆盖：不再有窗口态，也没有缩放按钮 */
        wrap.classList.add('is-full');
        var fullBtn = wrap.querySelector('.lzx-tool-full');
        if (fullBtn) fullBtn.remove();
        function toggleFull() { wrap.classList.add('is-full'); }
        try { localStorage.removeItem('lzx.console.full'); } catch (e) {}

        switchTab(curTab);
    }

    function switchTab(name) {
        curTab = name;
        wrap.querySelectorAll('.lzx-tool-tabs button').forEach(function (b) {
            b.classList.toggle('on', b.getAttribute('data-tab') === name);
        });
        var body = wrap.querySelector('.lzx-tool-body');
        body.innerHTML = ''; body.onclick = null;
        if (name === 'about') renderAbout(body);
        else if (name === 'look') renderLook(body);
        else if (name === 'load') renderPreload(body);
        else if (name === 'account') renderAccount(body);
        else if (name === 'data') renderData(body);
        else if (name === 'save') renderSave(body);
        else renderDiag(body);
    }

    /* 语言切换后重画当前分区：存档面板的输入内容承接下来 */
    function rerender() {
        var body = wrap.querySelector('.lzx-tool-body');
        var stash = null;
        if (curTab === 'save') {
            var o = body.querySelector('#lzx-code-out'), i = body.querySelector('#lzx-code-in');
            var pw = body.querySelector('#lzx-save-pass'), hv = body.querySelector('#lzx-save-heavy');
            stash = { o: o ? o.value : '', i: i ? i.value : '', pw: pw ? pw.value : '', hv: hv ? hv.checked : true };
        }
        switchTab(curTab);
        if (stash) {
            var o2 = body.querySelector('#lzx-code-out'), i2 = body.querySelector('#lzx-code-in');
            var pw2 = body.querySelector('#lzx-save-pass'), hv2 = body.querySelector('#lzx-save-heavy');
            if (o2) o2.value = stash.o;
            if (pw2) pw2.value = stash.pw;
            if (hv2) hv2.checked = stash.hv;
            if (i2 && stash.i) { i2.value = stash.i; var ck = body.querySelector('#lzx-do-check'); if (ck) ck.click(); }
        }
    }

    function renderAbout(body) {
        var res = performance.getEntriesByType('resource') || [];
        var ver = '0';
        res.forEach(function (r) {
            var m = r.name.match(/\?v=([0-9.]+)/);
            if (m && (parseFloat(m[1]) || 0) > (parseFloat(ver) || 0)) ver = m[1];
        });
        if (ver === '0') ver = '?';
        body.innerHTML =
            '<div class="lzx-tool-pane">' +
            '  <div class="lzx-about-hero"><b>LOOPZLX</b><span>CYBER NEXUS TERMINAL</span></div>' +
            '  <div class="lzx-about-rows">' +
            '    <div><span>' + L('版本', 'Version') + '</span><b>v' + ver + '</b></div>' +
            '    <div><span>' + L('架构', 'Stack') + '</span><b>' + L('静态单页 + 按需注入覆盖层', 'Static pages + overlays loaded on demand') + '</b></div>' +
            '    <div><span>' + L('模块', 'Modules') + '</span><b>osu! · gamehub · celeste</b></div>' +
            '    <div><span>' + L('存储', 'Storage') + '</span><b>' + L('localStorage（无服务端）', 'localStorage (no backend)') + '</b></div>' +
            '    <div><span>' + L('字体', 'Type') + '</span><b>Inter / Share Tech Mono</b></div>' +
            '  </div>' +
            '  <div class="lzx-about-keys">' +
            '    <div class="lzx-about-keys-t">' + L('快捷键', 'Shortcuts') + '</div>' +
            '    <div class="lzx-kk"><kbd>Cmd/Ctrl</kbd>+<kbd>K</kbd><span>' + L('命令面板', 'Command palette') + '</span></div>' +
            '    <div class="lzx-kk"><kbd>Esc</kbd><span>' + L('关闭当前覆盖层', 'Close the current overlay') + '</span></div>' +
            '    <div class="lzx-kk"><kbd>?</kbd><span>' + L('快捷键速查', 'Shortcut cheat sheet') + '</span></div>' +
            '    <div class="lzx-kk"><kbd>/</kbd><span>' + L('聚焦终端输入', 'Focus the terminal input') + '</span></div>' +
            '  </div>' +
            '  <div class="lzx-co-t">' + L('快捷操作', 'Quick actions') + '</div>' +
            '  <div class="lzx-co-btns" id="co-quick">' +
            '    <button type="button" data-q="theme">' + L('下一个风格', 'Next theme') + '</button><button type="button" data-q="lang">' + L('切换语言', 'Switch language') + '</button>' +
            '    <button type="button" data-q="ach">' + L('成就墙', 'Achievements') + '</button><button type="button" data-q="about">' + L('关于我 / 留言板', 'About / Guestbook') + '</button>' +
            '    <button type="button" data-q="copy">' + L('复制诊断信息', 'Copy diagnostics') + '</button>' +
            '  </div>' +
            '  <div class="lzx-about-tip">' + L('终端里还藏着', 'The terminal also hides') + ' <b>/diag</b> · <b>/save</b> · <b>/load</b> · <b>/pb</b>' + L('，试试看。', '. Give them a try.') + '</div>' +
            '</div>';
        body.querySelector('#co-quick').onclick = function (e) {
            var q = e.target.closest('[data-q]'); if (!q) return; q = q.getAttribute('data-q');
            if (q === 'theme' && window.CyberTheme) CyberTheme.next();
            else if (q === 'lang') { var b = document.querySelector('.lang-btn:not(.active)'); if (b) b.click(); }
            else if (q === 'ach' && window.LZXUIExtras) { close(); LZXUIExtras.achWall(); }
            else if (q === 'about') { if (window.AboutWarp) { close(); window.AboutWarp.open(); } else location.href = 'html/about/about.html'; }
            else if (q === 'copy') {
                var info = ['LOOPZLX v' + ver, navigator.userAgent, innerWidth + 'x' + innerHeight, 'theme=' + (document.documentElement.className.match(/theme-[a-z-]+/) || [''])[0], 'lang=' + lsg('lzx.lang', 'en')].join('\n');
                (navigator.clipboard ? navigator.clipboard.writeText(info) : Promise.reject()).then(function () { q = null; }, function () { window.prompt('', info); });
            }
        };
    }


    /* ---------- 控制台：概览快捷操作 / 外观 / 账号 / 数据 ---------- */
    var THEME_LIST = [['theme-cyber', 'CYBER', '赛博紫', 'Cyber purple'], ['theme-ocean', 'OCEAN', '深海蓝', 'Deep blue'], ['theme-sunset', 'SUNSET', '落日橙', 'Sunset orange'],
        ['theme-sweet-pink', 'SWEET', '樱粉', 'Cherry pink'], ['theme-paper', 'SWISS', '瑞士现代2.0', 'Swiss Modernism 2.0'],
        ['theme-brutal', 'BRUTAL', '新粗野主义', 'Neo-brutalism'], ];
    function lsg(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function esc2(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function curTheme() { return (window.CyberTheme && CyberTheme.current()) || (document.documentElement.className.match(/theme-[a-z-]+/) || ['theme-cyber'])[0]; }
    function toggleRow(id, label, on) { return '<div class="lzx-co-row"><span>' + label + '</span><button type="button" class="lzx-co-tg' + (on ? ' on' : '') + '" id="' + id + '">' + (on ? 'ON' : 'OFF') + '</button></div>'; }

    function renderLook(body) {
        var cur = curTheme(), lang = lsg('lzx.lang', 'en') === 'zh' ? 'zh' : 'en';
        var motionOn = lsg('lzx.motion', 'on') !== 'off', low = window.LZXPower ? LZXPower.on() : lsg('lzx.lowpower', 'off') === 'on', fade = lsg('lzx.themefade', 'on') !== 'off';
        body.innerHTML = '<div class="lzx-tool-pane lzx-co">' +
            '<div class="lzx-co-t">' + L('风格', 'Theme') + '</div><div class="lzx-co-themes">' + THEME_LIST.map(function (t) {
                return '<button type="button" class="lzx-co-theme' + (t[0] === cur ? ' on' : '') + '" data-th="' + t[0] + '"><span class="lzx-pk-prev" data-t="' + t[0] + '"><b></b><i></i></span><em>' + t[1] + '</em><i>' + L(t[2], t[3] || t[2]) + '</i></button>';
            }).join('') + '</div>' +
            '<div class="lzx-co-t">' + L('语言', 'Language') + '</div><div class="lzx-co-seg"><button type="button" data-lg="zh" class="' + (lang === 'zh' ? 'on' : '') + '">中文</button><button type="button" data-lg="en" class="' + (lang === 'en' ? 'on' : '') + '">EN</button></div>' +
            '<div class="lzx-co-t">' + L('效果', 'Effects') + '</div>' +
            toggleRow('co-motion', L('动画特效', 'Motion'), motionOn) + toggleRow('co-low', L('低功耗', 'Low power'), low) + toggleRow('co-fade', L('切换风格渐变', 'Theme fade'), fade) +
            '<div class="lzx-co-note">' + L('顶栏右上角的调色盘按钮仍然可以一键切换风格，这里是完整设置。', 'The palette button at the top right still switches themes in one click; this is the full setting.') + '</div></div>';
        body.onclick = function (e) {
            var th = e.target.closest('[data-th]'), lg = e.target.closest('[data-lg]'), tg = e.target.closest('.lzx-co-tg');
            if (th && window.CyberTheme) { CyberTheme.set(th.getAttribute('data-th')); setTimeout(function () { renderLook(body); }, 60); }
            else if (lg) { var b = document.querySelector('.lang-btn[data-lang="' + lg.getAttribute('data-lg') + '"]'); if (b) b.click(); setTimeout(function () { renderLook(body); }, 60); }
            else if (tg) {
                if (tg.id === 'co-motion') { lss('lzx.motion', lsg('lzx.motion', 'on') === 'off' ? 'on' : 'off'); var cls = document.documentElement.classList; cls.toggle('lzx-reduce', lsg('lzx.motion') === 'off'); }
                if (tg.id === 'co-low' && window.LZXPower) LZXPower.toggle();
                if (tg.id === 'co-fade') lss('lzx.themefade', lsg('lzx.themefade', 'on') === 'off' ? 'on' : 'off');
                renderLook(body);
            }
        };
    }

    /* GitHub 账号：复用全站统一登录中心（评论 / 留言板 / 后台共用）；排行榜已移除 */
    var accBody = null, accWatch = false, ghCfgP = null;
    function ghOAuthConfig() {
        if (ghCfgP) return ghCfgP;
        var base = /\/(html|js)\//.test(location.pathname) ? '../../' : '';
        ghCfgP = fetch(base + 'blog/data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) { return (c.comments && c.comments.oauth) || {}; }).catch(function () { return {}; });
        return ghCfgP;
    }
    async function ghAccountLogin() {
        var O = window.LZXOAuth; if (!O) return null;
        var o = await ghOAuthConfig();
        if (O.usable(o)) {
            var tk = await O.login(o);
            if (tk) { try { return await O.refreshUser(tk); } catch (e) { return O.getUser(); } }
            if (!window.confirm(L('GitHub 登录没有完成' + (O.reason() ? '（' + O.reason() + '）' : '') + '。改用 Token 登录？', 'GitHub sign-in did not complete' + (O.reason() ? ' (' + O.reason() + ')' : '') + '. Use a token instead?'))) return null;
        }
        var t = window.prompt(L('当前域名未配置 GitHub OAuth。请粘贴 GitHub Token（只存在本机浏览器，用于评论、留言板和后台）：', 'OAuth is not configured for this origin. Paste a GitHub token (stays in this browser; used for comments, guestbook and admin):'));
        if (!t) return null;
        O.setToken(t.trim());
        try { return await O.refreshUser(t.trim()); } catch (e) { return O.getUser(); }
    }
    function renderAccount(body) {
        accBody = body;
        /* 任意位置登录/退出（含其它标签页）时，控制台账号区自动刷新 */
        if (!accWatch && window.LZXOAuth && LZXOAuth.onChange) {
            accWatch = true;
            LZXOAuth.onChange(function () {
                if (!accBody || !document.body.contains(accBody) || !accBody.querySelector('#co-acc')) return;
                renderAccount(accBody);
            });
        }
        body.innerHTML = '<div class="lzx-tool-pane lzx-co"><div class="lzx-co-t">' + L('GITHUB 账号', 'GITHUB ACCOUNT') + '</div><div id="co-acc" class="lzx-co-note">' + L('读取中…', 'Loading…') + '</div></div>';
        var acc = body.querySelector('#co-acc');
        if (!window.LZXOAuth) { acc.textContent = L('登录模块未加载', 'Sign-in module not loaded'); return; }
        /* 登录凭据存在浏览器里，勾上就只写 sessionStorage：关掉标签页即失效，公用电脑更安全 */
        function sessionOnlyRow() {
            var on = LZXOAuth.onlySession ? LZXOAuth.onlySession() : false;
            return '<label class="lzx-co-only"><input type="checkbox" id="co-only"' + (on ? ' checked' : '') + '> ' +
                L('仅本会话保存登录（关掉标签页即失效）', 'Keep sign-in for this session only (lost when the tab closes)') + '</label>';
        }
        function bindSessionOnly(root, repaint) {
            var cb = root.querySelector('#co-only');
            if (!cb || !LZXOAuth.setOnlySession) return;
            cb.onchange = function () {
                LZXOAuth.setOnlySession(this.checked);
                var u2 = LZXOAuth.getUser();
                repaint(u2 || null);
            };
        }
        function paint(u) {
            if (!acc) return;
            if (!u) {
                if (LZXOAuth.getToken()) {
                    acc.innerHTML = L('已登录 GitHub（用户信息暂时读取失败，稍后会自动重试）。', 'Signed in with GitHub (profile temporarily unavailable; retrying automatically).') + '<div class="lzx-co-btns"><button type="button" id="co-out">' + L('退出登录', 'Sign out') + '</button></div>';
                    acc.querySelector('#co-out').onclick = function () { LZXOAuth.clearToken(); };
                    return;
                }
                acc.innerHTML = L('未登录。登录后评论、留言板、后台等页面会自动使用同一个 GitHub 账号。', 'Not signed in. Once you sign in, comments, the guestbook and admin use the same GitHub account automatically.') + '<div class="lzx-co-btns"><button type="button" id="co-in"><i class="fab fa-github"></i> ' + L('GitHub 登录', 'Sign in with GitHub') + '</button></div>' + sessionOnlyRow();
                acc.querySelector('#co-in').onclick = function () { this.disabled = true; ghAccountLogin().then(function (u2) { paint(u2); }); };
                bindSessionOnly(acc, paint);
                return;
            }
            acc.innerHTML = '<div class="lzx-co-me"><img alt="" src="' + esc2(u.avatar_url || '') + '&s=64" width="32" height="32" referrerpolicy="no-referrer"><b>@' + esc2(u.login) + '</b></div>' +
                '<div class="lzx-co-btns"><button type="button" id="co-out">' + L('退出登录', 'Sign out') + '</button></div>' +
                sessionOnlyRow();
            acc.querySelector('#co-out').onclick = function () { LZXOAuth.clearToken(); };
            bindSessionOnly(acc, paint);
        }
        var u0 = LZXOAuth.getUser();
        if (u0) { paint(u0); return; }
        paint(null);
        if (LZXOAuth.getToken()) LZXOAuth.refreshUser().then(function (u2) { if (u2) paint(u2); }).catch(function () {});
    }

    /* ---------- 控制台：预加载 ---------- */
    function fmtBytes(n) {
        n = Number(n) || 0;
        if (n >= 1048576) return (n / 1048576).toFixed(2) + ' MB';
        if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
        return n + ' B';
    }
    function renderPreload(body) {
        var P = window.LZXPreload;
        if (!P) { body.innerHTML = '<div class="lzx-tool-pane"><div class="lzx-co-note">' + L('预加载模块未加载。', 'Preload module not loaded.') + '</div></div>'; return; }
        var settings = P.getSettings();
        var st = P.getState();
        var man = null;
        body.innerHTML = '';
        var pane = el('div', 'lzx-tool-pane lzx-co');
        pane.id = 'lzx-pre-pane';
        pane.innerHTML =
            '<div class="lzx-co-t">' + L('预加载', 'PRELOAD') + '</div>' +
            '<div class="lzx-co-note">' + L('开启后，站点空闲时会在后台提前缓存所选模块的页面与资源；之后打开模块更快，断网时也能用。默认关闭，未开启时不会消耗任何流量。', 'When on, the site quietly caches the pages and assets of the selected modules in the background while idle, so they open faster and stay available offline. Off by default — nothing is downloaded until you enable it.') + '</div>' +
            toggleRow('co-pre-on', L('开启预加载', 'Enable preload'), settings.on) +
            '<div class="lzx-co-t">' + L('触发时机', 'WHEN TO RUN') + '</div>' +
            '<div class="lzx-co-seg" id="co-pre-mode">' +
            '<button type="button" data-pre-mode="idle" class="' + (settings.mode === 'idle' ? 'on' : '') + '">' + L('空闲时', 'When idle') + '</button>' +
            '<button type="button" data-pre-mode="load" class="' + (settings.mode === 'load' ? 'on' : '') + '">' + L('打开后', 'After load') + '</button></div>' +
            '<div class="lzx-co-t">' + L('网络策略', 'NETWORK') + '</div>' +
            '<div class="lzx-co-seg" id="co-pre-net">' +
            '<button type="button" data-pre-net="wifi" class="' + (settings.net === 'wifi' ? 'on' : '') + '">' + L('仅 Wi‑Fi / 快速网络', 'Wi‑Fi / fast only') + '</button>' +
            '<button type="button" data-pre-net="any" class="' + (settings.net === 'any' ? 'on' : '') + '">' + L('始终', 'Always') + '</button></div>' +
            '<div class="lzx-co-note">' + L('「仅 Wi‑Fi / 快速网络」会在省流量模式或 2G / 3G 网络下自动跳过，避免在手机上偷跑流量。', '“Wi‑Fi / fast only” skips the run on data-saver mode or 2G / 3G networks, so it will not quietly use mobile data.') + '</div>' +
            '<div class="lzx-co-t">' + L('预加载模块', 'MODULES') + '</div>' +
            '<div class="lzx-pre-mods" id="co-pre-mods"><div class="lzx-co-note">' + L('读取清单中…', 'Loading manifest…') + '</div></div>' +
            '<div class="lzx-co-t">' + L('操作', 'ACTIONS') + '</div>' +
            '<div class="lzx-co-btns"><button type="button" id="co-pre-run"' + (settings.on && !st.running ? '' : ' disabled') + '>' + L('立即预加载', 'Preload now') + '</button>' +
            '<button type="button" id="co-pre-stop"' + (st.running ? '' : ' disabled') + '>' + L('停止', 'Stop') + '</button>' +
            '<button type="button" id="co-pre-clear">' + L('清除预加载缓存', 'Clear preload cache') + '</button></div>' +
            '<div class="lzx-pre-progress"><i id="co-pre-fill"></i></div>' +
            '<div class="lzx-pre-state" id="co-pre-state"></div>' +
            '<div class="lzx-co-note">' + L('预加载只会提前下载，不会自动打开模块；「清除预加载缓存」只删除这些模块的离线缓存，不影响存档与成绩。浏览器自己的 HTTP 缓存由浏览器管理。', 'Preloading only downloads ahead and never opens a module by itself. “Clear preload cache” removes only these modules from the offline cache; saves and scores are untouched. The browser’s own HTTP cache is managed by the browser.') + '</div>';
        body.appendChild(pane);

        var modsBox = pane.querySelector('#co-pre-mods');
        var fillEl = pane.querySelector('#co-pre-fill');
        var stateEl = pane.querySelector('#co-pre-state');
        var runBtn = pane.querySelector('#co-pre-run');
        var stopBtn = pane.querySelector('#co-pre-stop');

        function modRow(id) {
            var meta = P.MODULES.filter(function (m) { return m.id === id; })[0] || { id: id, zh: id, en: id };
            var on = !!P.getSettings().modules[id];
            var info = man && man.modules && man.modules[id];
            var txt;
            if (!info) txt = L('清单不可用', 'unavailable');
            else {
                var size = fmtBytes(info.bytes);
                var done = P.getDone();
                var rec = done && done.ver === man.generated && done.modules && done.modules[id];
                if (rec) txt = size + ' · ' + L('已缓存', 'cached') + ' · ' + new Date(rec.at || done.at || Date.now()).toLocaleTimeString();
                else if (done && done.ver && done.ver !== man.generated) txt = size + ' · ' + L('版本已更新，需重新预加载', 'new version — refresh needed');
                else txt = size + ' · ' + L('未预加载', 'not preloaded');
            }
            return '<div class="lzx-co-row lzx-pre-row"><span class="lzx-pre-meta"><b>' + esc(meta.zh) + (LANG() === 'zh' ? '' : ' <span class="lzx-pre-en">' + esc(meta.en) + '</span>') + '</b><i>' + esc(txt) + '</i></span>' +
                '<button type="button" class="lzx-co-tg' + (on ? ' on' : '') + '" data-pre-mod="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? 'ON' : 'OFF') + '</button></div>';
        }
        function drawMods() {
            if (!man || !man.modules) { modsBox.innerHTML = '<div class="lzx-co-note">' + L('预加载清单不可用，请刷新后再试。', 'Preload manifest is unavailable — refresh and try again.') + '</div>'; return; }
            modsBox.innerHTML = P.MODULES.filter(function (m) { return man.modules[m.id]; }).map(function (m) { return modRow(m.id); }).join('');
        }
        function paintProgress() {
            var cur = P.getState();
            var pct = cur.totalFiles ? Math.min(100, Math.round(cur.doneFiles / cur.totalFiles * 100)) : (cur.finishedAt && !cur.running ? 100 : 0);
            if (fillEl) fillEl.style.width = (cur.running ? pct : (cur.finishedAt ? 100 : 0)) + '%';
            if (runBtn) runBtn.disabled = !P.getSettings().on || cur.running;
            if (stopBtn) stopBtn.disabled = !cur.running;
            var txt = '';
            if (cur.running) {
                txt = L('正在预加载 ', 'Preloading ') + (cur.moduleLabel || '') + ' · ' + cur.doneFiles + '/' + cur.totalFiles + ' · ' + pct + '%' + (cur.failed ? ' · ' + cur.failed + L(' 个失败', ' failed') : '');
            } else if (cur.error) {
                txt = L('预加载失败：', 'Preload failed: ') + cur.error;
            } else if (cur.skipped === 'off') txt = L('预加载未开启。', 'Preload is off.');
            else if (cur.skipped === 'network') txt = L('当前网络不满足策略，本次已跳过。', 'Current network does not meet the policy — skipped.');
            else if (cur.skipped === 'empty') txt = L('没有选择任何模块。', 'No modules selected.');
            else if (cur.skipped === 'cancelled') txt = L('已停止。', 'Stopped.');
            else if (cur.skipped === 'cleared') txt = L('预加载缓存已清除。', 'Preload cache cleared.');
            else if (cur.finishedAt) {
                txt = L('上次预加载：', 'Last run: ') + (cur.modulesDone || 0) + L(' 个模块', ' modules') + ' · ' + fmtBytes(cur.totalBytes) + ' · ' + new Date(cur.finishedAt).toLocaleTimeString() + (cur.failed ? ' · ' + cur.failed + L(' 个失败', ' failed') : '');
            } else {
                var done = P.getDone();
                if (done && done.at && done.modules) {
                    var ids = Object.keys(done.modules), b = 0;
                    ids.forEach(function (k) { b += Number(done.modules[k] && done.modules[k].bytes) || 0; });
                    txt = L('上次预加载：', 'Last run: ') + ids.length + L(' 个模块', ' modules') + ' · ' + fmtBytes(b) + ' · ' + new Date(done.at).toLocaleString() +
                        (man && done.ver !== man.generated ? ' · ' + L('网站已更新，建议重新预加载', 'site updated — preload again to refresh') : '');
                } else {
                    txt = L('尚未预加载。打开上方开关后，下次进入站点会自动执行；也可以点「立即预加载」。', 'Not preloaded yet. Turn the switch on and it runs automatically next visit — or click “Preload now”.');
                }
            }
            if (stateEl) stateEl.textContent = txt;
        }
        pane.__paint = function () { paintProgress(); };
        pane.__draw = function () { drawMods(); paintProgress(); };

        body.onclick = function (e) {
            var P2 = window.LZXPreload; if (!P2) return;
            var tg = e.target.closest('.lzx-co-tg');
            if (tg && tg.id === 'co-pre-on') {
                var nextOn = !P2.getSettings().on;
                P2.saveSettings({ on: nextOn });
                if (!nextOn) P2.stop();
                else setTimeout(function () { if (P2.getSettings().on && !P2.getState().running) P2.run(); }, 1200);
                renderPreload(body); return;
            }
            var md = e.target.closest('[data-pre-mode]');
            if (md) { P2.saveSettings({ mode: md.getAttribute('data-pre-mode') }); renderPreload(body); return; }
            var nt = e.target.closest('[data-pre-net]');
            if (nt) { P2.saveSettings({ net: nt.getAttribute('data-pre-net') }); renderPreload(body); return; }
            var mb = e.target.closest('[data-pre-mod]');
            if (mb) { var id = mb.getAttribute('data-pre-mod'); var mods = {}; mods[id] = !P2.getSettings().modules[id]; P2.saveSettings({ modules: mods }); renderPreload(body); return; }
            var id2 = e.target.id;
            if (id2 === 'co-pre-run') {
                paintProgress();
                P2.run().then(function () { if (body.isConnected && curTab === 'load') renderPreload(body); });
                return;
            }
            if (id2 === 'co-pre-stop') { P2.stop(); paintProgress(); return; }
            if (id2 === 'co-pre-clear') {
                var btn = e.target; btn.disabled = true; btn.textContent = L('正在清除…', 'Clearing…');
                P2.clearCache().then(function () { if (body.isConnected && curTab === 'load') renderPreload(body); })
                  .catch(function () { if (body.isConnected && curTab === 'load') renderPreload(body); });
            }
        };

        paintProgress();
        P.manifest().then(function (m) {
            if (!body.isConnected) return;
            man = m; drawMods(); paintProgress();
        }).catch(function (err) {
            if (!body.isConnected) return;
            modsBox.innerHTML = '<div class="lzx-co-note">' + L('预加载清单读取失败：', 'Could not load the preload manifest: ') + esc(String((err && err.message) || err)) + '</div>';
            paintProgress();
        });

        /* 监听后台预加载进度（全局只注册一次） */
        if (!window.__lzxPreBound) {
            window.__lzxPreBound = true;
            window.addEventListener('lzx-preload-state', function () {
                if (!wrap || wrap.hidden || curTab !== 'load') return;
                var p = wrap.querySelector('#lzx-pre-pane'); if (p && p.__paint) p.__paint();
            });
            window.addEventListener('lzx-preload-done', function () {
                if (!wrap || wrap.hidden || curTab !== 'load') return;
                var b = wrap.querySelector('.lzx-tool-body'); if (b) renderPreload(b);
            });
        }
    }

    function renderData(body) {
        var groups = {}, total = 0;
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), v = localStorage.getItem(k) || '', b = (k.length + v.length) * 2; total += b; var g = /^osu/.test(k) ? 'osu!' : /^(gh_|lz_)/.test(k) ? 'GameHub' : /^lzx\.blog/.test(k) ? 'Blog' : /^celeste|^cel/.test(k) ? 'Celeste' : /^lzx\.(ach|errlog)/.test(k) ? L('成就 / 错误日志', 'Achievements / errors') : L('站点设置 / 其它', 'Site settings / other'); groups[g] = (groups[g] || 0) + b; } } catch (e) {}
        var kb = function (n) { return n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB'; };
        var errs = 0; try { errs = JSON.parse(lsg('lzx.errlog', '[]')).length; } catch (e) {}
        body.innerHTML = '<div class="lzx-tool-pane lzx-co"><div class="lzx-co-t">' + L('本地存储', 'LOCAL STORAGE') + ' · ' + kb(total) + '</div>' +
            Object.keys(groups).sort(function (a, b) { return groups[b] - groups[a]; }).map(function (g) { return '<div class="lzx-co-row"><span>' + esc2(g) + '</span><b>' + kb(groups[g]) + '</b></div>'; }).join('') +
            '<div class="lzx-co-t">' + L('维护', 'Maintenance') + '</div><div class="lzx-co-btns">' +
            '<button type="button" id="co-sw">' + L('清除离线缓存并刷新', 'Clear offline cache and reload') + '</button>' +
            '<button type="button" id="co-err">' + L('错误日志', 'Error log') + '（' + errs + '）</button>' +
            '<button type="button" id="co-errx"' + (errs ? '' : ' disabled') + '>' + L('清空错误日志', 'Clear error log') + '</button></div>' +
            '<div class="lzx-co-t">' + L('离线', 'Offline') + '</div>' +
            '<div class="lzx-co-row"><span>' + L('网络', 'Network') + '</span><b id="co-net">' + (navigator.onLine ? L('在线', 'ONLINE') : L('离线', 'OFFLINE')) + '</b></div>' +
            '<div class="lzx-co-row"><span>' + L('百科离线包 · 约 0.6 MB', 'Wiki offline pack · ~0.6 MB') + '</span><b id="co-wiki">' + L('检查中…', 'Checking…') + '</b></div>' +
            '<div class="lzx-co-btns">' +
            '<button type="button" id="co-wiki-on">' + L('保存百科离线包', 'Save wiki pack') + '</button>' +
            '<button type="button" id="co-wiki-off">' + L('删除', 'Delete') + '</button></div>' +
            '<div class="lzx-co-note">' + L('保存之后断网也能翻开 Celeste Wiki；只要不清浏览器数据就一直留着。站点其余页面本来就会随浏览自动缓存。', 'Once saved, the Celeste Wiki opens even offline and stays until you clear browser data. Other pages are cached automatically as you browse.') + '</div>' +
            '<div class="lzx-co-note">' + L('osu! 导入的谱面保存在 IndexedDB，不计入上面的数字；清除缓存不会删除成绩和存档。', 'osu! imported beatmaps live in IndexedDB and are not counted above; clearing the cache does not delete scores or saves.') + '</div><pre id="co-out" class="lzx-code" hidden></pre></div>';
        /* 打开面板时按真实缓存状态回填，别一直停在「检查中」 */
        (function probeWiki() {
            var st = body.querySelector('#co-wiki');
            if (!st) return;
            if (!('caches' in window)) { st.textContent = L('这个浏览器不支持', 'Not supported in this browser'); return; }
            caches.open('lzx-wiki').then(function (c) { return c.keys(); }).then(function (k) {
                st.textContent = k.length ? L('已保存 · 可离线打开', 'Saved · offline ready') : L('未保存', 'Not saved');
            }).catch(function () { st.textContent = L('未保存', 'Not saved'); });
        })();
        body.onclick = async function (e) {
            var id = e.target.id;
            if (id === 'co-sw') { try { var rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(function (r) { return r.unregister(); })); var ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } catch (er) {} location.reload(); }
            if (id === 'co-err') { var o = body.querySelector('#co-out'); o.hidden = !o.hidden; try { o.textContent = JSON.parse(lsg('lzx.errlog', '[]')).slice(-20).map(function (x) { return (x.t || '') + ' ' + (x.m || JSON.stringify(x)); }).join('\n') || L('（空）', '(empty)'); } catch (er) { o.textContent = L('（空）', '(empty)'); } }
            if (id === 'co-errx') { try { localStorage.removeItem('lzx.errlog'); } catch (er) {} renderData(body); }
            if (id === 'co-wiki-on' || id === 'co-wiki-off') {
                var st = body.querySelector('#co-wiki'), btns = body.querySelectorAll('#co-wiki-on, #co-wiki-off');
                btns.forEach(function (b) { b.disabled = true; });
                if (st) st.textContent = id === 'co-wiki-on' ? L('正在保存…', 'Saving…') : L('正在删除…', 'Deleting…');
                try {
                    var reg = await navigator.serviceWorker.ready;
                    var target = reg.active || navigator.serviceWorker.controller;
                    if (!target) throw new Error('no active worker');
                    var urls = [];
                    if (id === 'co-wiki-on') {
                        var meta = await fetch('data/precache-wiki.json', { cache: 'no-cache' }).then(function (r) { return r.json(); });
                        urls = (meta && meta.files) || [];
                    }
                    await new Promise(function (resolve) {
                        var ch = new MessageChannel();
                        ch.port1.onmessage = function () { resolve(); };
                        target.postMessage({ type: id === 'co-wiki-on' ? 'wiki-cache' : 'wiki-clear', urls: urls }, [ch.port2]);
                        setTimeout(resolve, 20000);
                    });
                    try { localStorage.setItem('lzx.wiki.offline', id === 'co-wiki-on' ? '1' : '0'); } catch (e) {}
                    if (st) st.textContent = id === 'co-wiki-on' ? L('已保存 · 可离线打开', 'Saved · offline ready') : L('未保存', 'Not saved');
                } catch (e) {
                    if (st) st.textContent = L('这个浏览器不支持离线保存', 'Offline saving is not supported here');
                }
                btns.forEach(function (b) { b.disabled = false; });
            }
        };
    }

    function renderSave(body) {
        body.innerHTML =
            '<div class="lzx-tool-pane">' +
            '  <div class="lzx-save-note">' + L('存档把成绩、成就、自制图打包成一个 <b>save.txt</b> 文件：导出后存到手机或电脑，换设备时把这个文件导回来就行。<b>不会上传任何服务器</b>。文件名带导出时的系统时间，方便区分版本。', 'A save packs scores, achievements and custom maps into one <b>save.txt</b>: export it, keep it, and import it back on another device. <b>Nothing is uploaded to any server</b>. The filename carries the export time so versions are easy to tell apart.') + '</div>' +
            '  <label class="lzx-save-opt"><input type="checkbox" id="lzx-save-heavy" checked> ' + L('包含大件数据：自制图、Celeste 图库、osu 回放与导入曲库（文件会很大）', 'Include heavy data: custom maps, Celeste library, osu replays and imported tracks (the file gets large)') + '</label>' +
            '  <label class="lzx-save-opt lzx-save-pass">' + L('口令（可选）', 'Passphrase (optional)') + '<input type="password" id="lzx-save-pass" autocomplete="new-password" placeholder="' + L('填了就加密；导入加密存档时也填这里', 'Fill to encrypt; also fill it when importing an encrypted save') + '"></label>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-export">' + L('导出 save.txt', 'Export save.txt') + '</button>' +
            '    <button id="lzx-do-copy" disabled>' + L('复制文本', 'Copy text') + '</button>' +
            '  </div>' +
            '  <textarea id="lzx-code-out" class="lzx-code" readonly placeholder="' + L('导出后这里会显示存档内容（点上方按钮直接下载文件）', 'Exported content shows here (the button above downloads the file directly)') + '"></textarea>' +
            '  <div class="lzx-save-sep"></div>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-file">' + L('导入 save.txt', 'Import save.txt') + '</button>' +
            '    <button id="lzx-do-paste">' + L('从剪贴板粘贴', 'Paste from clipboard') + '</button>' +
            '    <input type="file" id="lzx-file-in" accept=".txt,.lzx,text/plain" hidden>' +
            '  </div>' +
            '  <textarea id="lzx-code-in" class="lzx-code" placeholder="' + L('也可以把 save.txt 拖进来，或直接粘贴存档内容', 'You can also drop save.txt here or paste the save text') + '"></textarea>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-check">' + L('校验', 'Validate') + '</button>' +
            '    <button id="lzx-do-import" disabled>' + L('导入并合并', 'Import and merge') + '</button>' +
            '    <button id="lzx-do-undo" hidden>' + L('撤销上次导入', 'Undo last import') + '</button>' +
            '  </div>' +
            '  <div id="lzx-save-msg" class="lzx-save-msg"></div>' +
            '</div>';

        var out = body.querySelector('#lzx-code-out');
        var inp = body.querySelector('#lzx-code-in');
        var msg = body.querySelector('#lzx-save-msg');
        var heavy = body.querySelector('#lzx-save-heavy');
        var copyBtn = body.querySelector('#lzx-do-copy');
        var impBtn = body.querySelector('#lzx-do-import');

        var passEl = body.querySelector('#lzx-save-pass');
        var undoBtn = body.querySelector('#lzx-do-undo');
        var fileIn = body.querySelector('#lzx-file-in');
        function refreshUndo() { var b = T.lastBackup(); undoBtn.hidden = !b; if (b) undoBtn.title = L('恢复到 ', 'Restore the state before ') + new Date(b.at).toLocaleString() + L(' 导入前的状态', ' import'); }
        refreshUndo();
        function loadText(txt) { inp.value = String(txt || '').trim(); impBtn.disabled = true; if (inp.value) body.querySelector('#lzx-do-check').click(); }
        body.querySelector('#lzx-do-paste').addEventListener('click', async function () {
            try { loadText(await navigator.clipboard.readText()); } catch (e) { say(L('浏览器不允许读取剪贴板，请长按输入框手动粘贴', 'This browser blocks clipboard reads — long-press the box to paste manually'), 'bad'); }
        });
        body.querySelector('#lzx-do-file').addEventListener('click', function () { fileIn.click(); });
        fileIn.addEventListener('change', function () {
            var f = fileIn.files && fileIn.files[0]; if (!f) return;
            if (f.size > 40 * 1024 * 1024) { say(L('文件太大，不像存档码', 'File is too large to be a save'), 'bad'); return; }
            var fr = new FileReader(); fr.onload = function () { loadText(fr.result); }; fr.readAsText(f); fileIn.value = '';
        });
        ['dragover', 'drop'].forEach(function (ev) { inp.addEventListener(ev, function (e) {
            e.preventDefault(); if (ev !== 'drop') return;
            var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (f) { var fr = new FileReader(); fr.onload = function () { loadText(fr.result); }; fr.readAsText(f); }
            else loadText(e.dataTransfer.getData('text'));
        }); });
        inp.addEventListener('input', function () { impBtn.disabled = true; });
        undoBtn.addEventListener('click', function () {
            try { var n = T.undoImport(); say(L('已撤销上次导入，恢复 ' + n + ' 项。刷新页面后生效。', 'Import undone, ' + n + ' items restored. Reload the page to apply.'), 'ok'); } catch (e) { say(String(e.message || e), 'bad'); }
            refreshUndo();
        });
        function say(text, cls) { msg.className = 'lzx-save-msg' + (cls ? ' ' + cls : ''); msg.textContent = text; }

        /* 存档文件名：save-20261212-101530.txt（系统本地时间，精确到秒） */
        function saveFileName(enc) {
            var d = new Date(), p = function (v) { return String(v).padStart(2, '0'); };
            var ts = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
            return 'save-' + ts + (enc ? '.enc' : '') + '.txt';
        }
        function download(text, name) {
            var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = name;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
        }
        body.querySelector('#lzx-do-export').addEventListener('click', async function () {
            try {
                var r = await T.exportCode(heavy.checked, passEl.value);
                out.value = r.code;
                copyBtn.disabled = false;
                try { localStorage.setItem('lzx.backup.last', String(Date.now())); } catch (e) {}
                var name = saveFileName(r.encrypted);
                download(r.code, name);
                say((r.encrypted ? L('已加密 · ', 'Encrypted · ') : '') + L('已导出 ', 'Exported ') + name + ' · ' + r.count + L(' 项', ' items') + (r.libraryCount ? L(' · osu 曲库 ', ' · osu tracks ') + r.libraryCount + L(' 套', '') : '') + L('，', ', ') + (r.bytes / 1024).toFixed(1) + ' KB', 'ok');
            } catch (e) { say(String(e.message || e), 'bad'); }
        });
        copyBtn.addEventListener('click', async function () {
            try { localStorage.setItem('lzx.backup.last', String(Date.now())); } catch (e) {}
            try { await navigator.clipboard.writeText(out.value); say(L('已复制到剪贴板', 'Copied to clipboard'), 'ok'); }
            catch (e) {
                out.select(); document.execCommand('copy'); say(L('已复制（兼容模式）', 'Copied (compatibility mode)'), 'ok');
            }
        });
        body.querySelector('#lzx-do-check').addEventListener('click', async function () {
            try {
                var info = await T.inspectCode(inp.value, passEl.value);
                var d = new Date(info.at || Date.now());
                say(L('有效存档 · ', 'Valid save · ') + info.keys.length + L(' 项 · 生成于 ', ' items · created ') + d.toLocaleString() + (info.heavy ? L(' · 含 ' + info.heavy + ' 项大件', ' · includes ' + info.heavy + ' heavy items') : '') + (info.libraryCount ? L(' · osu 曲库 ' + info.libraryCount + ' 套', ' · osu tracks ' + info.libraryCount) : ''), 'ok');
                impBtn.disabled = false;
            } catch (e) { say(String(e.message || e), 'bad'); impBtn.disabled = true; }
        });
        impBtn.addEventListener('click', async function () {
            try {
                var r = await T.importCode(inp.value, false, passEl.value);
                var go = window.confirm(L('将写入 ' + r.writes.length + ' 项，保留本机更优的 ' + r.keeps.length + ' 项。\n\n写入：', 'Will write ' + r.writes.length + ' items and keep ' + r.keeps.length + ' better local ones.\n\nWriting:') + (r.writes.slice(0, 6).join('\n') || L('（无）', '(none)')) + L('\n\n继续？', '\n\nContinue?'));
                if (!go) { say(L('已取消', 'Cancelled'), 'ok'); return; }
                var r2 = await T.importCode(inp.value, true, passEl.value);
                say(L('导入完成 · 写入 ' + r2.writes.length + ' 项，跳过 ' + r2.keeps.length + ' 项', 'Import done · wrote ' + r2.writes.length + ', skipped ' + r2.keeps.length) + (r2.libraryCount ? L(' · 恢复 osu 曲库 ' + r2.libraryCount + ' 套', ' · restored ' + r2.libraryCount + ' osu tracks') : '') + L('。刷新页面生效。', '. Reload the page to apply.'), 'ok');
                refreshUndo();
                if (window.LZXAch && window.LZXAch.toast) window.LZXAch.toast(L('存档已合并 · ' + r2.writes.length + ' 项', 'Save merged · ' + r2.writes.length + ' items'));
            } catch (e) { say(String(e.message || e), 'bad'); }
        });
    }

    async function renderDiag(body) {
        body.innerHTML = '<div class="lzx-tool-pane"><div class="lzx-diag-run">' + L('正在自检…', 'Running checks…') + '</div></div>';
        var r = await T.diag();
        var pane = body.querySelector('.lzx-tool-pane');
        var html = '<div class="lzx-diag-sum">' + (r.bad ? '<b class="bad">' + r.bad + L(' 项异常', ' failed') + '</b>' : '<b class="ok">' + L('全部通过', 'All passed') + '</b>') + ' · ' + r.ok + L(' 项正常', ' ok') + '</div><div class="lzx-diag-rows">';
        r.rows.forEach(function (row) {
            html += '<div class="lzx-diag-row ' + row.state + '"><i>' + (row.state === 'ok' ? '●' : row.state === 'warn' ? '▲' : '✕') + '</i><span>' + esc(row.name) + '</span><em>' + esc(row.detail || (row.state === 'ok' ? 'ok' : '')) + '</em></div>';
        });
        html += '</div><div class="lzx-diag-foot"><button id="lzx-diag-again">' + L('重新自检', 'Run again') + '</button><button id="lzx-diag-copy">' + L('复制报告', 'Copy report') + '</button></div>';
        pane.innerHTML = html;
        pane.querySelector('#lzx-diag-again').addEventListener('click', function () { renderDiag(body); });
        pane.querySelector('#lzx-diag-copy').addEventListener('click', function () {
            var text = r.rows.map(function (x) { return '[' + x.state + '] ' + x.name + ' — ' + x.detail; }).join('\n');
            navigator.clipboard.writeText(text).then(function () { pane.querySelector('#lzx-diag-copy').textContent = L('已复制', 'Copied'); });
        });
    }

    function open(tab) {
        if (!wrap) build();
        wrap.hidden = false;
        document.body.classList.add('lzx-tool-open');
        if (tab) switchTab(tab);
    }
    function close() {
        if (!wrap) return;
        wrap.hidden = true;
        document.body.classList.remove('lzx-tool-open');
    }
    T.open = function (tab) { open(tab || 'about'); };

    /* 打开 …#lzx=<存档码> 的链接：弹出存档面板、预填并校验；绝不自动写入，必须用户点「导入并合并」确认 */
    function consumeShareHash() {
        var m = /^#lzx=([A-Za-z0-9_.\-]+)$/.exec(location.hash || '');
        if (!m) return;
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}   // 地址栏不留存档，刷新也不会重复弹
        open('save');
        var inp = document.getElementById('lzx-code-in'), chk = document.getElementById('lzx-do-check');
        if (!inp || !chk) return;
        inp.value = m[1];
        var note = document.querySelector('.lzx-save-note');
        if (note) note.insertAdjacentHTML('afterbegin', '<b class="lzx-share-flag">检测到分享链接里的存档：请核对内容，确认后再点「导入并合并」（不会自动覆盖）。</b><br>');
        chk.click();
    }
    setTimeout(consumeShareHash, 700);
    T.close = close;
    T.tabs = function (name) { if (wrap && !wrap.hidden) switchTab(name); };

    /* ============================== 无障碍补丁 ============================== */
    var ICON_LABEL = {
        'github': 'GitHub', 'bilibili': '哔哩哔哩', 'twitter': 'Twitter', 'qq': 'QQ', 'weixin': '微信',
        'gamepad': '游戏中心', 'music': '播放器', 'palette': '切换主题', 'trophy': '成就',
        'arrow-up': '回到顶部', 'chevron-up': '展开', 'chevron-down': '收起', 'xmark': '关闭',
        'bars': '菜单', 'sun': '浅色主题', 'moon': '深色主题', 'volume-high': '音量',
        'play': '播放', 'pause': '暂停', 'stop': '停止', 'forward': '下一首', 'backward': '上一首',
        'shuffle': '随机播放', 'repeat': '循环', 'search': '搜索', 'download': '下载',
        'circle-play': '开始游戏', 'house': '返回首页', 'gear': '设置', 'check': '确认',
        'plus': '新增', 'trash': '删除', 'pen': '编辑', 'copy': '复制', 'share': '分享',
        'rotate-left': '撤销', 'rotate-right': '重做', 'volume-xmark': '静音', 'sliders': '设置'
    };

    function labelFrom(el) {
        var t = (el.getAttribute('title') || '').trim();
        if (t) return t;
        var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) return txt.slice(0, 24);
        var cls = Array.prototype.slice.call(el.classList).join(' ');
        var m = cls.match(/fa-([a-z0-9-]+)/);
        if (m) {
            var n = m[1].replace(/^fa-/, '').replace(/-/g, '-');
            if (ICON_LABEL[n]) return ICON_LABEL[n];
            return n.replace(/-/g, ' ');
        }
        var id = el.id || '';
        if (id) return id.replace(/(\w)(\w*)/g, function (a, b, c) { return b.toUpperCase() + c; }).replace(/-/g, ' ');
        return null;
    }

    function a11yScan() {
        var nodes = document.querySelectorAll('button, a, [role="button"], input[type="text"], input[type="range"]');
        nodes.forEach(function (el) {
            if (el.__lzxA11y) return;
            el.__lzxA11y = 1;
            var label = el.getAttribute('aria-label') || el.getAttribute('title');
            if (!label) {
                var guess = labelFrom(el);
                if (guess) { el.setAttribute('aria-label', guess); if (!el.getAttribute('title') && !(el.textContent || '').trim()) el.setAttribute('title', guess); }
            }
            /* 纯图标按钮补 title 供鼠标悬停提示 */
            if (!el.getAttribute('title') && !(el.textContent || '').trim() && el.getAttribute('aria-label')) {
                el.setAttribute('title', el.getAttribute('aria-label'));
            }
        });
        /* 覆盖层容器补角色，方便读屏识别为对话框 */
        ['osu-layer', 'gamehub-layer', 'celeste-layer', 'cl-set', 'cl-over'].forEach(function (id) {
            var n = document.getElementById(id);
            if (n && !n.getAttribute('role')) { n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); }
        });
    }

    var scanQueued = false;
    function scheduleScan() {
        if (scanQueued) return;
        scanQueued = true;
        setTimeout(function () { scanQueued = false; try { a11yScan(); } catch (e) {} }, 250);
    }

    T.a11y = function () { scheduleScan(); };

    /* ============================== 启动 ============================== */
    function boot() {
        /* 面板入口：More 面板里的 ABOUT 链接（home.html 中定义） */
        document.addEventListener('click', function (e) {
            var trig = e.target.closest('[data-lzx-tool]');
            if (trig) { e.preventDefault(); open(trig.getAttribute('data-lzx-tool')); return; }
            if (e.target.closest('#lzx-tool-open')) { open('about'); }
        });
        a11yScan();
        scheduleScan();
        /* 覆盖层/菜单开关后重新扫描 */
        document.addEventListener('transitionend', scheduleScan, true);
        setTimeout(a11yScan, 2000);
        setTimeout(a11yScan, 5000);

        window.addEventListener('keydown', function (e) {
            /* Alt+A 直达关于/自检，方便没入口时也能开 */
            if (e.altKey && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); open('about'); }
        });

        if (window.console) console.log('[LZXTool] ready v' + VERSION);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
