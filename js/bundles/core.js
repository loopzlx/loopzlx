/* LOOPZLX bundle:core v7.93.58 — 由 tools/build-bundles.mjs 生成，别手改。
   源码：js/app/achievements.js、js/app/site-nav.js、js/app/oauth.js、js/app/leaderboard.js、js/app/audio-player.js、js/app/main.js、js/app/gallery.js、js/app/cmdk.js */
/* ==== js/app/achievements.js ==== */
/* achievements.js —— 跨模块成就系统
   任何模块只要调 window.LZXAch.unlock('osu-s') 就记一条，右下角弹终端风格提示条。
   记录存在 localStorage 的 lzx.ach.v1，不依赖后端。 */
(function () {
  'use strict';

  var KEY = 'lzx.ach.v1';

  var DEFS = [
    { id: 'first-warp', icon: '◇', zh: '初次跃迁', en: 'First Jump', desc: '打开任意一个覆盖层', descEn: 'Open any overlay' },
    { id: 'all-warp', icon: '◈', zh: '三界通游', en: 'All Portals', desc: 'osu! / gamehub / celeste 各打开过一次', descEn: 'Visit osu! / gamehub / celeste at least once each' },
    { id: 'celeste-clear', icon: '▲', zh: '登顶', en: 'Summit', desc: '通关蔚蓝', descEn: 'Clear Celeste' },
    { id: 'celeste-perfect', icon: '★', zh: '无伤登顶', en: 'Deathless', desc: '0 死亡通关蔚蓝', descEn: 'Clear Celeste with zero deaths' },
    { id: 'celeste-berry', icon: '●', zh: '贪吃', en: 'Berry Picker', desc: '一次吃满全部草莓', descEn: 'Collect every berry in a single run' },
    { id: 'celeste-editor', icon: '✎', zh: '造物主', en: 'Level Maker', desc: '自己做一张蔚蓝关卡并通关', descEn: 'Build your own Celeste level and clear it' },
    { id: 'osu-s', icon: 'S', zh: 'S 级演奏', en: 'S Rank', desc: 'osu! 任一模式拿到 S', descEn: 'Get an S rank in any osu! mode' },
    { id: 'osu-ss', icon: '✸', zh: '完美节拍', en: 'SS Rank', desc: 'osu! 拿到 SS / SS+', descEn: 'Get SS or SS+ in osu!' },
    { id: 'osu-import', icon: '⇣', zh: '自带谱面', en: 'Bring Your Own', desc: '导入一首自己的 .osu / .osz', descEn: 'Import your own .osu / .osz beatmap' },
    { id: 'gh-2048', icon: '▣', zh: '2048', en: '2048', desc: '2048 合成出 2048', descEn: 'Merge your way up to the 2048 tile' },
    { id: 'gh-sweep', icon: '✱', zh: '扫雷老兵', en: 'Sweeper', desc: '通关一局扫雷', descEn: 'Win a game of minesweeper' },
    { id: 'gh-snake-20', icon: '≈', zh: '长蛇', en: 'Long Snake', desc: '贪吃蛇吃到 20 分', descEn: 'Reach 20 points in snake' },
    { id: 'terminal-10', icon: '>', zh: '终端常客', en: 'Terminal Regular', desc: '在终端里敲过 10 条命令', descEn: 'Run 10 commands in the terminal' },
    { id: 'night-owl', icon: '☾', zh: '夜猫子', en: 'Night Owl', desc: '凌晨 0–5 点还在站里', descEn: 'Be on the site between midnight and 5 AM' },
    { id: 'osu-four-modes', icon: '四', zh: '全模式玩家', en: 'All Modes', desc: '分别启动 osu!、taiko、catch、mania', descEn: 'Play all four osu! modes' },
    { id: 'osu-10-play', icon: '♫', zh: '节奏常客', en: 'Rhythm Regular', desc: '完成 10 次 osu! 游玩', descEn: 'Finish 10 osu! plays' },
    { id: 'gh-snake-50', icon: '∞', zh: '蛇王', en: 'Snake Master', desc: '贪吃蛇达到 50 分', descEn: 'Reach 50 points in snake' },
    { id: 'explorer', icon: '⌖', zh: '探索者', en: 'Explorer', desc: '访问主页所有精选模块', descEn: 'Explore every featured section' },
    { id: 'photos-four', icon: '◫', zh: '四种目光', en: 'Four Lenses', desc: '把照片墙的四个分类都看一遍', descEn: 'View all four photo categories' },
    { id: 'blog-all', icon: '▤', zh: '连载读完', en: 'Build Log Complete', desc: '读完「建站实录」系列每一篇', descEn: 'Read every post in the Building LOOPZLX series' },
    { id: 'projects-all', icon: '▦', zh: '全线浏览', en: 'Full Tour', desc: '打开全部 8 个作品详情页', descEn: 'Open all 8 project pages' }
  ];

  /* 当前语言：主页切语言时会把 documentElement.lang 设成 zh-CN / en */
  function isZh() {
    var l = document.documentElement.lang || 'en';
    return /^zh/i.test(l);
  }

  var byId = {};
  DEFS.forEach(function (d) { byId[d.id] = d; });

  var state = {};
  try { state = JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }

  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  var beepCtx = null;
  function beep() {
    try {
      if (!beepCtx) beepCtx = new (window.AudioContext || window.webkitAudioContext)();
      var o = beepCtx.createOscillator(), g = beepCtx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(740, beepCtx.currentTime);
      o.frequency.exponentialRampToValueAtTime(1180, beepCtx.currentTime + 0.12);
      g.gain.setValueAtTime(0.0001, beepCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, beepCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, beepCtx.currentTime + 0.28);
      o.connect(g); g.connect(beepCtx.destination);
      o.start(); o.stop(beepCtx.currentTime + 0.3);
    } catch (e) {}
  }

  function stack() {
    var el = document.getElementById('lzx-ach-stack');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lzx-ach-stack';
      el.className = 'lzx-ach-stack';
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(d, tries) {
    if (!document.body) return;
    /* osu 局内正打谱：成就弹窗会盖住右上角分数/准度，先攒着，等退出局内再弹 */
    tries = tries || 0;
    if (tries < 24 && document.querySelector('#osu-play.is-on')) {
      setTimeout(function () { toast(d, tries + 1); }, 4000);
      return;
    }
    var el = document.createElement('div');
    el.className = 'lzx-ach';
    var zh = isZh();
    el.innerHTML = '<b>' + (d.icon || '◆') + '</b><div><span>' + (zh ? d.zh : d.en) +
      '</span><em>' + (zh ? d.en : d.zh) + '</em><p>' + (zh ? d.desc : (d.descEn || d.desc)) + '</p></div>';
    stack().appendChild(el);
    requestAnimationFrame(function () { el.classList.add('in'); });
    setTimeout(function () {
      el.classList.remove('in');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
    }, 3400);
  }

  /* 一次性：打开过哪些模块 */
  var seen = {};
  try { seen = JSON.parse(window.localStorage.getItem('lzx.ach.seen') || '{}') || {}; } catch (e) { seen = {}; }

  var API = {
    defs: DEFS,
    lang: function () { return isZh() ? 'zh' : 'en'; },
    state: state,
    has: function (id) { return !!state[id]; },
    count: function () { return Object.keys(state).length; },
    total: function () { return DEFS.length; },

    /* 进 osu 局内时把已经挂在右上角的成就卡收掉：它们会压住分数/准度 */
    hideAll: function () {
      var el = document.getElementById('lzx-ach-stack');
      if (!el) return;
      Array.prototype.slice.call(el.children).forEach(function (c) {
        c.classList.remove('in');
        setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 420);
      });
    },

    unlock: function (id) {
      var d = byId[id];
      if (!d || state[id]) return false;
      state[id] = Date.now();
      persist();
      toast(d);
      beep();
      try {
        window.dispatchEvent(new CustomEvent('lzx:ach', { detail: { id: id, def: d } }));
      } catch (e) {}
      return true;
    },

    /* 记录某模块被打开过；三个都开过就解锁 all-warp */
    visit: function (id) {
      if (!id || seen[id]) return;
      seen[id] = 1;
      try { window.localStorage.setItem('lzx.ach.seen', JSON.stringify(seen)); } catch (e) {}
      API.unlock('first-warp');
      if (seen.osu && seen.gamehub && seen.celeste) API.unlock('all-warp');
    },

    /* 计数器型成就：terminal-10 */
    bump: function (name, n, id, need) {
      var k = 'lzx.ach.cnt.' + name, v = 0;
      try { v = parseInt(window.localStorage.getItem(k), 10) || 0; } catch (e) { v = 0; }
      v += (n || 1);
      try { window.localStorage.setItem(k, String(v)); } catch (e) {}
      if (v >= need) API.unlock(id);
      return v;
    },

    /* 凌晨时段的一次性检查 */
    checkTime: function () {
      var h = new Date().getHours();
      if (h >= 0 && h < 5) API.unlock('night-owl');
    },

    list: function () {
      return DEFS.map(function (d) {
        return { id: d.id, icon: d.icon, zh: d.zh, en: d.en, desc: d.desc, descEn: d.descEn, at: state[d.id] || 0 };
      });
    },

    /* 从 localStorage 合并别的页面 / iframe 已解锁的成就，不重复弹提示 */
    sync: function () {
      var fresh = {};
      try { fresh = JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { fresh = {}; }
      var changed = false;
      Object.keys(fresh).forEach(function (k) { if (!state[k]) { state[k] = fresh[k]; changed = true; } });
      API.state = state;
      return changed;
    },

    reset: function () {
      state = {};
      persist();
      try { window.localStorage.removeItem('lzx.ach.seen'); } catch (e) {}
      seen = {};
    }
  };

  window.LZXAch = API;

  /* 独立页 / iframe 里暂时拿不到 LZXAch 时先把 id 放进待解锁队列，主页打开时补发 */
  function drainPending() {
    var q = [];
    try { q = JSON.parse(window.localStorage.getItem('lzx.ach.pending') || '[]'); if (!Array.isArray(q)) q = []; } catch (e) { q = []; }
    if (!q.length) return;
    try { window.localStorage.removeItem('lzx.ach.pending'); } catch (e) {}
    q.forEach(function (id) { API.unlock(id); });
  }
  function bootAch() { API.checkTime(); API.sync(); drainPending(); }

  /* 站点一打开就算一次访问；别的标签页解锁后回到本页也能同步 */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAch);
  } else {
    bootAch();
  }
  window.addEventListener('focus', function () { API.sync(); drainPending(); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) API.sync(); });
  /* 照片墙 / 博客覆盖层（iframe）解锁后通知主页 */
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    var d = e.data;
    if (d && d.type === 'lzx-ach' && d.id) API.unlock(d.id);
  });
})();
;
/* ==== js/app/site-nav.js ==== */
/*
 * site-nav.js — 站点导航菜单的单一数据源与渲染
 *
 * 桌面端顶部「More」下拉（#more-panel）与手机/平板汉堡菜单（#m-nav-list）
 * 都从下面的 NAV 列表渲染，改这一处即可两端同步，避免两边各自硬编码导致漏项。
 *
 * 数据项字段：
 *   icon  : Font Awesome 图标后缀（拼进 <i class="fas fa-xxx">），可空
 *   en/zh : 中英文案（<span data-nav="英文串"> 由 lzx-language-change 事件回写）
 *   href  : 链接地址；type='button' 时可省略
 *   type  : 'button' 渲染成 <button>，否则 <a>
 *   target: <a> 的 target（如 '_blank'），可空
 *   attrs : 其他需要原样带上的属性（data-gamehub-open / data-tools-open 等）
 */
