/* load.html 启动加载器 + 失败页 + 首屏注入（原内联脚本，外置以配合 CSP script-src 'self'） */
/* 加载动画：等 DOM 注入 + 脚本链 + window.load + 字体 + 首屏图片全部就绪才退出（最长 15s 兜底，避免卡死） */
(function () {
    var t0 = Date.now(), flags = { load: document.readyState === 'complete', chain: false, fonts: false }, done = false;
    /* 只等首屏（非懒加载）图片：以前连懒加载图都等，图多时会白屏很久 */
    function imgsReady() {
        var im = document.querySelectorAll('#app img:not([loading="lazy"])');
        for (var i = 0; i < im.length; i++) if (!im[i].complete) return false;
        return true;
    }
    function finish() {
        if (done) return; done = true;
        var el = document.getElementById('lzx-boot'); if (!el) return;
        el.classList.add('is-out'); setTimeout(function () { el.remove(); }, 600);
        document.documentElement.classList.add('lzx-ready');
    }
    function check() {
        if (done) return;
        if (flags.load && flags.chain && flags.fonts && imgsReady()) {
            var wait = Math.max(0, 450 - (Date.now() - t0)); setTimeout(finish, wait);
        }
    }
    window.__lzxBoot = { ok: false, chain: function () { flags.chain = true; window.__lzxBoot.ok = true; check(); }, check: check };
    if (!flags.load) window.addEventListener('load', function () { flags.load = true; check(); });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { flags.fonts = true; check(); });
    setInterval(function () { if (!done) check(); }, 300);
    /* 9s 还在转：补一句提示。15s 还没就绪：不再干等，直接进失败页（带重试） */
    setTimeout(function () {
        if (done) return;
        var el = document.getElementById('lzx-boot');
        if (el && !el.querySelector('.lzx-skel-slow')) {
            var tip = document.createElement('span');
            tip.className = 'lzx-skel-slow';
            tip.textContent = '网络有点慢，仍在加载… / Still loading…';
            el.appendChild(tip);
        }
    }, 9000);
    setTimeout(function () {
        if (done) return;
        if (window.__lzxBoot && window.__lzxBoot.ok) finish();
        else showError('timeout · assets not ready');
    }, 15000);
})();

/* 加载失败页：和 404.html 同一套气质——居中、等宽、几行字、一条细线，不上霓虹 / 扫描线 / glitch。
   内联全部样式，因为这时候 css 本身可能就没回来。 */
function showError(msg) {
    var root = document.documentElement;
    root.classList.remove('lzx-ready');
    document.body.className = '';
    var pref = '';
    try { pref = localStorage.getItem('lzx.lang') || ''; } catch (e) {}
    if (pref !== 'zh' && pref !== 'en') pref = /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
    function esc(v) {
        return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    document.body.innerHTML =
        '<style>' +
        ':root{color-scheme:light dark}' +
        'html,body{height:100%}' +
        'body{margin:0;background:#fff;color:#0a0a0a;padding:24px;text-align:center;' +
        'font:16px/1.7 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
        'display:flex;align-items:center;justify-content:center;-webkit-text-size-adjust:100%}' +
        '@media (prefers-color-scheme:dark){body{background:#050507;color:#ececf1}}' +
        '.fl{max-width:520px}' +
        '.fl mark{display:block;background:none;color:inherit;font-weight:700;font-size:92px;line-height:1;letter-spacing:-4px}' +
        '.fl p{margin:14px 0 0}' +
        '.fl code{font-size:12px;opacity:.55;word-break:break-all;font-family:inherit}' +
        '.fl hr{width:180px;border:0;border-top:1px solid currentColor;opacity:.22;margin:20px auto}' +
        '.fl small{display:block;opacity:.55;font-size:11.5px;line-height:1.65}' +
        '.fl a,.fl button{font:inherit;color:inherit;text-decoration:underline}' +
        '.fl [hidden]{display:none!important}' +
        '.fl button{background:none;border:0;padding:0;cursor:pointer}' +
        '</style>' +
        '<div class="fl">' +
        '<mark aria-hidden="true">!</mark>' +
        '<p><span data-l="zh">页面没加载出来。</span><span data-l="en">The page didn&rsquo;t load.</span></p>' +
        '<p><code>' + esc(msg) + '</code></p>' +
        '<p><button type="button" id="fl-retry"><b data-l="zh">重试</b><b data-l="en">Retry</b></button>' +
        '&nbsp;·&nbsp;<a href="https://loopzlx.vercel.app/" data-l="zh">打开镜像站</a>' +
        '<a href="https://loopzlx.vercel.app/" data-l="en">Mirror site</a></p>' +
        '<hr>' +
        '<small data-l="zh">多半是 GitHub Pages 波动。等十几秒再点重试，或用镜像站。</small>' +
        '<small data-l="en">Usually a GitHub Pages hiccup. Retry in a few seconds, or use the mirror.</small>' +
        '</div>';
    function apply(l) {
        root.lang = l === 'zh' ? 'zh-CN' : 'en';
        document.title = l === 'zh' ? '加载失败 · LOOPZLX' : 'Load failed · LOOPZLX';
        Array.prototype.forEach.call(document.body.querySelectorAll('[data-l]'), function (n) {
            n.hidden = n.getAttribute('data-l') !== l;
        });
    }
    document.body.addEventListener('click', function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('#fl-retry')) location.reload();
    });
    apply(pref);
}

fetch('html/home/home.html?v=7.93.95', { cache: 'no-cache' })
  .then(r => {
      if(!r.ok) throw new Error('html/home/home.html · HTTP ' + r.status);
      return r.text();
  })
  .then(html => {
      document.getElementById('app').innerHTML = html;
      
      /* 首屏脚本只拉两个包：core（主页各模块 + 主程序 + ⌘K）、loaders（音游 / 游戏中心 / 蔚蓝 / 工具 / 博客）
         原来 13 个脚本串行追加，手机上光排队就吃掉几百毫秒；源码仍在 js/app、js/loaders，改完 npm run build 重拼 */
      const coreScript = document.createElement('script');
      coreScript.src = 'js/bundles/core.js?v=7.93.95';
      coreScript.onerror = () => showError('js/bundles/core.js · failed');
      coreScript.onload = () => {
          const loaderScript = document.createElement('script');
          loaderScript.src = 'js/bundles/loaders.js?v=7.93.95';
          loaderScript.onerror = () => console.warn('[loaders] 模块包加载失败，音游 / 游戏中心 / 工具跳过');
          loaderScript.onload = () => {
              if (window.__lzxBoot) window.__lzxBoot.chain();
              /* 首帧之后再把「频谱 / 主题菜单 / 离线小标 / 存档码」补上：
                 这些不影响第一屏能不能看，晚 1 秒加载换来首屏少一个 100KB+ 的包 */
              var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 900); };
              idle(function () {
                  var extra = document.createElement('script');
                  extra.src = 'js/bundles/deferred.js?v=7.93.95';
                  extra.onerror = () => console.warn('[deferred] 增强包加载失败，频谱 / 存档码跳过');
                  document.body.appendChild(extra);
              });
          };
          document.body.appendChild(loaderScript);
      };
      document.body.appendChild(coreScript);
  })
  .catch(err => {
      console.error(err);
      showError(err.message);
  });
