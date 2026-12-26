/* LOOPZLX service worker —— 由 tools/build.mjs 生成，请改本模板而不是 sw.js
 * 按资源类型分三个缓存，版本升级只换代码缓存，图片与音频不会跟着被清掉重下：
 *   lzx-v<版本>   HTML / JS / CSS / JSON —— 版本化，activate 时清旧版
 *   lzx-assets    图片、字体、图标      —— 跨版本保留
 *   lzx-media     音频、WASM、大体积资源 —— 跨版本保留，按条数封顶，先进先出
 */
var CACHE = 'lzx-v8.0.0';
var CORE = [
  "./",
  "./admin.html",
  "./assets/avatar.png",
  "./assets/fonts/inter-var.woff2",
  "./assets/fonts/jetbrains-mono-400.woff2",
  "./assets/fonts/jetbrains-mono-500.woff2",
  "./assets/fonts/orbitron-var.woff2",
  "./assets/fonts/share-tech-mono.woff2",
  "./assets/fonts/space-grotesk-var.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/wechat-qr.png",
  "./blog/data/config.json",
  "./blog/data/friends.json",
  "./blog/data/posts.json",
  "./blog/feed.xml",
  "./blog/index.html",
  "./blog/worker/vercel/api/callback.js",
  "./blog/worker/vercel/api/login.js",
  "./blog/worker/vercel/api/stats.js",
  "./blog/write.html",
  "./css/about.css",
  "./css/adaptive.css",
  "./css/blog.css",
  "./css/celeste.css",
  "./css/changelog.css",
  "./css/fonts.css",
  "./css/icons.css",
  "./css/photos.css",
  "./css/projects.css",
  "./css/responsive.css",
  "./css/style.css",
  "./css/tailwind.local.css",
  "./css/tool-shared.css",
  "./data/cmdk.json",
  "./data/latest.json",
  "./data/osu-classics.json",
  "./data/precache-wiki.json",
  "./data/preload.json",
  "./data/recent.json",
  "./data/repos.json",
  "./data/search-index.json",
  "./html/about/about.html",
  "./html/celeste/celeste.html",
  "./html/changelog/changelog.html",
  "./html/home/home.html",
  "./html/licenses/licenses.html",
  "./html/osu/osu.html",
  "./html/photos/index.html",
  "./html/projects/project-blog.html",
  "./html/projects/project-celeste.html",
  "./html/projects/project-gamehub.html",
  "./html/projects/project-glyph.html",
  "./html/projects/project-osu.html",
  "./html/projects/project-save.html",
  "./html/projects/project-tools.html",
  "./html/projects/project-wiki.html",
  "./html/projects/project.html",
  "./html/projects/projects.html",
  "./img/celeste/terrain-gap.png",
  "./img/celeste/terrain-lab.png",
  "./img/celeste/terrain-tower.png",
  "./index.html",
  "./js/about/about.js",
  "./js/app/adaptive.js",
  "./js/app/boot-index.js",
  "./js/app/boot-load.js",
  "./js/app/mobile-landscape.js",
  "./js/app/preload.js",
  "./js/app/stats.js",
  "./js/app/theme-index.js",
  "./js/app/theme-load.js",
  "./js/app/ui/gallery.js",
  "./js/app/ui/qr.js",
  "./js/bundles/loaders.js",
  "./js/changelog/changelog.js",
  "./js/loaders/frames.js",
  "./LICENSE",
  "./load.html",
  "./manifest.json",
  "./offline.html",
  "./vercel.json"
];
var ASSET = 'lzx-assets';
var MEDIA = 'lzx-media';
var WIKI = 'lzx-wiki';   /* 用户手动「离线保存百科」时才写入，跨版本保留 */
var MEDIA_MAX = 60;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      /* 逐个添加：某个文件缺失不会让整个预缓存失败（addAll 是全有或全无） */
      return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    /* 只清旧版本的代码缓存；图片与音频缓存继续用 */
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k.indexOf('lzx-v') === 0; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* 页面发消息来手动预缓存 / 清空某种资源（目前用于 Celeste Wiki 离线包） */
self.addEventListener('message', function (e) {
  var d = e.data || {}, port = e.ports && e.ports[0];
  if (d.type === 'wiki-cache') {
    var urls = d.urls || [];
    var job = caches.open(WIKI).then(function (c) {
      return Promise.all(urls.map(function (u) { return c.add(u).catch(function () {}); }));
    }).then(function () {
      if (port) port.postMessage({ ok: true, n: urls.length });
    });
    if (e.waitUntil) e.waitUntil(job);
  }
  if (d.type === 'skip-waiting') { self.skipWaiting(); }
  if (d.type === 'wiki-clear') {
    var del = caches.delete(WIKI).then(function () { if (port) port.postMessage({ ok: true, n: 0 }); });
    if (e.waitUntil) e.waitUntil(del);
  }
});

/* 大件缓存封顶：超出就按插入顺序删最老的 */
function trim(name, max) {
  return caches.open(name).then(function (c) {
    return c.keys().then(function (keys) {
      if (keys.length <= max) return;
      return Promise.all(keys.slice(0, keys.length - max).map(function (k) { return c.delete(k); }));
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; // 外链（音频/CDN）交给浏览器
  /* 本站现在是根域用户页（loopzlx.github.io），loopzlx-music 等项目页也在这个 origin 下，
     它们有自己的缓存与离线策略，本站 SW 不接管，避免跨站缓存串味 */
  if (/^\/(loopzlx-music|loopzlx-blog-comments|loopzlx-oauth|mc-seed-map|celeste-save-editor)\//.test(url.pathname)) return;

  /* ?v= 只是破缓存用：离线匹配时忽略查询串，否则带版本号的请求永远命不中预缓存 */
  var MATCH = { ignoreSearch: true };
  var path = url.pathname;
  var isCode = req.mode === 'navigate' || /\.(html|js|css|json|md)$/.test(path) || path.slice(-1) === '/';
  var isMedia = /\.(m4a|mp3|wav|ogg|opus|flac|wasm|mp4|webm)$/i.test(path);
  var store = isMedia ? MEDIA : ASSET;

  if (isCode) {
    /* 代码走网络优先，断网回落缓存 —— 改代码能立刻生效 */
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () {
        return caches.match(req, MATCH).then(function (r) {
          if (r) return r;
          /* 整页导航断网 → 专门的离线页（说明能干什么）；其它资源仍回骨架页，避免白屏 */
          if (req.mode === 'navigate') return caches.match('./offline.html', MATCH).then(function (o) { return o || caches.match('./load.html', MATCH); });
          return caches.match('./load.html', MATCH);
        });
      })
    );
    return;
  }

  /* 图片 / 字体 / 音频 / WASM：缓存优先，命中就秒开 */
  e.respondWith(
    caches.match(req, MATCH).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(store).then(function (c) {
            c.put(req, copy);
            if (store === MEDIA) trim(MEDIA, MEDIA_MAX);
          });
        }
        return res;
      });
    })
  );
});