(function () {
    'use strict';

    /* 分组：More 面板 10 项按「实验室 / 阅读 / 关于」分组显示，组名也可中英切换 */
    var GROUPS = {
        lab:  { en: 'LAB',   zh: '实验室' },
        read: { en: 'READ',  zh: '阅读' },
        me:   { en: 'ABOUT', zh: '关于' }
    };

    var NAV = [
        { group: 'lab',  icon: 'fa-folder-open', en: 'All Projects',   zh: '作品详情',       href: 'html/projects/projects.html' },
        { group: 'lab',  icon: 'fa-dice',    en: 'GameHub · osu!',      zh: '游戏中心 · osu!',  href: '#gamehub', attrs: { 'data-gamehub-open': '' } },
        { group: 'lab',  icon: 'fa-toolbox', en: 'Tools',               zh: '工具',           type: 'button',   attrs: { 'data-tools-open': '' } },
        { group: 'lab',  icon: 'fa-terminal',en: 'Glyph Engine',        zh: '字符引擎',       type: 'button',   attrs: { 'data-glyph-open': '' } },
        { group: 'read', icon: 'fa-book',    en: 'Blog',                zh: '博客',           href: '#blog',    attrs: { 'data-blog-open': '' } },
        { group: 'read', icon: 'fa-star',    en: 'Photographs',         zh: '影像',           type: 'button',   attrs: { 'data-photos-open': '' } },
        { group: 'read', icon: 'fa-book',    en: 'Celeste Wiki',        zh: '蔚蓝百科',       href: 'html/wiki/wiki.html', target: '_blank' },
        { group: 'me',   icon: 'fa-user',    en: 'About me · Guestbook', zh: '关于我 · 留言板', type: 'button',   attrs: { 'data-about-open': '' } },
        { group: 'me',   icon: 'fa-trophy',  en: 'Achievements',        zh: '成就墙',         type: 'button',   attrs: { 'data-ach-open': '' } },
        { group: 'me',   icon: 'fa-sliders', en: 'Console',             zh: '控制台',         href: '#about',  attrs: { 'data-lzx-tool': 'about' } }
    ];

    var BY_EN = {};
    NAV.forEach(function (item) { BY_EN[item.en] = item; });

    /* 主站切语言时（main.js 派发 lzx-language-change）就地回写菜单文案，不再依赖 data-en 属性 */
    window.addEventListener('lzx-language-change', function (e) {   /* main.js 在 window 上派发，挂在 document 上收不到 */
        var lang = (e.detail && e.detail.lang) === 'zh' ? 'zh' : 'en';
        document.querySelectorAll('[data-nav]').forEach(function (span) {
            var item = BY_EN[span.getAttribute('data-nav')];
            if (item) span.textContent = lang === 'zh' ? item.zh : item.en;
        });
        document.querySelectorAll('[data-navg]').forEach(function (span) {
            var g = GROUPS[span.getAttribute('data-navg')];
            if (g) span.textContent = lang === 'zh' ? g.zh : g.en;
        });
    });

    function currentLang() {
        try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; }
        catch (e) { return 'en'; }
    }

    function applyAttrs(el, attrs) {
        if (!attrs) return;
        Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    }

    /* 桌面 More 下拉项 */
    function desktopItem(item) {
        var el = document.createElement(item.type === 'button' ? 'button' : 'a');
        el.className = 'more-item';
        if (item.type !== 'button') el.href = item.href;
        if (item.target) el.target = item.target;
        if (item.target === '_blank') el.rel = 'noopener';
        applyAttrs(el, item.attrs);

        /* 菜单项不再带左侧小图标：More 面板只留纯文字，行高也对齐 */
        var span = document.createElement('span');
        span.setAttribute('data-nav', item.en);
        span.textContent = currentLang() === 'zh' ? item.zh : item.en;
        el.appendChild(span);
        return el;
    }

    /* 手机 / 平板汉堡菜单项 */
    function mobileItem(item) {
        var el = document.createElement(item.type === 'button' ? 'button' : 'a');
        el.className = 'm-nav-link';
        if (item.type !== 'button') el.href = item.href;
        if (item.target) el.target = item.target;
        if (item.target === '_blank') el.rel = 'noopener';
        applyAttrs(el, item.attrs);

        /* 手机上同样不带图标 */
        var span = document.createElement('span');
        span.setAttribute('data-nav', item.en);
        span.textContent = currentLang() === 'zh' ? item.zh : item.en;
        el.appendChild(span);
        return el;
    }

    function groupLabel(key, cls) {
        var g = GROUPS[key];
        var el = document.createElement('div');
        el.className = cls;
        el.setAttribute('role', 'presentation');
        var span = document.createElement('span');
        span.setAttribute('data-navg', key);
        span.textContent = currentLang() === 'zh' ? g.zh : g.en;
        el.appendChild(span);
        return el;
    }

    function render() {
        var panel = document.getElementById('more-panel');
        if (panel && !panel.dataset.rendered) {
            var last = null;
            NAV.forEach(function (item) {
                if (item.group && item.group !== last) { panel.appendChild(groupLabel(item.group, 'more-group')); last = item.group; }
                panel.appendChild(desktopItem(item));
            });
            panel.dataset.rendered = '1';
        }

        var list = document.getElementById('m-nav-list');
        if (list && !list.dataset.rendered) {
            var lastM = null;
            NAV.forEach(function (item) {
                if (item.group && item.group !== lastM) { list.appendChild(groupLabel(item.group, 'm-nav-group')); lastM = item.group; }
                list.appendChild(mobileItem(item));
            });
            list.dataset.rendered = '1';
        }
        wireMore();
    }

    window.LZXNav = { render: render, NAV: NAV, closeMenu: function () {} };

    /* 桌面 More 菜单的键盘可达性：点击开合、↑↓ 在条目间移动、Esc 收起并回到按钮、点外面关闭 */
    function wireMore() {
        var btn = document.getElementById('more-btn');
        var menu = btn && btn.closest ? btn.closest('.more-menu') : null;
        var panel = document.getElementById('more-panel');
        if (!btn || !menu || !panel || menu.dataset.wired) return;
        menu.dataset.wired = '1';
        panel.setAttribute('role', 'menu');
        btn.setAttribute('aria-haspopup', 'true');
        btn.setAttribute('aria-expanded', 'false');
        function items() { return Array.prototype.slice.call(panel.querySelectorAll('.more-item')); }
        function isOpen() { return menu.classList.contains('is-open'); }
        function open(focusFirst) {
            menu.classList.remove('is-dismissed');
            menu.classList.add('is-open');
            btn.setAttribute('aria-expanded', 'true');
            if (focusFirst) {
                /* 面板刚加上 is-open，visibility 过渡还没走完时 focus() 会落空，等一帧再聚焦 */
                setTimeout(function () { var first = items()[0]; if (first && isOpen()) first.focus(); }, 30);
            }
        }
        function close(focusBtn, dismiss) {
            menu.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
            if (dismiss) menu.classList.add('is-dismissed');
            if (focusBtn) { try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); } }
        }
        window.LZXNav.closeMenu = function () { close(false, false); };
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (isOpen()) close(false, true);
            else open(false);
        });
        /* 悬停显示不算“固定”；指针离开时清掉 Esc 留下的隐藏标记 */
        menu.addEventListener('mouseleave', function () { menu.classList.remove('is-dismissed'); });
        menu.addEventListener('focusin', function (e) {
            if (e.target && e.target.id === 'more-btn' && !menu.dataset.justEsc) menu.classList.remove('is-dismissed');
            delete menu.dataset.justEsc;
        });
        menu.addEventListener('keydown', function (e) {
            var list = items();
            if (!list.length) return;
            if (e.key === 'Escape') {
                e.preventDefault(); e.stopPropagation();
                menu.dataset.justEsc = '1';   /* 先标记再聚焦按钮，否则 focusin 会把 is-dismissed 清掉 */
                close(true, true);
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!isOpen()) { open(true); return; }
                var i = list.indexOf(document.activeElement);
                var next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i <= 0 ? list.length - 1 : i - 1);
                list[next].focus();
            } else if (e.key === 'Home' || e.key === 'End') {
                if (!isOpen()) return;
                e.preventDefault();
                list[e.key === 'Home' ? 0 : list.length - 1].focus();
            }
        });
        panel.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('.more-item')) close(false, true);
        });
        document.addEventListener('click', function (e) {
            if (!menu.contains(e.target)) close(false, false);
        });
    }

    /* 容器已存在就直接渲染；否则等 main.js init 里再兜底调用一次 */
    if (document.getElementById('more-panel') || document.getElementById('m-nav-list')) {
        render();
    }
})();
;
/* ==== js/app/oauth.js ==== */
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
    function storeGet() {
        /* localStorage 可用时以它为准：返回 null 就是真的退出登录了，不能再用 sessionStorage 旧值顶上 */
        try { return localStorage.getItem(KEY); } catch (e) {
            try { return sessionStorage.getItem(KEY); } catch (e2) { return null; }
        }
    }
    function storeSet(raw) {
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
        snapshot: snapshot,
        fire: fire,
        tokenKey: KEY
    };

    /* 首次加载：迁移旧键；如果只有 token 没有用户缓存，后台补一次 /user */
    try { getState(); } catch (e) {}
})();
;
/* ==== js/app/leaderboard.js ==== */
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
;
/* ==== js/app/audio-player.js ==== */
window.CyberAudioPlayer = (function () {
    /* 语言助手（模块级）：循环模式按钮标题等文案要用 */
    function LZH() { var s = null; try { s = localStorage.getItem('lzx.lang'); } catch (e) {} return s ? s === 'zh' : document.documentElement.lang === 'zh-CN'; }
    // 🎵 在这里添加你的歌单和音频直链（支持 MP3/FLAC/M4A）
    /* 歌单：group 可以直接有 tracks，也可以再分一层 folders（文件夹） */
    const playlists = [
        {
            name: "SONGS",
            folders: [
                {
                    name: "FOLDER1",
                    tracks: [
                        { title: "月摇", artist: "초록물꼬기 / Narae", src: "https://loopzlx.github.io/loopzlx-music/audio/tsukiyura.m4a", duration: "02:56" },
                        { title: "r-906-まにまに 随之任之(feat. 初音ミク)", artist: "Kaozaki", src: "https://loopzlx.github.io/loopzlx-music/audio/manimani-suizhirenzhi.m4a", duration: "04:20" },
                        { title: "ノンブレス・オブリージュ", artist: "十五少女", src: "https://loopzlx.github.io/loopzlx-music/audio/nonbre-obligation.m4a", duration: "03:29" },
                        { title: "One Last Kiss", artist: "Sawako碎花", src: "https://loopzlx.github.io/loopzlx-music/audio/one-last-kiss.m4a", duration: "03:22" },
                        { title: "群青(Remix)", artist: "DJ Agos、Ayase", src: "https://loopzlx.github.io/loopzlx-music/audio/gunjo-remix.m4a", duration: "04:05" },
                    ]
                }
            ]
        },
        {
            name: "GAME MUSIC",
            folders: [
                {
                    name: "MINECRAFT",
                    tracks: [
                        { title: "Alpha", artist: "C418", src: "https://loopzlx.github.io/loopzlx-music/audio/alpha.m4a", duration: "10:03" },
                        { title: "Moog City", artist: "C418", src: "https://loopzlx.github.io/loopzlx-music/audio/moog-city.m4a", duration: "02:40" },
                    ]
                },
                {
                    name: "CELESTE OST",
                    tracks: [
                        { title: "Prologue", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/01-prologue.m4a", duration: "01:07" },
                        { title: "First Steps", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/02-first-steps.m4a", duration: "03:38" },
                        { title: "Resurrections", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/03-resurrections.m4a", duration: "09:38" },
                        { title: "Awake", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/04-awake.m4a", duration: "02:28" },
                        { title: "Postcard from Celeste Mountain", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/05-postcard-from-celeste-mountain.m4a", duration: "01:32" },
                        { title: "Checking In", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/06-checking-in.m4a", duration: "07:04" },
                        { title: "Spirit of Hospitality", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/07-spirit-of-hospitality.m4a", duration: "01:44" },
                        { title: "Scattered and Lost", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/08-scattered-and-lost.m4a", duration: "05:53" },
                        { title: "Golden", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/09-golden.m4a", duration: "08:28" },
                        { title: "Anxiety", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/10-anxiety.m4a", duration: "01:53" },
                        { title: "Quiet and Falling", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/11-quiet-and-falling.m4a", duration: "07:27" },
                        { title: "In the Mirror", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/12-in-the-mirror.m4a", duration: "09:37" },
                        { title: "Madeline and Theo", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/13-madeline-and-theo.m4a", duration: "03:08" },
                        { title: "Starjump", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/14-starjump.m4a", duration: "02:12" },
                        { title: "Reflection", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/15-reflection.m4a", duration: "05:54" },
                        { title: "Confronting Myself", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/16-confronting-myself.m4a", duration: "04:09" },
                        { title: "Little Goth", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/17-little-goth.m4a", duration: "02:58" },
                        { title: "Reach for the Summit", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/18-reach-for-the-summit.m4a", duration: "11:08" },
                        { title: "Exhale", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/19-exhale.m4a", duration: "02:20" },
                        { title: "Heart of the Mountain", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/20-heart-of-the-mountain.m4a", duration: "06:22" },
                        { title: "My Dearest Friends", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/21-my-dearest-friends.m4a", duration: "02:13" },
                    ]
                },
                {
                    name: "STRAWBERRY JAM",
                    tracks: [
                        { title: "Starfruit Supernova (Pillars of Creation Mix)", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/starfruit-supernova-pillars.m4a", duration: "14:23" },
                        { title: "Passionfruit Pantheon (Apotheosis Mix)", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/passionfruit-pantheon-apotheosis.m4a", duration: "13:29" },
                        { title: "Starfruit Supernova", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/starfruit-supernova.m4a", duration: "05:46" },
                        { title: "Passionfruit Pantheon", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/passionfruit-pantheon.m4a", duration: "03:30" },
                        { title: "A Walk Down Strawberry Lane", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/a-walk-down-strawberry-lane.m4a", duration: "03:11" },
                        { title: "Cabinet Madeline (Pumber Edition)", artist: "Thegur90", src: "https://loopzlx.github.io/loopzlx-music/audio/cabinet-madeline-pumber.m4a", duration: "06:20" },
                        { title: "Limitless", artist: "Original Kyle", src: "https://loopzlx.github.io/loopzlx-music/audio/limitless.m4a", duration: "03:38" },
                        { title: "Polarity of Chaos", artist: "Matt Sexton", src: "https://loopzlx.github.io/loopzlx-music/audio/polarity-of-chaos.m4a", duration: "05:18" },
                        { title: "Shatter the Pantheon!", artist: "Aidan (quadratic97)", src: "https://loopzlx.github.io/loopzlx-music/audio/shatter-the-pantheon.m4a", duration: "08:15" },
                        { title: "Shattersong", artist: "Aidan (quadratic97)", src: "https://loopzlx.github.io/loopzlx-music/audio/shattersong.m4a", duration: "06:11" },
                    ]
                }
            ]
        },
        {
            name: "PHONK & DARK",
            tracks: [
                        { title: "Eyes In This Feeling", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/eyes-in-this-feeling.m4a", duration: "03:24" },
                        { title: "In Your Heart", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/in-your-heart.m4a", duration: "02:50" },
                        { title: "Haunted Love", artist: "SØRIXEN", src: "https://loopzlx.github.io/loopzlx-music/audio/haunted-love.m4a", duration: "02:21" },
                        { title: "DNA.", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/dna.m4a", duration: "03:06" },
                        { title: "BrooklynBloodPop Beat!", artist: "Trispect", src: "https://loopzlx.github.io/loopzlx-music/audio/brooklynbloodpop-beat.m4a", duration: "01:48" },
                        { title: "Fallen Down (Øneheart Remix)", artist: "Øneheart、Toby Fox", src: "https://loopzlx.github.io/loopzlx-music/audio/fallen-down-oneheart-remix.m4a", duration: "02:04" },
                        { title: "Headlock (Slowed+Reverb)", artist: "Pasítea", src: "https://loopzlx.github.io/loopzlx-music/audio/headlock-slowed-reverb.m4a", duration: "03:33" },
                        { title: "Knights Corpse", artist: "Milord、juno", src: "https://loopzlx.github.io/loopzlx-music/audio/knights-corpse.m4a", duration: "03:08" },
                        { title: "Kwik Flip / YTPMV", artist: "pinkprada", src: "https://loopzlx.github.io/loopzlx-music/audio/kwik-flip-ytpmv.m4a", duration: "02:50" },
                        { title: "NEW START", artist: "OAO", src: "https://loopzlx.github.io/loopzlx-music/audio/new-start.m4a", duration: "02:12" },
                        { title: "nightexpress", artist: "Kim、Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/nightexpress.m4a", duration: "02:41" },
                        { title: "wy so seriouxx_", artist: "HeyAkimbo", src: "https://loopzlx.github.io/loopzlx-music/audio/wy-so-seriouxx.m4a", duration: "01:37" },
                        { title: "Next to You", artist: "Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/next-to-you.m4a", duration: "02:04" },
                        { title: "SMOKE IT OFF!", artist: "Lumi Athena、jnhygs", src: "https://loopzlx.github.io/loopzlx-music/audio/smoke-it-off.m4a", duration: "01:58" },
                        { title: "doodle (Slowed)", artist: "Zachz Winner", src: "https://loopzlx.github.io/loopzlx-music/audio/doodle-slowed.m4a", duration: "01:33" },
                        { title: "moths (slowed + reverb)", artist: "Navjaxx、Staarz", src: "https://loopzlx.github.io/loopzlx-music/audio/moths-slowed-reverb.m4a", duration: "03:32" },
                        { title: "Graveyard Phonk (Slowed + Reverb)", artist: "DelDen", src: "https://loopzlx.github.io/loopzlx-music/audio/graveyard-phonk-slowed-reverb.m4a", duration: "02:42" },
                        { title: "Last Lovely", artist: "NEIRONe、Za4ar", src: "https://loopzlx.github.io/loopzlx-music/audio/last-lovely.m4a", duration: "02:53" },
                        { title: "meaningful love", artist: "无人区、krs", src: "https://loopzlx.github.io/loopzlx-music/audio/meaningful-love.m4a", duration: "02:01" },
                        { title: "Night Drive", artist: "Wilee", src: "https://loopzlx.github.io/loopzlx-music/audio/night-drive.m4a", duration: "02:04" },
                        { title: "Rain (Slowed + Reverb)", artist: "Toxic Phonk", src: "https://loopzlx.github.io/loopzlx-music/audio/rain-slowed-reverb.m4a", duration: "02:46" },
                        { title: "SUICIDE YEAR", artist: "WEEDMANE、Suicideyear、James Prudhomme", src: "https://loopzlx.github.io/loopzlx-music/audio/suicide-year.m4a", duration: "01:31" },
                        { title: "Ur such a shame x_x", artist: "OffAFlat、dollreal", src: "https://loopzlx.github.io/loopzlx-music/audio/ur-such-a-shame.m4a", duration: "02:00" },
            ]
        },
        {
            name: "SYNTHWAVE",
            tracks: [
                        { title: "Locke", artist: "Pylot", src: "https://loopzlx.github.io/loopzlx-music/audio/locke.m4a", duration: "05:26" },
                        { title: "Moments in Time", artist: "Timecop1983", src: "https://loopzlx.github.io/loopzlx-music/audio/moments-in-time.m4a", duration: "04:18" },
                        { title: "New Retrowave", artist: "Gerard Requena", src: "https://loopzlx.github.io/loopzlx-music/audio/new-retrowave.m4a", duration: "05:15" },
                        { title: "Signals", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/signals.m4a", duration: "04:27" },
                        { title: "SimpsonWave1995", artist: "Tax Evader & Resonance Hub & FrankJavCee", src: "https://loopzlx.github.io/loopzlx-music/audio/simpsonwave1995.m4a", duration: "02:21" },
                        { title: "Synthwave Cassette (1985)", artist: "FrankJavCee", src: "https://loopzlx.github.io/loopzlx-music/audio/synthwave-cassette-1985.m4a", duration: "03:37" },
                        { title: "Teenage Dreams", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/teenage-dreams.m4a", duration: "05:43" },
                        { title: "Time to Pretend", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/time-to-pretend.m4a", duration: "05:15" },
            ]
        },
        {
            name: "TOUHOU",
            tracks: [
                        { title: "蓬莱伝説", artist: "ZUN", src: "https://loopzlx.github.io/loopzlx-music/audio/hourai-legend-zun.m4a", duration: "03:43" },
                        { title: "創造の地平線を見つめて（原曲：蓬莱伝説）", artist: "兎明", src: "https://loopzlx.github.io/loopzlx-music/audio/horizon-of-creation.m4a", duration: "04:56" },
                        { title: "ナイト・オブ・ナイツ", artist: "东方Project", src: "https://loopzlx.github.io/loopzlx-music/audio/night-of-nights.m4a", duration: "03:11" },
            ]
        }
    ];

    /* 一个 group 下的全部曲目（有 folders 就拼起来），播放索引按这个顺序展平 */
    function groupTracks(group) {
        if (!group.folders) return group.tracks || [];
        return group.folders.reduce((acc, f) => acc.concat(f.tracks || []), []);
    }
    let currentTrackIndex = 0;
    let allTracks = [];
    let logFunc = console.log;
    
    function formatTime(seconds) {
        if (!isFinite(seconds) || seconds < 0) return '00:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    /* "03:22" / "1:02:03" → 秒数；流媒体在手机上常拿不到 audio.duration，用曲目表里的时长兜底 */
    function parseClock(v) {
        var m = String(v == null ? '' : v).trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/);
        if (!m) return 0;
        return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
    }

    return {
        init: function (addLogFn) {
            if (addLogFn) logFunc = addLogFn;

            const playBtn = document.getElementById('play-btn');
            const playlistBtn = document.getElementById('playlist-btn');
            const playlistPanel = document.getElementById('playlist-panel');
            const closePlaylistBtn = document.getElementById('close-playlist');
            const playlistList = document.getElementById('playlist-list');
            const trackCount = document.getElementById('track-count');
            const trackNameLabel = document.getElementById('current-track-name');
            const audio = document.getElementById('bg-audio');
            const cont = document.getElementById('audio-container');
            
            const progressBg = document.getElementById('progress-bg');
            const progressFill = document.getElementById('progress-fill');
            const railFill = document.getElementById('lzx-rail-fill');
            /* home.html 会被塞进一个带 transform 的容器里，fixed 会变成相对容器定位；
               把这条通栏挪到 body 上才是真的贴屏幕底 */
            (function hoistRail() {
                const rail = document.getElementById('lzx-rail');
                if (rail && rail.parentNode !== document.body) document.body.appendChild(rail);
            })();
            const progressHandle = document.getElementById('progress-handle');
            const currentTimeEl = document.getElementById('current-time');
            const totalTimeEl = document.getElementById('total-time');
            const playIcon = document.getElementById('play-icon');
            const discCover = document.getElementById('disc-cover');
            const artistEl = document.getElementById('current-track-artist');
            const lyricsBtn = document.getElementById('lyrics-btn');
            const lrcFile = document.getElementById('lrc-file');
            
            if (!playBtn || !audio) return;

            allTracks = playlists.reduce((acc, g) => acc.concat(groupTracks(g)), []);
            if (allTracks.length === 0) return;

            /* 手机浏览器/流式 m4a 在播放前常把 duration 报成 NaN 或 Infinity，
               提前拿元数据并准备「曲目表时长」兜底，进度与时间条就不会一直停在 00:00 */
            try { audio.preload = 'metadata'; } catch (e) {}
            function trackDur() {
                var d = audio.duration;
                if (isFinite(d) && d > 0) return d;
                var tr = allTracks[currentTrackIndex] || {};
                return parseClock(tr.duration) || 0;
            }

            // 渲染歌单（group → 可选 folders → tracks）
            if (trackCount) trackCount.textContent = allTracks.length;
            if (playlistList) {
                var itemHtml = function (idx, track) {
                    return '<li class="playlist-item ' + (idx === 0 ? 'active' : '') + '" data-index="' + idx + '">' +
                        '<div><div style="font-size:12px;">' + track.title + '</div>' +
                        '<div style="font-size:9px; opacity:0.5; margin-top:2px;">' + track.artist + '</div></div>' +
                        '<span class="track-duration">' + (track.duration || '--:--') + '</span></li>';
                };

                var base = 0;
                playlistList.innerHTML = playlists.map(function (group, gi) {
                    var startIdx = base;
                    var total = groupTracks(group).length;
                    base += total;
                    var isFirst = gi === 0;
                    var inner = '';

                    if (group.folders) {
                        var fBase = startIdx;
                        inner = group.folders.map(function (folder, fi) {
                            var fStart = fBase;
                            fBase += folder.tracks.length;
                            var openF = isFirst && fi === 0;
                            var lis = folder.tracks.map(function (track, ti) {
                                return itemHtml(fStart + ti, track);
                            }).join('');
                            return '<div class="playlist-folder">' +
                                '<div class="playlist-folder-title ' + (openF ? 'open' : '') + '" data-folder="' + gi + '-' + fi + '">' +
                                  '<i class="fas fa-folder"></i><span>' + folder.name + '</span>' +
                                  '<span class="group-badge">' + folder.tracks.length + '</span>' +
                                  '<i class="fas fa-chevron-right chev"></i>' +
                                '</div>' +
                                '<ul class="playlist-tracks ' + (openF ? 'open' : '') + '">' + lis + '</ul>' +
                              '</div>';
                        }).join('');
                    } else {
                        /* 无文件夹的组：ul 常带 open，显隐完全由父级 .playlist-group-body 控制，
                           否则非首个组展开后 body 是 open 但 ul 还是 display:none → 一片空白 */
                        inner = '<ul class="playlist-tracks open">' +
                            group.tracks.map(function (track, ti) { return itemHtml(startIdx + ti, track); }).join('') +
                            '</ul>';
                    }

                    return '<div class="playlist-group">' +
                        '<div class="playlist-group-title ' + (isFirst ? 'open active-group' : '') + '" data-group="' + gi + '">' +
                          '<span>' + group.name + '</span>' +
                          '<span class="group-badge">' + total + '</span>' +
                          '<i class="fas fa-chevron-right"></i>' +
                        '</div>' +
                        '<div class="playlist-group-body ' + (isFirst ? 'open' : '') + '" id="group-tracks-' + gi + '">' + inner + '</div>' +
                      '</div>';
                }).join('');
            }

            /* ---- 歌单三档：全部 / 最近播放 / 收藏（存 src 而不是索引，歌单增删不会串曲） ---- */
            var RECENT_KEY = 'lzx.recent', FAV_KEY = 'lzx.fav';
            var lsArr = function (k) { try { var v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
            var saveArr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
            var recentList = lsArr(RECENT_KEY), favList = lsArr(FAV_KEY);
            var plTab = 'all';
            var playlistHTML = '', baseTracksHTML = '';
            var tabEls = document.querySelectorAll('#playlist-tabs .pl-tab');
            var idxBySrc = function (src) { for (var i = 0; i < allTracks.length; i++) if (allTracks[i].src === src) return i; return -1; };
            var favBtn = document.getElementById('fav-btn');

            /* ---- 本地播放次数：给唱片架里的「最近常听 TOP 5」用，只存在本机 ---- */
            var PLAYCOUNT_KEY = 'lzx.playcount';
            var playCounts = (function () {
                try { var o = JSON.parse(localStorage.getItem(PLAYCOUNT_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
            })();
            function savePlayCounts() { try { localStorage.setItem(PLAYCOUNT_KEY, JSON.stringify(playCounts)); } catch (e) {} }
            function escP(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
            var skipNextScroll = false;

            function topFive() {
                var order = {};
                recentList.forEach(function (src, i) { order[src] = i; });
                var seen = {}, out = [];
                for (var i = 0; i < allTracks.length; i++) {
                    var t = allTracks[i];
                    if (!playCounts[t.src] || seen[t.src]) continue;
                    seen[t.src] = 1;
                    out.push({ i: i, t: t, n: playCounts[t.src] | 0, ord: order[t.src] === undefined ? 999 : order[t.src] });
                }
                out.sort(function (a, b) { return (b.n - a.n) || (a.ord - b.ord) || (a.i - b.i); });
                return out.slice(0, 5);
            }
            function top5Html() {
                var zh = LZH();
                var top = topFive();
                if (!top.length) return '<li class="pl-top-empty">' + (zh ? '还没有播放记录 · 点一首开始' : 'No plays yet · start a track') + '</li>';
                return top.map(function (x, k) {
                    return '<li><button type="button" class="pl-top-item' + (x.i === currentTrackIndex ? ' is-cur' : '') + '" data-index="' + x.i + '">' +
                        '<b>' + ('0' + (k + 1)).slice(-2) + '</b>' +
                        '<span class="pl-top-t"><i>' + escP(x.t.title) + '</i><em>' + escP(x.t.artist || '—') + '</em></span>' +
                        '<span class="pl-top-n">×' + x.n + '</span>' +
                        '<span class="pl-top-d">' + escP(x.t.duration || '--:--') + '</span>' +
                    '</button></li>';
                }).join('');
            }
            function renderTop5() {
                var el = document.getElementById('pl-top5-list');
                if (el) el.innerHTML = top5Html();
            }
            function shelfHtml() {
                var zh = LZH();
                var covers = playlists.map(function (g, gi) {
                    var total = groupTracks(g).length;
                    return '<button type="button" class="pl-cover" data-group="' + gi + '" aria-label="' + escP(g.name) + '">' +
                        '<span class="pl-cover-art art-' + (gi % 5) + '">' +
                          '<em class="pl-cover-cnt">' + total + '</em>' +
                          '<b>' + ('0' + (gi + 1)).slice(-2) + '</b>' +
                          '<i></i>' +
                        '</span>' +
                        '<span class="pl-cover-name">' + escP(g.name) + '</span>' +
                    '</button>';
                }).join('');
                return '<section class="pl-shelf-sec" aria-label="' + (zh ? '歌单' : 'Playlists') + '">' +
                    '<div class="pl-sec-head"><span>' + (zh ? '唱片架' : 'RECORD SHELF') + '</span><em>' + playlists.length + ' ' + (zh ? '张' : 'LISTS') + '</em></div>' +
                    '<div class="pl-shelf">' + covers + '</div>' +
                  '</section>' +
                  '<section class="pl-recent-top" aria-label="' + (zh ? '最近常听' : 'Most played') + '">' +
                    '<div class="pl-sec-head"><span>' + (zh ? '最近常听 · TOP 5' : 'MOST PLAYED · TOP 5') + '</span><em>' + (zh ? '仅存本机' : 'LOCAL ONLY') + '</em></div>' +
                    '<ol id="pl-top5-list" class="pl-top5">' + top5Html() + '</ol>' +
                  '</section>' +
                  '<div class="pl-shelf-sep"><span>' + (zh ? '全部曲目' : 'ALL TRACKS') + '</span><i></i></div>';
            }

            function paintActive() {
                if (!playlistList) return;
                playlistList.querySelectorAll('.playlist-item').forEach(function (el) {
                    var i = parseInt(el.dataset.index, 10);
                    el.classList.toggle('active', i === currentTrackIndex);
                    el.classList.toggle('dead', deadTracks.has(i));
                });
                playlistList.querySelectorAll('.pl-top-item').forEach(function (el) {
                    el.classList.toggle('is-cur', parseInt(el.dataset.index, 10) === currentTrackIndex);
                });
            }
            function updateFavBtn() {
                if (!favBtn) return;
                var t = allTracks[currentTrackIndex];
                var on = !!t && favList.indexOf(t.src) >= 0;
                favBtn.classList.toggle('on', on);
                favBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
            }
            function updateCounts() {
                var nAll = document.getElementById('pt-n-all'), nR = document.getElementById('pt-n-recent'), nF = document.getElementById('pt-n-fav');
                if (nAll) nAll.textContent = playlists.length;
                if (nR) nR.textContent = recentList.length;
                if (nF) nF.textContent = favList.length;
            }
            function paintTabs() {
                var zh = document.documentElement.lang === 'zh-CN';
                updateCounts();
                tabEls.forEach(function (b) {
                    var on = b.dataset.tab === plTab;
                    b.classList.toggle('on', on);
                    b.setAttribute('aria-selected', on ? 'true' : 'false');
                });
                if (playlistPanel) playlistPanel.classList.toggle('is-lyrics', plTab === 'lyrics');
                if (lyricsBtn) { lyricsBtn.classList.toggle('on', plTab === 'lyrics'); lyricsBtn.setAttribute('aria-pressed', plTab === 'lyrics' ? 'true' : 'false'); }
                if (!playlistList) return;
                if (plTab === 'lyrics') { renderLyrics(); return; }
                if (plTab === 'all') {
                    if (shelfLang !== LZH()) { shelfLang = LZH(); playlistHTML = shelfHtml() + baseTracksHTML; }
                    playlistList.innerHTML = playlistHTML;
                    renderTop5();
                    paintActive();
                    playlistList.scrollTop = 0;
                } else {
                    var srcs = plTab === 'recent' ? recentList : favList;
                    var rows = srcs.map(function (src) {
                        var i = idxBySrc(src);
                        if (i < 0) return '';
                        var t = allTracks[i];
                        return '<li class="playlist-item' + (i === currentTrackIndex ? ' active' : '') + '" data-index="' + i + '">' +
                            '<div><div style="font-size:12px">' + t.title + '</div>' +
                            '<div style="font-size:9px;opacity:.5;margin-top:2px">' + t.artist + '</div></div>' +
                            '<span class="track-duration">' + (t.duration || '--:--') + '</span>' +
                            (plTab === 'fav' ? '<button class="pl-unfav" data-src="' + encodeURIComponent(src) + '" aria-label="' +
                                (zh ? '取消收藏' : 'Unfavorite') + '"><i class="fas fa-heart"></i></button>' : '') +
                            '</li>';
                    }).join('');
                    playlistList.innerHTML = rows || '<div class="pl-empty">' +
                        (zh ? '这里还空着 · 播放几首再来看看' : 'Nothing here yet · play a few tracks') + '</div>';
                    paintActive();
                }
                var box = document.getElementById('pl-search');
                if (box && box.value.trim()) box.dispatchEvent(new Event('input'));
            }
            if (playlistList) { baseTracksHTML = playlistList.innerHTML; playlistHTML = shelfHtml() + baseTracksHTML; playlistList.innerHTML = playlistHTML; }
            var shelfLang = LZH();

            /* ---- v7.95 歌词：同名 .lrc 自动读取 + 本地 .lrc 导入，按播放进度高亮滚动 ---- */
            function groupIndexAt(index) {
                var base = 0;
                for (var gi = 0; gi < playlists.length; gi++) {
                    var total = groupTracks(playlists[gi]).length;
                    if (index < base + total) return gi;
                    base += total;
                }
                return 0;
            }
            function parseLrc(text) {
                var lines = [], off = 0;
                var raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n');
                var timeRe = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
                for (var i = 0; i < raw.length; i++) {
                    var line = raw[i], m = /^\s*\[offset:\s*([+-]?\d+)\]\s*$/i.exec(line);
                    if (m) { off = (+m[1]) / 1000; continue; }
                    var times = [], mm;
                    timeRe.lastIndex = 0;
                    while ((mm = timeRe.exec(line))) {
                        var frac = mm[3] ? parseFloat('0.' + mm[3]) : 0;
                        times.push((+mm[1]) * 60 + (+mm[2]) + frac);
                    }
                    if (!times.length) continue;
                    var txt = line.replace(timeRe, '').trim();
                    for (var k = 0; k < times.length; k++) lines.push({ t: Math.max(0, times[k] + off), text: txt });
                }
                lines.sort(function (a, b) { return a.t - b.t; });
                return lines;
            }
            var lyrCache = {}, lyrMsg = '', lyrMode = false, centerEl = null;
            function escLrc(v) { return escP(v); }
            function isInstrEntry(entry) {
                if (!entry) return false;
                if (entry.status === 'none') return true;
                if (entry.status !== 'ok' || !entry.lines || !entry.lines.length) return false;
                var texts = entry.lines.map(function (l) { return String(l.text || '').trim(); }).filter(Boolean);
                if (!texts.length) return true;
                if (entry.lines.every(function (l) { return !l.text || /^[♪\s·.]+$/.test(l.text); })) return true;
                return texts.length <= 2 && /^(纯音乐|純音樂|instrumental|music)/i.test(texts.join(' '));
            }
            function ensureLyrics(track, force) {
                if (!track || !track.src) return Promise.resolve({ status: 'none', lines: [] });
                if (!force && lyrCache[track.src]) return Promise.resolve(lyrCache[track.src]);
                var saved = '';
                try { saved = localStorage.getItem('lzx.lrc.' + track.src) || ''; } catch (e) {}
                if (!force && saved) {
                    var sl = parseLrc(saved);
                    if (sl.length) { lyrCache[track.src] = { status: 'ok', lines: sl, source: 'local' }; return Promise.resolve(lyrCache[track.src]); }
                }
                var entry = { status: 'loading', lines: [], source: '' };
                lyrCache[track.src] = entry;
                var url = String(track.src).replace(/\.m4a(\?.*)?$/i, '.lrc$1');
                var urls = [url];
                if (/^https:\/\/loopzlx\.github\.io\/loopzlx-music\//.test(url)) {
                    urls.push(url.replace('https://loopzlx.github.io/loopzlx-music/', 'https://raw.githubusercontent.com/loopzlx/loopzlx-music/main/'));
                }
                function fetchLyrics(u, i) {
                    var ctl = null, timer = 0, opt = { cache: 'no-cache' };
                    try { if (window.AbortController) { ctl = new AbortController(); opt.signal = ctl.signal; timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 10000); } } catch (e) { ctl = null; }
                    return fetch(u, opt).then(function (r) {
                        clearTimeout(timer);
                        if (!r.ok) throw new Error('no lrc');
                        return r.text();
                    }).catch(function (err) {
                        clearTimeout(timer);
                        if (i + 1 < urls.length) return fetchLyrics(urls[i + 1], i + 1);
                        if (err && err.name === 'AbortError') { var te = new Error('lyrics timeout'); te.name = 'TimeoutError'; throw te; }
                        throw err;
                    });
                }
                return fetchLyrics(urls[0], 0).then(function (txt) {
                    var l = parseLrc(txt);
                    if (!l.length) throw new Error('empty lrc');
                    entry.status = 'ok'; entry.lines = l; entry.source = 'auto';
                    return entry;
                }).catch(function (err) {
                    if (saved) { var rest = parseLrc(saved); if (rest.length) { entry.status = 'ok'; entry.lines = rest; entry.source = 'local'; return entry; } }
                    entry.lines = []; entry.source = '';
                    entry.status = (err && err.name === 'TimeoutError') ? 'error' : 'none';
                    return entry;
                });
            }
            function renderLyrics() {
                if (!playlistList) return;
                var track = allTracks[currentTrackIndex] || {};
                var zh = LZH();
                if (!track.src) { playlistList.innerHTML = ''; return; }
                var entry = lyrCache[track.src];
                if (!entry) {
                    ensureLyrics(track).then(function () { if (plTab === 'lyrics') renderLyrics(); });
                    entry = lyrCache[track.src] || { status: 'loading', lines: [], source: '' };
                }
                var body = '';
                if (entry.status === 'loading') {
                    body = '<div class="lyr-state"><i></i><span>' + (zh ? '正在寻找歌词…' : 'Looking for lyrics…') + '</span></div>';
                } else if (entry.status === 'error') {
                    body = '<div class="lyr-empty is-error"><b>' + (zh ? '歌词加载失败' : 'LYRICS UNAVAILABLE') + '</b>' +
                        '<span>' + (zh ? '网络有点慢，稍后再试，或手动载入本地 .lrc。' : 'The network is slow. Check again, or load a local .lrc.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button></div></div>';
                } else if (isInstrEntry(entry)) {
                    body = '<div class="lyr-empty is-instr"><b class="lyr-instr-title">' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b>' +
                        '<span>' + (zh ? '这首曲目没有歌词，请欣赏。' : 'No lyrics for this track — just music.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button></div>' +
                        '<em>' + (zh ? '如果这首歌其实有词，也可以手动选择文件，仅保存在这台设备' : 'If it does have lyrics, load a local .lrc — stored on this device only') + '</em></div>';
                } else if (entry.status === 'ok') {
                    var rows = entry.lines.map(function (l, i) {
                        return '<button type="button" class="lyr-line" data-t="' + l.t.toFixed(2) + '" data-i="' + i + '">' +
                            (l.text ? escLrc(l.text) : '<span class="lyr-instr" aria-label="间奏">♪</span>') + '</button>';
                    }).join('');
                    body = '<div class="lyr-lines" id="lyr-lines">' + rows + '</div>';
                } else {
                    body = '<div class="lyr-empty"><b>' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b>' +
                        '<span>' + (zh ? '这首曲目没有歌词，请欣赏。' : 'No lyrics for this track — just music.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button></div>' +
                        '<em>' + (zh ? '如果这首歌其实有词，也可以手动选择文件，仅保存在这台设备' : 'If it does have lyrics, load a local .lrc — stored on this device only') + '</em></div>';
                }
                var badge = entry.source === 'local' ? (zh ? '本地 LRC' : 'LOCAL LRC') : (entry.source === 'auto' ? 'LRC' : '');
                playlistList.innerHTML = '<div class="lyr-view">' +
                    '<div class="lyr-head"><div class="lyr-title"><b>' + escLrc(track.title || '') + '</b><em>' + escLrc(track.artist || '—') + '</em></div>' +
                    (badge ? '<span class="lyr-badge">' + escLrc(badge) + '</span>' : '') + '</div>' +
                    body +
                    (entry.status === 'ok' ? '<div class="lyr-foot"><button type="button" class="lyr-link" id="lyr-upload">' + (zh ? '换一份 .lrc' : 'Replace .lrc') + '</button><button type="button" class="lyr-link" id="lyr-reload">' + (zh ? '重新读取' : 'Reload') + '</button></div>' : '') +
                    '</div>' + (lyrMsg ? '<em class="lyr-msg">' + escLrc(lyrMsg) + '</em>' : '');
                playlistList.scrollTop = 0;
                if (entry.status === 'ok') syncLyrics(audio.currentTime || 0, true);
                syncCenterLyrics(audio.currentTime || 0);
            }
            function syncLyrics(t, force) {
                var wrap = document.getElementById('lyr-lines');
                if (!wrap) return;
                var entry = lyrCache[(allTracks[currentTrackIndex] || {}).src];
                if (!entry || entry.status !== 'ok' || !entry.lines.length) return;
                var idx = -1;
                for (var i = 0; i < entry.lines.length; i++) {
                    if (entry.lines[i].t <= t + 0.18) idx = i; else break;
                }
                if (wrap._idx === idx && !force) return;
                wrap._idx = idx;
                var els = wrap.querySelectorAll('.lyr-line');
                for (var k = 0; k < els.length; k++) {
                    els[k].classList.toggle('is-on', k === idx);
                    els[k].classList.toggle('is-passed', k < idx);
                }
                if (idx >= 0 && els[idx] && playlistList) {
                    var r = els[idx].getBoundingClientRect(), pr = playlistList.getBoundingClientRect();
                    if (force || r.top < pr.top + 50 || r.bottom > pr.bottom - 36) {
                        var top = r.top - pr.top + playlistList.scrollTop;
                        playlistList.scrollTo({ top: Math.max(0, top - playlistList.clientHeight * 0.38), behavior: force ? 'auto' : 'smooth' });
                    }
                }
            }
            /* ---- v7.96 中部歌词层：关闭歌单/歌词面板后，歌词直接浮在屏幕中央 ---- */
            function ensureCenterEl() {
                if (centerEl) return centerEl;
                centerEl = document.getElementById('lzx-lyr-center');
                if (centerEl) return centerEl;
                centerEl = document.createElement('div');
                centerEl.id = 'lzx-lyr-center';
                centerEl.className = 'lzx-lyr-center';
                centerEl.setAttribute('aria-hidden', 'true');
                centerEl.innerHTML = '<div class="lzx-lc-box">' +
                    '<div class="lzx-lc-kicker"><i class="lzx-lc-mark" aria-hidden="true"></i><span id="lzx-lc-state">LYRICS</span><em id="lzx-lc-title"></em></div>' +
                    '<div class="lzx-lc-prev" id="lzx-lc-prev" aria-hidden="true"></div>' +
                    '<div class="lzx-lc-main" id="lzx-lc-main"></div>' +
                    '<div class="lzx-lc-next" id="lzx-lc-next" aria-hidden="true"></div>' +
                    '</div>';
                document.body.appendChild(centerEl);
                return centerEl;
            }
            function syncCenterLyrics(t) {
                var el = ensureCenterEl();
                if (!el) return;
                var open = !!(playlistPanel && playlistPanel.classList.contains('show'));
                var show = !!lyrMode && !open;
                el.classList.toggle('show', show);
                el.setAttribute('aria-hidden', show ? 'false' : 'true');
                if (lyricsBtn) {
                    var on = !!lyrMode || (open && plTab === 'lyrics');
                    lyricsBtn.classList.toggle('on', on);
                    lyricsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
                }
                if (!show) { centerEl._src = ''; return; }
                t = (typeof t === 'number' && isFinite(t)) ? t : ((audio && audio.currentTime) || 0);
                var track = allTracks[currentTrackIndex] || {};
                var zh = LZH();
                var entry = lyrCache[track.src];
                if (!entry) {
                    ensureLyrics(track).then(function () { if (lyrMode) syncCenterLyrics(audio.currentTime || 0); });
                    entry = lyrCache[track.src] || { status: 'loading', lines: [], source: '' };
                }
                var st = el.querySelector('#lzx-lc-state'), title = el.querySelector('#lzx-lc-title');
                var prev = el.querySelector('#lzx-lc-prev'), main = el.querySelector('#lzx-lc-main'), next = el.querySelector('#lzx-lc-next');
                if (!st || !main) return;
                if (title) title.textContent = (track.title || '') + (track.artist ? ' · ' + track.artist : '');
                var kind = entry.status === 'loading' ? 'loading' : (entry.status === 'error' ? 'error' : (isInstrEntry(entry) ? 'instr' : 'ok'));
                el.setAttribute('data-state', kind);
                st.textContent = zh ? '歌词' : 'LYRICS';
                if (kind === 'loading') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-state';
                    main.textContent = zh ? '正在寻找歌词…' : 'Looking for lyrics…';
                    centerEl._src = track.src + '|loading'; return;
                }
                if (kind === 'error') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-state';
                    main.textContent = zh ? '歌词暂时不可用' : 'Lyrics unavailable';
                    centerEl._src = track.src + '|error|' + (zh ? 'zh' : 'en'); return;
                }
                if (kind === 'instr') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-instr';
                    main.innerHTML = '<b>' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b><span>' + (zh ? '请欣赏' : 'No lyrics — just music') + '</span>';
                    centerEl._src = track.src + '|instr|' + (zh ? 'zh' : 'en'); return;
                }
                var lines = entry.lines || [], idx = -1;
                for (var i = 0; i < lines.length; i++) { if (lines[i].t <= t + 0.18) idx = i; else break; }
                var sig = track.src + '|' + idx + '|' + (zh ? 'zh' : 'en');
                if (centerEl._src === sig) return;
                centerEl._src = sig;
                var cur = idx >= 0 ? lines[idx] : null;
                var nxt = lines[Math.max(0, idx + 1)];
                prev.textContent = idx > 0 ? (lines[idx - 1].text || '♪') : '';
                var curNode = main.querySelector('.lzx-lc-cur');
                var oldText = curNode ? curNode.textContent : '';
                var nextText = cur ? (cur.text || '♪') : (lines[0] ? (lines[0].text || '♪') : '');
                main.className = 'lzx-lc-main is-line';
                main.innerHTML = '';
                /* 旧行向上淡出，新行从下方轻轻淡入，形成交叉过渡 */
                if (oldText && oldText !== nextText) {
                    var ghost = document.createElement('span');
                    ghost.className = 'lzx-lc-ghost';
                    ghost.setAttribute('aria-hidden', 'true');
                    ghost.textContent = oldText;
                    main.appendChild(ghost);
                    setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 380);
                }
                var curSpan = document.createElement('span');
                curSpan.className = 'lzx-lc-cur';
                curSpan.textContent = nextText;
                main.appendChild(curSpan);
                next.textContent = idx >= 0 ? (nxt ? (nxt.text || '♪') : '') : (lines[1] ? (lines[1].text || '♪') : '');
            }
            function refreshCenterLyrics(forceFetch) {
                var track = allTracks[currentTrackIndex];
                if (forceFetch && track) ensureLyrics(track, true).then(function () { syncCenterLyrics(audio.currentTime || 0); });
                syncCenterLyrics(audio.currentTime || 0);
            }
            if (lrcFile) lrcFile.addEventListener('change', function () {
                var f = lrcFile.files && lrcFile.files[0];
                if (!f) return;
                var tr = allTracks[currentTrackIndex];
                var rd = new FileReader();
                rd.onload = function () {
                    var txt = String(rd.result || ''), lines = parseLrc(txt);
                    if (!tr) return;
                    if (!lines.length) {
                        lyrMsg = LZH() ? '这个文件里没有带 [mm:ss] 时间轴的歌词行' : 'No [mm:ss] timed lyric lines found in this file';
                        renderLyrics();
                    } else {
                        lyrMsg = '';
                        try { localStorage.setItem('lzx.lrc.' + tr.src, txt); } catch (e) {}
                        lyrCache[tr.src] = { status: 'ok', lines: lines, source: 'local' };
                        lyrMode = true;
                        renderLyrics();
                        syncCenterLyrics(audio.currentTime || 0);
                    }
                    lrcFile.value = '';
                };
                rd.readAsText(f, 'utf-8');
            });

            if (tabEls.length) {
                tabEls.forEach(function (b) { b.addEventListener('click', function () { plTab = b.dataset.tab; lyrMode = plTab === 'lyrics'; paintTabs(); syncCenterLyrics(audio.currentTime || 0); }); });
            }
            if (favBtn) {
                favBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    var t = allTracks[currentTrackIndex];
                    if (!t) return;
                    var at = favList.indexOf(t.src);
                    if (at >= 0) favList.splice(at, 1); else favList.unshift(t.src);
                    saveArr(FAV_KEY, favList);
                    updateFavBtn();
                    if (plTab === 'all') updateCounts(); else paintTabs();
                });
            }
            /* 收藏列表里那颗 ♥ 取消收藏，不触发播放 */
            if (playlistList) {
                playlistList.addEventListener('click', function (e) {
                    var lyr = e.target.closest('.lyr-line');
                    if (lyr) {
                        var lt = parseFloat(lyr.dataset.t);
                        if (isFinite(lt)) { try { audio.currentTime = lt; } catch (err) {} syncLyrics(lt, true); }
                        return;
                    }
                    if (e.target.closest('#lyr-upload')) { if (lrcFile) { lrcFile.value = ''; lrcFile.click(); } return; }
                    if (e.target.closest('#lyr-retry') || e.target.closest('#lyr-reload')) {
                        var trl = allTracks[currentTrackIndex];
                        if (trl) { lyrMsg = ''; ensureLyrics(trl, true).then(function () { if (plTab === 'lyrics') renderLyrics(); syncCenterLyrics(audio.currentTime || 0); }); renderLyrics(); }
                        return;
                    }
                    var un = e.target.closest('.pl-unfav');
                    if (!un) return;
                    e.stopPropagation();
                    var src = decodeURIComponent(un.dataset.src || '');
                    var at = favList.indexOf(src);
                    if (at >= 0) { favList.splice(at, 1); saveArr(FAV_KEY, favList); }
                    updateFavBtn();
                    paintTabs();
                });
            }
            updateCounts();
            updateFavBtn();
            if (lyricsBtn) lyricsBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                var open = playlistPanel && playlistPanel.classList.contains('show');
                if (open) {
                    if (plTab === 'lyrics') { playlistPanel.classList.remove('show'); lyrMode = true; syncCenterLyrics(audio.currentTime || 0); }
                    else { plTab = 'lyrics'; lyrMode = true; paintTabs(); syncCenterLyrics(audio.currentTime || 0); }
                    return;
                }
                if (lyrMode) { lyrMode = false; syncCenterLyrics(); return; }
                lyrMode = true;
                refreshCenterLyrics(true);
            });
            window.addEventListener('lzx-language-change', function () {
                if (lyricsBtn) lyricsBtn.title = LZH() ? '歌词' : 'Lyrics';
                if (plTab === 'lyrics' && playlistPanel && playlistPanel.classList.contains('show')) renderLyrics();
                syncCenterLyrics(audio.currentTime || 0);
            });

            // 折叠交互：一级 group 手风琴，二级 folder 同组内手风琴
            function paintFolder(el, on) {
                var ic = el.querySelector('i.fa-folder, i.fa-folder-open');
                if (ic) ic.className = 'fas ' + (on ? 'fa-folder-open' : 'fa-folder');
            }
            if (playlistList) {
                playlistList.addEventListener('click', function (e) {
                    var cover = e.target.closest('.pl-cover');
                    if (cover) {
                        var gi = cover.dataset.group;
                        var box = document.getElementById('pl-search');
                        if (box && box.value.trim()) { box.value = ''; box.dispatchEvent(new Event('input')); }
                        var gTitle = playlistList.querySelector('.playlist-group-title[data-group="' + gi + '"]');
                        if (gTitle) {
                            if (!gTitle.classList.contains('open')) gTitle.click();
                            var top = gTitle.getBoundingClientRect().top - playlistList.getBoundingClientRect().top + playlistList.scrollTop - 8;
                            playlistList.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                        }
                        return;
                    }
                    var topBtn = e.target.closest('.pl-top-item');
                    if (topBtn) {
                        var ti = parseInt(topBtn.dataset.index, 10);
                        if (ti >= 0) { skipNextScroll = true; loadTrack(ti, true); }
                        return;
                    }
                    var folderTitle = e.target.closest('.playlist-folder-title');
                    if (folderTitle) {
                        var willOpen = !folderTitle.classList.contains('open');
                        var body = folderTitle.closest('.playlist-group-body');
                        if (body) {
                            body.querySelectorAll('.playlist-folder-title').forEach(function (t) {
                                t.classList.remove('open');
                                paintFolder(t, false);
                            });
                            body.querySelectorAll('.playlist-tracks').forEach(function (t) { t.classList.remove('open'); });
                        }
                        if (willOpen) {
                            folderTitle.classList.add('open');
                            paintFolder(folderTitle, true);
                            var ul = folderTitle.nextElementSibling;
                            if (ul) ul.classList.add('open');
                        }
                        return;
                    }

                    var groupTitle = e.target.closest('.playlist-group-title');
                    if (groupTitle) {
                        var gIndex = groupTitle.dataset.group;
                        var willOpenG = !groupTitle.classList.contains('open');
                        document.querySelectorAll('.playlist-group-title').forEach(function (t) { t.classList.remove('open'); });
                        document.querySelectorAll('.playlist-group-body').forEach(function (t) { t.classList.remove('open'); });
                        document.querySelectorAll('.playlist-folder-title').forEach(function (t) {
                            t.classList.remove('open');
                            paintFolder(t, false);
                        });
                        if (willOpenG) {
                            groupTitle.classList.add('open');
                            var gBody = document.getElementById('group-tracks-' + gIndex);
                            if (gBody) {
                                gBody.classList.add('open');
                                gBody.querySelectorAll('ul.playlist-tracks').forEach(function (u) { u.classList.add('open'); });
                                /* 组里有文件夹时，展开组顺手打开第一个文件夹 */
                                var firstFolder = gBody.querySelector('.playlist-folder-title');
                                if (firstFolder) {
                                    firstFolder.classList.add('open');
                                    paintFolder(firstFolder, true);
                                    if (firstFolder.nextElementSibling) firstFolder.nextElementSibling.classList.add('open');
                                }
                            }
                        }
                    }
                });
            }

            /* 音源失效处理：解析直链失败 → 试 alt 备用直链 → 仍失败则标记「失效」并（在用户想播放时）自动顺延到下一首可用曲目；
               整张歌单连续失败一圈就停下，避免空转。attempt 编号用来忽略同一次失败触发的重复回调（error 事件 + play() reject）。 */
            let shuffleOn = false;
            let repeatMode = 0; // 0 off / 1 all / 2 one
            let altTried = -1;

            /* GitHub 加速：直连 loopzlx.github.io 在国内常被掐到几十 KB/s，改走 gh-proxy.com 的 Cloudflare 节点。
               代理挂了 / 8 秒内没缓冲起来，就整场会话退回直连，不再反复尝试。 */
            const MUSIC_PROXY = 'https://gh-proxy.com/https://raw.githubusercontent.com/loopzlx/loopzlx-music/main/audio/';
            const proxySrc = (u) => (typeof u === 'string' && u.indexOf('/loopzlx-music/audio/') !== -1)
                ? MUSIC_PROXY + u.split('/loopzlx-music/audio/')[1] : null;
            let proxyAlive = true;
            let usingProxy = false;
            let proxyTimer = 0;
            const proxyTried = new Set();
            const dropProxy = (why) => {
                if (!proxyAlive) return;
                proxyAlive = false;
                usingProxy = false;
                clearTimeout(proxyTimer);
                logFunc('Audio: ' + why + ' — falling back to direct source');
            };
            let attempt = 0;
            let wantPlay = false;      // 用户当前是否希望在播放（点了播放 / 选了曲目 / 自动连播）
            let failStreak = 0;        // 连续失败的曲目数
            const deadTracks = new Set();
            const setDead = (i, on) => {
                if (on) deadTracks.add(i); else deadTracks.delete(i);
                document.querySelectorAll('.playlist-item').forEach((el) => {
                    if (parseInt(el.dataset.index, 10) === i) el.classList.toggle('dead', on);
                });
            };
            const nextAlive = () => {
                if (shuffleOn && allTracks.length > 1) {
                    for (let k = 0; k < 12; k++) { const r = Math.floor(Math.random() * allTracks.length); if (r !== currentTrackIndex && !deadTracks.has(r)) return r; }
                }
                for (let k = 1; k <= allTracks.length; k++) {
                    const i = (currentTrackIndex + k) % allTracks.length;
                    if (i !== currentTrackIndex && !deadTracks.has(i)) return i;
                }
                return -1;
            };
            const markOffline = (at) => {
                if (at !== undefined && at !== attempt) return;     // 过期的失败回调
                const t = allTracks[currentTrackIndex];
                if (t && !proxyTried.has(currentTrackIndex)) {      // 直连失败 → 用代理救一次
                    const p = proxyAlive ? proxySrc(t.src) : null;
                    if (p) {
                        proxyTried.add(currentTrackIndex);
                        usingProxy = true;
                        attempt++;
                        logFunc('Audio: direct failed, retrying via proxy');
                        audio.src = p;
                        const atp = attempt;
                        if (wantPlay) audio.play().catch((e) => onPlayFail(e, atp));
                        return;
                    }
                }
                if (usingProxy) {                                     // 代理也失败 → 回到直连，交给后续逻辑判死
                    usingProxy = false;
                }
                if (t && t.alt && altTried !== currentTrackIndex) {
                    altTried = currentTrackIndex;
                    attempt++;
                    logFunc('Audio: parser failed, falling back to direct link');
                    audio.src = t.alt;
                    const at2 = attempt;
                    audio.play().catch((e) => onPlayFail(e, at2));
                    return;
                }
                attempt++;                                           // 本曲已定性为失效，后续重复回调一律忽略
                setDead(currentTrackIndex, true);
                failStreak++;
                if (cont) { cont.classList.add('no-signal'); cont.classList.remove('playing'); }
                if (playIcon) playIcon.className = 'fas fa-exclamation-triangle';
                const next = (wantPlay && failStreak < allTracks.length) ? nextAlive() : -1;
                if (next >= 0) {
                    logFunc('Warning: track unavailable — skipping to next');
                    if (trackNameLabel) trackNameLabel.textContent = 'SKIP › ' + allTracks[next].title;
                    setTimeout(() => { if (wantPlay) loadTrack(next, true); }, 700);
                } else {
                    wantPlay = false;
                    logFunc('Warning: Audio source offline — playback stopped');
                    if (trackNameLabel) trackNameLabel.textContent = 'OFFLINE';
                }
            };

            /* play() 被拒的原因不同：AbortError = 被新的加载打断（忽略）；NotAllowedError = 浏览器拦了自动播放（不是曲目失效，回到暂停态等用户点播放）；其余才算音源失效 */
            const onPlayFail = (e, at) => {
                if (at !== undefined && at !== attempt) return;
                const n = e && e.name;
                if (n === 'AbortError') return;
                if (n === 'NotAllowedError') {
                    wantPlay = false;
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) { cont.classList.remove('playing'); cont.classList.remove('buffering'); }
                    logFunc('Playback: blocked by browser — press play');
                    return;
                }
                markOffline(at);
            };
            audio.addEventListener('error', () => markOffline());
            audio.addEventListener('waiting', () => { if (wantPlay && cont) cont.classList.add('buffering'); });
            audio.addEventListener('stalled', () => { if (wantPlay && cont) cont.classList.add('buffering'); });
            audio.addEventListener('canplay', () => { clearTimeout(proxyTimer); if (cont) cont.classList.remove('buffering'); });
            audio.addEventListener('playing', () => {
                failStreak = 0;
                if (cont) cont.classList.remove('buffering');
                if (deadTracks.has(currentTrackIndex)) setDead(currentTrackIndex, false);
            });

            // 切换歌曲
            /* 切歌不冷启动：给下一首的域名预连接，再空闲时拉一次 metadata */
            const preLinked = new Set();
            let warmAudio = null;
            function preconnectTo(url) {
                try {
                    const origin = new URL(url, location.href).origin;
                    if (!/^https?:/.test(origin) || preLinked.has(origin)) return;
                    preLinked.add(origin);
                    const l = document.createElement('link');
                    l.rel = 'preconnect'; l.href = origin; l.crossOrigin = 'anonymous';
                    document.head.appendChild(l);
                } catch (e) {}
            }
            function warmNext() {
                if (!allTracks.length) return;
                const nx = allTracks[(currentTrackIndex + 1) % allTracks.length];
                if (!nx || !nx.src || nx.src === audio.src) return;
                preconnectTo(nx.src);
                const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
                idle(() => {
                    try {
                        if (!warmAudio) { warmAudio = new Audio(); warmAudio.preload = 'metadata'; warmAudio.muted = true; }
                        warmAudio.src = nx.src;
                    } catch (e) {}
                }, { timeout: 3000 });
            }

            function loadTrack(index, autoPlay = true, fromBack) {
                if (index < 0 || index >= allTracks.length) return;
                if (!fromBack && index !== currentTrackIndex) { history.push(currentTrackIndex); if (history.length > 50) history.shift(); }
                currentTrackIndex = index;
                savePrefs();
                updateMediaSession();
                altTried = -1;
                attempt++;
                if (autoPlay) wantPlay = true;
                const track = allTracks[index];
                /* 最近播放：真的开始播才记，src 去重后置顶，最多 12 首 */
                if (autoPlay) {
                    recentList = [track.src].concat(recentList.filter(function (x) { return x !== track.src; })).slice(0, 12);
                    saveArr(RECENT_KEY, recentList);
                    playCounts[track.src] = (playCounts[track.src] || 0) + 1;
                    savePlayCounts();
                    renderTop5();
                }
                if (plTab !== 'all') paintTabs();
                paintActive();
                updateFavBtn();
                
                // 清除错误状态
                if (cont) { cont.classList.remove('no-signal'); cont.classList.toggle('buffering', !!autoPlay); }
                if (playIcon) playIcon.className = 'fas fa-play';
                
                clearTimeout(proxyTimer);
                usingProxy = false;
                audio.src = track.src;
                warmNext();
                if (trackNameLabel) trackNameLabel.textContent = track.title; 
                if (artistEl) artistEl.textContent = track.artist || '';
                if (discCover) discCover.className = 'disc-anim art-' + (groupIndexAt(index) % 5);
                lyrMsg = '';
                if (plTab === 'lyrics') { renderLyrics(); if (playlistList) playlistList.scrollTop = 0; }
                centerEl && (centerEl._src = '');
                if (lyrMode) { ensureLyrics(track).then(function () { if (lyrMode) syncCenterLyrics(0); }); }
                syncCenterLyrics(0);
                
                if(progressFill) progressFill.style.width = '0%';
                if(railFill) railFill.style.width = '0%';
                if(progressHandle) progressHandle.style.left = '0%';
                if(currentTimeEl) currentTimeEl.textContent = '00:00';
                if(totalTimeEl) totalTimeEl.textContent = track.duration || '--:--';
                
                document.querySelectorAll('.playlist-item').forEach((el) => {
                    if(parseInt(el.dataset.index) === index) {
                        el.classList.add('active');
                        setTimeout(() => {
                            if (!playlistList) return;
                            if (skipNextScroll || !autoPlay) { skipNextScroll = false; return; }
                            const top = el.offsetTop - playlistList.clientHeight * 0.25;
                            playlistList.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
                        }, 100);
                    } else {
                        el.classList.remove('active');
                    }
                });

                if (autoPlay) {
                    const at = attempt;
                    audio.play().then(() => {
                        if (at !== attempt) return;
                        if (playIcon) playIcon.className = 'fas fa-pause';
                        if (cont) cont.classList.add('playing'); 
                    }).catch((e) => onPlayFail(e, at));
                }
            }

            /* 上次的音量 / 随机 / 循环 / 曲目（localStorage lzx.player） */
            const prefs = (function () { try { return JSON.parse(localStorage.getItem('lzx.player') || '{}') || {}; } catch (e) { return {}; } })();
            function savePrefs() {
                try { localStorage.setItem('lzx.player', JSON.stringify({ vol: audio.volume, shuffle: shuffleOn, repeat: repeatMode, idx: currentTrackIndex })); } catch (e) {}
            }
            const history = [];     // 随机播放时「上一首」要回到真正放过的那首
            function updateMediaSession() {
                if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
                const t = allTracks[currentTrackIndex] || {};
                try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title || '', artist: t.artist || 'LOOPZLX', album: 'LOOPZLX' }); } catch (e) {}
            }
            loadTrack(Number.isInteger(prefs.idx) && prefs.idx >= 0 && prefs.idx < allTracks.length ? prefs.idx : 0, false);

            // 播放暂停
            playBtn.addEventListener('click', () => {
                if (wantPlay) {            // 正在播放 / 正在自动顺延：再点一次就是「停」，并取消待执行的顺延
                    wantPlay = false; attempt++;
                    audio.pause();
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) { cont.classList.remove('playing'); cont.classList.remove('no-signal'); }
                    return;
                }
                if (cont && cont.classList.contains('no-signal')) {
                    loadTrack(currentTrackIndex, true);
                    return;
                }
                
                if (audio.paused) {
                    wantPlay = true;
                    const at = attempt;
                    audio.play().then(() => {
                        if (at !== attempt) return;
                        if (playIcon) playIcon.className = 'fas fa-pause';
                        if (cont) cont.classList.add('playing');
                    }).catch((e) => onPlayFail(e, at));
                } else {
                    wantPlay = false;
                    audio.pause();
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) cont.classList.remove('playing');
                }
            });

            // 列表点击
            if (playlistList) {
                playlistList.addEventListener('click', (e) => {
                    const item = e.target.closest('.playlist-item');
                    if (item) {
                        const index = parseInt(item.dataset.index, 10);
                        if (index !== currentTrackIndex) {
                            loadTrack(index, true);
                        }
                    }
                });
            }

            /* ---- v5.0 播放控制：随机 / 循环 / 上一首下一首 / 音量 ---- */

            function stepIndex(dir) {
                if (shuffleOn && allTracks.length > 1) {
                    let r = currentTrackIndex;
                    while (r === currentTrackIndex) r = Math.floor(Math.random() * allTracks.length);
                    return r;
                }
                for (let k = 1; k <= allTracks.length; k++) {
                    const i = (currentTrackIndex + dir * k + allTracks.length * k) % allTracks.length;
                    if (!deadTracks.has(i)) return i;
                }
                return (currentTrackIndex + dir + allTracks.length) % allTracks.length;
            }

            audio.addEventListener('ended', () => {
                if (repeatMode === 2) {
                    audio.currentTime = 0;
                    const at = attempt;
                    audio.play().catch((e) => onPlayFail(e, at));
                    return;
                }
                if (repeatMode === 0 && !shuffleOn && currentTrackIndex === allTracks.length - 1) {
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) cont.classList.remove('playing');
                    logFunc('Playback: end of playlist');
                    wantPlay = false;
                    return;
                }
                loadTrack(stepIndex(1), true);
            });

            const prevBtn = document.getElementById('prev-btn');
            const nextBtn = document.getElementById('next-btn');
            const shufBtn = document.getElementById('shuffle-btn');
            const repBtn = document.getElementById('repeat-btn');
            const volBtn = document.getElementById('vol-btn');
            const volPop = document.getElementById('vol-pop');
            const volRange = document.getElementById('vol-range');

            const goPrev = () => {
                if (audio.currentTime > 3) { audio.currentTime = 0; return; }      // 播过 3 秒：先回到开头，和常见播放器一致
                if (history.length) loadTrack(history.pop(), true, true); else loadTrack(stepIndex(-1), true);
            };
            if (prevBtn) prevBtn.addEventListener('click', goPrev);
            if (nextBtn) nextBtn.addEventListener('click', () => loadTrack(stepIndex(1), true));
            if (shufBtn) shufBtn.addEventListener('click', () => {
                shuffleOn = !shuffleOn;
                shufBtn.classList.toggle('on', shuffleOn); savePrefs();
                logFunc('Playback: shuffle ' + (shuffleOn ? 'on' : 'off'));
            });
            if (repBtn) repBtn.addEventListener('click', () => {
                repeatMode = (repeatMode + 1) % 3;
                const names = ['off', 'all', 'one'];
                repBtn.classList.toggle('on', repeatMode !== 0); savePrefs();
                repBtn.title = (LZH() ? ['循环：关', '循环：全部', '循环：单曲'] : ['Repeat: off', 'Repeat: all', 'Repeat: one'])[repeatMode];
                logFunc('Playback: repeat ' + names[repeatMode]);
            });
            if (volBtn && volPop) {
                volBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    volPop.classList.toggle('show');
                });
                volPop.addEventListener('click', (e) => e.stopPropagation());
                document.addEventListener('click', () => volPop.classList.remove('show'));
            }
            if (volRange) {
                audio.volume = parseFloat(volRange.value) || 1;
                volRange.addEventListener('input', () => {
                    audio.volume = Math.max(0, Math.min(1, parseFloat(volRange.value) || 0)); savePrefs();
                    if (volBtn) {
                        const ic = volBtn.querySelector('i');
                        if (ic) ic.className = 'fas ' + (audio.volume === 0 ? 'fa-volume-xmark' : audio.volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high');
                    }
                });
            }

            /* ---- 歌单搜索：只在 DOM 上打标记，不动播放索引 ---- */
            (function initPlaylistSearch() {
                var box = document.getElementById('pl-search');
                if (!box || !playlistList) return;
                var snapshot = null;
                function snap() {
                    if (snapshot) return;
                    snapshot = {
                        groups: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-group-title'), function (n) { return n.classList.contains('open'); }),
                        folders: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-folder-title'), function (n) { return n.classList.contains('open'); }),
                        uls: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-tracks'), function (n) { return n.classList.contains('open'); })
                    };
                }
                function restore() {
                    if (!snapshot) return;
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group-title'), function (n, i) { n.classList.toggle('open', !!snapshot.groups[i]); });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder-title'), function (n, i) { n.classList.toggle('open', !!snapshot.folders[i]); paintFolder(n, !!snapshot.folders[i]); });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group-body'), function (n) { n.classList.remove('pl-hide'); });
                    /* 搜索结果把 ul 都强制展开过，这里要按快照原样收回，否则清空后整本都摊开 */
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-tracks'), function (n, i) {
                        n.classList.remove('pl-hide');
                        n.classList.toggle('open', !!snapshot.uls[i]);
                    });
                    snapshot = null;
                }
                function run() {
                    var q = box.value.trim().toLowerCase();
                    var items = playlistList.querySelectorAll('.playlist-item');
                    var extras = playlistList.querySelectorAll('.pl-shelf-sec, .pl-recent-top, .pl-shelf-sep');
                    if (!q) {
                        Array.prototype.forEach.call(extras, function (n) { n.classList.remove('pl-hide'); });
                        Array.prototype.forEach.call(items, function (n) { n.classList.remove('pl-hide'); });
                        Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder, .playlist-group'), function (n) { n.classList.remove('pl-hide'); });
                        restore();
                        return;
                    }
                    snap();
                    Array.prototype.forEach.call(extras, function (n) { n.classList.add('pl-hide'); });
                    Array.prototype.forEach.call(items, function (n) {
                        n.classList.toggle('pl-hide', n.textContent.toLowerCase().indexOf(q) < 0);
                    });
                    /* 命中的自动展开，整条都没有的组直接藏掉 */
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder'), function (f) {
                        var hit = f.querySelectorAll('.playlist-item:not(.pl-hide)').length;
                        f.classList.toggle('pl-hide', !hit);
                        var t = f.querySelector('.playlist-folder-title');
                        if (t) t.classList.add('open');
                        var ul = f.querySelector('.playlist-tracks');
                        if (ul) ul.classList.add('open');
                    });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group'), function (g) {
                        var hit = g.querySelectorAll('.playlist-item:not(.pl-hide)').length;
                        g.classList.toggle('pl-hide', !hit);
                        if (!hit) return;
                        var t = g.querySelector('.playlist-group-title'), b = g.querySelector('.playlist-group-body');
                        if (t) t.classList.add('open');
                        if (b) b.classList.add('open');
                    });
                }
                box.addEventListener('input', run);
                box.addEventListener('keydown', function (e) {
                    if (e.key === 'Escape') { box.value = ''; run(); box.blur(); }
                });
                /* Esc / 关面板时清掉过滤，免得下次打开一片空白 */
                if (closePlaylistBtn) closePlaylistBtn.addEventListener('click', function () { if (box.value) { box.value = ''; run(); } });
            })();

            /* 恢复上次的随机 / 循环 / 音量 */
            if (prefs.shuffle && shufBtn) { shuffleOn = true; shufBtn.classList.add('on'); }
            if (prefs.repeat > 0 && repBtn) { repeatMode = prefs.repeat | 0; repBtn.classList.add('on'); repBtn.title = (LZH() ? ['循环：关', '循环：全部', '循环：单曲'] : ['Repeat: off', 'Repeat: all', 'Repeat: one'])[repeatMode]; }
            if (typeof prefs.vol === 'number' && volRange) {
                audio.volume = Math.max(0, Math.min(1, prefs.vol)); volRange.value = String(audio.volume);
                const ic = volBtn && volBtn.querySelector('i');
                if (ic) ic.className = 'fas ' + (audio.volume === 0 ? 'fa-volume-xmark' : audio.volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high');
            }
            /* ---- 睡眠定时：最后 20 秒线性淡出，到点暂停并还原音量 ---- */
            (function initSleepTimer() {
                var btn = document.getElementById('sleep-btn'), pop = document.getElementById('sleep-pop');
                var opts = document.getElementById('sleep-opts'), titleEl = document.getElementById('sleep-title');
                if (!btn || !pop || !opts) return;
                var MIN = [15, 30, 45, 60];
                var endAt = 0, tick = 0, baseVol = audio.volume, active = -1;
                /* 刷新页面后定时器不该断：存结束时刻 + 档位 + 原音量，回来接着倒数 */
                var KEY = 'lzx.sleep.until', KEYM = 'lzx.sleep.min', KEYV = 'lzx.sleep.vol';
                function remember() {
                    try {
                        if (endAt) {
                            localStorage.setItem(KEY, String(endAt));
                            localStorage.setItem(KEYM, String(active));
                            localStorage.setItem(KEYV, String(baseVol));
                        } else { [KEY, KEYM, KEYV].forEach(function (k) { localStorage.removeItem(k); }); }
                    } catch (e) {}
                }
                function zh() { return document.documentElement.lang === 'zh-CN'; }
                function label() { titleEl.textContent = zh() ? '睡眠定时' : 'SLEEP'; }
                function paint() {
                    opts.innerHTML = '';
                    MIN.forEach(function (m) {
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.textContent = m + (zh() ? ' 分' : 'm');
                        b.classList.toggle('on', active === m);
                        b.addEventListener('click', function () { set(m); });
                        opts.appendChild(b);
                    });
                    var off = document.createElement('button');
                    off.type = 'button';
                    off.textContent = zh() ? '关' : 'OFF';
                    off.classList.toggle('on', active < 0);
                    off.addEventListener('click', function () { clear(true); });
                    opts.appendChild(off);
                    label();
                    btn.classList.toggle('on', active > 0);
                    btn.setAttribute('aria-expanded', pop.classList.contains('show') ? 'true' : 'false');
                }
                function clear(restore) {
                    clearInterval(tick); tick = 0;
                    endAt = 0; active = -1;
                    if (restore) { audio.volume = baseVol; if (volRange) volRange.value = String(baseVol); }
                    btn.title = zh() ? '睡眠定时' : 'Sleep timer';
                    btn.removeAttribute('data-left');
                    remember();
                    paint();
                    logFunc && logFunc('Sleep timer: off');
                }
                /* 每秒的那一跳抽出来，set() 和刷新恢复共用 */
                function run() {
                    clearInterval(tick);
                    tick = setInterval(function () {
                        var left = endAt - Date.now();
                        if (left <= 0) {
                            /* 走播放按钮而不是 audio.pause()，否则按钮图标和「自动连播」状态会对不上 */
                            try { if (wantPlay) playBtn.click(); else audio.pause(); } catch (e) {}
                            clear(true);
                            return;
                        }
                        if (left < 20000) audio.volume = Math.max(0, baseVol * (left / 20000));
                        var mm = Math.floor(left / 60000), ss = Math.floor(left % 60000 / 1000);
                        btn.setAttribute('data-left', mm ? mm + ':' + String(ss).padStart(2, '0') : ss + 's');
                        btn.title = (zh() ? '睡眠定时：剩余 ' : 'Sleep timer: ') + (mm ? mm + ':' : '') + String(mm ? String(ss).padStart(2, '0') : ss) + (mm ? '' : 's');
                    }, 500);
                }
                function set(min) {
                    clearInterval(tick);
                    active = min; baseVol = audio.volume > 0.05 ? audio.volume : 1;
                    endAt = Date.now() + min * 60000;
                    audio.volume = baseVol;
                    remember();
                    run();
                    paint();
                    logFunc && logFunc('Sleep timer: ' + min + 'min, fading in last 20s');
                }
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    pop.classList.toggle('show');
                    btn.setAttribute('aria-expanded', pop.classList.contains('show') ? 'true' : 'false');
                });
                pop.addEventListener('click', function (e) { e.stopPropagation(); });
                document.addEventListener('click', function () { pop.classList.remove('show'); btn.setAttribute('aria-expanded', 'false'); });
                window.addEventListener('lzx-language-change', function () { paint(); });
                (function restore() {
                    var end = 0, m = 0, v = 0;
                    try {
                        end = parseInt(localStorage.getItem(KEY) || '0', 10);
                        m = parseInt(localStorage.getItem(KEYM) || '0', 10);
                        v = parseFloat(localStorage.getItem(KEYV) || '0');
                    } catch (e) {}
                    if (!end || end <= Date.now()) { if (end) { try { localStorage.removeItem(KEY); } catch (e) {} } paint(); return; }
                    /* 直接把结束时刻写回去，不再加一整档，避免「刷新=续命」 */
                    active = MIN.indexOf(m) >= 0 ? m : -1;
                    baseVol = v > 0.05 ? v : 1;
                    endAt = end;
                    btn.dataset.left = '';
                    run();
                    paint();
                })();
            })();

            /* 键盘快捷键：空格播放/暂停、← → ±5 秒、↑ ↓ 音量、M 静音。
               输入框、终端、可编辑区域里一律让路，别跟打字抢键。 */
            document.addEventListener('keydown', function (e) {
                if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
                var t = e.target;
                if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName) || t.closest && t.closest('[contenteditable="true"], #log-window, .cmdk, .playlist-search'))) return;
                var k = e.key;
                if (k === ' ' || k === 'Spacebar') {
                    if (t && t.closest && t.closest('.audio-player')) return;  /* 按钮自己会处理 */
                    e.preventDefault();
                    playBtn.click();
                } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
                    var kd = trackDur();
                    if (!(kd > 0)) return;
                    e.preventDefault();
                    audio.currentTime = Math.max(0, Math.min(kd, audio.currentTime + (k === 'ArrowRight' ? 5 : -5)));
                    syncTimeUI();
                } else if (k === 'ArrowUp' || k === 'ArrowDown') {
                    e.preventDefault();
                    var nv = Math.max(0, Math.min(1, audio.volume + (k === 'ArrowUp' ? 0.05 : -0.05)));
                    audio.volume = nv;
                    if (volRange) volRange.value = String(nv);
                } else if (k === 'm' || k === 'M') {
                    audio.muted = !audio.muted;
                    logFunc && logFunc('Mute: ' + (audio.muted ? 'on' : 'off'));
                }
            });

            /* 快捷键清单：给全站 ? 面板用，改键位只改这一处 */
            window.LZX_KEYS_PLAYER = [
                ['Space', '播放 / 暂停', 'Play / pause'],
                ['← →', '后退 / 前进 5 秒', 'Seek ∓5s'],
                ['↑ ↓', '音量 ±5%', 'Volume ±5%'],
                ['M', '静音', 'Mute'],
            ];

            /* 系统媒体键 / 锁屏控制 */
            if ('mediaSession' in navigator) {
                const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
                set('play', () => { if (!wantPlay) playBtn.click(); });
                set('pause', () => { if (wantPlay) playBtn.click(); });
                set('previoustrack', goPrev);
                set('nexttrack', () => loadTrack(stepIndex(1), true));
                set('seekto', (d) => { if (d && isFinite(audio.duration) && typeof d.seekTime === 'number') audio.currentTime = d.seekTime; });
            }
            updateMediaSession();

            /* 对外 API：终端/外部可控制播放 */
            const api = this;
            api.next = () => loadTrack(stepIndex(1), true);
            api.prev = goPrev;
            api.toggleShuffle = () => { if (shufBtn) shufBtn.click(); return shuffleOn; };
            api.cycleRepeat = () => { if (repBtn) repBtn.click(); return repeatMode; };
            api.setVolume = (v) => {
                audio.volume = Math.max(0, Math.min(1, typeof v === 'number' ? v : 0));
                if (volRange) volRange.value = String(audio.volume);
            };
            api.playIndex = (i) => loadTrack(i, true);
            api.getAudio = () => audio;
            api.state = () => ({
                index: currentTrackIndex,
                title: (allTracks[currentTrackIndex] || {}).title,
                paused: audio.paused,
                shuffle: shuffleOn,
                repeat: repeatMode
            });
            api.tracks = () => allTracks.map((t) => t.title);

            /* 进度 / 时间 / 歌词统一由一个入口刷新。
               手机端 duration 可能晚到或是 Infinity，timeupdate 也可能被节流；
               所以既监听一串媒体事件，又在播放时用 250ms 的轻量定时器兜底。 */
            let uiTicker = 0;
            function syncTimeUI() {
                const d = trackDur();
                const cur = Math.max(0, audio.currentTime || 0);
                if (!(progressBg && progressBg.classList.contains('dragging'))) {
                    const pct = d > 0 ? Math.min(100, Math.max(0, (cur / d) * 100)) : 0;
                    if (progressFill) progressFill.style.width = pct + '%';
                    if (railFill) railFill.style.width = pct + '%';
                    if (progressHandle) progressHandle.style.left = pct + '%';
                }
                const tr = allTracks[currentTrackIndex] || {};
                if (currentTimeEl) currentTimeEl.textContent = formatTime(cur);
                if (totalTimeEl) totalTimeEl.textContent = d > 0 ? formatTime(d) : (tr.duration || '--:--');
                if (progressCont) {
                    progressCont.setAttribute('aria-valuemax', String(Math.round(d || 0)));
                    progressCont.setAttribute('aria-valuenow', String(Math.round(cur)));
                    progressCont.setAttribute('aria-valuetext', formatTime(cur) + ' / ' + (d > 0 ? formatTime(d) : '--:--'));
                }
                if (plTab === 'lyrics' && playlistPanel && playlistPanel.classList.contains('show')) syncLyrics(cur);
                if (lyrMode && !(playlistPanel && playlistPanel.classList.contains('show'))) syncCenterLyrics(cur);
            }
            function startUiTicker() {
                if (uiTicker) return;
                uiTicker = setInterval(function () {
                    syncTimeUI();
                    if (audio.paused) { clearInterval(uiTicker); uiTicker = 0; }
                }, 250);
            }
            ['loadedmetadata', 'durationchange', 'loadeddata', 'canplay', 'progress', 'seeked', 'pause', 'ended', 'volumechange']
                .forEach(function (ev) { audio.addEventListener(ev, syncTimeUI); });
            ['play', 'playing'].forEach(function (ev) {
                audio.addEventListener(ev, function () { startUiTicker(); syncTimeUI(); });
            });
            audio.addEventListener('timeupdate', syncTimeUI);

            let isDragging = false;

            /* 进度条：Pointer Events（鼠标 / 触屏 / 笔统一，拖出条外也不丢），键盘 ← → ±5 秒、Home / End */
            const progressCont = document.getElementById('progress-container');
            if (progressCont) {
                progressCont.setAttribute('role', 'slider');
                progressCont.setAttribute('tabindex', '0');
                progressCont.setAttribute('aria-label', 'Seek');
                progressCont.setAttribute('aria-valuemin', '0');
                progressCont.setAttribute('aria-valuenow', '0');
                progressCont.style.touchAction = 'none';
                const pctOf = (e) => { const r = progressBg.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
                const paint = (pct) => {
                    if (progressFill) progressFill.style.width = (pct * 100) + '%';
                    if (railFill) railFill.style.width = (pct * 100) + '%';
                    if (progressHandle) progressHandle.style.left = (pct * 100) + '%';
                    const dd = trackDur();
                    if (currentTimeEl && dd > 0) currentTimeEl.textContent = formatTime(pct * dd);
                };
                progressCont.addEventListener('pointerdown', (e) => {
                    if (e.button !== undefined && e.button !== 0) return;
                    isDragging = true; progressBg.classList.add('dragging');
                    try { progressCont.setPointerCapture(e.pointerId); } catch (err) {}
                    paint(pctOf(e));
                });
                progressCont.addEventListener('pointermove', (e) => { if (isDragging) paint(pctOf(e)); });
                const end = (e) => {
                    if (!isDragging) return;
                    isDragging = false; progressBg.classList.remove('dragging');
                    if (e.type === 'pointercancel') return;
                    const dd = trackDur();
                    if (dd > 0) { try { audio.currentTime = pctOf(e) * dd; } catch (err) {} }
                    syncTimeUI();
                };
                progressCont.addEventListener('pointerup', end);
                progressCont.addEventListener('pointercancel', end);
                progressCont.addEventListener('keydown', (e) => {
                    const dd = trackDur();
                    if (!(dd > 0)) return;
                    const k = e.key; let t = null;
                    if (k === 'ArrowRight' || k === 'ArrowUp') t = audio.currentTime + 5;
                    else if (k === 'ArrowLeft' || k === 'ArrowDown') t = audio.currentTime - 5;
                    else if (k === 'Home') t = 0; else if (k === 'End') t = dd - 0.5;
                    if (t === null) return;
                    e.preventDefault(); audio.currentTime = Math.max(0, Math.min(dd, t));
                    syncTimeUI();
                });
            }

            // 面板控制
            function togglePlaylist() {
                if (!playlistPanel) return;
                var willShow = !playlistPanel.classList.contains('show');
                playlistPanel.classList.toggle('show');
                if (willShow) {
                    updateCounts(); updateFavBtn();
                    if (plTab !== 'all') paintTabs();
                    else {
                        var box = document.getElementById('pl-search');
                        if (shelfLang !== LZH() && !(box && box.value.trim())) {
                            shelfLang = LZH(); playlistHTML = shelfHtml() + baseTracksHTML; playlistList.innerHTML = playlistHTML;
                        }
                        renderTop5(); paintActive();
                        if (playlistList && !(box && box.value.trim())) playlistList.scrollTop = 0;
                    }
                }
                syncCenterLyrics(audio.currentTime || 0);
            }
            if (playlistBtn) playlistBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlaylist(); });
            if (trackNameLabel) trackNameLabel.addEventListener('click', togglePlaylist);
            if (closePlaylistBtn) closePlaylistBtn.addEventListener('click', () => { if (playlistPanel) playlistPanel.classList.remove('show'); syncCenterLyrics(audio.currentTime || 0); });

            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (playlistPanel && playlistPanel.classList.contains('show')) { playlistPanel.classList.remove('show'); syncCenterLyrics(audio.currentTime || 0); }
                if (volPop) volPop.classList.remove('show');
            });
            document.addEventListener('click', (e) => {
                const wrapper = document.getElementById('audio-wrapper');
                if (playlistPanel && playlistPanel.classList.contains('show') && wrapper && !wrapper.contains(e.target)) {
                    playlistPanel.classList.remove('show');
                    syncCenterLyrics(audio.currentTime || 0);
                }
            });
        }
    };
})();
;
/* ==== js/app/main.js ==== */
(function () {
    'use strict';

    const themes = ['theme-cyber', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-paper', 'theme-brutal'];
    /* 7.42：主题收到 5 个，旧存档里的 hacker/sneaker/synthwave 统一回落到 cyber */
    /* theme 存的可能是 'auto'：跟随系统深浅，浅色系统给 SWISS、深色给 CYBER */
    const prefersLight = () => !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    const resolveTheme = (v) => (v === 'auto' ? (prefersLight() ? 'theme-paper' : 'theme-cyber') : v);
    const storedTheme = localStorage.getItem('theme');
    let themeMode = storedTheme === 'auto' ? 'auto' : (themes.includes(storedTheme) ? storedTheme : 'theme-cyber');
    let currentTheme = resolveTheme(themeMode);
    let currentLang = 'en';

    let progress = 0;
    const progressBar = document.getElementById('load-progress');
    const percentText = document.getElementById('load-percent');
    const preloader = document.getElementById('preloader');
    if (progressBar && percentText) {
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            progressBar.style.width = '100%';
            percentText.textContent = '100%';
            if (preloader) preloader.classList.add('hidden');
        };
        const loadInterval = setInterval(() => {
            progress += Math.random() * 17 + 5;
            const complete = document.readyState === 'complete';
            /* 页面（含字体/图片）没加载完先停在 92%，但不再无限等 */
            if (!complete && progress > 92) progress = 92;
            if (progress >= 100 || complete) { clearInterval(loadInterval); finish(); }
            progressBar.style.width = progress + '%';
            percentText.textContent = Math.floor(progress) + '%';
        }, 110);
        /* 兜底：外链字体 / 接口卡住时最多 8 秒也让用户进站 */
        setTimeout(() => { clearInterval(loadInterval); finish(); }, 8000);
    }

    const CyberClock = (function () {
        let intervalId = null;
        let lang = 'en';

        /* 时钟跟系统时间同步：以前写死 UTC，国内看着永远差 8 小时；现在显示本机时间，标签给时区偏移 */
        function tzLabel() {
            var off = -new Date().getTimezoneOffset() / 60;
            var sign = off >= 0 ? '+' : '-';
            var abs = Math.abs(off);
            return 'UTC' + sign + (abs % 1 ? abs.toFixed(1) : abs);
        }

        function render() {
            const clock = document.getElementById('live-clock');
            const dateEl = document.getElementById('live-date');
            if (!clock || !dateEl) return;

            const now = new Date();
            const h = String(now.getHours()).padStart(2, '0');
            const m = String(now.getMinutes()).padStart(2, '0');
            const s = String(now.getSeconds()).padStart(2, '0');

            clock.innerHTML = `${h}:${m}:${s} <span class="text-[9px] font-normal opacity-50">${tzLabel()}</span>`;

            const weeks = { en: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] };
            const y = now.getFullYear(), mo = String(now.getMonth() + 1).padStart(2, '0'), d = String(now.getDate()).padStart(2, '0');

            dateEl.textContent = `${y}.${mo}.${d} ${weeks[lang][now.getDay()]}`;
        }

        return {
            start() {
                render();
                if (intervalId) clearInterval(intervalId);
                /* 对齐到系统时间的下一个整秒，秒数不会越走越偏 */
                var tick = function () {
                    render();
                    intervalId = setTimeout(tick, 1000 - (Date.now() % 1000));
                };
                intervalId = setTimeout(tick, 1000 - (Date.now() % 1000));
            },
            stop() { if (intervalId) { clearTimeout(intervalId); clearInterval(intervalId); } },
            setLang(newLang) { lang = newLang; render(); }
        };
    })();

    const config = {
        zh: { quote: "“代码构建逻辑，跑酷打破重力，设计连接你我。”", words: ["前端工程师", "跑酷玩家", "界面架构师"] },
        en: { quote: '"Code shapes the logic. Movement defies gravity. Design bridges the gap."', words: ["Frontend Engineer", "Traceur", "Interface Architect"] }
    };

    /* 静态文案字典：key -> [中文, 英文]。home.html 里用 data-i18n="key" 引用，切语言只换文本节点 */
    const UI_TEXT = {
        type_help_for_command_list: ['输入 /help 查看命令列表...', 'Type /help for command list...'],
        home: ['主页', 'Home'],
        projects: ['项目', 'Projects'],
        more: ['更多', 'More'],
        contact: ['联系', 'Contact'],
        neural_link_stable: ['神经连接：稳定', 'Neural Link: Stable'],
        sponsor_this: ['赞助支持', 'Sponsor this'],
        sponsor_wechat: ['微信赞助', 'WeChat Pay'],
        sponsor_scan: ['微信扫码赞助，感谢支持。', 'Scan with WeChat to support. Thank you.'],
        sponsor_github: ['GitHub Sponsors', 'GitHub Sponsors'],
        gh_signin: ['GitHub 登录', 'GitHub sign in'],
        gh_profile: ['GitHub 主页', 'GitHub profile'],
        gh_signout: ['退出登录', 'Sign out'],
        gh_logging_in: ['登录中…', 'Signing in…'],
        gh_login_failed: ['登录未完成', 'Sign-in incomplete'],
        straight_in_no_scroll: ['免翻 · 直接进', 'straight in · no scroll'],
        osu_celeste: ['osu! · 蔚蓝', 'osu! · Celeste'],
        '77_techs_frames': ['77 项技巧 · 帧数', '77 techs · frames'],
        subpixel_save_editor: ['亚像素 · 存档编辑', 'subpixel · save editor'],
        dev_notes: ['开发笔记', 'dev notes'],
        latest: ['最近', 'LATEST'],
        updates: ['更新', 'UPDATES'],
        full_log: ['全部更新记录 ↗', 'FULL LOG ↗'],
        code_shapes_the_logic_movement: ['代码塑造逻辑，运动对抗重力。', 'Code shapes the logic. Movement defies gravity.'],
        recently: ['最近', 'Recently'],
        recently_sub: ['最近写的一篇、拍的一张、改的一处。', 'One recent post, one recent frame, one recent change.'],
        selected_works: ['精选作品', 'Selected Works'],
        gallery: ['影像', 'Photographs'],
        gallery_hint: ['几张精选 · 点任意一张进图片集', 'A few frames · click any to open the set'],
        gallery_all: ['看全部照片 →', 'ALL PHOTOS →'],
        new_tab: ['新标签页 ↗', 'New tab ↗'],
        all: ['全部', 'All'],
        dev: ['开发', 'Dev'],
        parkour: ['跑酷', 'Parkour'],
        all_tools: ['全部工具', 'ALL TOOLS'],
        loopzlx_utility_hub: ['LOOPZLX · 工具中心', 'LOOPZLX · UTILITY HUB'],
        theme: ['主题', 'THEME'],
        cyber: ['赛博', 'Cyber'],
        hacker: ['终端绿', 'Hacker'],
        sweet: ['樱粉', 'Sweet'],
        sunset: ['落日', 'Sunset'],
        ocean: ['深海', 'Ocean'],
        synth: ['合成波', 'Synth'],
        sneaker: ['浅灰', 'Sneaker'],
        swiss: ['瑞士现代2.0', 'Swiss Modernism 2.0'],
        brutal: ['新粗野主义', 'Neo-brutalism'],
        close: ['关闭', 'CLOSE'],
        tools: ['工具箱', 'TOOLS'],
        select_a_utility: ['选择一项工具', 'SELECT A UTILITY'],
        vpn_node_manager: ['VPN 节点管理器', 'VPN NODE MANAGER'],
        inspect_subscriptions_filter_nodes_test: ['解析订阅 · 筛选节点 · 测试延迟 · 导出 YAML', 'Inspect subscriptions · filter nodes · test latency · export YAML'],
        ready: ['就绪', 'READY'],
        utility_suite: ['综合工具箱', 'UTILITY SUITE'],
        developer_network_files_security_qr: ['开发者 · 网络 · 文件 · 安全 · 二维码与剪贴板', 'Developer · Network · Files · Security · QR & Clipboard'],
        new: ['新增', 'NEW'],
        lan_share: ['局域网分享', 'LAN SHARE'],
        peer_to_peer_file_transfer: ['设备直连传文件 · WebRTC · 不经过文件服务器', 'Peer-to-peer file transfer · WebRTC · No file server'],
        beta: ['测试版', 'BETA'],
        desk_utilities: ['桌面小工具', 'DESK UTILITIES'],
        typing_speed_metronome_frame_monitor: ['打字测速 · 节拍器 · 帧率监视', 'Typing speed · metronome · frame monitor'],
        type_css: ['字体与 CSS', 'TYPE & CSS'],
        font_specimens_and_css_gradients: ['字体展示 · 字符集 · 字号阶梯 · CSS 渐变', 'Font specimens · glyphs · type scale · gradients'],
        audio_video: ['音视频处理', 'AUDIO / VIDEO'],
        convert_title: ['格式转换', 'CONVERT'],
        ico_svg_gif_convert: ['图片转 ICO / SVG · 视频转 GIF，全程本地', 'Image → ICO / SVG · video → GIF, all local'],
        trim_convert_compress_gif_batch: ['裁剪 · 转码 · 压缩 · GIF · 批量，全程本地', 'Trim · convert · compress · GIF · batch (local only)'],
        song_id: ['识歌', 'SONG ID'],
        record_or_drop_a_clip: ['录一段或丢个文件，识别是什么歌', 'Record or drop a clip, identify the track'],
        speed_test: ['网络测速', 'SPEED TEST'],
        latency_jitter_download_upload: ['延迟 · 抖动 · 下载 · 上传', 'Latency · jitter · download · upload'],
        ascii_toolbox: ['ASCII 工具箱', 'ASCII TOOLBOX'],
        image_gif_text_to_ascii: ['图片 / GIF / 文字转字符画 · 编码', 'Image / GIF / text to ASCII · encoders'],
        unicode: ['字符查询', 'UNICODE'],
        look_up_any_character_block: ['查任意字符、区块与码位', 'Look up any character, block or code point'],
        keymon: ['按键监测', 'KEY MONITOR'],
        key_hold_touch_ms: ['键盘按住 · 触屏时长（毫秒）', 'Keyboard hold · touch duration (ms)'],
        '3_utilities_available_runs_locally': ['3 项工具可用 · 在浏览器本地运行', '3 utilities available · Runs locally in your browser'],
        i_o_interface: ['信号接口', 'I/O Interface'],
        console: ['控制台', 'CONSOLE'],
        system_output: ['系统输出', 'SYSTEM OUTPUT'],
        clear: ['清空', 'CLEAR'],
        run: ['执行', 'RUN'],
        social_links: ['社交主页', 'SOCIAL LINKS'],
        all_systems_online: ['系统运行正常', 'ALL SYSTEMS ONLINE'],
        pl_search: ['搜索曲目…', 'Search tracks…'],
        pl_tab_all: ['歌单', 'Shelf'],
        pl_tab_recent: ['最近', 'Recent'],
        pl_tab_fav: ['收藏', 'Liked'],
        pl_tab_lyrics: ['歌词', 'Lyrics'],
        auto: ['跟随系统', 'Auto'],
    };

    const radarData = [
        { en: "Code", zh: "编程", val: 0.95 }, { en: "Design", zh: "设计", val: 0.82 },
        { en: "Motion", zh: "动效", val: 0.75 }, { en: "Flow", zh: "流动", val: 0.90 },
        { en: "Visual", zh: "视觉", val: 0.85 }, { en: "Logic", zh: "逻辑", val: 0.88 }
    ];


    /* ---- 双语小工具 ---- */
    function uiText(key) {
        const row = UI_TEXT[key];
        if (!row) return null;
        return currentLang === 'zh' ? row[0] : row[1];
    }
    /* 只换文本节点，保留元素里的图标等子元素 */
    function setNodeText(el, v) {
        let hasEl = false;
        el.childNodes.forEach(n => { if (n.nodeType === 1) hasEl = true; });
        if (hasEl) el.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = v; });
        else el.textContent = v;
    }
    /* JS 拼出来的文案用这个登记：biText(el, '中文', 'English') */
    const biPairs = new WeakMap();
    function biText(el, zh, en) {
        if (!el) return;
        biPairs.set(el, { zh: zh, en: en });
        el.classList.add('i18n-bi');
        setNodeText(el, currentLang === 'zh' ? zh : en);
    }
    function writeBi(el) { const p = biPairs.get(el); if (p) setNodeText(el, currentLang === 'zh' ? p.zh : p.en); }
    /* 模板里临时写 data-bi-zh / data-bi-en，插入 DOM 后调一次，转成 biText 并清掉属性 */
    function hydrateBi(root) {
        (root || document).querySelectorAll('[data-bi-zh]').forEach(el => {
            biText(el, el.getAttribute('data-bi-zh'), el.getAttribute('data-bi-en'));
            el.removeAttribute('data-bi-zh'); el.removeAttribute('data-bi-en');
        });
    }

    function makeColorSvg(base, accent, mark) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="${base}"/><circle cx="480" cy="90" r="170" fill="${accent}" opacity=".13"/><path d="M0 300 L600 170 L600 400 L0 400Z" fill="${accent}" opacity=".10"/><rect x="44" y="44" width="512" height="312" fill="none" stroke="${accent}" opacity=".32"/><text x="60" y="330" font-family="monospace" font-size="26" fill="${accent}" opacity=".8">LZX / ${mark}</text></svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    /* act: 点击卡片时的动作（打开覆盖层 / 聚焦终端 / 滚动到贡献墙）；封面在 img/projects/ */
    const projectList = [
        { cat: 'dev', act: 'terminal', title: 'Cyber Terminal', en: 'CLI Portfolio · 37 commands', zh: '终端作品集 · 37 条命令',
          imgCyber: 'img/projects/cyber-terminal-cyber.svg', imgSneaker: 'img/projects/cyber-terminal-light.svg' },
        { cat: 'dev', act: 'osu', title: 'osu! Kernel', en: 'Four-mode rhythm game, .osz import', zh: '四模式音游 · 支持导入 .osz',
          imgCyber: 'img/projects/osu-kernel-cyber.svg', imgSneaker: 'img/projects/osu-kernel-light.svg' },
        { cat: 'parkour', act: 'celeste', title: 'Celeste Layer', en: 'Precision platformer + level editor', zh: '精确平台跳跃 · 关卡编辑器',
          imgCyber: 'img/projects/celeste-layer-cyber.svg', imgSneaker: 'img/projects/celeste-layer-light.svg' },
        { cat: 'dev', act: 'gamehub', title: 'Game Hub', en: '2048 · Snake · Minesweeper', zh: '2048 · 贪吃蛇 · 扫雷',
          imgCyber: 'img/projects/game-hub-cyber.svg', imgSneaker: 'img/projects/game-hub-light.svg' },
        { cat: 'dev', act: 'changelog', title: 'Build Log', en: 'Version notes, straight from version.json', zh: '版本更新 · 直接读 version.json',
          imgCyber: 'img/projects/neural-matrix-cyber.svg', imgSneaker: 'img/projects/neural-matrix-light.svg' },
        { cat: 'dev', act: 'wiki', title: 'Celeste Wiki', en: '77 techs · frames · decompiled source', zh: '蔚蓝百科 · 77 项技巧 / 帧数 / 源码',
          imgCyber: 'img/projects/wiki-cyber.svg', imgSneaker: 'img/projects/wiki-light.svg' }
    ];

    /* 站点百科：在页内窗口（iframe）里打开 wiki.html；按住 Ctrl/⌘ 点链接或点窗口里的「新标签页」仍可单独打开 */
    let wikiWin = null;
    function openWiki(target) {
        if (!wikiWin) {
            const w = document.createElement('div');
            w.className = 'lzx-wiki'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Celeste Wiki');
            w.innerHTML = '<div class="lzx-wiki-box"><div class="lzx-wiki-bar"><b>CELESTE WIKI</b><span></span>' +
                '<a class="lzx-wiki-ext" href="html/wiki/wiki.html" target="_blank" rel="noopener">新标签页 ↗</a>' +
                '<button type="button" class="lzx-wiki-x" aria-label="关闭">✕</button></div>' +
                '<iframe class="lzx-wiki-frame" title="Celeste Wiki" loading="lazy"></iframe></div>';
            document.body.appendChild(w);
            w.addEventListener('click', e => { if (e.target === w) closeWiki(); });
            w.querySelector('.lzx-wiki-x').addEventListener('click', closeWiki);
            wikiWin = w;
        }
        const light = /theme-(sneaker|paper)/.test(document.documentElement.className);
        const f = wikiWin.querySelector('iframe');
        const page = 'html/wiki/wiki.html';
        let url = page + '?embed=1&t=' + (light ? 'light' : 'dark') + '&lang=' + (currentLang === 'zh' ? 'zh' : 'en');
        if (target) url += '#' + encodeURIComponent(target);   // ⌘K 跳章节
        const ext = wikiWin.querySelector('.lzx-wiki-ext');
        ext.setAttribute('href', page); ext.textContent = currentLang === 'zh' ? '新标签页 ↗' : 'New tab ↗';
        wikiWin.querySelector('.lzx-wiki-x').setAttribute('aria-label', currentLang === 'zh' ? '关闭' : 'Close');
        if (f.getAttribute('src') !== url) f.setAttribute('src', url);
        wikiWin.classList.add('open'); document.body.classList.add('wiki-open');
        /* 从终端回车打开时焦点留在输入框：若立刻把焦点移到关闭按钮，回车 keyup 会触发点击把自己关掉 */
        const ae = document.activeElement;
        if (!ae || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) wikiWin.querySelector('.lzx-wiki-x').focus();
    }
    function closeWiki() {
        if (!wikiWin) return;
        wikiWin.classList.remove('open'); document.body.classList.remove('wiki-open');
    }
    /* 给 ⌘K 面板用：打开百科并落到某一章 */
    window.LZXWiki = { open: openWiki, close: closeWiki };
    document.addEventListener('click', e => {
        const a = e.target && e.target.closest && e.target.closest('a[href="html/wiki/wiki.html"]');
        if (!a || a.closest('.lzx-wiki') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
        e.preventDefault(); openWiki();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && wikiWin && wikiWin.classList.contains('open')) closeWiki(); });
    window.addEventListener('message', e => { if (e.origin === location.origin && e.data === 'lzx-wiki-close') closeWiki(); });

    /* ---- 赞助二维码弹层（只展示纯二维码，点击首页赞助入口打开） ---- */
    const sponsorModal = document.getElementById('sponsor-modal');
    function openSponsor() {
        if (!sponsorModal) return;
        sponsorModal.hidden = false;
        document.body.classList.add('sponsor-open');
        const x = document.getElementById('sponsor-close');
        if (x) x.focus({ preventScroll: true });
    }
    function closeSponsor() {
        if (!sponsorModal || sponsorModal.hidden) return;
        sponsorModal.hidden = true;
        document.body.classList.remove('sponsor-open');
        const t = document.getElementById('hero-sponsor');
        if (t) t.focus({ preventScroll: true });
    }
    window.LZXSponsor = { open: openSponsor, close: closeSponsor };
    (function () {
        if (!sponsorModal) return;
        const trigger = document.getElementById('hero-sponsor');
        const closeBtn = document.getElementById('sponsor-close');
        if (trigger) trigger.addEventListener('click', openSponsor);
        if (closeBtn) closeBtn.addEventListener('click', closeSponsor);
        sponsorModal.addEventListener('click', e => { if (e.target === sponsorModal) closeSponsor(); });
        sponsorModal.addEventListener('keydown', e => {
            if (e.key !== 'Tab') return;
            const items = [closeBtn].concat(Array.prototype.slice.call(sponsorModal.querySelectorAll('.sponsor-gh'))).filter(Boolean);
            if (!items.length) return;
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !sponsorModal.hidden) { e.preventDefault(); e.stopPropagation(); closeSponsor(); }
        }, true);
    })();

    /* ---- 主页 GitHub 账号入口：登录一次持久保存，全站评论区 / 留言板 / 排行榜 / 控制台 / 后台共用同一登录态 ---- */
    (function () {
        const btn = document.getElementById('hero-gh');
        const pop = document.getElementById('hero-gh-pop');
        const av = document.getElementById('hero-gh-av');
        const ico = document.getElementById('hero-gh-ico');
        const label = document.getElementById('hero-gh-label');
        const out = document.getElementById('hero-gh-out');
        if (!btn || !label) return;
        let authCfgP = null;
        function loadAuthCfg() {
            if (authCfgP) return authCfgP;
            const base = /\/(html|js)\//.test(location.pathname) ? '../../' : '';
            authCfgP = fetch(base + 'blog/data/config.json', { cache: 'no-cache' }).then(r => r.json()).then(c => (c && c.comments && c.comments.oauth) || null).catch(() => null);
            return authCfgP;
        }
        function closePop() { if (!pop) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
        function openPop() { if (!pop) return; pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
        function signedIn() { return !!(window.LZXOAuth && LZXOAuth.getToken && LZXOAuth.getToken()); }
        function renderAccount() {
            const u = signedIn() && LZXOAuth.getUser ? LZXOAuth.getUser() : null;
            if (signedIn() && u && u.login) {
                btn.dataset.state = 'in';
                label.removeAttribute('data-i18n');
                label.textContent = '@' + u.login;
                if (u.avatar_url) {
                    av.src = u.avatar_url + (u.avatar_url.indexOf('?') >= 0 ? '&' : '?') + 's=64';
                    av.hidden = false; ico.hidden = true;
                } else { av.hidden = true; ico.hidden = false; }
                btn.title = TL('已登录 GitHub · 点击查看账号菜单', 'Signed in to GitHub · open account menu');
                btn.disabled = false;
            } else {
                btn.dataset.state = signedIn() ? 'wait' : 'out';
                label.setAttribute('data-i18n', 'gh_signin');
                label.textContent = uiText('gh_signin') || 'GitHub 登录';
                av.hidden = true; ico.hidden = false;
                btn.title = signedIn() ? TL('GitHub 已登录', 'Signed in to GitHub') : TL('登录 GitHub 账号，全站通用', 'Sign in to GitHub across the site');
                btn.disabled = false;
                if (!signedIn()) closePop();
            }
        }
        btn.addEventListener('click', async () => {
            if (signedIn()) { if (pop) { pop.hidden ? openPop() : closePop(); } return; }
            if (!window.LZXOAuth) return;
            label.removeAttribute('data-i18n');
            label.textContent = uiText('gh_logging_in') || '登录中…';
            btn.disabled = true;
            const o = await loadAuthCfg();
            if (!o) {
                btn.disabled = false;
                label.textContent = uiText('gh_login_failed') || '登录未完成';
                setTimeout(() => { if (!signedIn()) renderAccount(); }, 1800);
                return;
            }
            const tk = await LZXOAuth.login(o);
            btn.disabled = false;
            if (!tk) {
                label.removeAttribute('data-i18n');
                label.textContent = uiText('gh_login_failed') || '登录未完成';
                setTimeout(() => { if (!signedIn()) renderAccount(); }, 1800);
                return;
            }
            if (!LZXOAuth.getUser()) LZXOAuth.refreshUser().then(renderAccount).catch(renderAccount);
            else renderAccount();
        });
        if (out) out.addEventListener('click', () => { closePop(); if (window.LZXOAuth) LZXOAuth.clearToken(); });
        if (av) av.addEventListener('error', () => { av.hidden = true; if (ico) ico.hidden = false; });
        document.addEventListener('click', e => {
            if (!pop || pop.hidden) return;
            const t = e.target && e.target.closest ? e.target : null;
            if (t && (t.closest('#hero-gh') || t.closest('#hero-gh-pop'))) return;
            closePop();
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && pop && !pop.hidden) { closePop(); btn.focus({ preventScroll: true }); }
        });
        if (window.LZXOAuth && LZXOAuth.onChange) LZXOAuth.onChange(() => renderAccount());
        window.addEventListener('lzx-language-change', () => renderAccount());
        renderAccount();
        if (signedIn() && LZXOAuth.getUser && !LZXOAuth.getUser()) LZXOAuth.refreshUser().then(renderAccount).catch(renderAccount);
    })();

    /* 精选作品卡片的动作表：模块没加载 / 失败时静默跳过，不抛错 */
    const PROJECT_ACTIONS = {
        terminal: () => { const el = $('danmaku-input'); const sec = $('transmission'); if (sec) sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); setTimeout(() => el && el.focus({ preventScroll: true }), 450); },
        changelog: () => { const el = $('hero-updates'); if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); },
        wiki: () => openWiki(),
        osu: () => window.OsuWarp && window.OsuWarp.open(),
        celeste: () => window.CelesteWarp && window.CelesteWarp.open(),
        gamehub: () => window.GameHubWarp && window.GameHubWarp.open()
    };
    /* 给首页 Gallery 复用同一套动作，避免两处各写一份 */
    window.__lzxProjectAction = (k) => { const fn = PROJECT_ACTIONS[k]; if (fn) { try { fn(); } catch (e) {} } };

    let typingWords = config.en.words;
    let typeTimer = null, wI = 0, cI = 0, isDeleting = false;
    let matrixRunning = false, matrixRaf = null, matrixWasRunning = false;
    let matrixColor = '#8a2be2'; 
    let discoTimer = null, gravityTimer = null;
    let glitchTimer = null, vibrateTimer = null, echoTimer = null;
    let mDrops = [];

    const $ = id => document.getElementById(id);
    const logContent = $('log-content');
    const logMode = $('log-mode');
    const typingEl = $('typing-text');
    const mCanvas = $('matrix-canvas');
    const mCtx = mCanvas ? mCanvas.getContext('2d') : null;
    const dCont = $('danmaku-container');

    function prefersReducedMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    /* 终端文案：当前语言取一边 */
    function TL(zh, en) { return currentLang === 'zh' ? zh : en; }

    function addLog(msg) {
        if (!logContent) return;
        const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        let color = 'var(--text-main)';
        if (/Critical|FAILURE|WARNING|Error/i.test(msg)) color = 'var(--secondary)';
        if (/Execute|SUCCESS|Active|Granted/i.test(msg)) color = 'var(--primary-ink)';
        const time = document.createElement('span');
        time.className = 'log-time';
        time.textContent = '[' + now + ']';
        const text = document.createElement('span');
        text.style.color = color;
        text.textContent = String(msg).toUpperCase();
        entry.append(time, document.createTextNode(' '), text);
        logContent.appendChild(entry);
        trimLog();
    }

    /* 块状日志：标题 + 任意 DOM，用于 /help 这种一次要多行但不想刷屏的输出 */
    function addLogBlock(title, node, sub) {
        if (!logContent) return;
        const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
        const entry = document.createElement('div');
        entry.className = 'log-entry log-entry-block';
        const time = document.createElement('span');
        time.className = 'log-time';
        time.textContent = '[' + now + ']';
        const box = document.createElement('div');
        box.className = 'log-block';
        const head = document.createElement('div');
        head.className = 'log-block-head';
        head.textContent = title;
        if (sub) { const em = document.createElement('em'); em.textContent = sub; head.append(' · ', em); }
        box.append(head, node);
        entry.append(time, document.createTextNode(' '), box);
        logContent.appendChild(entry);
        trimLog();
    }

    function trimLog() {
        while (logContent.children.length > 100) logContent.removeChild(logContent.firstChild);
        logContent.scrollTop = logContent.scrollHeight;
    }

    /* 标题 / 描述 / 分享卡片随语言切换（分享链接的预览按当前语言显示；爬虫看到的仍是 HTML 里的默认值） */
    const PAGE_META = {
        zh: { title: 'loopzlx | 赛博终端', desc: 'LOOPZLX 的赛博终端风个人主页：osu! 四模式音游内核、GameHub、Celeste 关卡编辑器。' },
        en: { title: 'loopzlx | Cyber Nexus Terminal', desc: 'LOOPZLX cyber-terminal portfolio: osu! four-mode kernel, GameHub, Celeste level editor.' }
    };
    function applyPageMeta(lang) {
        const m = PAGE_META[lang]; if (!m) return;
        document.title = m.title;
        const set = (sel, v) => { const el = document.querySelector(sel); if (el) el.setAttribute('content', v); };
        set('meta[name="description"]', m.desc);
        set('meta[property="og:description"]', m.desc);
        set('meta[name="twitter:description"]', m.desc);
    }
    function setLang(lang, force) {
        if (!config[lang] || (lang === currentLang && !force)) return;
        currentLang = lang;
        try { localStorage.setItem('lzx.lang', lang); } catch (e) {}
        window.dispatchEvent(new CustomEvent('lzx-language-change', { detail: { lang } }));
        document.documentElement.lang = (lang === 'zh') ? 'zh-CN' : 'en';
        applyPageMeta(lang);
        const els = document.querySelectorAll('[data-i18n], [data-i18n-ph], .i18n-bi, #about-quote');
        els.forEach(el => el.classList.add('lang-fade-out'));

        setTimeout(() => {
            document.querySelectorAll('[data-original]').forEach(n => { n.textContent = n.dataset.original; delete n.dataset.original; });
            document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === lang));
            /* 静态文案：data-i18n="key" → UI_TEXT[key][中文?0:1] */
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const v = uiText(el.getAttribute('data-i18n'));
                if (v !== null) setNodeText(el, v);
            });
            document.querySelectorAll('[data-i18n-ph]').forEach(el => {
                const v = uiText(el.getAttribute('data-i18n-ph'));
                if (v !== null) el.placeholder = v;
            });
            /* 运行时生成的文案：biText() 登记过中英对，这里统一重刷 */
            document.querySelectorAll('.i18n-bi').forEach(el => { writeBi(el); });
            const quote = $('about-quote');
            if (quote) quote.textContent = config[lang].quote;
            
            typingWords = config[lang].words;
            restartTyping();
            renderSkillList();
            updateRadarLabels();
            CyberClock.setLang(lang);
            addLog('System: Switched to ' + lang.toUpperCase());
            els.forEach(el => el.classList.remove('lang-fade-out'));
        }, 150);
    }

    function renderSkillList() {
        const el = $('skill-list');
        if (!el) return;
        el.innerHTML = radarData.map(d => `<div class="flex justify-between border-b border-white/5 pb-2"><span>${currentLang === 'en' ? d.en : d.zh}</span><span style="color:var(--secondary)">${Math.round(d.val * 100)}%</span></div>`).join('');
    }

    function restartTyping() { clearTimeout(typeTimer); wI = 0; cI = 0; isDeleting = false; if (typingEl) typingEl.textContent = ''; type(); }
    function type() {
        if (!typingEl) return;
        clearTimeout(typeTimer);
        const word = typingWords[wI] || '';
        typingEl.textContent = isDeleting ? word.substring(0, cI - 1) : word.substring(0, cI + 1);
        cI = isDeleting ? cI - 1 : cI + 1;
        let speed = isDeleting ? 50 : 120;
        if (!isDeleting && cI === word.length) { speed = 2000; isDeleting = true; }
        else if (isDeleting && cI === 0) { isDeleting = false; wI = (wI + 1) % typingWords.length; speed = 500; }
        typeTimer = setTimeout(type, speed);
    }

    const RADAR_CX = 200, RADAR_CY = 200, RADAR_R = 140;
    const radarAngle = i => i * Math.PI * 2 / radarData.length - Math.PI / 2;

    function initRadar() {
        const grids = $('radar-grids'), axes = $('radar-axes'), labels = $('radar-labels');
        if (!grids || !axes || !labels) return;
        grids.innerHTML = ''; axes.innerHTML = ''; labels.innerHTML = '';
        const SVG_NS = 'http://www.w3.org/2000/svg';
        for (let lvl = 1; lvl <= 5; lvl++) {
            const rr = RADAR_R / 5 * lvl;
            const pts = radarData.map((_, i) => `${RADAR_CX + rr * Math.cos(radarAngle(i))},${RADAR_CY + rr * Math.sin(radarAngle(i))}`).join(' ');
            const poly = document.createElementNS(SVG_NS, 'polygon');
            poly.setAttribute('points', pts); poly.setAttribute('fill', 'none'); poly.setAttribute('stroke', 'var(--glass-border)');
            grids.appendChild(poly);
        }
        radarData.forEach((d, i) => {
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', RADAR_CX); line.setAttribute('y1', RADAR_CY);
            line.setAttribute('x2', RADAR_CX + RADAR_R * Math.cos(radarAngle(i)));
            line.setAttribute('y2', RADAR_CY + RADAR_R * Math.sin(radarAngle(i)));
            line.setAttribute('stroke', 'var(--glass-border)');
            axes.appendChild(line);
            const txt = document.createElementNS(SVG_NS, 'text');
            txt.setAttribute('x', RADAR_CX + (RADAR_R + 32) * Math.cos(radarAngle(i)));
            txt.setAttribute('y', RADAR_CY + (RADAR_R + 28) * Math.sin(radarAngle(i)));
            txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('dominant-baseline', 'middle');
            txt.setAttribute('class', 'radar-label'); txt.setAttribute('data-id', i);
            txt.setAttribute('fill', 'var(--text-main)');
            labels.appendChild(txt);
        });
        updateRadarLabels();
        const svg = $('radar-svg');
        if (!svg) { animateRadar(); return; }
        let animated = false;
        const run = () => { if (animated) return; animated = true; animateRadar(); };
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) { run(); io.disconnect(); } }); }, { threshold: 0.2 });
            io.observe(svg);
        } else { run(); }
    }

    function updateRadarLabels() {
        document.querySelectorAll('.radar-label').forEach(el => {
            const d = radarData[Number(el.getAttribute('data-id'))];
            if (d) el.textContent = currentLang === 'en' ? d.en : d.zh;
        });
    }

    function animateRadar() {
        const area = $('radar-value-area');
        if (!area) return;
        const apply = (e) => {
            area.setAttribute('points', radarData.map((d, i) => {
                const rr = RADAR_R * d.val * e;
                return `${RADAR_CX + rr * Math.cos(radarAngle(i))},${RADAR_CY + rr * Math.sin(radarAngle(i))}`;
            }).join(' '));
        };
        if (prefersReducedMotion()) { apply(1); return; }
        const start = performance.now(), DURATION = 1200;
        function frame(now) {
            const p = Math.min((now - start) / DURATION, 1);
            const e = 1 - Math.pow(1 - p, 3);
            apply(e);
            if (p < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    function makeFallbackSvg(title) {
        const safeTitle = String(title).replace(/[<>&"]/g, '');
        const isLight = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        const bg = isLight ? '#f3f4f6' : '#0a0a0a';
        const fg = isLight ? '#111111' : '#ffffff';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="${bg}"/><text x="300" y="200" fill="${fg}" font-family="monospace" font-size="20" text-anchor="middle" dominant-baseline="middle" opacity="0.7">${safeTitle}</text></svg>`;
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    /* 精选作品 = GitHub 账号 loopzlx 最近有推送的前 3 个仓库（非 fork、未归档）；5 分钟会话缓存，失败给出入口卡片 */
    const GH_USER = 'loopzlx';
    const LANG_COLORS = { JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#563d7c', Python: '#3572A5', Go: '#00ADD8', Rust: '#dea584', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600', Java: '#b07219', Lua: '#000080', Shell: '#89e051' };
    function escH(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    async function fetchTopRepos() {
        const K = 'lzx.repos.cache';
        try { const c = JSON.parse(sessionStorage.getItem(K) || 'null'); if (c && Date.now() - c.t < 300000) return c.v; } catch (e) {}
        /* 数据由 tools/build-repos.mjs 在构建时抓成同源 JSON，首屏不再打 api.github.com（未登录会 403 限流） */
        const r = await fetch('data/repos.json', { cache: 'no-cache' });
        if (!r.ok) throw new Error('http ' + r.status);
        const payload = await r.json();
        const all = Array.isArray(payload) ? payload : (payload.repos || []);
        const v = (Array.isArray(all) ? all : []).filter(x => !x.fork && !x.archived).slice(0, 3).map(x => ({ name: x.name, desc: x.description || '', lang: x.language || '', stars: x.stargazers_count || 0, forks: x.forks_count || 0, url: x.html_url, pushed: x.pushed_at, home: x.homepage || '' }));
        try { sessionStorage.setItem(K, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
        return v;
    }
    function repoCard(x) {
        const col = LANG_COLORS[x.lang] || 'var(--primary)';
        const d = x.pushed ? new Date(x.pushed).toLocaleDateString(currentLang === 'zh' ? 'zh-CN' : 'en-US') : '';
        return `<a class="project-item repo-card reveal glass-card rounded-2xl overflow-hidden group" data-act="repo" href="${escH(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escH(x.name)}">
            <div class="p-6 md:p-8 flex flex-col h-full min-h-[190px]">
                <div class="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest mb-3" style="color:var(--primary-ink)"><i class="fab fa-github"></i><span>${GH_USER}</span></div>
                <h3 class="text-lg md:text-xl font-bold text-white mb-2 tracking-wide break-words">${escH(x.name)}</h3>
                <p class="text-gray-400 text-sm font-light mb-4 flex-1">${escH(x.desc) || '<span style="opacity:.5">—</span>'}</p>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-400 font-mono">
                    ${x.lang ? `<span><i class="repo-dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${col};margin-right:5px"></i>${escH(x.lang)}</span>` : ''}
                    <span><i class="fas fa-star"></i> ${x.stars}</span><span><i class="fas fa-code-branch"></i> ${x.forks}</span>
                    ${d ? `<span style="margin-left:auto">${escH(d)}</span>` : ''}
                </div>
            </div></a>`;
    }
    async function initRepos(grid) {
        const f = document.querySelector('#projects .filter-btn'); if (f && f.parentElement) f.parentElement.style.display = 'none';
        const h = document.querySelector('#projects h2');
        if (h) biText(h, 'GitHub 仓库', 'GitHub Repositories');
        grid.innerHTML = '<p class="text-gray-400 text-sm font-mono" id="repo-state">loading…</p>';
        try {
            const list = await fetchTopRepos();
            if (!list.length) throw new Error('empty');
            grid.innerHTML = list.map(repoCard).join('');
            hydrateBi(grid);
            grid.querySelectorAll('.reveal').forEach(el => el.classList.add('active', 'visible', 'is-visible', 'in'));
        } catch (e) {
            grid.innerHTML = `<a class="project-item repo-card glass-card rounded-2xl overflow-hidden" data-act="repo" href="https://github.com/${GH_USER}?tab=repositories" target="_blank" rel="noopener noreferrer"><div class="p-6 md:p-8"><h3 class="text-lg font-bold text-white mb-2">github.com/${GH_USER}</h3><p class="text-gray-400 text-sm" data-bi-zh="暂时读取不到仓库列表，点此打开 GitHub ↗" data-bi-en="Could not load repositories right now — open GitHub ↗">${currentLang === 'zh' ? '暂时读取不到仓库列表，点此打开 GitHub ↗' : 'Could not load repositories right now — open GitHub ↗'}</p></div></a>`;
            hydrateBi(grid);
        }
    }

    function initProjects() {
        const grid = $('project-grid');
        if (!grid) return;
        if (window.LZX_LOCAL_PROJECTS !== true) { initRepos(grid); return; }
        grid.innerHTML = projectList.map((p) => `
            <div class="project-item reveal glass-card rounded-2xl md:rounded-[2.5rem] overflow-hidden group" data-category="${p.cat}" data-act="${p.act || ''}" role="button" tabindex="0" aria-label="${p.title}">
                <div class="h-48 md:h-60 bg-gray-800 relative overflow-hidden">
                    <img src="${p.imgCyber}" data-cyber="${p.imgCyber}" data-sneaker="${p.imgSneaker}" alt="${p.title}" loading="lazy" width="600" height="400" class="w-full h-full object-cover">
                </div>
                <div class="p-6 md:p-8">
                    <h3 class="text-lg md:text-xl font-bold text-white mb-2 uppercase tracking-wide">${p.title}</h3>
                    <p class="text-gray-400 text-sm font-light mb-0" data-bi-zh="${p.zh}" data-bi-en="${p.en}">${p.en}</p>
                    <span class="project-open" data-bi-zh="打开 ↗" data-bi-en="OPEN ↗">OPEN ↗</span>
                </div>
            </div>`).join('');
        hydrateBi(grid);
        const run = (card) => { const fn = PROJECT_ACTIONS[card.dataset.act]; if (fn) { try { fn(); addLog('Open: ' + (card.getAttribute('aria-label') || card.dataset.act)); } catch (e) {} } };
        grid.addEventListener('click', (e) => { const c = e.target.closest('.project-item'); if (c) run(c); });
        grid.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const c = e.target.closest('.project-item'); if (c) { e.preventDefault(); run(c); } });
        grid.querySelectorAll('img').forEach(img => {
            img.addEventListener('error', function handler() {
                this.removeEventListener('error', handler);
                this.classList.add('is-fallback');
                this.src = makeFallbackSvg(this.alt);
            });
        });
    }

    function updateProjectImages() {
        const isLightTheme = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        document.querySelectorAll('.project-item img').forEach(img => {
            if (img.classList.contains('is-fallback')) return;
            const newSrc = isLightTheme ? img.dataset.sneaker : img.dataset.cyber;
            if (img.src !== newSrc && newSrc) {
                // 预载成功后一次性替换：不做淡出淡入，避免切主题时画面“闪一下”
                const tempImg = new Image();
                tempImg.onload = () => {
                    img.style.transition = 'none';
                    img.src = newSrc;
                    img.style.opacity = '1';
                    requestAnimationFrame(() => { img.style.transition = ''; });
                };
                tempImg.onerror = () => {
                    /* 外链图（unsplash）偶发抖动：先重试一次再报，避免日志里莫名出现 Warning */
                    if (!tempImg.dataset.retry) { tempImg.dataset.retry = '1'; tempImg.src = newSrc; return; }
                    addLog('Warning: Image load failed');
                };
                tempImg.src = newSrc;
            }
        });
    }

    function initFilters() {
        const btns = document.querySelectorAll('.filter-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', () => {
                btns.forEach(b => { b.classList.remove('active', 'text-white'); b.classList.add('text-gray-500'); b.setAttribute('aria-pressed', 'false'); });
                btn.classList.add('active', 'text-white'); btn.classList.remove('text-gray-500'); btn.setAttribute('aria-pressed', 'true');
                const filter = btn.dataset.filter;
                document.querySelectorAll('.project-item').forEach(item => {
                    item.style.display = (filter === 'all' || item.dataset.category === filter) ? '' : 'none';
                });
                addLog('Filter: ' + String(filter).toUpperCase());
            });
        });
    }

    function createD(text, isSelf) {
        if (!dCont) return;
        const el = document.createElement('div');
        el.className = 'danmaku-item';
        el.textContent = text;
        const top = Math.random() * 60 + 5, dur = Math.random() * 5 + 10;
        const reduceMotion = prefersReducedMotion();
        const actualDur = reduceMotion ? 6 : dur;
        el.style.top = top + '%';
        el.style.animationDuration = actualDur + 's';
        if (isSelf) {
            el.style.color = 'var(--secondary)';
            el.style.fontSize = '18px';
            if(!['theme-sneaker', 'theme-paper'].includes(currentTheme)) el.style.textShadow = '0 0 10px var(--secondary)';
        }
        dCont.appendChild(el);
        setTimeout(() => el.remove(), actualDur * 1000);
    }

    const IS_COARSE = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || window.innerWidth < 820;
    let matrixCell = 18;
    let matrixGlyph = String.fromCharCode(Math.floor(Math.random() * 128));
    let matrixLast = 0;
    function layerOpen() {
        return document.body.classList.contains('osu-open')
            || document.body.classList.contains('cmdk-open')
            || document.body.classList.contains('gamehub-open')
            || document.body.classList.contains('celeste-open');
    }
    function initMatrix() {
        if (!mCanvas || !mCtx) return;
        // 移动端 / 触屏设备降低渲染分辨率与列密度，省电省帧
        const dpr = Math.min(window.devicePixelRatio || 1, IS_COARSE ? 1.4 : 2);
        const w = window.innerWidth, h = window.innerHeight;
        mCanvas.width = Math.floor(w * dpr);
        mCanvas.height = Math.floor(h * dpr);
        mCanvas.style.width = w + 'px';
        mCanvas.style.height = h + 'px';
        mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        matrixCell = IS_COARSE ? 22 : 18;
        const cols = Math.max(1, Math.floor(w / matrixCell));
        mDrops = new Array(cols).fill(1);
    }

    function refreshMatrixColor() {
        try {
            const c = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
            matrixColor = c || '#8a2be2';
            if(['theme-sneaker', 'theme-paper'].includes(currentTheme)) matrixColor = '#9ca3af';
        } catch (e) { matrixColor = '#8a2be2'; }
    }

    function lowPower() { return !!(window.LZXPower && window.LZXPower.on()); }
    function scheduleMatrix() { if (matrixRunning && !matrixRaf && !document.hidden && !layerOpen() && !lowPower()) matrixRaf = requestAnimationFrame(drawMatrix); }
    function startMatrix() {
        if (matrixRunning || !mCtx) return;
        if (prefersReducedMotion()) { addLog('System: Motion reduced — matrix stream skipped'); return; }
        matrixRunning = true;
        initMatrix();
        refreshMatrixColor();
        mCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        scheduleMatrix();
    }

    function drawMatrix(ts) {
        matrixRaf = null;
        if (!matrixRunning || !mCtx || document.hidden || layerOpen() || lowPower()) return;
        matrixRaf = requestAnimationFrame(drawMatrix);
        // 限帧：移动端 30fps，桌面 50fps（肉眼足够，省一半以上绘制开销）
        const budget = IS_COARSE ? 1000 / 24 : 1000 / 40;
        const now = ts || performance.now();
        if (now - matrixLast < budget - 1) return;
        matrixLast = now;
        const w = window.innerWidth, h = window.innerHeight;
        const cell = matrixCell;
        const isLight = ['theme-sneaker', 'theme-paper'].includes(currentTheme);
        mCtx.fillStyle = isLight ? 'rgba(243,244,246,0.1)' : 'rgba(0,0,0,.05)';
        mCtx.fillRect(0, 0, w, h);
        matrixGlyph = String.fromCharCode(32 + Math.floor(Math.random() * 94));
        mCtx.fillStyle = matrixColor;
        mCtx.font = cell + 'px monospace';
        for (var i = 0; i < mDrops.length; i++) {
            var y = mDrops[i];
            mCtx.fillText(matrixGlyph, i * cell, y * cell);
            if (y * cell > h && Math.random() > 0.975) { mDrops[i] = 0; }
            mDrops[i]++;
        }
    }

    function stopMatrix() {
        matrixRunning = false;
        if (matrixRaf) cancelAnimationFrame(matrixRaf);
        matrixRaf = null;
    }
    document.addEventListener('visibilitychange', function () {
        if (document.hidden && matrixRaf) { cancelAnimationFrame(matrixRaf); matrixRaf = null; }
        else scheduleMatrix();
    });
    document.addEventListener('lzx:power', () => { if (lowPower()) { if (matrixRaf) { cancelAnimationFrame(matrixRaf); matrixRaf = null; } } else scheduleMatrix(); });
    if (window.MutationObserver) new MutationObserver(scheduleMatrix).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    function resetGravity() { document.querySelectorAll('.gravity-applied').forEach(el => { el.style.transform = ''; el.classList.remove('gravity-applied'); }); }

    function resetAll() {
        document.documentElement.className = 'theme-cyber scroll-smooth';
        currentTheme = 'theme-cyber';
        document.body.style.filter = 'none';
        document.body.style.animation = 'none';
        if (logMode) logMode.textContent = 'STABLE';
        stopMatrix();
        refreshMatrixColor();
        if (mCanvas) { mCanvas.style.opacity = '0'; mCanvas.style.background = 'transparent'; }
        if (discoTimer) { clearInterval(discoTimer); discoTimer = null; }
        if (gravityTimer) { clearTimeout(gravityTimer); gravityTimer = null; }
        if (glitchTimer) { clearTimeout(glitchTimer); glitchTimer = null; }
        if (vibrateTimer) { clearTimeout(vibrateTimer); vibrateTimer = null; }
        if (echoTimer) { clearTimeout(echoTimer); echoTimer = null; }
        resetGravity();
        document.querySelectorAll('[data-original]').forEach(node => { node.textContent = node.dataset.original; delete node.dataset.original; });
        document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = ''; });
        document.documentElement.style.removeProperty('--primary');
        document.documentElement.style.removeProperty('--secondary');
        updateProjectImages();
        localStorage.setItem('theme', 'theme-cyber');
        addLog('System: All parameters reset');
    }

    /* 覆盖层（osu / gamehub / celeste）的顶栏也要能切主题，这里把 switchTheme 暴露出去 */
    window.CyberTheme = {
        next: function () { switchTheme(); return currentTheme; },
        set: function (name) {
            if (name !== 'auto' && !themes.includes(name)) return currentTheme;
            switchThemeTo(name);
            addLog('Theme: ' + name.replace('theme-', '').toUpperCase());
            return currentTheme;
        },
        current: function () { return currentTheme; },
        mode: function () { return themeMode; },
        list: themes
    };

    /* auto 模式下系统改深浅色，页面跟着换（只在 auto 时生效，手动选过就不插手） */
    if (window.matchMedia) {
        const mq = matchMedia('(prefers-color-scheme: light)');
        const onScheme = () => {
            if (themeMode !== 'auto') return;
            if (resolveTheme('auto') !== currentTheme) switchThemeTo('auto');
        };
        if (mq.addEventListener) mq.addEventListener('change', onScheme);
        else if (mq.addListener) mq.addListener(onScheme);
    }

    /* 切换风格时的渐变过渡：旧主题底色 → 旧主色 → 新底色 的对角渐变扫过并淡出（reduce-motion 时跳过） */
    function themeGradient(snap) {
        try {
            if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            if (localStorage.getItem('lzx.themefade') === 'off') return;
            const cs = getComputedStyle(document.documentElement);
            const nb = (cs.getPropertyValue('--bg-base') || '#000').trim();
            const old = document.getElementById('lzx-theme-fade'); if (old) old.remove();
            const el = document.createElement('div'); el.id = 'lzx-theme-fade';
            el.style.cssText = 'position:fixed;inset:0;z-index:9990;pointer-events:none;opacity:1;background-size:300% 300%;background-position:0% 50%;' +
                'background-image:linear-gradient(120deg,' + snap.bg + ' 0%,' + snap.p + ' 38%,' + snap.s + ' 52%,' + nb + ' 70%,' + nb + ' 100%);' +
                'transition:background-position .75s cubic-bezier(.4,0,.2,1),opacity .55s ease .25s';
            document.body.appendChild(el);
            requestAnimationFrame(() => requestAnimationFrame(() => { el.style.backgroundPosition = '100% 50%'; el.style.opacity = '0'; }));
            setTimeout(() => el.remove(), 1100);
        } catch (e) {}
    }
    function themeSnap() {
        const cs = getComputedStyle(document.documentElement), g = (k, d) => (cs.getPropertyValue(k) || d).trim() || d;
        return { bg: g('--bg-base', '#000'), p: g('--primary', '#8a2be2'), s: g('--secondary', '#ff69b4') };
    }

    function switchTheme() {
        const html = document.documentElement;
        const snap = themeSnap();
        muteTransitions();
        html.classList.remove(currentTheme);
        let idx = themes.indexOf(currentTheme);
        idx = (idx + 1) % themes.length;
        currentTheme = themes[idx];
        html.classList.add(currentTheme);
        localStorage.setItem('theme', currentTheme);
        themeGradient(snap);
        document.body.classList.remove('hacker-mode');
        if (matrixRunning) refreshMatrixColor();
        document.querySelectorAll('.radar-label').forEach(el => el.setAttribute('fill', 'var(--text-main)'));
        updateProjectImages();
        addLog('Theme: Switched to ' + currentTheme.replace('theme-', '').toUpperCase());
    }

    /* ---------- 站内搜索（/s 关键词）：博客文章 + html/ 下的静态页 ---------- */
    let SEARCH_IDX = null;
    async function loadIndex() {
        if (SEARCH_IDX) return SEARCH_IDX;
        try {
            const r = await fetch('data/search-index.json', { cache: 'no-cache' });
            if (!r.ok) throw 0;
            SEARCH_IDX = (await r.json()).items || [];
        } catch (e) { SEARCH_IDX = []; }
        return SEARCH_IDX;
    }
    function score(it, words) {
        const hay = it.text || '';
        let n = 0;
        for (const w of words) {
            if (hay.indexOf(w) < 0) return 0;
            n += (it.t || '').toLowerCase().indexOf(w) >= 0 ? 3 : 1;
        }
        return n;
    }
    async function searchSite(q) {
        q = String(q || '').trim();
        if (!q) { addLog(TL('用法：/s <关键词>  （搜索博客与全站页面）', 'Usage: /s <keyword>  (search posts and site pages)')); return; }
        if (!logContent) return;
        addLog('Search: "' + q + '"');
        const items = await loadIndex();
        if (!items.length) { addLog('Error: search index unavailable'); return; }
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const hits = items.map(it => ({ it, s: score(it, words) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
        if (!hits.length) { addLog('No results for "' + q + '"'); return; }
        const box = document.createElement('div');
        box.className = 'lzx-sr';
        hits.forEach(({ it }) => {
            const row = document.createElement('a');
            row.className = 'lzx-sr-row';
            row.href = it.k === 'post' ? 'blog/index.html' + it.u : it.u;
            row.innerHTML = '<b>' + String(it.t).replace(/[<>&]/g, '') + '</b>' +
                '<em>' + (it.d || '') + '</em>' +
                '<i>' + (it.k === 'post' ? 'BLOG' : 'PAGE') + '</i>';
            row.addEventListener('click', (e) => {
                if (it.k === 'post' && window.BlogWarp) { e.preventDefault(); window.BlogWarp.open(it.u.replace(/^#/, '')); }
                else if (it.k === 'post') { e.preventDefault(); location.href = 'blog/index.html' + it.u; }
            });
            box.appendChild(row);
        });
        logContent.appendChild(box);
        logContent.scrollTop = logContent.scrollHeight;
        while (logContent.children.length > 100) logContent.removeChild(logContent.firstChild);
    }

    /* ---- 本地错误日志（最近 20 条，/errors 查看）+ 存档导出提醒（/remind） ---- */
    (function () {
        const K = 'lzx.errlog';
        function push(m) { try { const a = JSON.parse(localStorage.getItem(K) || '[]'); a.push({ t: Date.now(), m: String(m).slice(0, 160) }); localStorage.setItem(K, JSON.stringify(a.slice(-20))); } catch (e) {} }
        window.addEventListener('error', (e) => { if (e.message) push(e.message + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0)); });
        window.addEventListener('unhandledrejection', (e) => push('promise: ' + (e.reason && e.reason.message || e.reason)));
        setTimeout(() => {
            try {
                const r = JSON.parse(localStorage.getItem('lzx.backup.remind') || 'null');
                if (!r || !r.on) return;
                const last = +localStorage.getItem('lzx.backup.last') || 0, days = r.days || 30;
                if (Date.now() - last > days * 864e5) addLog(TL('提醒：已超过 ' + days + ' 天没有导出存档码（控制台的「存档」分区可导出；/remind off 关闭）', 'Reminder: no save export for over ' + days + ' days (export from the console Save tab; /remind off to stop)'));
            } catch (e) {}
        }, 4000);
    })();

    /* /open 与 /goto 共用的目标表：返回 true 表示已打开，false 表示模块尚未就绪 */
    const OPEN_TARGETS = {
        osu: () => { commands['/warp']('osu'); return true; },
        gamehub: () => { commands['/warp']('gamehub'); return true; },
        celeste: () => { commands['/warp']('celeste'); return true; },
        tools: () => !!(window.ToolsWarp && window.ToolsWarp.open) && (window.ToolsWarp.open(), true),
        photos: () => !!(window.PhotosWarp && window.PhotosWarp.open) && (window.PhotosWarp.open(), true),
        blog: () => !!(window.BlogWarp && window.BlogWarp.open) && (window.BlogWarp.open(), true),
        glyph: () => !!(window.GlyphWarp && window.GlyphWarp.open) && (window.GlyphWarp.open(), true),
        wiki: () => { openWiki(); return true; },
        about: () => !!(window.AboutWarp && window.AboutWarp.open) && (window.AboutWarp.open(), true),
        achievements: () => !!(window.LZXAchWall && window.LZXAchWall.open) && (window.LZXAchWall.open(), true),
        save: () => !!(window.LZXTool && window.LZXTool.open) && (window.LZXTool.open('save'), true),
        projects: () => { location.href = 'html/projects/projects.html'; return true; }
    };

    const commands = {
        '/errors': (arg) => {
            if (String(arg || '').trim() === 'clear') { try { localStorage.removeItem('lzx.errlog'); } catch (e) {} addLog('Errors: cleared'); return; }
            let a = []; try { a = JSON.parse(localStorage.getItem('lzx.errlog') || '[]'); } catch (e) {}
            if (!a.length) { addLog('Errors: none recorded'); return; }
            a.slice(-5).forEach((x) => addLog('Err ' + new Date(x.t).toLocaleString() + ' · ' + x.m));
            if (a.length > 5) addLog(TL('错误：共 ' + a.length + ' 条，仅显示最近 5 条（/errors clear 清空）', 'Errors: ' + a.length + ' total, showing the latest 5 (/errors clear to wipe)'));
        },
        '/remind': (arg) => {
            const v = String(arg || '').trim().toLowerCase();
            let r = {}; try { r = JSON.parse(localStorage.getItem('lzx.backup.remind') || '{}') || {}; } catch (e) {}
            if (v === 'off') r.on = false; else if (v === 'on' || !v) r.on = true; else if (/^\d{1,3}$/.test(v)) { r.on = true; r.days = Math.max(1, +v); }
            else { addLog(TL('用法：/remind on|off|<天数>', 'Usage: /remind on|off|<days>')); return; }
            try { localStorage.setItem('lzx.backup.remind', JSON.stringify(r)); } catch (e) {}
            addLog(TL('提醒：' + (r.on ? '每 ' + (r.days || 30) + ' 天提醒导出存档' : '关闭'), 'Reminder: ' + (r.on ? 'every ' + (r.days || 30) + ' days' : 'off')));
        },
        '/projects': () => { addLog('Opening projects…'); location.href = 'html/projects/projects.html'; },
        /* /root 已移除：强制切 hacker 主题会破坏当前主题观感 */
        '/matrix': () => { startMatrix(); if (mCanvas) { mCanvas.style.opacity = '1'; } refreshMatrixColor(); addLog('System: Matrix stream engaged'); },
        '/echo': () => {
            document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = '5px 5px 0 var(--primary), -5px -5px 0 var(--secondary)'; });
            addLog('Effect: Visual echo synchronized');
            if (echoTimer) clearTimeout(echoTimer);
            echoTimer = setTimeout(() => { document.querySelectorAll('h1, h2, .glass-card').forEach(el => { el.style.textShadow = ''; }); echoTimer = null; }, 10000);
        },
        '/wiki': () => { addLog('Opening wiki…'); openWiki(); },
        '/blog': () => {
            if (window.BlogWarp) { window.BlogWarp.open(); addLog('Warp: blog mounted (in-page)'); }
            else { addLog('Error: blog offline'); }
        },
        '/glyph': () => {
            if (window.GlyphWarp) { window.GlyphWarp.open(); addLog('Warp: glyph engine mounted (in-page)'); }
            else { addLog('Error: glyph offline'); }
        },
        '/about': () => {
            if (window.AboutWarp) { window.AboutWarp.open(); addLog('Warp: about mounted (in-page)'); }
            else { addLog('Error: about offline'); }
        },
        '/s': (arg) => { searchSite(arg); },
        '/search': (arg) => { searchSite(arg); },
        '/admin': () => {
            addLog('Auth: redirecting to admin…');
            location.href = 'admin.html';
        },
        '/vibrate': () => {
            document.body.style.animation = 'shake .2s infinite';
            if (vibrateTimer) clearTimeout(vibrateTimer);
            vibrateTimer = setTimeout(() => { document.body.style.animation = 'none'; vibrateTimer = null; }, 3000);
            addLog('Warning: Shake active');
        },
        '/gravity': () => {
            document.querySelectorAll('.reveal, .glass-card, .project-item, h1, h2, p, img').forEach(el => {
                el.classList.add('gravity-applied');
                el.style.transform = `translate(${(Math.random() - 0.5) * 400}px, ${Math.random() * 400}px) rotate(${(Math.random() - 0.5) * 180}deg)`;
            });
            if (gravityTimer) clearTimeout(gravityTimer);
            gravityTimer = setTimeout(() => { resetGravity(); gravityTimer = null; }, 5000);
            addLog('Warning: Gravity engine failure');
        },
        '/glitch': () => {
            document.body.style.filter = 'contrast(1.5) saturate(2) hue-rotate(45deg)';
            document.body.style.animation = 'v-flicker .06s infinite';
            if (glitchTimer) clearTimeout(glitchTimer);
            glitchTimer = setTimeout(() => { document.body.style.filter = 'none'; document.body.style.animation = 'none'; glitchTimer = null; }, 3000);
            addLog('Critical: Data corruption detected');
        },
        '/binary': () => {
            document.querySelectorAll('h1, h2, p, a, span').forEach(node => {
                if (node.closest('#log-window') || node.id === 'typing-text' || node.id === 'logo-main' || node.children.length > 0 || node.dataset.original) return;
                node.dataset.original = node.textContent;
                node.textContent = node.textContent.replace(/[^\s]/g, () => Math.floor(Math.random() * 10));
            });
            addLog('System: Language deconstructed');
        },
        '/warp': (arg) => {
            const target = String(arg || '').toLowerCase().replace('!', '').trim();
            if (target === 'osu') {
                if (window.OsuWarp && window.OsuWarp.open) {
                    window.OsuWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('osu');
                    addLog('Warp: osu! kernel mounted (in-page)');
                } else {
                    addLog('Error: osu! kernel offline');
                }
            } else if (target === 'gamehub' || target === 'game') {
                if (window.GameHubWarp && window.GameHubWarp.open) {
                    window.GameHubWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('gamehub');
                    addLog('Warp: gamehub mounted (in-page)');
                } else {
                    addLog('Error: gamehub offline');
                }
            } else if (target === 'celeste') {
                if (window.CelesteWarp) {
                    window.CelesteWarp.open();
                    if (window.LZXAch) window.LZXAch.visit('celeste');
                    addLog('Warp: celeste mounted (in-page)');
                } else {
                    addLog('Error: celeste offline');
                }
            } else { addLog('Error: Unknown warp target — try "warp osu / warp gamehub / warp celeste"'); }
        },
        '/exit': () => { resetAll(); addLog('Session reset'); },
        '/help': () => {
            const keys = Object.keys(commands).filter(k => k !== '/help').sort();
            const grid = document.createElement('div');
            grid.className = 'cmd-grid';
            keys.forEach(k => {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'cmd-cell';
                cell.title = (currentLang === 'zh' ? '点击填入 ' : 'Click to fill in ') + k;
                const b = document.createElement('b'); b.textContent = k;
                const pd = PALETTE_DESC[k];
                const desc = pd ? (currentLang === 'zh' ? pd[0] : pd[1]) : '';
                const sp = document.createElement('span'); sp.textContent = desc || '—';
                cell.append(b, sp);
                cell.addEventListener('click', () => {
                    const el = $('danmaku-input');
                    if (!el) return;
                    el.value = k + ' ';
                    el.focus({ preventScroll: true });
                    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
                });
                grid.appendChild(cell);
            });
            addLogBlock('Available commands · ' + keys.length, grid, 'Click a command to fill it in.');
            addLog(TL('播放器快捷键：Space 播放/暂停 · ← → ±5 秒 · ↑ ↓ 音量 · M 静音（输入框里不触发）', 'Player keys: Space play/pause · ← → seek 5s · ↑ ↓ volume · M mute (not while typing)'));
        },

        /* ---- 实用命令（v4.9） ---- */
        '/ls': () => {
            addLog('Modules: osu! · gamehub · celeste · tools · photos · glyph · wiki · about');
            addLog('Jump with /open <target> or /goto <target>');
        },
        '/goto': (arg) => {
            const t = String(arg || '').toLowerCase().replace('!', '').trim();
            if (t === 'home' || t === 'top') { resetAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); addLog('Warp: home'); return; }
            if (t === 'game') { commands['/warp']('gamehub'); return; }
            if (t === 'osu' || t === 'gamehub' || t === 'celeste') { commands['/warp'](t); return; }
            if (OPEN_TARGETS[t]) { commands['/open'](t); return; }
            addLog('Error: /goto <osu|gamehub|celeste|tools|photos|blog|glyph|wiki|about|achievements|projects|home>');
        },
        '/open': (arg) => {
            const t = String(arg || '').toLowerCase().replace(/^#/, '').replace('!', '').trim();
            if (!t || !OPEN_TARGETS[t]) {
                addLog('Usage: /open <' + Object.keys(OPEN_TARGETS).join('|') + '>');
                return;
            }
            const ok = OPEN_TARGETS[t]();
            if (!ok) addLog('Error: ' + t + ' offline');
        },
        '/play': (arg) => {
            const P = window.CyberAudioPlayer;
            if (!P || !P.tracks) { addLog('Error: player offline'); return; }
            const list = P.tracks();
            if (!list.length) { addLog('Error: playlist empty'); return; }
            const q = String(arg || '').trim().toLowerCase();
            if (!q) {
                const cur = P.state ? P.state().title : '';
                addLog('Now: ' + (cur || '—'));
                addLog('Usage: /play <song or artist>');
                return;
            }
            const i = list.findIndex(x => String(x).toLowerCase().includes(q));
            if (i < 0) {
                addLog('No track matches "' + q + '"');
                addLog('Tracks: ' + list.slice(0, 6).join(' · ') + (list.length > 6 ? ' …' : ''));
                return;
            }
            P.playIndex(i);
            addLog('Playing: ' + list[i]);
        },
        '/theme': (arg) => {
            const ids = { cyber: 'theme-cyber', ocean: 'theme-ocean', sunset: 'theme-sunset', sweet: 'theme-sweet-pink', paper: 'theme-paper', brutal: 'theme-brutal' };
            const alias = { swiss: 'paper', 'sweet-pink': 'sweet', pink: 'sweet', 'neo-brutalism': 'brutal' };
            let t = String(arg || '').toLowerCase().replace('theme-', '').trim();
            if (alias[t]) t = alias[t];
            if (!t) { addLog('Themes: ' + Object.keys(ids).join(' · ')); return; }
            if (!ids[t]) { addLog('Error: unknown theme, try /theme ' + Object.keys(ids).join('|')); return; }
            switchThemeTo(ids[t]);
            addLog('Theme: Switched to ' + t.toUpperCase());
        },
        '/lang': (arg) => {
            const t = String(arg || '').toLowerCase().trim();
            if (t !== 'zh' && t !== 'en') { addLog('Usage: /lang zh|en'); return; }
            setLang(t);
        },
        '/ach': (arg) => {
            if (!window.LZXAch) { addLog('Error: achievements offline'); return; }
            const n = window.LZXAch.count(), total = window.LZXAch.total();
            const plain = String(arg || '').trim().toLowerCase() === 'list' || !window.LZXAchWall;
            if (!plain) {
                window.LZXAchWall.open();
                addLog('Achievements: ' + n + '/' + total + TL(' · 已打开成就墙（/ach list 看文本列表）', ' · wall opened (/ach list for text)'));
                return;
            }
            addLog('Achievements: ' + n + '/' + total);
            window.LZXAch.list().forEach(a => {
                if (a.at) addLog('  [' + a.id + '] ' + a.zh + ' — ' + a.desc);
            });
        },
        '/stats': () => {
            const rows = [];
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!/best|pb|record|high/i.test(k)) continue;
                    let v = localStorage.getItem(k);
                    if (v && v.length > 26) { try { v = JSON.stringify(JSON.parse(v)); } catch (e) {} }
                    rows.push(k + ' = ' + String(v).slice(0, 40));
                }
            } catch (e) {}
            addLog('Local records: ' + (rows.length || 0));
            rows.slice(0, 8).forEach(r => addLog('  ' + r));
            if (!rows.length) addLog('  (none yet — go play something)');
        },
        '/clear': () => {
            if (logContent) logContent.innerHTML = '';
            addLog('Log cleared');
        },
        '/whoami': () => {
            let visits = 0;
            try { visits = parseInt(localStorage.getItem('lzx.visits') || '0', 10) + 1; localStorage.setItem('lzx.visits', String(visits)); } catch (e) {}
            addLog('guest@loopzlx — uid ' + (localStorage.getItem('lzx.uid') || 'anonymous'));
            addLog('Shell: LZX-KERNEL · visits: ' + visits);
        },
        '/date': () => {
            const d = new Date();
            addLog('Local time: ' + d.toString().replace(/ GMT.*/, '') + ' (UTC' + (d.getTimezoneOffset() <= 0 ? '+' : '-') + Math.abs(d.getTimezoneOffset() / 60) + ')');
        },
        '/uptime': () => {
            const t = Math.round(performance.now() / 1000);
            addLog('Session uptime: ' + Math.floor(t / 60) + 'm ' + (t % 60) + 's');
        },
        '/coffee': () => {
            addLog('       ( (');
            addLog('        ) )');
            addLog('      ........');
            addLog('      |      |]');
            addLog('      \\      /');
            addLog('       `----\'');
            addLog('Now brewing. Caffeine module engaged.');
        },
        '/diag': async () => {
            if (!window.LZXTool) { addLog('Error: diagnostics offline'); return; }
            addLog('Running self-check…');
            var r = await window.LZXTool.diag();
            addLog('Self-check: ' + (r.bad ? r.bad + ' FAILED / ' : '') + r.ok + ' OK');
            r.rows.forEach(function (row) {
                addLog('  ' + (row.state === 'ok' ? '[ok]  ' : row.state === 'warn' ? '[warn]' : '[FAIL]') + ' ' + row.name + (row.detail ? ' — ' + row.detail : ''));
            });
            if (r.bad) addLog(TL('提示：控制台「自检」分区可以复制完整报告', 'Hint: copy the full report from the console Diag tab'));
        },
        '/about': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('about');
            addLog('Panel: about / shortcuts');
        },
        '/save': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog(TL('面板：存档（导出 / 导入）', 'Panel: save (export / import)'));
        },
        '/load': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog(TL('提示：在「存档」分区粘贴旧存档，先校验再导入', 'Hint: paste an old save in the Save tab, validate, then import'));
        },
        '/pb': () => {
            var rows = [];
            try {
                var opb = JSON.parse(localStorage.getItem('osu.best.v2') || '{}');
                var n = Object.keys(opb).length;
                var mx = 0;
                Object.keys(opb).forEach(function (k) { var v = opb[k]; var sc = (v && typeof v === 'object') ? (v.score || 0) : v; if (sc > mx) mx = sc; });
                rows.push(['osu!', n + TL(' 张图 · 最高 ', ' maps · best ') + (mx ? mx.toLocaleString() : '—')]);
            } catch (e) {}
            try {
                var cpb = JSON.parse(localStorage.getItem('celeste.pb.v1') || '{}');
                Object.keys(cpb).forEach(function (k) { rows.push(['celeste · ' + k, (parseFloat(cpb[k]) || 0).toFixed(2) + 's']); });
            } catch (e) {}
            [['2048', 'gh_2048_best'], ['snake', 'gh_snake_best'], ['mines', 'gh_mines_best']].forEach(function (p) {
                var v = localStorage.getItem(p[1]);
                if (v != null) rows.push([p[0], v]);
            });
            addLog('Personal bests:');
            if (!rows.length) addLog('  (none yet — go play something)');
            rows.forEach(function (r) { addLog('  ' + r[0] + ' — ' + r[1]); });
        },
        '/reset-ach': (arg) => {
            if (!window.LZXAch) { addLog('Error: achievements offline'); return; }
            if (String(arg || '').trim().toLowerCase() !== 'yes') { addLog(TL('警告：/reset-ach yes 会把成就清空', 'Warning: /reset-ach yes wipes achievements')); return; }
            window.LZXAch.reset();
            addLog('Achievements reset');
        }
    };

    /* 切主题时短暂关掉所有过渡：避免整页元素同时渐变、出现“闪一下”的观感 */
    let themeNoTransTimer = null;
    function muteTransitions() {
        const html = document.documentElement;
        html.classList.add('lzx-notrans');
        if (themeNoTransTimer) clearTimeout(themeNoTransTimer);
        themeNoTransTimer = setTimeout(() => html.classList.remove('lzx-notrans'), 420);
    }

    function switchThemeTo(targetTheme) {
        const snap = themeSnap();
        muteTransitions();
        const next = resolveTheme(targetTheme);
        document.documentElement.classList.remove(currentTheme);
        currentTheme = next;
        themeMode = targetTheme;
        document.documentElement.classList.add(currentTheme);
        localStorage.setItem('theme', targetTheme);
        document.documentElement.dataset.themeMode = targetTheme === 'auto' ? 'auto' : '';
        themeGradient(snap);
        if (matrixRunning) refreshMatrixColor();
        updateProjectImages();
    }

    function sendDanmaku() {
        const inputEl = $('danmaku-input');
        if (!inputEl) return;
        const raw = inputEl.value.trim();
        if (!raw) return;
        // 兼容不带斜杠的 warp（warp osu / warp osu!）
        const bareWarp = raw.match(/^warp\s+(.+)$/i);
        if (bareWarp) {
            addLog('Execute: /warp ' + bareWarp[1]);
            commands['/warp'](bareWarp[1]);
            inputEl.value = '';
            return;
        }
        /* 历史（最多 30 条）+ 终端积极度计数 */
        try {
            const hist = window.__lzxCmdHist ? window.__lzxCmdHist() : null;
            if (hist) {
                if (hist[hist.length - 1] !== raw) hist.push(raw);
                if (hist.length > 30) hist.shift();
                localStorage.setItem('lzx.hist', JSON.stringify(hist));
            }
        } catch (e) {}
        if (window.LZXAch) window.LZXAch.bump('cmd', 1, 'terminal-10', 10);

        if (raw.startsWith('/')) {
            const parts = raw.split(/\s+/);
            const cmd = parts[0].toLowerCase();
            const arg = parts.slice(1).join(' ');
            const fn = commands[cmd];
            addLog('Execute: ' + cmd + (arg ? ' ' + arg : ''));
            if (fn) fn(arg); else addLog('Error: Unknown command');
        } else {
            createD(raw, true);
            addLog('Broadcast: "' + raw.substring(0, 12) + '..."');
        }
        inputEl.value = '';
        lzxSuggestCommands();
    }

    /* v7.96 命令行：输入 / 时在输入栏上方给出命令补全，点一下即可填入；Esc / 失焦收起 */
    function lzxSuggestCommands() {
        const di = $('danmaku-input'), box = $('console-suggest');
        if (!di || !box) return;
        const rawV = di.value;
        const v = rawV.toLowerCase();
        if (document.activeElement !== di || !v.startsWith('/') || v.length > 48) {
            box.hidden = true; box.innerHTML = ''; return;
        }
        const hits = [];
        const sp = v.indexOf(' ');
        if (sp < 0) {
            Object.keys(commands).filter(k => k.startsWith(v))
                .sort((a, b) => (a === v ? -1 : b === v ? 1 : a.length - b.length || a.localeCompare(b)))
                .slice(0, 7).forEach(k => {
                    const d = PALETTE_DESC[k];
                    hits.push({ k: k, ins: k + ' ', d: d ? TL(d[0], d[1]) : '' });
                });
        } else {
            const name = v.slice(0, sp), arg = v.slice(sp + 1).toLowerCase();
            const SETS = {
                '/theme': ['cyber', 'ocean', 'sunset', 'sweet', 'paper', 'brutal'],
                '/open': Object.keys(OPEN_TARGETS),
                '/goto': ['home'].concat(Object.keys(OPEN_TARGETS)),
                '/lang': ['zh', 'en']
            };
            const opts = SETS[name];
            if (opts) opts.filter(o => o.startsWith(arg) && o !== arg).slice(0, 7).forEach(o => {
                hits.push({ k: o, ins: name + ' ' + o + ' ', d: TL('填入 ' + name + ' ' + o, 'Fill ' + name + ' ' + o) });
            });
        }
        if (!hits.length) { box.hidden = true; box.innerHTML = ''; return; }
        box.innerHTML = hits.map(h =>
            '<button type="button" class="console-sug" role="option" data-ins="' + h.ins.replace(/"/g, '&quot;') + '">' +
              '<b>' + h.k + '</b><span>' + h.d + '</span></button>'
        ).join('') + '<em class="console-sug-tip">' + TL('↑↓ 历史 · Tab 补全 · Enter 执行 · Esc 收起', '↑↓ history · Tab complete · Enter run · Esc close') + '</em>';
        box.hidden = false;
    }

    /* ---- 命令面板（Cmd/Ctrl+K）与快捷键速查（?） ---- */
    /* 命令说明：[中文, English]，渲染时按 currentLang 取 */
    const PALETTE_DESC = {
        '/s': ['站内搜索：博客文章 + 全站页面', 'Search posts and site pages'],
        '/search': ['同上，/search 关键词', 'Same as /s'],
        '/blog': ['打开博客（文章列表 + 评论）', 'Open the blog (posts + comments)'],
        '/glyph': ['打开字符引擎（站内覆盖层）', 'Open the glyph engine (in-page overlay)'],
        '/admin': ['站长入口（本地标记）', 'Admin switch (local flag)'],
        '/errors': ['查看最近的页面错误', 'Show recent page errors'],
        '/remind': ['存档导出提醒（on / off / 天数）', 'Save-export reminder (on / off / days)'],
        '/projects': ['作品页', 'Projects page'],
        '/warp': ['进入一个模块（osu / gamehub / celeste）', 'Enter a module (osu / gamehub / celeste)'],
        '/goto': ['跳到模块或回到首页', 'Jump to a module or home'],
        '/open': ['打开任意模块（tools / photos / blog / glyph / wiki / achievements / projects…）', 'Open any view (tools / photos / blog / glyph / wiki / achievements / projects…)'],
        '/play': ['按关键词播放歌单里的歌（/play 歌名）', 'Play a playlist track by keyword (/play title)'],
        '/ls': ['列出所有模块', 'List all modules'],
        '/theme': ['切换主题（cyber / ocean / sunset / sweet / paper / brutal）', 'Switch theme (cyber / ocean / sunset / sweet / paper / brutal)'],
        '/lang': ['切换语言（/lang zh|en）', 'Switch language (/lang zh|en)'],
        '/ach': ['打开成就墙（/ach list 看文本列表）', 'Open the achievement wall (/ach list for text)'],
        '/stats': ['查看本地最佳记录', 'Show local bests'],
        '/clear': ['清空终端日志', 'Clear the terminal log'],
        '/whoami': ['显示来访身份与会话信息', 'Show visitor and session info'],
        '/date': ['显示本地时间', 'Show local time'],
        '/uptime': ['显示本次会话已运行多久', 'Show session uptime'],
        '/coffee': ['泡一杯咖啡', 'Brew a coffee'],
        '/reset-ach': ['重置成就（/reset-ach yes）', 'Reset achievements (/reset-ach yes)'],
        '/diag': ['跑一遍站点自检（存储/模块/帧率/报错）', 'Run site self-check (storage/modules/fps/errors)'],
        '/about': ['打开关于面板（版本 / 快捷键）', 'Open the about panel (version / shortcuts)'],
        '/save': ['导出存档码（成绩 + 成就打包）', 'Export a save code (scores + achievements)'],
        '/load': ['导入存档码（先校验再合并）', 'Import a save code (validate, then merge)'],
        '/pb': ['列出各模块个人最佳', 'List personal bests per module'],
        '/matrix': ['数字雨', 'Digital rain'],
        '/glitch': ['画面故障', 'Screen glitch'],
        '/gravity': ['重力失效', 'Gravity off'],
        '/vibrate': ['屏幕震动', 'Screen shake'],
        '/wiki': ['打开站点百科（中 / 英）', 'Open the site wiki (zh / en)'],
        '/echo': ['回显一段文字', 'Echo some text'],
        '/help': ['列出全部命令', 'List every command'],
        '/binary': ['文字转二进制', 'Text to binary'],
        '/exit': ['复位画面特效', 'Reset screen effects']
    };

    /* v7.44.1：旧的 COMMAND PALETTE 已并入 ⌘K 命令面板（js/app/cmdk.js），
       这里只留一个给面板用的终端入口——把命令丢给终端执行。 */
    function initTerminalBridge() {
        window.__lzxRun = function (cmd) {
            const di = $('danmaku-input');
            if (!di) return false;
            di.value = String(cmd || '');
            if (typeof sendDanmaku === 'function') { sendDanmaku(); return true; }
            return false;
        };
    }

    function initHotkeys() {
        /* ? 的速查表已换成 7.48 的分组面板（main.js 末尾 openKeys），这里只留 1/2/3/4 与 Esc */
        const map = { '1': 'osu', '2': 'gamehub', '3': 'celeste' };
        document.addEventListener('keydown', e => {
            const tag = (e.target && e.target.tagName) || '';
            const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
            if (typing) return;
            /* "/" 交给 ⌘K 面板（js/app/cmdk.js）打开命令模式 */
            const anyOverlay = document.body.classList.contains('osu-open') ||
                document.body.classList.contains('gamehub-open') ||
                document.body.classList.contains('celeste-open') ||
                document.body.classList.contains('wiki-open');
            if (anyOverlay) return;
            if (e.key === '4' && !e.ctrlKey && !e.metaKey && !e.altKey) { openWiki(); return; }
            if (map[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
                commands['/warp'](map[e.key]);
            }
        });
    }

    /* 首屏「最近更新」：只留最新 2 条（之前 3 条把首屏右栏撑太高），跟着站点语言切中英 */
    function initHeroLaunch() {
        const list = $('hu-list'), ver = $('hu-ver');
        if (!list) return;
        let payload = null;
        const isZh = () => (document.documentElement.lang || 'en').indexOf('zh') === 0;
        function paint() {
            if (!payload) return;
            const items = (payload.items || payload.changelog || []).slice(0, 2);
            if (!items.length) { list.innerHTML = '<li class="hu-item hu-empty">—</li>'; return; }
            const zh = isZh();
            list.innerHTML = '';
            items.forEach(c => {
                const li = document.createElement('li');
                li.className = 'hu-item';
                const v = document.createElement('span');
                v.className = 'hu-v';
                v.textContent = c.version || '';
                const dt = document.createElement('em');
                dt.textContent = (c.date || '').slice(5).replace('-', '.');
                v.appendChild(dt);
                const note = document.createElement('span');
                note.className = 'hu-note';
                note.textContent = (zh ? c.note : (c.noteEn || c.note)) || '';
                li.appendChild(v); li.appendChild(note);
                list.appendChild(li);
            });
        }
        /* data/latest.json 只含最近三条（由 tools/build.mjs 生成），比整份 version.json 小一个数量级 */
        fetch('data/latest.json', { cache: 'no-cache' })
            .then(r => r.json())
            .then(d => {
                payload = d;
                if (ver && d.version) ver.textContent = d.version;
                paint();
            })
            .catch(() => { list.innerHTML = '<li class="hu-item hu-empty">—</li>'; });
        window.addEventListener('lzx-language-change', () => setTimeout(paint, 220));
    }

    /* 首页 Recently 三栏：文章 / 照片 / 更新，读 data/recent.json，跟着语言切换 */
    function initRecently() {
        const grid = $('rc-grid');
        if (!grid) return;
        let data = null;
        const isZh = () => (document.documentElement.lang || 'en').indexOf('zh') === 0;
        const dstr = (d) => d ? String(d).replace(/-/g, '.') : '';
        function paint() {
            if (!data) return;
            const zh = isZh(), items = [];
            if (data.post) items.push({
                no: '01', kind: zh ? '文字' : 'WRITING',
                title: data.post.title,
                desc: zh ? (data.post.category + ' · ' + data.post.minutes + ' 分钟阅读') : (data.post.category + ' · ' + data.post.minutes + ' min read'),
                meta: dstr(data.post.date),
                href: 'blog/p/' + encodeURIComponent(data.post.slug) + '.html',
                go: zh ? '阅读 ↗' : 'READ ↗'
            });
            if (data.photo) items.push({
                no: '02', kind: zh ? '影像' : 'PHOTO',
                title: zh ? data.photo.zh : data.photo.en,
                desc: zh ? '照片墙里最新收进来的一张' : 'The newest frame on the photo wall',
                meta: String(data.photo.id).toUpperCase(),
                href: 'html/photos/index.html?photo=' + encodeURIComponent(data.photo.id),
                go: zh ? '看大图 ↗' : 'VIEW ↗'
            });
            if (data.update) items.push({
                no: '03', kind: zh ? '更新' : 'BUILD',
                title: 'v' + data.update.version,
                desc: zh ? data.update.note : (data.update.noteEn || data.update.note),
                meta: dstr(data.update.date),
                href: 'html/changelog/changelog.html',
                go: zh ? '看日志 ↗' : 'LOG ↗'
            });
            if (!items.length) { grid.innerHTML = '<div class="rc-empty">—</div>'; return; }
            grid.innerHTML = items.map(it =>
                '<a class="rc-item" href="' + it.href + '">' +
                    '<span class="rc-k"><b>' + it.no + '</b> / ' + escH(it.kind) + '</span>' +
                    '<h3>' + escH(it.title) + '</h3>' +
                    '<p>' + escH(it.desc) + '</p>' +
                    '<span class="rc-meta"><span>' + escH(it.meta) + '</span><span class="rc-go">' + escH(it.go) + '</span></span>' +
                '</a>'
            ).join('');
        }
        fetch('data/recent.json', { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw 0; return r.json(); })
            .then(d => { data = d; paint(); })
            .catch(() => { grid.innerHTML = '<div class="rc-empty">—</div>'; });
        window.addEventListener('lzx-language-change', () => setTimeout(paint, 220));
    }

    function initMenu() {
        const toggle = $('menu-toggle'), menu = $('mobile-menu'), backdrop = $('m-backdrop');
        if (!toggle || !menu) return;
        /* 抽屉必须固定在视口左上角：导航栏滚动态带 backdrop-filter 会形成包含块，
           把留着 #mobile-menu 关在导航盒子里，所以提到 body 下 */
        if (menu.parentElement !== document.body) document.body.appendChild(menu);
        const focusables = () => Array.from(menu.querySelectorAll('a, button')).filter(el => el.offsetParent !== null);
        /* 抽屉头部：MENU 标签 + 关，避免只能靠点遮罩退出 */
        if (!menu.querySelector('.m-drawer-head')) {
            const head = document.createElement('div');
            head.className = 'm-drawer-head';
            const label = document.createElement('span');
            label.textContent = 'MENU';
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'm-drawer-x';
            close.setAttribute('aria-label', 'Close menu');
            close.innerHTML = '<i class="fas fa-times"></i>';
            close.addEventListener('click', () => setMenu(false));
            head.appendChild(label); head.appendChild(close);
            menu.insertBefore(head, menu.firstChild);
        }
        function setMenu(show, instant) {
            /* 立即收起：从抽屉点搜索时，抽屉的 260ms 滑出动画会和面板首帧抢帧 */
            if (instant) {
                menu.classList.add('m-noanim');
                if (backdrop) backdrop.classList.add('m-noanim');
                setTimeout(() => {
                    menu.classList.remove('m-noanim');
                    if (backdrop) backdrop.classList.remove('m-noanim');
                }, 60);
            }
            menu.classList.toggle('hidden', !show);
            menu.classList.toggle('flex', show);
            toggle.innerHTML = show ? '<i class="fas fa-times"></i>' : '<i class="fas fa-bars"></i>';
            toggle.setAttribute('aria-expanded', String(show));
            document.body.classList.toggle('nav-open', show);
            /* 左抽屉：模态语义 + 遮罩 + 焦点管理 */
            menu.setAttribute('role', 'dialog');
            menu.setAttribute('aria-modal', String(show));
            menu.setAttribute('aria-label', 'Menu');
            if (show) {
                const first = focusables()[0];
                if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
            } else if (!instant && document.body.contains(toggle)) {
                toggle.focus({ preventScroll: true });
            }
        }
        toggle.addEventListener('click', () => setMenu(menu.classList.contains('hidden')));
        if (backdrop) backdrop.addEventListener('click', () => setMenu(false));
        document.addEventListener('keydown', e => {
            const open = !menu.classList.contains('hidden');
            if (e.key === 'Escape' && open) setMenu(false);
            /* Tab 在抽屉内循环，别跑到背后内容上 */
            if (e.key === 'Tab' && open) {
                const list = focusables();
                if (!list.length) return;
                const first = list[0], last = list[list.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });
        menu.querySelectorAll('a, button').forEach(el => el.addEventListener('click', () => {
            /* 语言 / 主题这类页内按钮不关闭抽屉，其余跳转关闭 */
            if (el.closest('.lang-switch') || el.id === 'mobile-theme-toggle') return;
            setMenu(false);
        }));
        /* 其它覆盖层（搜索面板）打开时要能把抽屉收掉 */
        window.LZXNav = window.LZXNav || {};
        window.LZXNav.closeMenu = instant => { if (!menu.classList.contains('hidden')) setMenu(false, !!instant); };
        document.addEventListener('lzx:overlay', e => {
            if (e.detail && e.detail.by !== 'menu' && e.detail.open && !menu.classList.contains('hidden')) setMenu(false);
        });
    }

    function init() {
        try {
            if (window.LZXNav) window.LZXNav.render();
            initProjects();
            initFilters();
            initRadar();
            initMenu();
            initHeroLaunch();
            initRecently();
            initTerminalBridge();
            initHotkeys();
            
            // 调用独立的音频模块
            if (window.CyberAudioPlayer) {
                window.CyberAudioPlayer.init(addLog);
            }

            /* 语言记忆：上次选的中文，刷新后仍然是中文 */
            var savedLang = 'en';
            try { savedLang = (localStorage.getItem('lzx.lang') === 'zh') ? 'zh' : 'en'; } catch (e) { savedLang = 'en'; }
            document.documentElement.lang = (savedLang === 'zh') ? 'zh-CN' : 'en';
            if (savedLang === 'zh') {
                document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === 'zh'));
            }
            setLang(savedLang, true);   /* 强制跑一次初始化：打字机 / 技能条 / 雷达标签 */
            CyberClock.start();

            document.querySelectorAll('.lang-btn').forEach(btn => btn.addEventListener('click', () => setLang(btn.dataset.lang)));

            const tBtn = $('theme-toggle');
            const mBtn = $('mobile-theme-toggle');
            if(tBtn) tBtn.addEventListener('click', switchTheme);
            if(mBtn) mBtn.addEventListener('click', switchTheme);
            updateProjectImages();

            const bc = $('broadcast-btn');
            if (bc) bc.addEventListener('click', sendDanmaku);
            const lc = $('log-clear');
            if (lc) lc.addEventListener('click', () => {
                if (logContent) logContent.textContent = '';
                addLog('System: Console cleared');
            });
            const di = $('danmaku-input');
            if (di) {
                /* ↑↓ 翻历史、Tab 补全命令（v4.9） */
                let hist = [], hi = -1;
                try { hist = JSON.parse(localStorage.getItem('lzx.hist') || '[]') || []; } catch (e) { hist = []; }
                window.__lzxCmdHist = () => hist;
                di.addEventListener('keydown', e => {
                    if (e.key === 'Escape') {
                        const sg = $('console-suggest');
                        if (sg && !sg.hidden) { e.preventDefault(); sg.hidden = true; sg.innerHTML = ''; return; }
                    }
                    if (e.key === 'Enter') {
                        /* 手机软键盘没有 Tab：输入唯一前缀（如 /he）按回车直接补全并执行；
                           多个候选时只补到公共前缀，避免误执行 */
                        const v0 = di.value.trim();
                        const lv = v0.toLowerCase();
                        if (lv.startsWith('/') && lv.indexOf(' ') < 0 && !commands[lv]) {
                            const hits = Object.keys(commands).filter(k => k.startsWith(lv));
                            if (hits.length === 1) {
                                di.value = hits[0] + ' ';
                                sendDanmaku(); hi = -1; return;
                            }
                            if (hits.length > 1) {
                                const pre = hits.reduce((a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return a.slice(0, i); });
                                if (pre.length > lv.length) { di.value = pre; lzxSuggestCommands(); e.preventDefault(); return; }
                            }
                        }
                        sendDanmaku(); hi = -1; return;
                    }
                    if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        if (!hist.length) return;
                        hi = (hi < 0) ? hist.length - 1 : Math.max(0, hi - 1);
                        di.value = hist[hi]; return;
                    }
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (hi < 0) return;
                        hi++;
                        if (hi >= hist.length) { hi = -1; di.value = ''; }
                        else di.value = hist[hi];
                        return;
                    }
                    if (e.key === 'Tab') {
                        e.preventDefault();
                        const v = di.value.trim().toLowerCase();
                        if (!v.startsWith('/')) return;
                        const sp = v.indexOf(' ');
                        if (sp < 0) {
                            const hits = Object.keys(commands).filter(k => k.startsWith(v));
                            if (hits.length === 1) di.value = hits[0] + ' ';
                            else if (hits.length > 1) addLog('Match: ' + hits.join(' · '));
                            return;
                        }
                        /* 参数补全：/theme、/open、/goto、/lang */
                        const name = v.slice(0, sp);
                        const arg = v.slice(sp + 1).toLowerCase();
                        const SETS = {
                            '/theme': ['cyber', 'ocean', 'sunset', 'sweet', 'paper', 'brutal'],
                            '/open': Object.keys(OPEN_TARGETS),
                            '/goto': ['home'].concat(Object.keys(OPEN_TARGETS)),
                            '/lang': ['zh', 'en']
                        };
                        const opts = SETS[name];
                        if (!opts) return;
                        const hits = opts.filter(o => o.startsWith(arg));
                        if (hits.length === 1) di.value = name + ' ' + hits[0] + ' ';
                        else if (hits.length > 1) addLog('Match: ' + hits.join(' · '));
                    }
                    setTimeout(lzxSuggestCommands, 0);
                });
                di.addEventListener('input', lzxSuggestCommands);
                di.addEventListener('focus', lzxSuggestCommands);
                di.addEventListener('blur', () => setTimeout(() => {
                    if (document.activeElement !== di) {
                        const sg = $('console-suggest');
                        if (sg) { sg.hidden = true; sg.innerHTML = ''; }
                    }
                }, 140));
                const sug = $('console-suggest');
                if (sug) {
                    sug.addEventListener('pointerdown', e => {
                        const b = e.target && e.target.closest && e.target.closest('.console-sug');
                        if (!b) return;
                        e.preventDefault();
                        di.value = b.getAttribute('data-ins') || '';
                        di.focus();
                        lzxSuggestCommands();
                    });
                }
                window.addEventListener('lzx-language-change', () => { if (document.activeElement === di) lzxSuggestCommands(); });
            }
            /* 点击打开覆盖层记为一次访问 */
            document.addEventListener('click', e => {
                if (!window.LZXAch || !e.target || !e.target.closest) return;
                const el = e.target.closest('[data-osu-open],[data-gamehub-open],[data-celeste-open]');
                if (!el) return;
                if (el.hasAttribute('data-osu-open')) window.LZXAch.visit('osu');
                else if (el.hasAttribute('data-gamehub-open')) window.LZXAch.visit('gamehub');
                else window.LZXAch.visit('celeste');
            }, true);

            window.addEventListener('scroll', () => {
                const nav = $('main-nav');
                if (nav) nav.classList.toggle('scrolled', window.scrollY > 50);
            }, { passive: true });

            window.addEventListener('resize', () => { if (matrixRunning) initMatrix(); });

            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    if (matrixRunning) { matrixWasRunning = true; stopMatrix(); }
                } else if (matrixWasRunning) {
                    matrixWasRunning = false;
                    startMatrix();
                }
            });

            addLog('Kernel: OS initialization successful');
            setInterval(() => {
                if (document.hidden) return;
                const pool = ['Sync OK', 'Buffer stable', 'Link active'];
                addLog('Monitor: ' + pool[Math.floor(Math.random() * pool.length)]);
            }, 6000);
        } catch (err) {
            console.error('[Cyber] init error:', err);
        } finally {
            const reveals = Array.from(document.querySelectorAll('.reveal'));
            const vh = window.innerHeight || document.documentElement.clientHeight;
            reveals.forEach(el => {
                const r = el.getBoundingClientRect();
                if (r.top < vh && r.bottom > 0) el.classList.add('active');
            });
            if ('IntersectionObserver' in window) {
                const observer = new IntersectionObserver(entries => {
                    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('active'); });
                }, { threshold: 0.1 });
                reveals.forEach(el => observer.observe(el));
            } else {
                reveals.forEach(el => el.classList.add('active'));
            }
            document.body.classList.add('js-ready');
            console.log('%c[Cyber] UI ready', 'color:#00ff41;font-weight:bold');
            /* 深链：load.html#gamehub / #osu / #celeste 直接进对应视图，收藏和 PWA 快捷方式都能用；
               前进后退也走同一套，别只处理首次加载 */
            setTimeout(deepLink, 80);
            window.addEventListener('hashchange', deepLink);

            /* ? / Esc 控制快捷键面板；输入框里不抢键 */
            document.addEventListener('keydown', function (e) {
                const t = e.target;
                const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(t.tagName));
                if (typing) return;
                if (e.key === '?') {
                    e.preventDefault();
                    const b = document.getElementById('lzx-keys');
                    if (b && !b.hidden) closeKeys(); else openKeys();
                    return;
                }
                if (e.key === 'Escape') closeKeys();
            });
            window.addEventListener('lzx-language-change', function () {
                const box = document.getElementById('lzx-keys');
                if (box && !box.hidden) paintKeys();
            });
        }
    }

    /* ------- 快捷键总览（按 ? 打开） -------
       播放器那组由 audio-player.js 注册（window.LZX_KEYS_PLAYER），改键位不用回来改这里 */
    const KEY_GROUPS = () => ([
        { zh: '播放器', en: 'PLAYER', rows: window.LZX_KEYS_PLAYER || [] },
        {
            zh: '搜索与命令面板', en: 'SEARCH', rows: [
                ['⌘K / Ctrl K', '打开命令面板', 'Command palette'],
                ['↑ ↓', '移动选中项', 'Move selection'],
                ['Enter', '打开选中项', 'Open'],
                ['Esc', '关闭', 'Close'],
            ]
        },
        {
            zh: '终端', en: 'TERMINAL', rows: [
                ['/', '聚焦输入框（主页）', 'Focus prompt'],
                ['↑ ↓', '翻历史命令', 'History'],
                ['/help', '全部命令列表', 'List commands'],
                ['1 2 3', '依次进入 osu! / GameHub / Wiki', 'Warp 1/2/3'],
            ]
        },
        {
            zh: '页面与阅读', en: 'PAGES', rows: [
                ['?', '打开这张表', 'This panel'],
                ['/', 'wiki 页内搜索聚焦', 'Wiki search'],
                ['Esc', '清空 wiki 搜索', 'Clear wiki search'],
                ['← →', '博客静态页：切上下篇', 'Prev / next post'],
            ]
        },
    ]);

    function buildKeyPanel() {
        if (document.getElementById('lzx-keys')) return document.getElementById('lzx-keys');
        const box = document.createElement('div');
        box.id = 'lzx-keys';
        box.className = 'lzx-kp';
        box.hidden = true;
        const zh = document.documentElement.lang !== 'en';
        box.innerHTML = '<div class="lzx-keys-card" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">' +
            '<div class="lzx-keys-head"><b>' + (zh ? '快捷键' : 'SHORTCUTS') + ' // KEYS</b>' +
            '<i class="fas fa-times" id="lzx-keys-x" role="button" aria-label="Close"></i></div>' +
            '<div class="lzx-keys-grid"></div>' +
            '<div class="lzx-keys-foot">' + (zh ? '按 ? 或 Esc 关闭' : 'Press ? or Esc to close') + '</div></div>';
        document.body.appendChild(box);
        box.addEventListener('click', (e) => {
            if (e.target === box || e.target.id === 'lzx-keys-x') closeKeys();
        });
        return box;
    }
    function paintKeys() {
        const box = buildKeyPanel();
        const zh = document.documentElement.lang !== 'en';
        const grid = box.querySelector('.lzx-keys-grid');
        grid.innerHTML = KEY_GROUPS().map((g) => {
            if (!g.rows || !g.rows.length) return '';
            return '<section class="lzx-keys-g"><h4>' + (zh ? g.zh : g.en) + '</h4>' +
                g.rows.map((r) => '<div class="krow"><kbd>' + r[0] + '</kbd><span>' + (zh ? r[1] : r[2]) + '</span></div>').join('') + '</section>';
        }).join('');
        return box;
    }
    function openKeys() { const box = paintKeys(); box.hidden = false; requestAnimationFrame(() => box.classList.add('on')); }
    function closeKeys() { const box = document.getElementById('lzx-keys'); if (!box) return; box.classList.remove('on'); box.hidden = true; }

        /* 深链映射：hash → warp 目标（只认这三个视图，别的 hash 不拦） */
    const DEEP = { gamehub: 'gamehub', game: 'gamehub', osu: 'osu', celeste: 'celeste' };
    let deepBusy = false;
    function deepLink() {
        const h = String(location.hash || '').replace(/^#/, '').toLowerCase();
        const target = DEEP[h];
        if (!target || deepBusy) return;
        deepBusy = true;
        try { commands['/warp'](target); } catch (e) {}
        setTimeout(function () { deepBusy = false; }, 600);
    }

    /* ------- 让外部模块能一键暂停底部音乐播放器（进 osu 时自动停） ------- */
    window.pauseSiteAudio = function () {
        try {
            var a = document.getElementById('bg-audio');
            if (!a || a.paused) return false;
            a.pause();
            var icon = document.getElementById('play-icon');
            if (icon) icon.className = 'fas fa-play';
            var box = document.getElementById('audio-container');
            if (box) box.classList.remove('playing');
            return true;
        } catch (e) { return false; }
    };

    /* ------- 站点防复制 / 防右键（输入框、文本框仍可正常选中输入） ------- */
    function isEditable(el) {
        if (!el || !el.closest) return false;
        return !!el.closest('input, textarea, [contenteditable="true"]');
    }
    document.addEventListener('contextmenu', function (e) {
        if (isEditable(e.target)) return;     /* 输入框里保留原生菜单，方便粘贴 */
        e.preventDefault();
    });
    ['copy', 'cut'].forEach(function (ev) {
        document.addEventListener(ev, function (e) {
            if (isEditable(e.target)) return;
            e.preventDefault();
        });
    });
    document.addEventListener('dragstart', function (e) {
        if (isEditable(e.target)) return;
        e.preventDefault();
    });
    document.addEventListener('selectstart', function (e) {
        if (isEditable(e.target)) return;
        e.preventDefault();
    });

    /* ---- v5.3 分区记忆：刷新 / 重开站点后回到上次所在的覆盖层 ---- */
    (function () {
        var VIEW_KEY = 'lzx.lastview';
        var REMEMBER_KEY = 'lzx.rememberview';
        var MAP = { 'osu-open': 'osu', 'gamehub-open': 'gamehub', 'celeste-open': 'celeste' };
        var last = null, restoring = false;
        try { last = localStorage.getItem(VIEW_KEY); } catch (e) {}

        function remember() {
            try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch (e) { return true; }
        }
        function record() {
            if (restoring) return;   /* 恢复期间 body 还是首页状态，不能把「上次所在分区」覆盖成 home */
            var cls = document.body.classList, cur = 'home';
            Object.keys(MAP).forEach(function (c) { if (cls.contains(c)) cur = MAP[c]; });
            if (cur === last) return;
            last = cur;
            try { localStorage.setItem(VIEW_KEY, cur); } catch (e) {}
        }
        function restore() {
            if (!remember() || !last || last === 'home') return;
            /* 各模块是在 main.js 之后按顺序懒加载的：固定等 1.1s 在慢网络下模块还没就绪，恢复会静默失败。
               改成轮询（每 250ms，最多 20s）：模块就绪并真的打开了才算成功；期间用户自己打开了别的覆盖层就不抢。 */
            var openers = {
                osu: function () { if (!window.OsuWarp) return false; window.OsuWarp.open(); return true; },
                gamehub: function () { if (!window.GameHubWarp) return false; window.GameHubWarp.open(); return true; },
                celeste: function () { if (!window.CelesteWarp) return false; window.CelesteWarp.open(); return true; }
            };
            var target = last;
            if (!openers[target]) return;
            var tries = 0;
            restoring = true;
            function done() { clearInterval(poll); restoring = false; record(); }
            var poll = setInterval(function () {
                if (++tries > 80 || layerOpen()) { done(); return; }
                var ok = false;
                try { ok = openers[target](); } catch (e) { ok = false; }
                if (ok) { done(); addLog('Resume: ' + target + ' restored (last session)'); }
            }, 250);
        }

        /* 覆盖层打开/切换/关闭都记录：全部关闭时写回 home，
           否则「进过 osu → 回主页 → 刷新」会被错误地拽回 osu */
        try {
            new MutationObserver(function () { record(); })
                .observe(document.body, { attributes: true, attributeFilter: ['class'] });
        } catch (e) {}

        window.LZXView = {
            last: function () { return last; },
            remember: remember,
            setRemember: function (on) {
                try { localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'); } catch (e) {}
            },
            forget: function () { try { localStorage.removeItem(VIEW_KEY); } catch (e) {} }
        };
        restore();
    })();


    // Synthwave cursor polish (desktop only; touch devices retain native input affordances).
    (function initSynthCursor(){
        if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
        const cur=document.createElement('div'); cur.id='lzx-synth-cursor'; cur.setAttribute('aria-hidden','true'); document.body.appendChild(cur);
        let raf=0,x=0,y=0; function move(e){x=e.clientX;y=e.clientY;if(!raf)raf=requestAnimationFrame(()=>{cur.style.left=x+'px';cur.style.top=y+'px';cur.classList.add('visible');raf=0;});}
        document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',()=>cur.classList.remove('visible'));document.addEventListener('pointerenter',()=>cur.classList.add('visible'));
        document.addEventListener('pointerdown',()=>cur.classList.add('down'));document.addEventListener('pointerup',()=>cur.classList.remove('down'));
        document.addEventListener('mouseover',e=>{if(e.target.closest('a,button,input,select,textarea,[role=button],.project-item,.filter-btn'))cur.classList.add('hover');});document.addEventListener('mouseout',e=>{if(e.target.closest('a,button,input,select,textarea,[role=button],.project-item,.filter-btn'))cur.classList.remove('hover');});
        const themeObs=new MutationObserver(()=>{cur.style.display=document.documentElement.classList.contains('theme-synthwave')?'block':'none';});themeObs.observe(document.documentElement,{attributes:true,attributeFilter:['class']});cur.style.display=document.documentElement.classList.contains('theme-synthwave')?'block':'none';
    })();

    /* 深链：404 页、作品详情页与外部链接用 ?tools / ?gamehub / ?osu / ?save 等直开对应模块 */
    (function deepLink() {
        var q;
        try { q = new URLSearchParams(location.search); } catch (e) { return; }
        var want = null;
        ['tools', 'gamehub', 'osu', 'celeste', 'blog', 'glyph', 'photos', 'about', 'save', 'ach', 'wiki'].some(function (k) { if (q.has(k)) { want = k; return true; } return false; });
        /* osu 谱面深链要等曲库（IndexedDB）读完才用得上，先存一份再清地址栏 */
        if (q.has('osu')) { try { sessionStorage.setItem('osu_deeplink', location.search); } catch (e) {} }
        if (!want) return;
        var tries = 0, tick = setInterval(function () {
            var ok = false;
            try {
                if (want === 'tools') ok = !!(window.ToolsWarp && window.ToolsWarp.open) && (window.ToolsWarp.open(), true);
                else if (want === 'gamehub') ok = !!(window.GameHubWarp && window.GameHubWarp.open) && (window.GameHubWarp.open(), window.LZXAch && window.LZXAch.visit('gamehub'), true);
                else if (want === 'osu') ok = !!(window.OsuWarp && window.OsuWarp.open) && (window.OsuWarp.open(), window.LZXAch && window.LZXAch.visit('osu'), true);
                else if (want === 'celeste') ok = !!(window.CelesteWarp && window.CelesteWarp.open) && (window.CelesteWarp.open(), window.LZXAch && window.LZXAch.visit('celeste'), true);
                else if (want === 'blog') ok = !!(window.BlogWarp && window.BlogWarp.open) && (window.BlogWarp.open(), true);
                else if (want === 'glyph') ok = !!(window.GlyphWarp && window.GlyphWarp.open) && (window.GlyphWarp.open(), true);
                else if (want === 'photos') ok = !!(window.PhotosWarp && window.PhotosWarp.open) && (window.PhotosWarp.open(), true);
                else if (want === 'about') ok = !!(window.AboutWarp && window.AboutWarp.open) && (window.AboutWarp.open(), true);
                else if (want === 'save') ok = !!(window.LZXTool && window.LZXTool.open) && (window.LZXTool.open('save'), true);
                else if (want === 'ach') ok = !!(window.LZXAchWall && window.LZXAchWall.open) && (window.LZXAchWall.open(), true);
                else if (want === 'wiki') { openWiki(); ok = true; }
            } catch (e) { ok = false; }
            if (ok) {
                clearInterval(tick);
                try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
            } else if (++tries > 40) clearInterval(tick);
        }, 200);
    })();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
;
/* ==== js/app/gallery.js ==== */
/* 影像：编辑式精选拼贴（真图，非占位图），点任意一张在当前页打开图片集覆盖层
   - FEATURED 里换成你要放的几张（文件名对应 img/photos/pXX.jpg）
   - 纯静态墙，不做轮播；主题只决定边框 / 阴影，不动图片本身
   - 整块是 <a>，键盘 / 中键 / 右键都按浏览器默认行为走 */
(function () {
    var wall = document.getElementById('gal-stage');
    if (!wall) return;

    /* 顺序即版面：a 竖幅大图；b 横幅、c 竖图；d 宽条、e 窄条（格子定义见 css/style.css .gal-shot.g-*）
       全部为 WebP 真图；zh/en 是每张作品的一行短注 */
    var FEATURED = [
        { id: 'p19', slot: 'a', zh: '枯叶', en: 'Fallen leaf' },
        { id: 'p21', slot: 'b', zh: '窗外的秋', en: 'Autumn, through glass' },
        { id: 'p27', slot: 'c', zh: '紫色曲面', en: 'Violet surfaces' },
        { id: 'p26', slot: 'd', zh: '锐利进气', en: 'Sharp intake' },
        { id: 'p28', slot: 'e', zh: '灰蓝图纸', en: 'Blueprint' }
    ];
    var HREF = 'html/photos/index.html';

    function isZh() { return (document.documentElement.lang || 'en').indexOf('zh') === 0; }
    function goText() { return isZh() ? '进图集 →' : 'Open set →'; }
    function capText(item) { return isZh() ? item.zh : item.en; }
    function altText(i) { return (isZh() ? '精选照片 ' : 'Selected frame ') + (i + 1) + ' · ' + capText(FEATURED[i]) + ' — ' + goText().replace(' →', ''); }

    var links = FEATURED.map(function (item, i) {
        var a = document.createElement('a');
        a.className = 'gal-shot g-' + item.slot;
        a.href = HREF;
        a.innerHTML = '<img alt="" width="720" height="960">' +
            '<span class="gal-cap"><i></i><span></span></span>' +
            '<span class="gal-go"></span>';
        var img = a.querySelector('img');
        img.src = 'img/photos/' + item.id + '.webp';
        var cap = a.querySelector('.gal-cap');
        cap.querySelector('i').textContent = ('0' + (i + 1)).slice(-2);
        cap.querySelector('span').textContent = capText(item);
        a.querySelector('.gal-go').textContent = goText();
        img.alt = altText(i);
        a.setAttribute('aria-label', altText(i));
        wall.appendChild(a);
        return a;
    });

    function relabel() {
        links.forEach(function (a, i) {
            var item = FEATURED[i];
            a.querySelector('.gal-cap span').textContent = capText(item);
            a.querySelector('.gal-go').textContent = goText();
            var img = a.querySelector('img');
            img.alt = altText(i);
            a.setAttribute('aria-label', altText(i));
        });
    }
    window.addEventListener('lzx-language-change', relabel);
    /* 首屏语言是 main.js 后套上去的，lang 一变跟着换文案 */
    new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    /* 图解码完再淡入，避免先刷出一排白块 */
    Promise.all(links.map(function (a) {
        var img = a.querySelector('img');
        return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    })).then(function () { wall.classList.add('is-ready'); });
})();
;
/* ==== js/app/cmdk.js ==== */
/* js/app/cmdk.js —— ⌘K / Ctrl+K 全局命令面板
 *
 * 两种模式：
 *   搜索：默认，索引 data/cmdk.json（26 个 wiki 章节 + 9 个工具 + 文章 + 页面）
 *   命令：输入 / 开头，如 /theme ocean、/lang zh、/wiki dash、/cache clear
 * 触发：⌘K / Ctrl+K、非输入态按 /、导航栏搜索键、手机菜单首项
 * 动作：wiki → 覆盖层跳章节；tool → ToolsWarp.openTool；game/blog → 现有覆盖层；其它 → 跳链接
 * 对外：window.LZXCmdK = { open, close, toggle }
 */
(function () {
    'use strict';
    if (window.LZXCmdK) return;

    var L = {
        en: {
            ph: 'Search tech, tools, posts…  or type / for commands',
            empty: 'No match. Try "dash", "subpixel", "ascii" — or / for commands.',
            tip: '↑↓ move · Enter open · Esc close · / commands',
            recent: 'RECENT',
            groups: { wiki: 'WIKI', tool: 'TOOL', post: 'POST', project: 'CASE', photo: 'PHOTO', page: 'PAGE', game: 'GAME', cmd: 'CMD' },
        },
        zh: {
            ph: '搜技巧、工具、文章…  输入 / 用命令',
            empty: '没有匹配，试试「冲刺」「亚像素」——或者输入 / 看命令',
            tip: '↑↓ 移动 · Enter 执行 · Esc 关闭 · / 命令',
            recent: '最近',
            groups: { wiki: '百科', tool: '工具', post: '文章', project: '作品', photo: '影像', page: '页面', game: '游戏', cmd: '命令' },
        },
    };
    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
    function T(k) { return L[lang()][k]; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

    /* ---------- 命令 ---------- */
    var THEMES = { cyber: 'theme-cyber', sweet: 'theme-sweet-pink', sunset: 'theme-sunset', ocean: 'theme-ocean', swiss: 'theme-paper', paper: 'theme-paper', brutal: 'theme-brutal' };
    function setTheme(name) {
        var key = String(name || '').replace(/^theme-/, '').toLowerCase();
        if (key === 'sweet-pink') key = 'sweet';
        var cls = THEMES[key];
        if (!cls) return false;
        if (window.CyberTheme && window.CyberTheme.set) window.CyberTheme.set(cls);
        else {
            var el = document.documentElement;
            el.className = el.className.replace(/theme-[a-z-]+/g, '').trim() + ' ' + cls;
            try { localStorage.setItem('theme', cls); } catch (e) { }
        }
        return true;
    }
    function setLang(l) {
        l = l === 'zh' ? 'zh' : 'en';
        var b = document.querySelector(l === 'zh' ? '#btn-zh' : '#btn-en');
        try { localStorage.setItem('lzx.lang', l); } catch (e) { }
        if (b) { b.click(); return true; }
        location.reload();
        return true;
    }
    var COMMANDS = [
        {
            id: 'theme', arg: '<cyber|sweet|sunset|ocean|swiss|brutal>',
            en: 'Switch theme', zh: '切换主题',
            hintEn: 'cyber · sweet · sunset · ocean · swiss · brutal', hintZh: 'cyber · sweet · sunset · ocean · swiss · brutal',
            run: function (a) { return setTheme(a) ? 'theme → ' + a : 'unknown theme: ' + a; },
        },
        {
            id: 'open', arg: '<target>',
            en: 'Open a view', zh: '打开一个视图',
            hintEn: '/open photos · /open tools · /open gamehub', hintZh: '/open photos · /open tools · /open gamehub',
            run: function (a) {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/open ' + (a || ''));
                return 'console ← /open ' + (a || '');
            },
        },
        {
            id: 'play', arg: '<song>',
            en: 'Play a track', zh: '播放歌单里的歌',
            hintEn: '/play love', hintZh: '/play love',
            run: function (a) {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/play ' + (a || ''));
                return 'console ← /play ' + (a || '');
            },
        },
        {
            id: 'lang', arg: '<en|zh>',
            en: 'Switch language', zh: '切换语言', hintEn: 'en · zh', hintZh: 'en · zh',
            run: function (a) { return setLang(a) ? 'lang → ' + (a === 'zh' ? 'zh' : 'en') : 'unknown'; },
        },
        {
            id: 'wiki', arg: '<keyword>', scope: 'wiki',
            en: 'Search the Celeste wiki', zh: '只搜蔚蓝百科', hintEn: '/wiki dash', hintZh: '/wiki 冲刺',
            run: function () { return null; },
        },
        {
            id: 'tool', arg: '<keyword>', scope: 'tool',
            en: 'Search tools', zh: '只搜工具', hintEn: '/tool ascii', hintZh: '/tool 字符',
            run: function () { return null; },
        },
        {
            id: 'help', arg: '',
            en: 'List terminal commands', zh: '列终端命令',
            hintEn: 'prints in the console', hintZh: '输出到控制台',
            run: function () {
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun('/help');
                return 'console ← /help';
            },
        },
        {
            id: 'console', arg: '<command>',
            en: 'Run a terminal command', zh: '执行终端命令',
            hintEn: '/console matrix', hintZh: '/console /matrix',
            run: function (a) {
                if (!a) return 'need a command';
                if (!window.__lzxRun) return 'terminal not ready';
                window.__lzxRun(a.charAt(0) === '/' ? a : '/' + a);
                return 'console ← ' + a;
            },
        },
        {
            id: 'cache', arg: 'clear',
            en: 'Clear offline cache', zh: '清空离线缓存', hintEn: 'reload afterwards', hintZh: '清完刷新一次',
            run: function () {
                if (!window.caches) return 'no cache api';
                caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); });
                return 'cache cleared';
            },
        },
        {
            id: 'reload', arg: '',
            en: 'Reload the page', zh: '刷新页面', hintEn: '', hintZh: '',
            run: function () { setTimeout(function () { location.reload(); }, 300); return 'reloading…'; },
        },
    ];

    /* ---------- 数据 ---------- */
    var items = null, loading = null, box = null, input = null, list = null, tip = null, active = 0, hits = [];
    var RECENT_KEY = 'lzx.cmdk.recent';

    function load() {
        if (items) return Promise.resolve(items);
        if (loading) return loading;
        loading = fetch('data/cmdk.json', { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : { items: [] }; })
            .then(function (d) {
                items = (d.items || []).map(function (it) {
                    it.hay = [it.t, it.tz, it.d, it.de, it.x].filter(Boolean).join(' ').toLowerCase();
                    it.py = (it.py || '').toLowerCase();
                    it.pyf = (it.pyf || '').toLowerCase();
                    return it;
                });
                return items;
            })
            .catch(function () { items = []; return items; });
        return loading;
    }

    function recent() {
        try {
            var r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
            return Array.isArray(r) ? r.slice(0, 5) : [];
        } catch (e) { return []; }
    }
    function remember(it) {
        try {
            var key = it.t + '|' + JSON.stringify(it.a || {});
            var arr = recent().filter(function (r) { return (r.t + '|' + JSON.stringify(r.a || {})) !== key; });
            arr.unshift({ t: it.t, tz: it.tz, d: it.d, de: it.de, k: it.k, a: it.a });
            localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 5)));
        } catch (e) { }
    }

    function names(it) {
        if (lang() === 'zh') return { title: it.tz || it.t, sub: (it.d && it.d !== it.tz) ? it.d : '' };
        return { title: it.t || it.tz, sub: it.de || it.d || '' };
    }

    function score(it, q) {
        var t = (it.t || '').toLowerCase(), z = (it.tz || '').toLowerCase(), s = 0;
        if (t === q || z === q) s = 100;
        else if (t.indexOf(q) === 0 || z.indexOf(q) === 0) s = 80;
        else if ((it.py && it.py.indexOf(q) === 0) || (it.pyf && it.pyf.indexOf(q) === 0)) s = 70;
        else if (it.py && it.py.indexOf(q) > 0) s = 40;
        else if (t.indexOf(q) >= 0 || z.indexOf(q) >= 0) s = 60;
        else if (it.hay.indexOf(q) >= 0) s = 30;
        else {
            var ws = q.split(/\s+/).filter(Boolean);
            if (ws.length > 1 && ws.every(function (w) { return it.hay.indexOf(w) >= 0; })) s = 20;
        }
        return s;
    }

    /* ---------- 渲染 ----------
     * 行节点建一次、之后只改文字：每敲一个字都重建 innerHTML 会触发一轮
     * 全文档样式重算 + 重排（手机上一百多毫秒），这是搜索卡的主因。 */
    var rows = [], emptyEl = null;

    function ensureRows(n) {
        while (rows.length < n) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'lzx-cmdk-row';
            b.setAttribute('role', 'option');
            var lab = document.createElement('i');
            var ttl = document.createElement('b');
            var sub = document.createElement('em');
            b.appendChild(lab); b.appendChild(ttl); b.appendChild(sub);
            b.hidden = true;
            list.appendChild(b);
            rows.push(b);
        }
    }

    function paintRow(i, label, title, sub, on) {
        var r = rows[i];
        r.dataset.i = i;
        r.children[0].textContent = label;
        r.children[1].textContent = title;
        r.children[2].textContent = sub;
        r.classList.toggle('on', !!on);
        r.hidden = false;
    }

    function showEmpty(msg) {
        if (!emptyEl) {
            emptyEl = document.createElement('div');
            emptyEl.className = 'lzx-cmdk-empty';
            list.appendChild(emptyEl);
        }
        emptyEl.textContent = msg;
        emptyEl.hidden = false;
        for (var i = 0; i < rows.length; i++) { rows[i].hidden = true; rows[i].classList.remove('on'); }
    }

    function hideEmpty() { if (emptyEl) emptyEl.hidden = true; }

    /* 多出来的旧行必须收掉，否则上一次的高亮和条目会留在列表里 */
    function trimRows(n) {
        for (var i = n; i < rows.length; i++) { rows[i].hidden = true; rows[i].classList.remove('on'); }
    }

    function render(raw) {
        var v = String(raw == null ? (input ? input.value : '') : raw);
        if (v.charAt(0) === '/') { renderCommand(v.slice(1).trim()); return; }
        renderSearch(v, '');
    }

    function renderCommand(body) {
        var sp = body.indexOf(' ');
        var name = (sp < 0 ? body : body.slice(0, sp)).toLowerCase();
        var arg = sp < 0 ? '' : body.slice(sp + 1).trim();
        var g = T('groups');

        /* /wiki xxx、/tool xxx 转成限定范围搜索 */
        for (var i = 0; i < COMMANDS.length; i++) {
            if (COMMANDS[i].scope && COMMANDS[i].id === name) { renderSearch(arg, COMMANDS[i].scope); return; }
        }

        var cmds = COMMANDS.filter(function (c) { return !name || c.id.indexOf(name) === 0; });
        hits = cmds.map(function (c) { return { cmd: c, arg: arg }; });
        active = 0;
        if (!hits.length) { showEmpty(T('empty')); return; }
        hideEmpty();
        ensureRows(hits.length);
        var zh = lang() === 'zh';
        for (var j = 0; j < hits.length; j++) {
            var c = hits[j].cmd;
            var title = '/' + c.id + (c.arg ? ' ' + c.arg : '');
            var sub = zh ? c.zh + (c.hintZh ? ' · ' + c.hintZh : '') : c.en + (c.hintEn ? ' · ' + c.hintEn : '');
            paintRow(j, g.cmd, title, sub, j === 0);
        }
        trimRows(hits.length);
    }

    function scoreCmd(c, q) {
        var id = String(c.id || '').toLowerCase();
        if (id === q) return 95;
        if (id.indexOf(q) === 0) return 78;
        var hay = [c.id, c.en, c.zh, c.hintEn, c.hintZh].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0 ? 34 : 0;
    }

    function renderSearch(q, scope) {
        q = String(q || '').trim().toLowerCase();
        var pool = (items || []).filter(function (it) { return !scope || it.k === scope; });
        if (q) {
            var ih = pool.map(function (it) { return { it: it, s: score(it, q) }; })
                .filter(function (x) { return x.s > 0; });
            /* 搜「主题 / play / open / save」也把终端命令带出来，直接回车执行 */
            var kh = [];
            if (!scope) {
                COMMANDS.forEach(function (c) {
                    var s = scoreCmd(c, q);
                    if (s) kh.push({ cmd: c, arg: '', s: s });
                });
            }
            hits = kh.concat(ih)
                .sort(function (a, b) { return b.s - a.s; })
                .slice(0, 9)
                .map(function (x) { return x.cmd ? { cmd: x.cmd, arg: '' } : { it: x.it }; });
        } else if (scope) {
            hits = pool.slice(0, 9).map(function (it) { return { it: it }; });
        } else {
            var rec = recent().map(function (it) { return { it: it, recent: true }; });
            var rest = pool.filter(function (it) { return it.k !== 'post'; }).slice(0, 8);
            var seen = {};
            hits = rec.concat(rest.map(function (it) { return { it: it }; }))
                .filter(function (h) {
                    var k = h.it.t + '|' + JSON.stringify(h.it.a || {});
                    if (seen[k]) return false;
                    seen[k] = 1; return true;
                }).slice(0, 9);
        }
        active = 0;
        var g = T('groups');
        if (!hits.length) { showEmpty(T('empty')); return; }
        hideEmpty();
        ensureRows(hits.length);
        var zh = lang() === 'zh';
        for (var i = 0; i < hits.length; i++) {
            if (hits[i].cmd) {
                var c = hits[i].cmd;
                var sub = zh ? c.zh + (c.hintZh ? ' · ' + c.hintZh : '') : c.en + (c.hintEn ? ' · ' + c.hintEn : '');
                paintRow(i, g.cmd, '/' + c.id + (c.arg ? ' ' + c.arg : ''), sub, i === 0);
            } else {
                var n = names(hits[i].it);
                paintRow(i, hits[i].recent ? T('recent') : (g[hits[i].it.k] || hits[i].it.k), n.title, n.sub, i === 0);
            }
        }
        trimRows(hits.length);
    }

    function move(step) {
        if (!hits.length) return;
        active = (active + step + hits.length) % hits.length;
        for (var i = 0; i < hits.length; i++) rows[i].classList.toggle('on', i === active);
        var on = rows[active];
        if (on) on.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- 执行 ---------- */
    function runHit(h) {
        if (!h) return;
        if (h.cmd) {
            var msg = h.cmd.run(h.arg || '');
            close();
            if (msg && window.console) console.info('[cmdk] ' + msg);
            return;
        }
        runItem(h.it);
    }

    function runItem(it) {
        if (!it) return;
        var a = it.a || {};
        if (it.k !== 'post') remember(it);
        close();
        setTimeout(function () {
            if (a.type === 'wiki') {
                if (window.LZXWiki) window.LZXWiki.open(a.v);
                else location.href = 'html/wiki/wiki.html' + (a.v ? '#' + a.v : '');
            } else if (a.type === 'tool') {
                if (window.ToolsWarp) window.ToolsWarp.openTool(a.v);
                else location.href = 'html/tools/' + (a.v === 'suite' ? 'toolkit' : a.v) + '.html';
            } else if (a.type === 'game') {
                var gm = document.querySelector('[data-gamehub-open]');
                if (gm) gm.click(); else location.hash = '#gamehub';
            } else if (a.type === 'photo' || a.type === 'photos') {
                if (window.PhotosWarp) {
                    if (a.type === 'photo' && a.v && window.PhotosWarp.openAt) window.PhotosWarp.openAt(a.v);
                    else window.PhotosWarp.open();
                } else location.href = 'html/photos/index.html';
            } else if (a.v === 'html/glyph/index.html' || a.v === 'html/about/about.html') {
                /* 这两个页面已经改成站内覆盖层：能点入口就点，点不到才退回整页跳转 */
                var trig = a.v.indexOf('glyph') > -1 ? document.querySelector('[data-glyph-open]') : document.querySelector('[data-about-open]');
                if (trig) trig.click(); else location.href = a.v;
            } else if (a.type === 'blog') {
                var b = document.querySelector('[data-blog-open]');
                if (b) b.click(); else location.href = 'blog/index.html';
            } else {
                location.href = a.v || '/';
            }
        }, 0);
    }

    function build() {
        box = document.createElement('div');
        box.className = 'lzx-cmdk';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Site search');
        box.innerHTML =
            '<div class="lzx-cmdk-panel">' +
            '<div class="lzx-cmdk-top"><i class="fas fa-magnifying-glass" aria-hidden="true"></i>' +
            '<input class="lzx-cmdk-in" type="text" autocomplete="off" spellcheck="false" aria-label="Search or command">' +
            '<kbd>ESC</kbd>' +
            '<button type="button" class="lzx-cmdk-x" aria-label="Close search"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>' +
            '<div class="lzx-cmdk-list" role="listbox"></div>' +
            '<div class="lzx-cmdk-tip"></div></div>';
        document.body.appendChild(box);
        input = box.querySelector('.lzx-cmdk-in');
        list = box.querySelector('.lzx-cmdk-list');
        tip = box.querySelector('.lzx-cmdk-tip');

        box.addEventListener('mousedown', function (e) { if (e.target === box) close(); });
        /* 触屏下末端是 click 而不是 mousedown：空白处轻点同样可以关闭 */
        box.addEventListener('click', function (e) { if (e.target === box) close(); });
        var xBtn = box.querySelector('.lzx-cmdk-x');
        if (xBtn) xBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); close(); });
        /* 手机全屏时：在面板顶栏向下滑一下也能关，避免找不到退出方式 */
        var topBar = box.querySelector('.lzx-cmdk-top'), touchY = -1;
        if (topBar) {
            topBar.addEventListener('touchstart', function (e) { touchY = e.touches && e.touches[0] ? e.touches[0].clientY : -1; }, { passive: true });
            topBar.addEventListener('touchend', function (e) {
                var y = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : touchY;
                if (touchY >= 0 && y - touchY > 48) close();
                touchY = -1;
            }, { passive: true });
        }
        /* 输入合并到下一帧：连续快打时不会每个字都排一次版 */
        var queued = 0;
        input.addEventListener('input', function () {
            if (queued) return;
            queued = requestAnimationFrame(function () { queued = 0; render(); });
        });
        list.addEventListener('click', function (e) {
            var row = e.target.closest('.lzx-cmdk-row');
            if (row) runHit(hits[+row.dataset.i]);
        });
        box.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
            else if (e.key === 'Enter') { e.preventDefault(); runHit(hits[active]); }
            else if (e.key === 'Escape') { e.preventDefault(); close(); }
        });
    }

    function relabel() {
        if (!box) return;
        input.setAttribute('placeholder', T('ph'));
        tip.textContent = T('tip');
        render();
    }

    function open(prefill) {
        /* 从手机抽屉点进来时，抽屉必须收掉：两个固定层叠着会一起掉帧 */
        if (window.LZXNav && window.LZXNav.closeMenu) window.LZXNav.closeMenu(true);
        if (!box) build();
        box.classList.add('open');
        document.body.classList.add('cmdk-open');
        window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: true, by: 'cmdk' } }));
        input.value = prefill || '';
        relabel();
        /* 数据没到就等，到了再补一次；已经有数据就别重排第二遍 */
        if (!items) load().then(function () { if (box.classList.contains('open')) render(); });
        setTimeout(function () {
            input.focus({ preventScroll: true });
            try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { }
        }, 20);
    }
    function close() {
        if (!box || !box.classList.contains('open')) return;
        box.classList.remove('open');
        document.body.classList.remove('cmdk-open');
        window.dispatchEvent(new CustomEvent('lzx:overlay', { detail: { open: false, by: 'cmdk' } }));
        if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur();
    }
    function toggle() { box && box.classList.contains('open') ? close() : open(); }

    /* ---------- 快捷键 ---------- */
    window.addEventListener('keydown', function (e) {
        var k = (e.key || '').toLowerCase();
        if ((e.metaKey || e.ctrlKey) && k === 'k') { e.preventDefault(); toggle(); return; }
        if (k === 'escape' && box && box.classList.contains('open')) { e.preventDefault(); close(); return; }
        if (k === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
            var t = e.target;
            var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
            if (!typing) { e.preventDefault(); open(''); }
        }
    });

    /* 导航栏入口（桌面 + 手机菜单） */
    function mountButton() {
        var nav = document.querySelector('#main-nav .nav-links');
        if (nav && !document.getElementById('cmdk-btn')) {
            var b = document.createElement('button');
            b.id = 'cmdk-btn';
            b.type = 'button';
            b.className = 'cmdk-btn';
            b.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i><kbd>⌘K</kbd>';
            b.addEventListener('click', function () { open(''); });
            nav.insertBefore(b, nav.querySelector('.lang-switch'));
        }
        var mob = document.querySelector('#m-nav-list, .m-nav-list, .m-nav');
        if (mob && !mob.querySelector('.cmdk-m')) {
            var m = document.createElement('button');
            m.type = 'button';
            m.className = 'm-nav-link cmdk-m';
            m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> ' + (lang() === 'zh' ? '搜索' : 'Search');
            m.addEventListener('click', function () { open(''); });
            mob.insertBefore(m, mob.firstChild);
        }
    }

    window.addEventListener('lzx-language-change', function () {
        if (box && box.classList.contains('open')) relabel();
        var m = document.querySelector('.cmdk-m');
        if (m) m.innerHTML = '<i class="fas fa-magnifying-glass" aria-hidden="true"></i> ' + (lang() === 'zh' ? '搜索' : 'Search');
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mountButton(); warm(); });
    else { mountButton(); warm(); }

    /* 空闲时先把索引取回来，点搜索时第一帧就有结果，不用等请求 */
    function warm() {
        function go() { load(); if (!box) build(); }
        if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 });
        else setTimeout(go, 1200);
    }

    window.LZXCmdK = { open: open, close: close, toggle: toggle };
})();
