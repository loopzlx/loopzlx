/* LOOPZLX service worker —— 由 tools/build.mjs 生成，请改本模板而不是 sw.js
 * 按资源类型分三个缓存，版本升级只换代码缓存，图片与音频不会跟着被清掉重下：
 *   lzx-v<版本>   HTML / JS / CSS / JSON —— 版本化，activate 时清旧版
 *   lzx-assets    图片、字体、图标      —— 跨版本保留
 *   lzx-media     音频、WASM、大体积资源 —— 跨版本保留，按条数封顶，先进先出
 */
var CACHE = 'lzx-v7.93.78';
var CORE = [
  "./",
  "./admin.html",
  "./assets/avatar.png",
  "./assets/fonts/fraunces-400.woff2",
  "./assets/fonts/fraunces-700.woff2",
  "./assets/fonts/great-vibes-400.woff2",
  "./assets/fonts/inter-var.woff2",
  "./assets/fonts/jetbrains-mono-400.woff2",
  "./assets/fonts/jetbrains-mono-500.woff2",
  "./assets/fonts/LICENSES.txt",
  "./assets/fonts/manrope-400.woff2",
  "./assets/fonts/manrope-700.woff2",
  "./assets/fonts/orbitron-var.woff2",
  "./assets/fonts/playfair-display-400.woff2",
  "./assets/fonts/playfair-display-700.woff2",
  "./assets/fonts/share-tech-mono.woff2",
  "./assets/fonts/space-grotesk-var.woff2",
  "./assets/fonts/zcool-addict-italic-01.ttf",
  "./assets/fonts/zcool-addict-italic-01.woff2",
  "./assets/fonts/zcool-addict-italic-02.ttf",
  "./assets/fonts/zcool-addict-italic-02.woff2",
  "./assets/fonts/ZCOOL-README.txt",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/og/.about.hash",
  "./assets/og/.ascii.hash",
  "./assets/og/.changelog.hash",
  "./assets/og/.desk.hash",
  "./assets/og/.keymon.hash",
  "./assets/og/.lan-share.hash",
  "./assets/og/.licenses.hash",
  "./assets/og/.media.hash",
  "./assets/og/.project-blog.hash",
  "./assets/og/.project-celeste.hash",
  "./assets/og/.project-gamehub.hash",
  "./assets/og/.project-glyph.hash",
  "./assets/og/.project-osu.hash",
  "./assets/og/.project-save.hash",
  "./assets/og/.project-tools.hash",
  "./assets/og/.project-wiki.hash",
  "./assets/og/.songid.hash",
  "./assets/og/.speed.hash",
  "./assets/og/.toolkit.hash",
  "./assets/og/.unicode.hash",
  "./assets/og/.vpn.hash",
  "./assets/og/about.png",
  "./assets/og/ascii.png",
  "./assets/og/changelog.png",
  "./assets/og/desk.png",
  "./assets/og/keymon.png",
  "./assets/og/lan-share.png",
  "./assets/og/licenses.png",
  "./assets/og/media.png",
  "./assets/og/project-blog.png",
  "./assets/og/project-celeste.png",
  "./assets/og/project-gamehub.png",
  "./assets/og/project-glyph.png",
  "./assets/og/project-osu.png",
  "./assets/og/project-save.png",
  "./assets/og/project-tools.png",
  "./assets/og/project-wiki.png",
  "./assets/og/songid.png",
  "./assets/og/speed.png",
  "./assets/og/toolkit.png",
  "./assets/og/type.png",
  "./assets/og/unicode.png",
  "./assets/og/vpn.png",
  "./assets/uploads/202612/1000094886-mx9xuwmc.png",
  "./assets/wechat-qr.png",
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
  "./css/adaptive.css",
  "./css/blog.css",
  "./css/celeste.css",
  "./css/changelog.css",
  "./css/fonts.css",
  "./css/gamehub-lab.css",
  "./css/gamehub.css",
  "./css/icons.css",
  "./css/osu.css",
  "./css/photos.css",
  "./css/projects.css",
  "./css/responsive.css",
  "./css/style.css",
  "./css/tailwind.local.css",
  "./css/tools/ascii.css",
  "./css/tools/convert.css",
  "./css/tools/desk.css",
  "./css/tools/keymon.css",
  "./css/tools/media.css",
  "./css/tools/songid.css",
  "./css/tools/speed.css",
  "./css/tools/tool-page.css",
  "./css/tools/type.css",
  "./css/tools/unicode.css",
  "./css/tools.css",
  "./data/cmdk.json",
  "./data/latest.json",
  "./data/osu-classics.json",
  "./data/precache-wiki.json",
  "./data/preload.json",
  "./data/projects-pages.json",
  "./data/recent.json",
  "./data/repos.json",
  "./data/search-index.json",
  "./html/about/about.html",
  "./html/celeste/celeste.html",
  "./html/changelog/changelog.html",
  "./html/gamehub/gamehub.html",
  "./html/gamehub/wasm/host.html",
  "./html/gamehub/wasm/host.js",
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
  "./html/tools/ascii.html",
  "./html/tools/convert.html",
  "./html/tools/desk.html",
  "./html/tools/keymon.html",
  "./html/tools/lan-share.html",
  "./html/tools/media.html",
  "./html/tools/songid.html",
  "./html/tools/speed.html",
  "./html/tools/toolkit.html",
  "./html/tools/type.html",
  "./html/tools/unicode.html",
  "./html/tools/vpn-node-manager.html",
  "./html/wiki/css/celeste.css",
  "./img/celeste/terrain-gap.png",
  "./img/celeste/terrain-lab.png",
  "./img/celeste/terrain-tower.png",
  "./img/osu/mode-catch.jpg",
  "./img/osu/mode-mania.jpg",
  "./img/photos/p19-480.webp",
  "./img/photos/p19-960.webp",
  "./img/photos/p19.webp",
  "./img/photos/p20-480.webp",
  "./img/photos/p21-480.webp",
  "./img/photos/p22-480.webp",
  "./img/photos/p22-960.webp",
  "./img/photos/p23-480.webp",
  "./img/photos/p23.webp",
  "./img/photos/p24-480.webp",
  "./img/photos/p24-960.webp",
  "./img/photos/p24.webp",
  "./img/photos/p25-480.webp",
  "./img/photos/p25-960.webp",
  "./img/photos/p26-480.webp",
  "./img/photos/p26-960.webp",
  "./img/photos/p27-480.webp",
  "./img/photos/p27-960.webp",
  "./img/photos/p27.webp",
  "./img/photos/p28-480.webp",
  "./img/photos/p28-960.webp",
  "./img/photos/p28.webp",
  "./img/projects/celeste-layer-brutal.svg",
  "./img/projects/celeste-layer-cyber.svg",
  "./img/projects/celeste-layer-light.svg",
  "./img/projects/cyber-terminal-brutal.svg",
  "./img/projects/cyber-terminal-cyber.svg",
  "./img/projects/cyber-terminal-light.svg",
  "./img/projects/game-hub-brutal.svg",
  "./img/projects/game-hub-cyber.svg",
  "./img/projects/game-hub-light.svg",
  "./img/projects/glyph-engine-cyber.svg",
  "./img/projects/glyph-engine-light.svg",
  "./img/projects/neural-matrix-brutal.svg",
  "./img/projects/neural-matrix-cyber.svg",
  "./img/projects/neural-matrix-light.svg",
  "./img/projects/osu-kernel-brutal.svg",
  "./img/projects/osu-kernel-cyber.svg",
  "./img/projects/osu-kernel-light.svg",
  "./img/projects/shots/blog.webp",
  "./img/projects/shots/celeste.webp",
  "./img/projects/shots/gamehub.webp",
  "./img/projects/shots/glyph.webp",
  "./img/projects/shots/osu.webp",
  "./img/projects/shots/save.webp",
  "./img/projects/shots/tools.webp",
  "./img/projects/shots/wiki.webp",
  "./img/projects/tools-suite-cyber.svg",
  "./img/projects/tools-suite-light.svg",
  "./img/projects/wiki-brutal.svg",
  "./img/projects/wiki-cyber.svg",
  "./img/projects/wiki-light.svg",
  "./index.html",
  "./js/about/about.js",
  "./js/admin.js",
  "./js/app/adaptive.js",
  "./js/app/gallery.js",
  "./js/app/preload.js",
  "./js/app/qr.js",
  "./js/app/stats.js",
  "./js/blog/blog-app.js",
  "./js/blog/blog-comments.js",
  "./js/blog/blog-i18n.js",
  "./js/blog/blog-theme-init.js",
  "./js/blog/blog-track.js",
  "./js/blog/blog-write.js",
  "./js/bundles/loaders.js",
  "./js/celeste/celeste-boot.js",
  "./js/celeste/celeste-core.js",
  "./js/celeste/celeste-editor.js",
  "./js/celeste/celeste-entities.js",
  "./js/celeste/celeste-i18n.js",
  "./js/celeste/celeste-level-1a.js",
  "./js/celeste/celeste-level.js",
  "./js/celeste/celeste-player.js",
  "./js/celeste/celeste-render.js",
  "./js/celeste/celeste-settings.js",
  "./js/celeste/celeste-ui.js",
  "./js/changelog/changelog.js",
  "./js/gamehub/game-2048.js",
  "./js/gamehub/game-lab.js",
  "./js/gamehub/game-minesweeper.js",
  "./js/gamehub/game-snake.js",
  "./js/gamehub/game-wasm.js",
  "./js/gamehub/gamehub-core.js",
  "./js/gamehub/gamehub-i18n.js",
  "./js/gamehub/gamehub-lab-lang.js",
  "./js/loaders/frames.js",
  "./js/mobile-landscape.js",
  "./js/osu/osu-audio.js",
  "./js/osu/osu-beatmap.js",
  "./js/osu/osu-boot.js",
  "./js/osu/osu-classics.js",
  "./js/osu/osu-core.js",
  "./js/osu/osu-editor.js",
  "./js/osu/osu-game.js",
  "./js/osu/osu-i18n.js",
  "./js/osu/osu-mode-catch.js",
  "./js/osu/osu-mode-mania.js",
  "./js/osu/osu-mode-standard.js",
  "./js/osu/osu-mode-taiko.js",
  "./js/osu/osu-replay.js",
  "./js/osu/osu-settings.js",
  "./js/osu/osu-skin.js",
  "./js/osu/osu-storyboard.js",
  "./js/osu/osu-touch.js",
  "./js/pages/projects-data.js",
  "./js/pages/projects.js",
  "./js/pages/static-i18n.js",
  "./js/photos.js",
  "./js/tools/ascii.js",
  "./js/tools/convert.js",
  "./js/tools/desk.js",
  "./js/tools/keymon.js",
  "./js/tools/media.js",
  "./js/tools/songid.js",
  "./js/tools/speed.js",
  "./js/tools/tool-i18n.js",
  "./js/tools/tool-shared.js",
  "./js/tools/type.js",
  "./js/vendor/BLOG-LICENSES.txt",
  "./js/vendor/JSZIP-LICENSE.txt",
  "./js/vendor/jszip.min.js",
  "./js/vendor/LAME-LICENSE.txt",
  "./js/vendor/marked.min.js",
  "./js/vendor/purify.min.js",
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