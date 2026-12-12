/* LOOPZLX service worker —— 由 tools/build.mjs 生成，请改本模板而不是 sw.js
 * 预缓存全站静态文件（离线可用 osu / Celeste / GameHub），运行时按需补缓存。 */
var CACHE = 'lzx-v7.28.0';
var CORE = [
  "./",
  "./admin.html",
  "./assets/avatar.png",
  "./assets/fonts/inter-var.woff2",
  "./assets/fonts/jetbrains-mono-400.woff2",
  "./assets/fonts/jetbrains-mono-500.woff2",
  "./assets/fonts/LICENSES.txt",
  "./assets/fonts/orbitron-var.woff2",
  "./assets/fonts/share-tech-mono.woff2",
  "./assets/fonts/space-grotesk-var.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/og-wiki.png",
  "./assets/og.png",
  "./assets/uploads/202612/1000094886-mx9xuwmc.png",
  "./blog/data/config.json",
  "./blog/data/friends.json",
  "./blog/data/posts.json",
  "./blog/feed.xml",
  "./blog/index.html",
  "./blog/worker/vercel/api/callback.js",
  "./blog/worker/vercel/api/login.js",
  "./blog/write.html",
  "./CONTRIBUTING.txt",
  "./css/about.css",
  "./css/blog.css",
  "./css/celeste.css",
  "./css/fonts.css",
  "./css/gamehub-lab.css",
  "./css/gamehub.css",
  "./css/icons.css",
  "./css/osu.css",
  "./css/style.css",
  "./css/tailwind.local.css",
  "./css/tools/ascii.css",
  "./css/tools/desk.css",
  "./css/tools/media.css",
  "./css/tools/songid.css",
  "./css/tools/speed.css",
  "./css/tools/tool-page.css",
  "./css/tools/unicode.css",
  "./css/tools.css",
  "./data/osu-classics.json",
  "./data/search-index.json",
  "./html/about/about.html",
  "./html/celeste/celeste.html",
  "./html/gamehub/gamehub.html",
  "./html/home/home.html",
  "./html/licenses/licenses.html",
  "./html/osu/osu.html",
  "./html/projects/projects.html",
  "./html/tools/ascii.html",
  "./html/tools/desk.html",
  "./html/tools/lan-share.html",
  "./html/tools/media.html",
  "./html/tools/songid.html",
  "./html/tools/speed.html",
  "./html/tools/toolkit.html",
  "./html/tools/unicode.html",
  "./html/tools/vpn-node-manager.html",
  "./html/wiki/css/celeste.css",
  "./html/wiki/js/celeste.js",
  "./html/wiki/wiki.html",
  "./img/celeste/terrain-1a-orig-bg.png",
  "./img/celeste/terrain-1a-orig.png",
  "./img/celeste/terrain-1a.png",
  "./img/celeste/terrain-gap.png",
  "./img/celeste/terrain-lab.png",
  "./img/celeste/terrain-tower.png",
  "./img/osu/mode-catch.jpg",
  "./img/osu/mode-mania.jpg",
  "./img/osu/mode-std.jpg",
  "./img/osu/mode-taiko.jpg",
  "./img/projects/celeste-layer-cyber.svg",
  "./img/projects/celeste-layer-light.svg",
  "./img/projects/cyber-terminal-cyber.svg",
  "./img/projects/cyber-terminal-light.svg",
  "./img/projects/game-hub-cyber.svg",
  "./img/projects/game-hub-light.svg",
  "./img/projects/neural-matrix-cyber.svg",
  "./img/projects/neural-matrix-light.svg",
  "./img/projects/osu-kernel-cyber.svg",
  "./img/projects/osu-kernel-light.svg",
  "./img/projects/wiki-cyber.svg",
  "./img/projects/wiki-light.svg",
  "./index.html",
  "./js/about/about.js",
  "./js/admin.js",
  "./js/app/achievements.js",
  "./js/app/audio-player.js",
  "./js/app/effects.js",
  "./js/app/leaderboard.js",
  "./js/app/main.js",
  "./js/app/oauth.js",
  "./js/app/qr.js",
  "./js/app/savecode.js",
  "./js/app/site-nav.js",
  "./js/blog/blog-app.js",
  "./js/blog/blog-comments.js",
  "./js/blog/blog-i18n.js",
  "./js/blog/blog-theme-init.js",
  "./js/blog/blog-write.js",
  "./js/celeste/celeste-boot.js",
  "./js/celeste/celeste-core.js",
  "./js/celeste/celeste-editor.js",
  "./js/celeste/celeste-entities.js",
  "./js/celeste/celeste-level-1a.js",
  "./js/celeste/celeste-level.js",
  "./js/celeste/celeste-player.js",
  "./js/celeste/celeste-render.js",
  "./js/celeste/celeste-settings.js",
  "./js/celeste/celeste-ui.js",
  "./js/gamehub/game-2048.js",
  "./js/gamehub/game-lab.js",
  "./js/gamehub/game-minesweeper.js",
  "./js/gamehub/game-snake.js",
  "./js/gamehub/gamehub-core.js",
  "./js/gamehub/gamehub-i18n.js",
  "./js/gamehub/gamehub-lb.js",
  "./js/loaders/blog.js",
  "./js/loaders/celeste.js",
  "./js/loaders/gamehub.js",
  "./js/loaders/osu.js",
  "./js/loaders/tools.js",
  "./js/mobile-landscape.js",
  "./js/osu/osu-audio.js",
  "./js/osu/osu-beatmap.js",
  "./js/osu/osu-boot.js",
  "./js/osu/osu-classics.js",
  "./js/osu/osu-core.js",
  "./js/osu/osu-game.js",
  "./js/osu/osu-i18n.js",
  "./js/osu/osu-mode-catch.js",
  "./js/osu/osu-mode-mania.js",
  "./js/osu/osu-mode-standard.js",
  "./js/osu/osu-mode-taiko.js",
  "./js/osu/osu-replay.js",
  "./js/osu/osu-settings.js",
  "./js/osu/osu-touch.js",
  "./js/osu/osu-ui.js",
  "./js/tools/ascii.js",
  "./js/tools/desk.js",
  "./js/tools/media.js",
  "./js/tools/songid.js",
  "./js/tools/speed.js",
  "./js/tools/tool-shared.js",
  "./js/tools/unicode.js",
  "./js/vendor/BLOG-LICENSES.txt",
  "./js/vendor/highlight.min.js",
  "./js/vendor/JSZIP-LICENSE.txt",
  "./js/vendor/jszip.min.js",
  "./js/vendor/LAME-LICENSE.txt",
  "./js/vendor/lame.min.js",
  "./js/vendor/marked.min.js",
  "./js/vendor/purify.min.js",
  "./load.html",
  "./manifest.json",
  "./vercel.json"
];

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
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; // 外链（音频/CDN）交给浏览器

  /* ?v= 只是破缓存用：离线匹配时忽略查询串，否则带版本号的请求永远命不中预缓存 */
  var MATCH = { ignoreSearch: true };
  var isCode = /\.(html|js|css|json|md)$/.test(url.pathname) || url.pathname.slice(-1) === '/';
  if (isCode) {
    /* 代码走网络优先，断网回落缓存 —— 改代码能立刻生效 */
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return caches.match(req, MATCH).then(function (r) { return r || caches.match('./load.html', MATCH); }); })
    );
    return;
  }
  /* 图片/字体走缓存优先 */
  e.respondWith(
    caches.match(req, MATCH).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    })
  );
});
