/* LOOPZLX bundle:core v7.46.2 — 由 tools/build-bundles.mjs 生成，别手改。
   源码：js/app/achievements.js、js/app/effects.js、js/app/site-nav.js、js/app/oauth.js、js/app/leaderboard.js、js/app/savecode.js、js/app/audio-player.js、js/app/main.js、js/app/cmdk.js */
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
    { id: 'explorer', icon: '⌖', zh: '探索者', en: 'Explorer', desc: '访问主页所有精选模块', descEn: 'Explore every featured section' }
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

  function toast(d) {
    if (!document.body) return;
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

    reset: function () {
      state = {};
      persist();
      try { window.localStorage.removeItem('lzx.ach.seen'); } catch (e) {}
      seen = {};
    }
  };

  window.LZXAch = API;

  /* 站点一打开就算一次访问 */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', API.checkTime);
  } else {
    API.checkTime();
  }
})();
;
/* ==== js/app/effects.js ==== */
/* v5.0 站点级增强：频谱可视化 / 主题选择器 / 成就墙 / 动效开关 / PWA 注册 */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var LIGHT = ['theme-sneaker', 'theme-paper'];

    var THEMES = [
        { id: 'theme-cyber', n: 'CYBER', zh: '赛博紫' },
        { id: 'theme-ocean', n: 'OCEAN', zh: '深海蓝' },
        { id: 'theme-sunset', n: 'SUNSET', zh: '落日橙' },
        { id: 'theme-sweet-pink', n: 'SWEET', zh: '樱粉' },
        { id: 'theme-paper', n: 'SWISS', zh: '瑞士' }
    ];

    /* ---------------- 1. 频谱可视化 ---------------- */
    function initSpectrum() {
        var audio = $('bg-audio');
        var wrap = $('audio-wrapper');
        if (!audio || !wrap || wrap.dataset.spec === '1') return;
        wrap.dataset.spec = '1';

        var cv = document.createElement('canvas');
        cv.className = 'lzx-spec';
        cv.id = 'lzx-spec';
        wrap.appendChild(cv);
        var ctx = cv.getContext('2d');

        /* 注意：不要 createMediaElementSource。
           音频来自第三方 CDN（无 CORS 头），一旦接进 WebAudio 图，输出会变成全 0 →
           听不到声音。这里改用「跟播放进度同步的合成波形」，任何音源都能出声。 */
        var amp = 0;

        /* 读主题色 */
        var col = [167, 139, 250];
        /* --primary 在各主题里是 #rrggbb / rgb() / hsl() 混着写的，
           统一丢给 canvas 解析，别再做只认 rgb 的正则 */
        var probe = document.createElement('canvas').getContext('2d');
        function toRgb(str) {
            if (!str) return null;
            probe.fillStyle = '#000';
            probe.fillStyle = str;
            var v = probe.fillStyle;
            if (typeof v !== 'string') return null;
            if (v.charAt(0) === '#') {
                if (v.length === 4) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
                return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16)];
            }
            var n = v.match(/[0-9.]+/g);
            return n && n.length >= 3 ? [+n[0], +n[1], +n[2]] : null;
        }
        function readColor() {
            try {
                var cs = getComputedStyle(document.documentElement);
                var c = toRgb(cs.getPropertyValue('--primary').trim());
                if (c) col = c;
            } catch (e) {}
        }
        readColor();

        var W = 0, H = 0, dpr = 1, t = 0;
        var cvL = -1, cvW = -1, cvB = -1, cvBlend = '';
        var playerEl = $('audio-container');
        /* 频谱宽度/位置跟随播放器实际尺寸，不再写死 432px */
        function layout() {
            /* canvas 已经在播放器容器内部，宽度 100% 自动对齐；只处理像素密度与混合模式 */
            var W2 = wrap.clientWidth;
            if (!W2 || W2 < 10) return;
            var isLight = LIGHT.some(function (c) { return document.documentElement.classList.contains(c); });
            var blend = isLight ? 'normal' : 'screen';
            if (blend !== cvBlend) { cv.style.mixBlendMode = blend; cv.style.opacity = isLight ? '.62' : '.9'; cvBlend = blend; }
            if (W2 !== W) resize();
        }
        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = cv.clientWidth || 320;
            H = cv.clientHeight || 26;
            cv.width = Math.round(W * dpr);
            cv.height = Math.round(H * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        var BARS = 34, vals = new Array(BARS).fill(0);
        var gradY = null, gradH = -1, gradKey = '', lastSpec = 0, specRaf = 0;
        function scheduleFrame() { if (!specRaf && !document.hidden && !(window.LZXPower && window.LZXPower.on()) && wrap.classList.contains('is-visible')) specRaf = requestAnimationFrame(frame); }
        function frame(ts) {
            specRaf = 0;
            if (document.hidden) return;
            /* 播放器收起（首屏未下滑）时不必画：这块以前是 60fps 无上限 + 每帧 34 个渐变的常驻开销 */
            if (!wrap.classList.contains('is-visible')) return;
            ts = ts || performance.now();
            if (ts - lastSpec < 42) { scheduleFrame(); return; }
            lastSpec = ts;
            layout();
            t += 0.06;
            ctx.clearRect(0, 0, W, H);

            var playing = !audio.paused && !audio.ended;
            /* 没在播的时候不画那排静止的短横：它看着像一条被截断的进度条 */
            cv.style.opacity = playing ? (cvBlend === 'normal' ? '.62' : '.9') : '0';
            if (playing) {
                var now = audio.currentTime || 0;
                var sum = 0;
                for (var b = 0; b < BARS; b++) {
                    /* 多条不同频率的正弦叠加 + 低频包络，做出"有段落感"的波形 */
                    var v = 0.30
                          + 0.20 * Math.sin(now * 2.3 + b * 0.55)
                          + 0.13 * Math.sin(now * 6.7 + b * 1.9)
                          + 0.09 * Math.sin(now * 13.1 + b * 3.2)
                          + 0.05 * Math.sin(t * 0.7 + b * 0.9);
                    v = v < 0.04 ? 0.04 : (v > 1 ? 1 : v);
                    sum += v;
                    vals[b] += (v - vals[b]) * (v > vals[b] ? 0.5 : 0.18);
                }
                amp = sum / BARS;
            } else {
                amp *= 0.9;
                for (var i2 = 0; i2 < BARS; i2++) {
                    var idle = 0.1 + 0.055 * (1 + Math.sin(t + i2 * 0.42)) + (amp > 0.02 ? amp * 0.5 : 0);
                    vals[i2] += (idle - vals[i2]) * 0.12;
                }
            }

            /* 一条渐变复用到底：之前每帧建 34 个 createLinearGradient，是首页卡顿的大头 */
            if (!gradY || gradH !== H || gradKey !== col.join(',')) {
                gradY = ctx.createLinearGradient(0, H, 0, 0);
                gradY.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0.95)');
                gradY.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0.12)');
                gradH = H; gradKey = col.join(',');
            }
            var gap = W / BARS;
            ctx.fillStyle = gradY;
            for (var k = 0; k < BARS; k++) {
                var h = Math.max(2, Math.min(H - 1, vals[k] * (H - 2) * 1.6));
                var x = k * gap + gap * 0.24;
                var w = gap * 0.52;
                ctx.fillRect(x, H - h, w, h);
            }
            scheduleFrame();
        }
        layout();
        resize();
        window.addEventListener('resize', function () { layout(); resize(); });
        setTimeout(resize, 400);
        scheduleFrame();
        document.addEventListener('visibilitychange', scheduleFrame);
        if (window.MutationObserver) new MutationObserver(scheduleFrame).observe(wrap, { attributes: true, attributeFilter: ['class'] });
        if (window.IntersectionObserver) new IntersectionObserver(scheduleFrame, { threshold: 0.05 }).observe(wrap);

        /* 主题切换后重取颜色 */
        var lastTheme = document.documentElement.className;
        setInterval(function () {
            if (document.documentElement.className !== lastTheme) { lastTheme = document.documentElement.className; readColor(); layout(); }
        }, 800);
    }

    /* ---------------- 2. 主题选择器 / 设置面板 ---------------- */
    function initThemePicker() {
        var isOpen = false, box = null;

        function motionOn() { return localStorage.getItem('lzx.motion') !== 'off'; }

        function build() {
            box = document.createElement('div');
            box.className = 'lzx-picker';
            box.innerHTML =
                '<div class="lzx-picker-card">' +
                  '<div class="lzx-picker-head"><span>APPEARANCE // <b id="lzx-pk-cur">' +
                    (window.CyberTheme ? window.CyberTheme.current().replace('theme-', '').toUpperCase() : '') +
                  '</b></span><i class="fas fa-times" id="lzx-pk-x"></i></div>' +
                  '<div class="lzx-pk-grid">' +
                    THEMES.map(function (t) {
                        return '<button class="lzx-pk-item" data-theme="' + t.id + '">' +
                          '<span class="lzx-pk-prev" data-t="' + t.id + '"><b></b><i></i></span>' +
                          '<span class="lzx-pk-meta"><em>' + t.n + '</em><i>' + t.zh + '</i></span>' +
                          '<span class="lzx-pk-check">✓</span></button>';
                    }).join('') +
                  '</div>' +
                  '<div class="lzx-pk-row">' +
                    '<span>动画特效 MOTION</span>' +
                    '<button class="lzx-pk-toggle" id="lzx-pk-motion"></button>' +
                  '</div>' +
                  '<div class="lzx-pk-row">' +
                    '<span>低功耗 LOW POWER</span>' +
                    '<button class="lzx-pk-toggle" id="lzx-pk-power"></button>' +
                  '</div>' +
                  '<div class="lzx-pk-row">' +
                    '<span>记住分区 RESUME</span>' +
                    '<button class="lzx-pk-toggle" id="lzx-pk-resume"></button>' +
                  '</div>' +
                  '<div class="lzx-pk-row">' +
                    '<span>成就 ACHIEVEMENTS</span>' +
                    '<button class="lzx-pk-mini" id="lzx-pk-ach">OPEN</button>' +
                  '</div>' +
                '</div>';
            document.body.appendChild(box);

            box.addEventListener('click', function (e) {
                if (e.target === box || e.target.id === 'lzx-pk-x') { close(); return; }
                var it = e.target.closest('.lzx-pk-item');
                if (it) {
                    var id = it.dataset.theme;
                    if (window.CyberTheme && window.CyberTheme.set) window.CyberTheme.set(id);
                    else {
                        THEMES.forEach(function (t) { document.documentElement.classList.remove(t.id); });
                        document.documentElement.classList.add(id);
                        localStorage.setItem('theme', id);
                    }
                    try { localStorage.setItem('lzx.theme', id); } catch (e2) {}
                    var cur = $('lzx-pk-cur');
                    if (cur) cur.textContent = id.replace('theme-', '').toUpperCase();
                    paint();
                    return;
                }
                if (e.target.id === 'lzx-pk-motion') { toggleMotion(); return; }
                if (e.target.id === 'lzx-pk-power') { LZXPower.toggle(); paint(); return; }
                if (e.target.id === 'lzx-pk-resume') {
                    var on = window.LZXView ? !window.LZXView.remember() : false;
                    if (window.LZXView) window.LZXView.setRemember(on);
                    paintResume();
                    return;
                }
                if (e.target.id === 'lzx-pk-ach') { close(); openAchWall(); return; }
            });
            paint();
        }

        function paint() {
            if (!box) return;
            var cur = window.CyberTheme ? window.CyberTheme.current() : localStorage.getItem('theme');
            box.querySelectorAll('.lzx-pk-item').forEach(function (el) {
                el.classList.toggle('on', el.dataset.theme === cur);
            });
            var mo = $('lzx-pk-motion');
            if (mo) {
                mo.classList.toggle('on', motionOn());
                mo.textContent = motionOn() ? 'ON' : 'OFF';
            }
            var pw = $('lzx-pk-power');
            if (pw) { pw.classList.toggle('on', LZXPower.on()); pw.textContent = LZXPower.on() ? 'ON' : 'OFF'; }
            paintResume();
        }

        function paintResume() {
            var r = $('lzx-pk-resume');
            if (!r) return;
            var on = window.LZXView ? window.LZXView.remember() : true;
            r.classList.toggle('on', on);
            r.textContent = on ? 'ON' : 'OFF';
        }

        function open() {
            if (!box) build();
            paint();
            /* 先让浏览器完成一次样式计算，再切 .show，opacity 过渡才会生效；
               直接切类会「先黑后现」闪一下。 */
            if (!box.classList.contains('show')) {
                void box.offsetWidth;
                requestAnimationFrame(function () { box.classList.add('show'); });
            }
            isOpen = true;
        }
        function close() { if (box) box.classList.remove('show'); isOpen = false; }

        setTimeout(function () { if (!box) build(); }, 1500);

        ['theme-toggle', 'mobile-theme-toggle'].forEach(function (id) {
            var btn = $(id);
            if (!btn) return;
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                isOpen ? close() : open();
            }, true);
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOpen) close();
        });

        window.LZXAppearance = { open: open, close: close, motionOn: motionOn };
    }

    /* ---------------- 3a. 低功耗模式 ----------------
       停掉所有 JS 驱动的循环（数字雨 / 贡献墙蛇 / 频谱）+ 关毛玻璃与 CSS 动画。
       存 lzx.lowpower = 'on' | 'off'；没存过时：系统开了「省流量」才自动开启。 */
    var LZXPower = window.LZXPower = (function () {
        function stored() { try { return localStorage.getItem('lzx.lowpower'); } catch (e) { return null; } }
        function auto() { var c = navigator.connection; return !!(c && c.saveData); }
        function on() { var v = stored(); return v === 'on' ? true : v === 'off' ? false : auto(); }
        function apply() {
            document.documentElement.classList.toggle('lzx-lowpower', on());
            try { document.dispatchEvent(new CustomEvent('lzx:power', { detail: { on: on() } })); } catch (e) {}
        }
        function set(v) { try { localStorage.setItem('lzx.lowpower', v ? 'on' : 'off'); } catch (e) {} apply(); }
        return { on: on, set: set, toggle: function () { set(!on()); return on(); }, apply: apply };
    })();
    LZXPower.apply();

    /* ---------------- 3. 动效开关 ---------------- */
    function applyMotion() {
        var off = localStorage.getItem('lzx.motion') === 'off';
        var sys = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        document.documentElement.classList.toggle('lzx-reduce', off || (sys && localStorage.getItem('lzx.motion') !== 'on'));
    }
    function toggleMotion() {
        var off = localStorage.getItem('lzx.motion') === 'off';
        localStorage.setItem('lzx.motion', off ? 'on' : 'off');
        applyMotion();
        var mo = $('lzx-pk-motion');
        if (mo) { mo.classList.toggle('on', !off); mo.textContent = off ? 'ON' : 'OFF'; }
    }

    /* ---------------- 4. 成就墙 ---------------- */
    var wall = null, wallOpen = false;

    function initAchEntry() {
        /* 顶栏加奖杯按钮 */
        var anchor = $('theme-toggle');
        if (anchor && !$('ach-toggle')) {
            var b = document.createElement('button');
            b.id = 'ach-toggle';
            b.className = 'theme-toggle';
            b.title = 'Achievements';
            b.innerHTML = '<i class="fas fa-trophy"></i>';
            anchor.parentNode.insertBefore(b, anchor);
            b.addEventListener('click', openAchWall);
        }
        /* 手机端 */
        var mAnchor = $('mobile-theme-toggle');
        if (mAnchor && !$('m-ach-toggle')) {
            var mb = document.createElement('button');
            mb.id = 'm-ach-toggle';
            mb.className = 'theme-toggle';
            mb.title = 'Achievements';
            mb.innerHTML = '<i class="fas fa-trophy"></i>';
            mAnchor.parentNode.insertBefore(mb, mAnchor);
            mb.addEventListener('click', openAchWall);
        }
    }

    function openAchWall() {
        if (!window.LZXAch) return;
        if (!wall) {
            wall = document.createElement('div');
            wall.className = 'lzx-achwall';
            document.body.appendChild(wall);
            wall.addEventListener('click', function (e) {
                if (e.target === wall || e.target.closest('.lzx-aw-x')) closeAchWall();
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && wallOpen) closeAchWall();
            });
        }
        renderAchWall();
        void wall.offsetWidth;
        requestAnimationFrame(function () { wall.classList.add('show'); });
        document.body.classList.add('lzx-modal');
        wallOpen = true;
    }
    function closeAchWall() {
        if (wall) wall.classList.remove('show');
        document.body.classList.remove('lzx-modal');
        wallOpen = false;
    }

    var wallLang = 'en';

    function renderAchWall() {
        var list = window.LZXAch.list();
        var total = window.LZXAch.total();
        var zh = (window.LZXAch.lang ? window.LZXAch.lang() : (document.documentElement.lang === 'zh-CN' ? 'zh' : 'en')) === 'zh';
        var done = list.filter(function (a) { return a.at; });
        var todo = list.filter(function (a) { return !a.at; });
        var n = done.length;
        var pct = total ? n / total : 0;
        var R = 26, CIRC = 2 * Math.PI * R;

        function card(a) {
            var date = '';
            if (a.at) {
                var d = new Date(a.at);
                date = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
            }
            var main = zh ? a.zh : a.en;
            var sub = zh ? a.en : a.zh;
            var desc = zh ? a.desc : (a.descEn || a.desc);
            return '<div class="lzx-aw-item ' + (a.at ? 'on' : '') + '">' +
              '<span class="lzx-aw-badge">' + (a.icon || '◆') + '</span>' +
              '<div class="lzx-aw-body">' +
                '<div class="lzx-aw-line"><b>' + main + '</b><span>' + sub + '</span></div>' +
                '<p>' + desc + '</p>' +
                (date ? '<em class="lzx-aw-date">' + date + '</em>' : '') +
              '</div>' +
            '</div>';
        }

        var T = zh ? {
            title: '成就墙', titleSub: 'ACHIEVEMENTS',
            all: '全部 ', search: '搜索成就…',
            unlocked: '已解锁 ', locked: '待解锁 ',
            secOn: '已解锁 / UNLOCKED', secOff: '待解锁 / LOCKED',
            allClear: 'ALL CLEAR',
            footDone: '全部完成 — 没有更多可解锁的了',
            footTodo: '继续探索 · 每个覆盖层里都藏着成就',
            close: '关闭'
        } : {
            title: 'ACHIEVEMENTS', titleSub: 'ACHIEVEMENT WALL',
            all: 'ALL ', search: 'Search achievements…',
            unlocked: 'UNLOCKED ', locked: 'LOCKED ',
            secOn: 'UNLOCKED', secOff: 'LOCKED',
            allClear: 'ALL CLEAR',
            footDone: 'All done — nothing left to unlock',
            footTodo: 'Keep exploring · every overlay hides a few',
            close: 'Close'
        };

        wall.innerHTML =
            '<div class="lzx-aw-card">' +
              '<div class="lzx-aw-head">' +
                '<div class="lzx-aw-title"><b>' + T.title + '</b><em>' + T.titleSub + '</em></div>' +
                '<div class="lzx-aw-prog">' +
                  '<svg viewBox="0 0 64 64" aria-hidden="true">' +
                    '<circle cx="32" cy="32" r="' + R + '" class="ring-bg"/>' +
                    '<circle cx="32" cy="32" r="' + R + '" class="ring-fg" stroke-dasharray="' + (CIRC * pct).toFixed(1) + ' ' + CIRC.toFixed(1) + '"/>' +
                  '</svg>' +
                  '<div class="lzx-aw-prog-num"><b>' + n + '</b><span>/' + total + '</span></div>' +
                '</div>' +
                '<button class="lzx-aw-x" aria-label="' + T.close + '">×</button>' +
              '</div>' +
              '<div class="lzx-aw-sum">' +
                '<button type="button" class="lzx-aw-chip" data-f="all" aria-pressed="true">' + T.all + total + '</button>' +
                '<button type="button" class="lzx-aw-chip on" data-f="on" aria-pressed="false">' + T.unlocked + done.length + '</button>' +
                '<button type="button" class="lzx-aw-chip" data-f="off" aria-pressed="false">' + T.locked + todo.length + '</button>' +
                '<input type="search" class="lzx-aw-q" placeholder="' + T.search + '" aria-label="' + T.search + '" autocomplete="off">' +
                '<em>' + (n === total ? T.allClear : Math.round(pct * 100) + '% COMPLETE') + '</em>' +
              '</div>' +
              (done.length ? '<div class="lzx-aw-sec">' + T.secOn + '</div><div class="lzx-aw-grid">' + done.map(card).join('') + '</div>' : '') +
              (todo.length ? '<div class="lzx-aw-sec">' + T.secOff + '</div><div class="lzx-aw-grid dim">' + todo.map(card).join('') + '</div>' : '') +
              '<div class="lzx-aw-foot">' + (n === total ? T.footDone : T.footTodo) + '</div>' +
            '</div>';
        wallLang = zh ? 'zh' : 'en';

        /* 筛选：全部 / 已解锁 / 待解锁 + 关键字（只切换显示，不重绘，所以输入不会丢焦点） */
        var curF = 'all';
        var qEl = wall.querySelector('.lzx-aw-q');
        function applyFilter() {
            var q = (qEl && qEl.value || '').trim().toLowerCase();
            wall.querySelectorAll('.lzx-aw-item').forEach(function (el) {
                var okState = curF === 'all' || (curF === 'on') === el.classList.contains('on');
                var okText = !q || el.textContent.toLowerCase().indexOf(q) >= 0;
                el.hidden = !(okState && okText);
            });
            wall.querySelectorAll('.lzx-aw-grid').forEach(function (g) {
                var any = g.querySelector('.lzx-aw-item:not([hidden])');
                g.hidden = !any;
                if (g.previousElementSibling && g.previousElementSibling.classList.contains('lzx-aw-sec')) g.previousElementSibling.hidden = !any;
            });
        }
        wall.querySelectorAll('.lzx-aw-chip').forEach(function (c) {
            c.addEventListener('click', function () {
                curF = c.getAttribute('data-f');
                wall.querySelectorAll('.lzx-aw-chip').forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
                applyFilter();
            });
        });
        if (qEl) qEl.addEventListener('input', applyFilter);
    }

    /* ---------------- 5. PWA ---------------- */
    function initPWA() {
        if (!('serviceWorker' in navigator)) return;
        if (location.protocol === 'file:') return;
        try {
            var hadCtl = !!navigator.serviceWorker.controller, shown = false;
            navigator.serviceWorker.addEventListener('controllerchange', function () {
                if (!hadCtl || shown) return; shown = true;   /* 首次安装不提示；已有旧版在控制页面时才提示 */
                var zh = !/^en/i.test(document.documentElement.lang || '');
                var b = document.createElement('button'); b.type = 'button'; b.id = 'lzx-update';
                b.textContent = zh ? '有新版本 · 点击刷新' : 'New version · tap to reload';
                b.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99999;padding:10px 16px;border:1px solid var(--primary,#a78bfa);background:var(--bg-base,#0b0710);color:var(--text-main,#fff);font:600 13px/1 system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;border-radius:var(--lzx-radius,10px)';
                b.onclick = function () { location.reload(); };
                document.body.appendChild(b);
            });
            navigator.serviceWorker.register('./sw.js').catch(function () {});
            initOfflineBadge();
        } catch (e) {}
    }

    /* 断网时右下角挂一枚小标：不然页面看着像坏了，其实是没网 */
    function initOfflineBadge() {
        var el = null;
        function paint() {
            var zh = document.documentElement.lang === 'zh-CN';
            if (navigator.onLine) {
                if (el) { el.remove(); el = null; }
                return;
            }
            if (el) return;
            el = document.createElement('div');
            el.id = 'lzx-offline';
            el.setAttribute('role', 'status');
            el.textContent = zh ? '离线 · 部分内容来自缓存' : 'OFFLINE · serving from cache';
            el.style.cssText = 'position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;' +
                'padding:7px 11px;border-radius:999px;border:1px solid var(--glass-border,#333);background:var(--log-bg,#0b0710);' +
                'color:var(--text-main,#fff);font:600 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.14em;' +
                'pointer-events:none;opacity:.9';
            document.body.appendChild(el);
        }
        window.addEventListener('online', paint);
        window.addEventListener('offline', paint);
        window.addEventListener('lzx-language-change', function () { if (el) { el.remove(); el = null; } paint(); });
        paint();
    }


    /* ---------------- 6. GitHub 贡献墙（自动贪吃蛇） ---------------- */
    function initGHWall() {
        var wall = document.getElementById('gh-wall');
        var cv = document.getElementById('gh-canvas');
        if (!wall || !cv) return;
        var ctx = cv.getContext('2d');
        var COLS = 53, ROWS = 7;
        var visCols = COLS, startCol = 0;

        var cells = [];          /* 0-4 贡献等级 */
        var litAt = [];          /* 被蛇吃掉的格子点亮时间，用于淡入 */
        var eatenAt = [];        /* 被吃掉后留下的空洞，2.6s 后慢慢回填（snk 那种吃格子） */
        var baseTotal = 0;
        var remoteOK = false;
        var showRemote = false;

        var snake = null;
        var raf = 0, prevTs = 0;

        function syncVis() {
            visCols = (window.innerWidth < 768) ? 26 : COLS;
            startCol = COLS - visCols;
        }

        function mulberry(seed) {
            return function () {
                seed |= 0; seed = seed + 0x6D2B79F5 | 0;
                var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
                t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
                return ((t ^ t >>> 14) >>> 0) / 4294967296;
            };
        }

        /* 本地示例：刻意做得「满」一点，看起来有内容 */
        function buildLocal() {
            var r = mulberry(20261121);
            for (var w = 0; w < COLS; w++) {
                for (var d = 0; d < ROWS; d++) {
                    var weekend = (d === 0 || d === 5 || d === 6);
                    var p = weekend ? 0.62 : 0.95;
                    var lv = 0;
                    if (r() < p) {
                        var q = r();
                        lv = q < 0.3 ? 2 : q < 0.62 ? 3 : 4;
                    }
                    cells[d * COLS + w] = lv;
                }
            }
            baseTotal = cells.reduce(function (a, b) { return a + (b ? b * 3 : 0); }, 0);
        }

        function applyContribs(list) {
            var map = {};
            list.forEach(function (c) { if (c && c.date) map[c.date] = c; });
            var today = new Date(); today.setHours(0, 0, 0, 0);
            var dow = today.getDay();
            var start = new Date(today.getTime() - ((COLS - 1) * 7 + dow) * 86400000);
            var total = 0;
            for (var col = 0; col < COLS; col++) {
                for (var row = 0; row < ROWS; row++) {
                    var d = new Date(start.getTime() + (col * 7 + row) * 86400000);
                    var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
                    var c = map[k];
                    cells[row * COLS + col] = c ? Math.max(0, Math.min(4, c.level != null ? c.level : (c.count ? 1 : 0))) : 0;
                    if (c) total += (c.count || 0);
                }
            }
            baseTotal = total;
        }

        function setSub(txt) { var e = document.getElementById('gh-sub'); if (e) e.textContent = txt; }

        /* 拉真实数据；失败就老老实实说不行，不假装 */
        function loadRemote(onDone) {
            var urls = [
                'https://github-contributions-api.jogruber.de/v4/loopzlx?y=last',
                'https://github-contributions-api.deno.dev/loopzlx',
                'https://github-contributions-api.deno.dev/loopzlx?y=last'
            ];
            var idx = 0;
            function tryNext() {
                if (idx >= urls.length) { if (onDone) onDone(false); return; }
                var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
                var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6500);
                fetch(urls[idx++], ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
                    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
                    .then(function (j) {
                        clearTimeout(timer);
                        var list = j && (j.contributions || j.data);
                        if (!list || !list.length) throw new Error('empty');
                        applyContribs(list);
                        remoteOK = true;
                        if (onDone) onDone(true);
                    })
                    .catch(function () { clearTimeout(timer); tryNext(); });
            }
            tryNext();
        }

        /* ---------- 颜色工具 ---------- */
        function toRgb(str, fallback) {
            try {
                var c = document.createElement('canvas').getContext('2d');
                c.fillStyle = '#000'; c.fillStyle = str;
                var v = c.fillStyle;
                if (v.charAt(0) !== '#') return fallback;
                return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16)];
            } catch (e) { return fallback; }
        }
        var palCache = null, palCls = '';
        function palette() {
            /* 每帧读 getComputedStyle 很贵：主题类不变就复用上次的结果 */
            var cls = document.documentElement.className;
            if (palCache && cls === palCls) return palCache;
            palCls = cls;
            palCache = {
                primary: toRgb(getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(), [138, 43, 226]),
                secondary: toRgb(getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim(), [255, 0, 255]),
                muted: toRgb(getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim(), [120, 120, 140])
            };
            return palCache;
        }
        function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
        function levelColor(lv, P) {
            if (lv <= 0) return rgba(P.muted, 0.16);
            return rgba(P.primary, [0.26, 0.42, 0.66, 0.95][Math.min(lv, 4) - 1]);
        }

        /* ---------- 尺寸 / 绘制 ---------- */
        var mCache = null, mKey = '';
        function metrics() {
            syncVis();
            /* 每帧读 clientWidth 会打断布局缓存：宽度/可视列数不变就复用上次结果 */
            var w = cv.clientWidth || (wall.clientWidth - 40);
            var key = Math.round(w) + ':' + visCols;
            if (mCache && key === mKey) return mCache;
            mKey = key;
            var gap = Math.max(1, Math.round(w / visCols * 0.16));
            var cell = (w - gap * (visCols - 1)) / visCols;
            var h = cell * ROWS + gap * (ROWS - 1);
            mCache = { w: w, cell: cell, gap: gap, h: h };
            return mCache;
        }
        function roundRect(c, x, y, w, h, r) {
            r = Math.max(0.5, Math.min(r, w / 2, h / 2));
            c.beginPath();
            c.moveTo(x + r, y);
            c.arcTo(x + w, y, x + w, y + h, r);
            c.arcTo(x + w, y + h, x, y + h, r);
            c.arcTo(x, y + h, x, y, r);
            c.arcTo(x, y, x + w, y, r);
            c.closePath(); c.fill();
        }


        var gcv = null, gctx = null, gDirty = true, gKey = '', gTick = 0;
        function renderGrid(P, m, dpr, now, W, H) {
            if (!gcv) { gcv = document.createElement('canvas'); gctx = gcv.getContext('2d'); }
            if (gcv.width !== W || gcv.height !== H) { gcv.width = W; gcv.height = H; gDirty = true; }
            /* 空洞会淡出，需要低频刷新：每 ~140ms 重画一次网格 */
            var tk = Math.floor(now / 140);
            if (tk !== gTick) {
                gTick = tk;
                for (var q = 0; q < eatenAt.length; q++) {
                    if (eatenAt[q] && now - eatenAt[q] < 2600) { gDirty = true; break; }
                }
                for (var q2 = 0; q2 < litAt.length; q2++) {
                    if (litAt[q2]) { gDirty = true; break; }
                }
            }
            if (!gDirty) return;
            gDirty = false;
            gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            gctx.clearRect(0, 0, m.w, m.h);
            for (var d = 0; d < ROWS; d++) {
                for (var w = startCol; w < COLS; w++) {
                    var idx = d * COLS + w;
                    var lv = cells[idx];
                    var x = (w - startCol) * (m.cell + m.gap), y = d * (m.cell + m.gap);
                    if (litAt[idx]) {
                        var k = Math.min(1, (now - litAt[idx]) / 420);
                        if (k >= 1) { litAt[idx] = 0; lv = Math.max(lv, 4); }
                        else {
                            gctx.fillStyle = rgba(P.secondary, 0.95 - k * 0.35);
                            roundRect(gctx, x, y, m.cell, m.cell, m.cell * 0.22);
                            continue;
                        }
                    }
                    var eat = eatenAt[idx] ? (now - eatenAt[idx]) / 2600 : 2;
                    if (eat < 1) {
                        gctx.fillStyle = 'rgba(255,255,255,0.028)';
                        roundRect(gctx, x, y, m.cell, m.cell, m.cell * 0.18);
                        gctx.strokeStyle = rgba(P.primary, 0.30 * (1 - eat));
                        gctx.lineWidth = 1;
                        gctx.stroke();
                        continue;
                    }
                    gctx.fillStyle = levelColor(lv, P);
                    roundRect(gctx, x, y, m.cell, m.cell, m.cell * 0.18);
                }
            }
        }

        var lastW = 0, lastH = 0, lastDpr = 0;
        function draw(ts) {
            var P = palette();
            var m = metrics();
            if (!m.w || m.w < 24 || m.h < 12) return;   /* 容器还没宽度就别画，避免只画出上半截 */
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var W = Math.round(m.w * dpr), H = Math.round(m.h * dpr);
            if (W !== lastW || H !== lastH || dpr !== lastDpr) {
                cv.width = W; cv.height = H;
                cv.style.height = Math.round(m.h) + 'px';
                var daysEl = wall.querySelector('.gh-wall-days');
                if (daysEl && window.innerWidth >= 768) daysEl.style.height = Math.round(m.h) + 'px';
                lastW = W; lastH = H; lastDpr = dpr;
                gDirty = true;
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, m.w, m.h);

            var now = Date.now();
            /* 静态网格画到离屏画布，只在数据/尺寸/主题变化时重画 —— 每帧只贴图，省掉 370 次圆角绘制 */
            renderGrid(P, m, dpr, now, W, H);
            if (gcv.width) ctx.drawImage(gcv, 0, 0, m.w, m.h);

            if (snake) {
                var pulse = 0.55 + 0.45 * Math.sin(now / 260);
                if (snake.food) {
                    /* 不再用 shadowBlur 做发光（每帧模糊极耗，平板/手机直接掉帧）：
                       改成「一层大的半透明圆 + 一层实心圆」，视觉接近但不走滤镜 */
                    var fx0 = (snake.food.x - startCol) * (m.cell + m.gap);
                    var fy0 = snake.food.y * (m.cell + m.gap);
                    var fcx = fx0 + m.cell / 2, fcy = fy0 + m.cell / 2;
                    ctx.fillStyle = rgba(P.secondary, 0.10 + 0.10 * pulse);
                    ctx.beginPath(); ctx.arc(fcx, fcy, m.cell * (0.85 + 0.12 * pulse), 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = rgba(P.secondary, 0.55 + 0.35 * pulse);
                    ctx.beginPath(); ctx.arc(fcx, fcy, m.cell * 0.32, 0, Math.PI * 2); ctx.fill();
                }

                var p = snake.progress;
                /* 每步先快后慢一点，脖子不会硬生生停住 */
                var pe = p;
                var pts = [];
                var phase = now / 210;
                var nx = -snake.dir.y, ny = snake.dir.x;
                for (var i = snake.body.length - 1; i >= 0; i--) {
                    var cur = snake.body[i];
                    var nxt = (i === 0) ? snake.nextCell : snake.body[i - 1];
                    var px = cur.x + ((nxt ? nxt.x : cur.x) - cur.x) * pe;
                    var py = cur.y + ((nxt ? nxt.y : cur.y) - cur.y) * pe;
                    var sway = i === 0 ? 0 : Math.sin(phase - i * 0.85) * m.cell * 0.10 * (i / snake.body.length + 0.25);
                    pts.push({
                        x: (px - startCol) * (m.cell + m.gap) + m.cell / 2 + nx * sway,
                        y: py * (m.cell + m.gap) + m.cell / 2 + ny * sway
                    });
                }
                if (pts.length === 1) pts.push({ x: pts[0].x, y: pts[0].y });

                /* 外层柔光 */
                ctx.save();
                ctx.lineJoin = 'round'; ctx.lineCap = 'round';
                ctx.strokeStyle = rgba(P.secondary, 0.26);
                ctx.lineWidth = m.cell * 0.92;
                strokePath(ctx, pts);
                ctx.restore();

                /* 主体：头亮尾淡的一整条 */
                var g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
                g.addColorStop(0, rgba(P.primary, 0.32));
                g.addColorStop(0.6, rgba(P.primary, 0.86));
                g.addColorStop(1, rgba(P.secondary, 1));
                ctx.save();
                ctx.lineJoin = 'round'; ctx.lineCap = 'round';
                ctx.lineWidth = m.cell * 0.72;
                ctx.strokeStyle = g;
                strokePath(ctx, pts);
                ctx.restore();

                /* 脑袋 + 眼睛，朝着前进方向 */
                var hp = pts[pts.length - 1], hx = hp.x, hy = hp.y, d = snake.dir;
                ctx.fillStyle = rgba(P.secondary, 1);
                var hr = m.cell * (0.455 + 0.025 * Math.sin(now / 170));
                ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
                var ox = -d.y * m.cell * 0.17, oy = d.x * m.cell * 0.17;
                ctx.fillStyle = 'rgba(10,10,18,.9)';
                ctx.beginPath(); ctx.arc(hx + ox + d.x * m.cell * 0.12, hy + oy + d.y * m.cell * 0.12, Math.max(0.9, m.cell * 0.08), 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(hx - ox + d.x * m.cell * 0.12, hy - oy + d.y * m.cell * 0.12, Math.max(0.9, m.cell * 0.08), 0, Math.PI * 2); ctx.fill();
            }
        }

        function strokePath(c, pts) {
            if (!pts.length) return;
            c.beginPath();
            c.moveTo(pts[0].x, pts[0].y);
            for (var i = 1; i < pts.length; i++) {
                var a = pts[i - 1], b = pts[i];
                /* 用二次曲线把拐角磨圆，看起来更"活" */
                c.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
                c.lineTo(b.x, b.y);
            }
            c.stroke();
        }

        /* ---------- 自动贪吃蛇：自己找豆吃，撞不到就随机拐弯 ---------- */
        function freeCell(x, y, body) {
            if (x < startCol || x >= COLS || y < 0 || y >= ROWS) return false;
            for (var i = 0; i < body.length - 1; i++) if (body[i].x === x && body[i].y === y) return false;
            return true;
        }
        function pickFood(body) {
            var used = {};
            body.forEach(function (b) { used[b.x + ',' + b.y] = 1; });
            for (var k = 0; k < 300; k++) {
                var x = startCol + Math.floor(Math.random() * visCols), y = Math.floor(Math.random() * ROWS);
                if (!used[x + ',' + y]) return { x: x, y: y };
            }
            return { x: Math.floor(visCols / 2) + startCol, y: 3 };
        }
        function chooseDir() {
            var head = snake.body[0];
            var cand = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }].filter(function (d) {
                return freeCell(head.x + d.x, head.y + d.y, snake.body);
            });
            if (!cand.length) return null;
            /* 不允许 180° 掉头（除非只剩这一条路） */
            var notBack = cand.filter(function (d) { return !(d.x === -snake.dir.x && d.y === -snake.dir.y); });
            if (notBack.length) cand = notBack;
            var food = snake.food || head;
            var best = null, bestD = 1e9;
            cand.forEach(function (d) {
                var dist = Math.abs(head.x + d.x - food.x) + Math.abs(head.y + d.y - food.y);
                dist += Math.random() * 2.2;      /* 一点随机，避免每次都死板贴边 */
                if (dist < bestD) { bestD = dist; best = d; }
            });
            return best || cand[0];
        }

        function stepSnake() {
            var d = chooseDir();
            if (!d) { resetSnake(); return; }
            snake.dir = d;
            snake.nextCell = { x: snake.body[0].x + d.x, y: snake.body[0].y + d.y };
            snake.body.unshift({ x: snake.nextCell.x, y: snake.nextCell.y });
            var idx = snake.nextCell.y * COLS + snake.nextCell.x;
            if (snake.food && snake.nextCell.x === snake.food.x && snake.nextCell.y === snake.food.y) {
                litAt[idx] = Date.now();
                eatenAt[idx] = Date.now();
                gDirty = true;
                snake.boostUntil = Date.now() + 700;
                cells[idx] = 4;
                snake.score++;
                updateScore();
                snake.food = pickFood(snake.body);
                if (snake.score >= 45) { resetSnake(); return; }
            }
            while (snake.body.length > snake.len) snake.body.pop();
            snake.nextCell = { x: snake.body[0].x + snake.dir.x, y: snake.body[0].y + snake.dir.y };
            snake.progress = 0;
        }

        function resetSnake() {
            var cy = 3, cx = startCol + Math.floor(visCols * 0.3);
            snake.body = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }, { x: cx - 3, y: cy }];
            snake.dir = { x: 1, y: 0 };
            snake.len = 4;
            snake.score = 0;
            snake.progress = 0;
            snake.nextCell = { x: cx + 1, y: cy };
            snake.food = pickFood(snake.body);
            updateScore();
        }

        /* 蛇/网格跑在 rAF 里，贡献墙滚出视口后就不该再占帧 */
        var ghOnScreen = true;
        if (window.IntersectionObserver) {
            new IntersectionObserver(function (es) {
                ghOnScreen = es[0].isIntersecting;
                if (ghOnScreen && !raf) { prevTs = 0; raf = requestAnimationFrame(loop); }
            }, { threshold: 0.05 }).observe(wall);
        }

        document.addEventListener('lzx:power', function (e) { if (!e.detail.on && ghOnScreen && !raf) { prevTs = 0; raf = requestAnimationFrame(loop); } });
        var lastPaint = 0;
        var FRAME_CAP = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || window.innerWidth < 820;
        function loop(ts) {
            if (!ghOnScreen || (window.LZXPower && window.LZXPower.on())) { raf = 0; return; }
            if (!prevTs) prevTs = ts;
            var minGap = !snake ? 140 : (FRAME_CAP ? 30 : 0);
            if (minGap && ts - lastPaint < minGap) { raf = requestAnimationFrame(loop); return; }
            lastPaint = ts;
            var dt = Math.min(64, ts - prevTs);
            prevTs = ts;
            if (snake) {
                var stepMs = (snake.boostUntil && Date.now() < snake.boostUntil) ? snake.stepMs * 0.72 : snake.stepMs;
                snake.progress += dt / stepMs;
                while (snake.progress >= 1) { snake.progress -= 1; stepSnake(); if (!snake) break; }
            }
            draw(ts);
            raf = requestAnimationFrame(loop);
        }

        function startSnake() {
            snake = { body: [], dir: { x: 1, y: 0 }, nextCell: null, len: 4, score: 0, progress: 0, stepMs: 96, food: null };
            resetSnake();
            var btn = document.getElementById('gh-snake-toggle');
            if (btn) { btn.classList.add('on'); btn.title = 'Snake running'; }
        }
        function stopSnake() {
            snake = null;
            var btn = document.getElementById('gh-snake-toggle');
            if (btn) btn.classList.remove('on');
        }

        /* ---------- 统计 / 文案 ---------- */
        function fillStats() {
            var streak = 0, run = 0, best = 0, activeDays = 0;
            for (var d = 0; d < ROWS; d++) {
                for (var w = 0; w < COLS; w++) {
                    var lv = cells[d * COLS + w];
                    if (lv > 0) {
                        activeDays++; run++;
                        if (run > streak) streak = run;
                        var v = lv * 3;
                        if (v > best) best = v;
                    } else run = 0;
                }
            }
            var zh = document.documentElement.lang === 'zh-CN';
            var e1 = document.getElementById('gh-stat-streak');
            var e2 = document.getElementById('gh-stat-best');
            var e3 = document.getElementById('gh-stat-rate');
            if (e1) e1.textContent = streak + (zh ? ' 天' : 'd');
            if (e2) e2.textContent = best + '×';
            if (e3) e3.textContent = Math.round(activeDays / (COLS * ROWS) * 100) + '%';
        }
        function updateScore() {
            var sc = document.getElementById('gh-score');
            if (sc) sc.innerHTML = '<b>' + (snake ? snake.score : 0) + '</b><span>SCORE</span>';
            var tot = document.getElementById('gh-total');
            if (tot) {
                var zh = document.documentElement.lang === 'zh-CN';
                tot.textContent = (baseTotal + (snake ? snake.score * 3 : 0)).toLocaleString() + (zh ? ' 次贡献 · 近一年' : ' contributions · past year');
            }
        }

        /* ---------- 月份 / 交互 ---------- */
        function renderMonths() {
            var box = document.getElementById('gh-months');
            if (!box) return;
            var now = new Date();
            var names = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
            syncVis();
            var N = (visCols === COLS) ? 8 : 4, html = '';
            for (var i = 0; i < N; i++) {
                var wIdx = startCol + Math.round(i * (visCols - 1) / (N - 1));
                var d = new Date(now.getTime() - (COLS - 1 - wIdx) * 7 * 86400000);
                html += '<span style="left:' + ((wIdx - startCol) / Math.max(1, visCols - 1) * 100).toFixed(2) + '%">' + names[d.getMonth()] + '</span>';
            }
            box.innerHTML = html;
        }

        var snakeBtn = document.getElementById('gh-snake-toggle');
        if (snakeBtn) snakeBtn.addEventListener('click', function () { if (snake) stopSnake(); else startSnake(); });

        /* 很小的入口：切换「本地满墙」↔「我的真实 GitHub 贡献」 */
        var srcBtn = document.getElementById('gh-src-toggle');
        if (srcBtn) srcBtn.addEventListener('click', function () {
            if (!showRemote) {
                srcBtn.classList.add('on');
                srcBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                setSub('FETCHING GITHUB…');
                loadRemote(function (ok) {
                    srcBtn.innerHTML = ok ? 'GH' : 'GH';
                    if (ok) {
                        showRemote = true;
                        setSub('LIVE · GITHUB.COM/LOOPZLX · PAST YEAR');
                        srcBtn.classList.add('on');
                    } else {
                        showRemote = false;
                        srcBtn.classList.remove('on');
                        setSub('GITHUB UNREACHABLE · LOCAL SAMPLE');
                    }
                    fillStats(); updateScore(); draw();
                });
            } else {
                showRemote = false;
                srcBtn.classList.remove('on');
                buildLocal();
                setSub('FULL SAMPLE · TAP GH FOR LIVE DATA');
                fillStats(); updateScore(); draw();
            }
        });

        var lastThemeCls = document.documentElement.className;
        var lastLang = document.documentElement.lang;
        setInterval(function () {
            if (document.documentElement.className !== lastThemeCls) { lastThemeCls = document.documentElement.className; gDirty = true; draw(); }
            if (document.documentElement.lang !== lastLang) { lastLang = document.documentElement.lang; fillStats(); updateScore(); }
        }, 800);

        window.addEventListener('resize', function () { renderMonths(); draw(); });

        buildLocal();
        renderMonths();
        renderStack();
        fillStats();
        updateScore();
        setSub('FULL SAMPLE · TAP GH FOR LIVE DATA');
        draw();
        setTimeout(draw, 300);
        prevTs = 0;
        startSnake();
        raf = requestAnimationFrame(loop);
        window.LZXSnake = { start: startSnake, stop: stopSnake };
    }

    /* B 方案：语言占比 + 最近提交（全部来自真实数据，不再写死） */
    var STACK_FILES = [
        'css/celeste.css', 'css/gamehub.css', 'css/osu.css',
        'css/style.css', 'html/celeste/celeste.html', 'html/gamehub/gamehub.html',
        'html/home/home.html', 'html/osu/osu.html',
        'index.html', 'js/celeste/celeste-boot.js', 'js/celeste/celeste-core.js',
        'js/celeste/celeste-editor.js', 'js/celeste/celeste-level.js', 'js/celeste/celeste-player.js',
        'js/celeste/celeste-render.js', 'js/celeste/celeste-settings.js', 'js/celeste/celeste-ui.js',
        'js/gamehub/game-2048.js', 'js/gamehub/gamehub-core.js', 'js/gamehub/gamehub-i18n.js', 'js/gamehub/game-lab-lang.js',
        'js/gamehub/game-minesweeper.js', 'js/gamehub/game-snake.js', 'js/app/achievements.js',
        'js/app/audio-player.js', 'js/loaders/celeste.js', 'js/loaders/gamehub.js',
        'js/app/main.js',
        'js/loaders/osu.js', 'js/app/savecode.js', 'js/app/effects.js',
        'js/osu/osu-audio.js', 'js/osu/osu-beatmap.js', 'js/osu/osu-boot.js',
        'js/osu/osu-core.js', 'js/osu/osu-game.js', 'js/osu/osu-i18n.js',
        'js/osu/osu-mode-catch.js', 'js/osu/osu-mode-mania.js', 'js/osu/osu-mode-standard.js',
        'js/osu/osu-mode-taiko.js', 'js/osu/osu-replay.js', 'js/osu/osu-settings.js', 'js/osu/osu-touch.js',
        'js/osu/osu-ui.js', 'load.html',
        'sw.js'
    ];
    var STACK_LABEL = { js: 'JAVASCRIPT', css: 'CSS', html: 'HTML', txt: 'DOCS', md: 'DOCS' };
    var stackCache = null;

    /* v6.7.1：一次性把四行组装好，宽度直接写死进 style。
       之前用 setTimeout 逐行补宽度：浏览器一旦节流/丢定时器，条就永远是 0 宽，
       看起来像「MIX 只剩一行」。现在没有任何异步依赖，渲染即成品。 */
    function stackRender(rows) {
        var box = document.getElementById('gh-stack-bars');
        if (!box) return;
        if (!rows || rows.length < 2) return;   /* 探测失败别用残缺结果覆盖完整快照 */
        var html = '';
        rows.forEach(function (d, i) {
            var v = Math.max(0, Math.min(100, Number(d.v) || 0));
            /* 行内只写宽度：颜色/渐变交给 CSS 类，行内 var() 在部分 WebView 上会失效，
               导致某一行的条完全看不见；opacity 递减也会让最后一行淡到像丢了。 */
            html += '<div class="gh-stack-row">'
                + '<span class="gh-stack-name">' + d.n + '</span>'
                + '<span class="gh-stack-track">'
                + '<i class="gh-stack-fill" style="width:' + v + '%"></i>'
                + '</span>'
                + '<span class="gh-stack-val">' + v + '%</span>'
                + '</div>';
        });
        box.innerHTML = html;
    }

    function renderStack() {
        if (stackCache) { stackRender(stackCache); return; }
        /* 先给一份按本地快照统计的真实值，HTTP 探测成功后再覆盖 */
        stackRender([
            { n: 'JAVASCRIPT', v: 64 }, { n: 'CSS', v: 20 }, { n: 'HTML', v: 8 }, { n: 'DOCS', v: 8 }
        ]);
        var sizes = {};
        Promise.all(STACK_FILES.map(function (f) {
            return fetch(f, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
                if (!r.ok) return 0;
                return Number(r.headers.get('Content-Length') || 0);
            }).catch(function () { return 0; });
        })).then(function (list) {
            var agg = {};
            STACK_FILES.forEach(function (f, i) {
                if (!list[i]) return;
                var ext = f.split('.').pop().toLowerCase();
                var key = ext === 'txt' || ext === 'md' ? 'txt' : ext;
                agg[key] = (agg[key] || 0) + list[i];
            });
            var total = 0; Object.keys(agg).forEach(function (k) { total += agg[k]; });
            if (!total) return;
            var rows = Object.keys(agg).map(function (k) {
                return { k: k, v: Math.round(agg[k] / total * 100) };
            }).sort(function (a, b) { return b.v - a.v; }).slice(0, 4);
            stackCache = rows.map(function (r) { return { n: STACK_LABEL[r.k] || r.k.toUpperCase(), v: r.v }; });
            stackRender(stackCache);
        });
        /* 仓库数量 / 星 / 置顶：ungh 镜像（GitHub API 匿名限流时仍可用） */
        fetch('https://ungh.cc/users/loopzlx/repos', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
            var repos = (j && j.repos) || [];
            if (!repos.length) return;
            var stars = repos.reduce(function (a, b) { return a + (b.stars || 0); }, 0);
            var last = repos[0] && repos[0].pushedAt ? repos[0].pushedAt : '';
            var note = document.getElementById('gh-stack-note');
            if (note) {
                var zh = document.documentElement.lang === 'zh-CN';
                note.textContent = repos.length + (zh ? ' 个仓库 · ★ ' : (repos.length === 1 ? ' repo · ★ ' : ' repos · ★ ')) + stars + (zh ? ' · 置顶 1' : ' · 1 pinned');
            }
            var repoEl = document.getElementById('gh-stack-repo');
            if (repoEl && repos[0].repo) repoEl.textContent = repos[0].repo;
            if (last) {
                var em = document.querySelector('.gh-stack-last em');
                if (em) em.textContent = '· ' + relTime(last) + ' ago';
            }
        }).catch(function () {
            fetch('data/repos.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (payload) {
                var repos = Array.isArray(payload) ? payload : (payload.repos || []);
                if (!Array.isArray(repos) || !repos.length) return;
                var note = document.getElementById('gh-stack-note');
                if (note) note.textContent = repos.length + ' repos · ★ ' + repos.reduce(function (a, b) { return a + (b.stargazers_count || 0); }, 0);
            }).catch(function () { });
        });
    }

    function relTime(iso) {
        var t = Date.parse(iso); if (!t) return '';
        var h = Math.max(0, Math.round((Date.now() - t) / 3600000));
        if (h < 1) return 'now';
        if (h < 24) return h + 'h';
        return Math.round(h / 24) + 'd';
    }

    /* 播放器：首屏不显示，往下滑淡入；进入任一覆盖层常驻 */
    function initPlayerReveal() {
        var wrap = document.getElementById('audio-wrapper');
        if (!wrap) return;
        var OVERLAY = ['osu-open', 'gamehub-open', 'celeste-open'];
        var logWin = document.getElementById('log-window');
        function sync() {
            var overlay = OVERLAY.some(function (c) { return document.body.classList.contains(c); });
            var show = overlay || window.scrollY > 240 || window.innerHeight < 520;
            wrap.classList.toggle('is-visible', show);
            /* 日志窗现在在「I/O 接口」命令行下方，属于文档流，常显，不参与浮层显隐；
               于是它再也不会压住 STACK MIX 的 bar / 百分比。 */
            if (logWin && logWin.classList.contains('is-visible') && !logWin.closest('#transmission')) {
                logWin.classList.remove('is-visible');
            }
        }
        window.addEventListener('scroll', sync, { passive: true });
        window.addEventListener('resize', sync);
        setInterval(sync, 500);
        sync();
    }

    function boot() {
        applyMotion();
        initSpectrum();
        initPlayerReveal();
        initThemePicker();
        initAchEntry();
        initPWA();
        initGHWall();   /* 首页贡献墙已下线，这里会立刻返回 */
        /* 语言切换时若成就墙正开着，直接重绘一遍（不再显示中英混排） */
        setInterval(function () {
            if (!wallOpen || !wall) return;
            var cur = (window.LZXAch && window.LZXAch.lang) ? window.LZXAch.lang() : (document.documentElement.lang === 'zh-CN' ? 'zh' : 'en');
            if (cur !== wallLang) renderAchWall();
        }, 700);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 60); });
    else setTimeout(boot, 60);

    window.LZXUIExtras = { achWall: openAchWall };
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

    var NAV = [
        { icon: 'fa-dice',    en: 'GameHub · osu!',          zh: '游戏中心 · osu!',  href: '#gamehub', attrs: { 'data-gamehub-open': '' } },
        { icon: 'fa-toolbox', en: 'Tools',                   zh: '工具',           type: 'button',   attrs: { 'data-tools-open': '' } },
        { icon: 'fa-book',   en: 'Blog',                     zh: '博客',           href: '#blog',    attrs: { 'data-blog-open': '' } },
        { icon: 'fa-book',   en: 'Celeste Wiki',             zh: '蔚蓝百科',       href: 'html/wiki/wiki.html', target: '_blank' },
        { icon: 'fa-user',   en: 'About me · Guestbook',     zh: '关于我 · 留言板', href: 'html/about/about.html' },
        { icon: 'fa-sliders',en: 'Console',                  zh: '控制台',         href: '#about',  attrs: { 'data-lzx-tool': 'about' } }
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

        if (item.icon) {
            var i = document.createElement('i');
            i.className = 'fas ' + item.icon;
            el.appendChild(i);
        }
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

        if (item.icon) {
            var i = document.createElement('i');
            i.className = 'fas ' + item.icon + ' m-nav-icon';
            el.appendChild(i);
        }
        var span = document.createElement('span');
        span.setAttribute('data-nav', item.en);
        span.textContent = currentLang() === 'zh' ? item.zh : item.en;
        el.appendChild(span);
        return el;
    }

    function render() {
        var panel = document.getElementById('more-panel');
        if (panel && !panel.dataset.rendered) {
            NAV.forEach(function (item) { panel.appendChild(desktopItem(item)); });
            panel.dataset.rendered = '1';
        }

        var list = document.getElementById('m-nav-list');
        if (list && !list.dataset.rendered) {
            NAV.forEach(function (item) { list.appendChild(mobileItem(item)); });
            list.dataset.rendered = '1';
        }
    }

    window.LZXNav = { render: render, NAV: NAV };

    /* 容器已存在就直接渲染；否则等 main.js init 里再兜底调用一次 */
    if (document.getElementById('more-panel') || document.getElementById('m-nav-list')) {
        render();
    }
})();
;
/* ==== js/app/oauth.js ==== */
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
        'aim-20': { name: T('瞄准 20 靶', 'Aim 20'), dir: 'lo', min: 4000, max: 600000, unit: ' ms' },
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
    function tok() { try { return sessionStorage.getItem(TK) || localStorage.getItem(TK) || ''; } catch (e) { return ''; } }
    function setTok(v, remember) { try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); if (v) (remember ? localStorage : sessionStorage).setItem(TK, v); } catch (e) {} }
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
        try { var u = await gh('/user'); ME = { login: u.login, avatar: u.avatar_url }; } catch (e) { ME = null; }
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
            if (tk) { setTok(tk, false); ME = null; var m1 = await me(); fire(); return m1; }
            if (!window.confirm(T('GitHub 登录没有完成' + (window.LZXOAuth && LZXOAuth.reason() ? '（' + LZXOAuth.reason() + '）' : '') + '。改用 Token 登录？', 'GitHub sign-in did not complete' + (window.LZXOAuth && LZXOAuth.reason() ? ' (' + LZXOAuth.reason() + ')' : '') + '. Use a token instead?'))) return null;
        }
        var t = window.prompt(T('当前域名未配置 GitHub OAuth。请粘贴一个对评论仓库有「Issues 读写」权限的 Token（只存在本机浏览器）：', 'OAuth is not configured for this origin. Paste a token with Issues read/write on the comments repo (stays in this browser):'));
        if (!t) return null;
        setTok(t.trim(), false); ME = null;
        var m = await me(); if (!m) setTok(''); fire(); return m;
    }
    function logout() { setTok(''); ME = null; fire(); }
    var listeners = [];
    function fire() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
    function onChange(f) { listeners.push(f); }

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
/* ==== js/app/savecode.js ==== */
/* savecode.js —— v5.2
 * 存档码（导出/导入/合并）、/diag 自检、关于面板、无障碍补丁
 * 依赖：无（可选 window.LZXAch / window.CyberTheme）
 */
(function () {
    'use strict';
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
        if (!(window.crypto && crypto.subtle)) throw new Error('当前环境不支持加密（需要 https 或 localhost）');
        var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
        var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await deriveKey(pass, salt), new TextEncoder().encode(code)));
        var all = new Uint8Array(28 + ct.length); all.set(salt, 0); all.set(iv, 16); all.set(ct, 28);
        var b = b64u(all);
        return 'LZX1E-' + b + '-' + fnv(b);
    }
    async function decryptCode(code, pass) {
        var m = code.match(/^LZX1E-([A-Za-z0-9_-]+)-([0-9a-f]{8})$/);
        if (!m || fnv(m[1]) !== m[2]) throw new Error('加密存档码已损坏或被截断');
        if (!pass) throw new Error('这是加密存档，请先在「口令」框里填入口令');
        var all = unb64u(m[1]);
        try {
            var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28) }, await deriveKey(pass, all.slice(0, 16)), all.slice(28));
            return new TextDecoder().decode(pt);
        } catch (e) { throw new Error('口令不对（或存档被改动过）'); }
    }
    function isEncrypted(code) { return /^\s*LZX1E-/.test(String(code || '')); }

    async function unpack(code, pass) {
        code = String(code || '').replace(/\s+/g, '');
        if (isEncrypted(code)) code = await decryptCode(code, pass);
        var m = code.match(/^LZX1([GR])-([A-Za-z0-9_-]+)-([0-9a-f]{8})$/);
        if (!m) throw new Error('格式不对（应以 LZX1G- / LZX1R- 开头，末尾 8 位校验）');
        var u8 = unb64u(m[2]), text;
        if (m[1] === 'G') {
            if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持解压，请用 Chrome');
            var st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
            text = await new Response(st).text();
        } else {
            text = new TextDecoder().decode(u8);
        }
        if (fnv(text) !== m[3]) throw new Error('校验失败：存档码可能被截断或改动过');
        var obj = JSON.parse(text);
        if (!obj || obj.app !== 'lzx' || !obj.data) throw new Error('这不是 LOOPZLX 的存档码');
        if (obj.v > 2) throw new Error('存档版本过高（v' + obj.v + '），请用更新的站点导入');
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
        if (!count) throw new Error('本地还没有任何存档');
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
        if (!b || !b.data) throw new Error('没有可撤销的导入快照');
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
            window.__lzxImporting = true;   /* 导入存档不触发排行榜上报 */
            writes.forEach(function (key) {
                var r = mergeValue(key, current[key], data[key]);
                try { localStorage.setItem(key, r.value); } catch (e) {}
            });
            window.__lzxImporting = false;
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
        catch (e) { add('localStorage', 'fail', '不可写（可能是隐私模式 / 配额满）'); }

        /* 2. 模块 */
        [['osu', window.OsuWarp], ['gamehub', window.GameHubWarp], ['celeste', window.CelesteWarp], ['achievements', window.LZXAch], ['theme', window.CyberTheme], ['player', window.CyberAudioPlayer]].forEach(function (p) {
            add('module:' + p[0], p[1] ? 'ok' : 'fail', p[1] ? '' : '未挂载');
        });

        /* 3. Service Worker / 离线 */
        if ('serviceWorker' in navigator) {
            try {
                var regs = await navigator.serviceWorker.getRegistrations();
                add('serviceWorker', regs.length ? 'ok' : 'warn', regs.length ? (navigator.serviceWorker.controller ? 'controlling' : 'registered') : '未注册（file:// 下正常）');
            } catch (e) { add('serviceWorker', 'warn', '查询失败'); }
        } else add('serviceWorker', 'warn', '浏览器不支持');

        /* 4. 渲染性能 */
        try {
            var fps = await measureFps();
            var headless = /HeadlessChrome/.test(navigator.userAgent);
            add('fps', fps >= 50 ? 'ok' : (fps >= 30 ? 'warn' : (headless ? 'warn' : 'fail')),
                fps + ' fps' + (fps < 30 && headless ? '（无头/后台环境偏低属正常）' : ''));
        } catch (e) { add('fps', 'warn', '无法测量'); }

        /* 5. 资源版本与缺失 */
        try {
            var res = performance.getEntriesByType('resource') || [];
            var ver = '0';
            res.forEach(function (r) {
                var m = r.name.match(/\?v=([0-9.]+)/);
                if (m && (parseFloat(m[1]) || 0) > (parseFloat(ver) || 0)) ver = m[1];
            });
            add('assetVersion', ver === '0' ? 'warn' : 'ok', 'v=' + (ver === '0' ? '未标注' : ver) + ' · ' + res.length + ' 资源');
            var failed = res.filter(function (r) { return r.transferSize === 0 && r.duration > 0 && /\.js|\.css/.test(r.name); });
            if (failed.length) add('missingAssets', 'warn', failed.length + ' 个脚本/样式未取到');
        } catch (e) {}

        /* 6. 运行时错误 */
        add('runtimeErrors', errCount === 0 ? 'ok' : 'fail', errCount ? (errCount + ' 次 · ' + errLast) : '0');

        /* 7. 存档体积 */
        try {
            var heavy = 0;
            HEAVY.forEach(function (k) { heavy += (localStorage.getItem(k) || '').length; });
            add('saveFootprint', heavy > 300000 ? 'warn' : 'ok', '存档码源 ' + kb(bytesOfStorage()) + ' / 大件 ' + kb(heavy));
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
            '      <button data-tab="about" class="on">概览</button>' +
            '      <button data-tab="look">外观</button>' +
            '      <button data-tab="save">存档</button>' +
            '      <button data-tab="account">账号</button>' +
            '      <button data-tab="data">数据</button>' +
            '      <button data-tab="diag">自检</button>' +
            '    </div>' +
            '    <button class="lzx-tool-full" aria-label="全屏" title="全屏 / 退出全屏">⛶</button>' +
            '    <button class="lzx-tool-x" aria-label="关闭">×</button>' +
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

        /* 控制台全屏：面板铺满屏幕，长列表（存档 / 自检）看起来舒服得多 */
        var FULL_KEY = 'lzx.console.full';
        function toggleFull(force) {
            var on = typeof force === 'boolean' ? force : !wrap.classList.contains('is-full');
            wrap.classList.toggle('is-full', on);
            try { localStorage.setItem(FULL_KEY, on ? '1' : '0'); } catch (e) {}
            var b = wrap.querySelector('.lzx-tool-full');
            if (b) b.textContent = on ? '⤡' : '⛶';
        }
        try { if (localStorage.getItem(FULL_KEY) === '1') toggleFull(true); } catch (e) {}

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
        else if (name === 'account') renderAccount(body);
        else if (name === 'data') renderData(body);
        else if (name === 'save') renderSave(body);
        else renderDiag(body);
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
            '    <div><span>版本</span><b>v' + ver + '</b></div>' +
            '    <div><span>架构</span><b>静态单页 + 按需注入覆盖层</b></div>' +
            '    <div><span>模块</span><b>osu! · gamehub · celeste</b></div>' +
            '    <div><span>存储</span><b>localStorage（无服务端）</b></div>' +
            '    <div><span>字体</span><b>Orbitron / Share Tech Mono</b></div>' +
            '  </div>' +
            '  <div class="lzx-about-keys">' +
            '    <div class="lzx-about-keys-t">快捷键</div>' +
            '    <div class="lzx-kk"><kbd>Cmd/Ctrl</kbd>+<kbd>K</kbd><span>命令面板</span></div>' +
            '    <div class="lzx-kk"><kbd>Esc</kbd><span>关闭当前覆盖层</span></div>' +
            '    <div class="lzx-kk"><kbd>?</kbd><span>快捷键速查</span></div>' +
            '    <div class="lzx-kk"><kbd>/</kbd><span>聚焦终端输入</span></div>' +
            '  </div>' +
            '  <div class="lzx-co-t">快捷操作 QUICK ACTIONS</div>' +
            '  <div class="lzx-co-btns" id="co-quick">' +
            '    <button type="button" data-q="theme">下一个风格</button><button type="button" data-q="lang">切换语言</button>' +
            '    <button type="button" data-q="ach">成就墙</button><button type="button" data-q="about">关于我 / 留言板</button>' +
            '    <button type="button" data-q="copy">复制诊断信息</button>' +
            '  </div>' +
            '  <div class="lzx-about-tip">终端里还藏着 <b>/diag</b> · <b>/save</b> · <b>/load</b> · <b>/pb</b>，试试看。</div>' +
            '</div>';
        body.querySelector('#co-quick').onclick = function (e) {
            var q = e.target.closest('[data-q]'); if (!q) return; q = q.getAttribute('data-q');
            if (q === 'theme' && window.CyberTheme) CyberTheme.next();
            else if (q === 'lang') { var b = document.querySelector('.lang-btn:not(.active)'); if (b) b.click(); }
            else if (q === 'ach' && window.LZXUIExtras) { close(); LZXUIExtras.achWall(); }
            else if (q === 'about') location.href = 'html/about/about.html';
            else if (q === 'copy') {
                var info = ['LOOPZLX v' + ver, navigator.userAgent, innerWidth + 'x' + innerHeight, 'theme=' + (document.documentElement.className.match(/theme-[a-z-]+/) || [''])[0], 'lang=' + lsg('lzx.lang', 'en')].join('\n');
                (navigator.clipboard ? navigator.clipboard.writeText(info) : Promise.reject()).then(function () { q = null; }, function () { window.prompt('', info); });
            }
        };
    }


    /* ---------- 控制台：概览快捷操作 / 外观 / 账号 / 数据 ---------- */
    var THEME_LIST = [['theme-cyber', 'CYBER', '赛博紫'], ['theme-ocean', 'OCEAN', '深海蓝'], ['theme-sunset', 'SUNSET', '落日橙'],
        ['theme-sweet-pink', 'SWEET', '樱粉'], ['theme-paper', 'SWISS', '瑞士'], ];
    function lsg(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function esc2(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function curTheme() { return (window.CyberTheme && CyberTheme.current()) || (document.documentElement.className.match(/theme-[a-z-]+/) || ['theme-cyber'])[0]; }
    function toggleRow(id, label, on) { return '<div class="lzx-co-row"><span>' + label + '</span><button type="button" class="lzx-co-tg' + (on ? ' on' : '') + '" id="' + id + '">' + (on ? 'ON' : 'OFF') + '</button></div>'; }

    function renderLook(body) {
        var cur = curTheme(), lang = lsg('lzx.lang', 'en') === 'zh' ? 'zh' : 'en';
        var motionOn = lsg('lzx.motion', 'on') !== 'off', low = window.LZXPower ? LZXPower.on() : lsg('lzx.lowpower', 'off') === 'on', fade = lsg('lzx.themefade', 'on') !== 'off';
        body.innerHTML = '<div class="lzx-tool-pane lzx-co">' +
            '<div class="lzx-co-t">风格 THEME</div><div class="lzx-co-themes">' + THEME_LIST.map(function (t) {
                return '<button type="button" class="lzx-co-theme' + (t[0] === cur ? ' on' : '') + '" data-th="' + t[0] + '"><span class="lzx-pk-prev" data-t="' + t[0] + '"><b></b><i></i></span><em>' + t[1] + '</em><i>' + t[2] + '</i></button>';
            }).join('') + '</div>' +
            '<div class="lzx-co-t">语言 LANGUAGE</div><div class="lzx-co-seg"><button type="button" data-lg="zh" class="' + (lang === 'zh' ? 'on' : '') + '">中文</button><button type="button" data-lg="en" class="' + (lang === 'en' ? 'on' : '') + '">EN</button></div>' +
            '<div class="lzx-co-t">效果 EFFECTS</div>' +
            toggleRow('co-motion', '动画特效 MOTION', motionOn) + toggleRow('co-low', '低功耗 LOW POWER', low) + toggleRow('co-fade', '切换风格渐变 THEME FADE', fade) +
            '<div class="lzx-co-note">顶栏右上角的调色盘按钮仍然可以一键切换风格，这里是完整设置。</div></div>';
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

    /* 本机最佳 → 排行榜（登录后手动同步，补报登录前打出的成绩） */
    function localBests() {
        var out = [], n = function (k) { var v = parseFloat(lsg(k, '')); return isFinite(v) ? v : null; };
        var add = function (b, v, x) { if (v != null && v > 0) out.push({ b: b, v: v, x: x }); };
        add('2048', n('gh_2048_best')); add('snake', n('gh_snake_best'));
        [3, 4, 5].forEach(function (z) { try { var o = JSON.parse(lsg('lz_pz_' + z, 'null')); if (o && o.moves) add('puzzle-' + z, o.moves, { sec: o.sec }); } catch (e) {} add('schulte-' + z, n('lz_sc_' + z)); });
        [4, 5].forEach(function (z) { add('mem-' + z, n('lz_mem_' + z)); });
        add('reaction', n('lz_reaction_best')); add('aim-20', n('lz_aim_20')); add('seq', n('lz_seq_best'));
        return out;
    }
    function renderAccount(body) {
        body.innerHTML = '<div class="lzx-tool-pane lzx-co"><div class="lzx-co-t">GITHUB 账号</div><div id="co-acc" class="lzx-co-note">读取中…</div><div id="co-sync"></div></div>';
        if (!window.LZXLB) { body.querySelector('#co-acc').textContent = '排行榜模块未加载'; return; }
        LZXLB.me().then(function (m) {
            var acc = body.querySelector('#co-acc'); if (!acc) return;
            if (!m) { acc.innerHTML = '未登录。登录后才会记录排行榜成绩（GameHub / osu! 内置与经典曲目）。<div class="lzx-co-btns"><button type="button" id="co-in"><i class="fab fa-github"></i> GitHub 登录</button></div>'; acc.querySelector('#co-in').onclick = function () { LZXLB.login().then(function () { renderAccount(body); }); }; return; }
            acc.innerHTML = '<div class="lzx-co-me"><img alt="" src="' + esc2(m.avatar) + '&s=64" width="32" height="32" referrerpolicy="no-referrer"><b>@' + esc2(m.login) + '</b></div>' +
                '<div class="lzx-co-btns"><button type="button" id="co-out">退出登录</button><button type="button" id="co-sync-go">把本机最佳同步到排行榜</button></div><div class="lzx-co-note" id="co-sync-st"></div>';
            acc.querySelector('#co-out').onclick = function () { LZXLB.logout(); renderAccount(body); };
            acc.querySelector('#co-sync-go').onclick = async function () {
                var st = acc.querySelector('#co-sync-st'), list = localBests(), done = 0, up = 0;
                if (!list.length) { st.textContent = '本机还没有可同步的成绩。'; return; }
                for (var i = 0; i < list.length; i++) { st.textContent = '同步中 ' + (i + 1) + '/' + list.length + '…'; try { var r = await LZXLB.submit(list[i].b, list[i].v, list[i].x); done++; if (r && r.updated) up++; } catch (e) { } }
                st.textContent = '完成：处理 ' + done + ' 个榜单，更新 ' + up + ' 个。';
            };
        });
    }

    function renderData(body) {
        var groups = {}, total = 0;
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), v = localStorage.getItem(k) || '', b = (k.length + v.length) * 2; total += b; var g = /^osu/.test(k) ? 'osu!' : /^(gh_|lz_)/.test(k) ? 'GameHub' : /^lzx\.blog/.test(k) ? 'Blog' : /^celeste|^cel/.test(k) ? 'Celeste' : /^lzx\.(ach|errlog)/.test(k) ? '成就 / 错误日志' : '站点设置 / 其它'; groups[g] = (groups[g] || 0) + b; } } catch (e) {}
        var kb = function (n) { return n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB'; };
        var errs = 0; try { errs = JSON.parse(lsg('lzx.errlog', '[]')).length; } catch (e) {}
        body.innerHTML = '<div class="lzx-tool-pane lzx-co"><div class="lzx-co-t">本地存储 LOCALSTORAGE · ' + kb(total) + '</div>' +
            Object.keys(groups).sort(function (a, b) { return groups[b] - groups[a]; }).map(function (g) { return '<div class="lzx-co-row"><span>' + esc2(g) + '</span><b>' + kb(groups[g]) + '</b></div>'; }).join('') +
            '<div class="lzx-co-t">维护 MAINTENANCE</div><div class="lzx-co-btns">' +
            '<button type="button" id="co-sw">清除离线缓存并刷新</button>' +
            '<button type="button" id="co-err">错误日志（' + errs + '）</button>' +
            '<button type="button" id="co-errx"' + (errs ? '' : ' disabled') + '>清空错误日志</button></div>' +
            '<div class="lzx-co-t">离线 OFFLINE</div>' +
            '<div class="lzx-co-row"><span>网络</span><b id="co-net">' + (navigator.onLine ? '在线 ONLINE' : '离线 OFFLINE') + '</b></div>' +
            '<div class="lzx-co-row"><span>百科离线包 · 约 0.6 MB</span><b id="co-wiki">检查中…</b></div>' +
            '<div class="lzx-co-btns">' +
            '<button type="button" id="co-wiki-on">保存百科离线包</button>' +
            '<button type="button" id="co-wiki-off">删除</button></div>' +
            '<div class="lzx-co-note">保存之后断网也能翻开 Celeste Wiki；只要不清浏览器数据就一直留着。站点其余页面本来就会随浏览自动缓存。</div>' +
            '<div class="lzx-co-note">osu! 导入的谱面保存在 IndexedDB，不计入上面的数字；清除缓存不会删除成绩和存档。</div><pre id="co-out" class="lzx-code" hidden></pre></div>';
        /* 打开面板时按真实缓存状态回填，别一直停在「检查中」 */
        (function probeWiki() {
            var st = body.querySelector('#co-wiki');
            if (!st) return;
            if (!('caches' in window)) { st.textContent = '这个浏览器不支持'; return; }
            caches.open('lzx-wiki').then(function (c) { return c.keys(); }).then(function (k) {
                st.textContent = k.length ? '已保存 · 可离线打开' : '未保存';
            }).catch(function () { st.textContent = '未保存'; });
        })();
        body.onclick = async function (e) {
            var id = e.target.id;
            if (id === 'co-sw') { try { var rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(function (r) { return r.unregister(); })); var ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } catch (er) {} location.reload(); }
            if (id === 'co-err') { var o = body.querySelector('#co-out'); o.hidden = !o.hidden; try { o.textContent = JSON.parse(lsg('lzx.errlog', '[]')).slice(-20).map(function (x) { return (x.t || '') + ' ' + (x.m || JSON.stringify(x)); }).join('\n') || '（空）'; } catch (er) { o.textContent = '（空）'; } }
            if (id === 'co-errx') { try { localStorage.removeItem('lzx.errlog'); } catch (er) {} renderData(body); }
            if (id === 'co-wiki-on' || id === 'co-wiki-off') {
                var st = body.querySelector('#co-wiki'), btns = body.querySelectorAll('#co-wiki-on, #co-wiki-off');
                btns.forEach(function (b) { b.disabled = true; });
                if (st) st.textContent = id === 'co-wiki-on' ? '正在保存…' : '正在删除…';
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
                    if (st) st.textContent = id === 'co-wiki-on' ? '已保存 · 可离线打开' : '未保存';
                } catch (e) {
                    if (st) st.textContent = '这个浏览器不支持离线保存';
                }
                btns.forEach(function (b) { b.disabled = false; });
            }
        };
    }

    function renderSave(body) {
        body.innerHTML =
            '<div class="lzx-tool-pane">' +
            '  <div class="lzx-save-note">存档把成绩、成就、自制图打包成一个 <b>save.txt</b> 文件：导出后存到手机或电脑，换设备时把这个文件导回来就行。<b>不会上传任何服务器</b>。文件名带导出时的系统时间，方便区分版本。</div>' +
            '  <label class="lzx-save-opt"><input type="checkbox" id="lzx-save-heavy" checked> 包含大件数据：自制图、Celeste 图库、osu 回放与导入曲库（文件会很大）</label>' +
            '  <label class="lzx-save-opt lzx-save-pass">口令（可选）<input type="password" id="lzx-save-pass" autocomplete="new-password" placeholder="填了就加密；导入加密存档时也填这里"></label>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-export">导出 save.txt</button>' +
            '    <button id="lzx-do-copy" disabled>复制文本</button>' +
            '  </div>' +
            '  <textarea id="lzx-code-out" class="lzx-code" readonly placeholder="导出后这里会显示存档内容（点上方按钮直接下载文件）"></textarea>' +
            '  <div class="lzx-save-sep"></div>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-file">导入 save.txt</button>' +
            '    <button id="lzx-do-paste">从剪贴板粘贴</button>' +
            '    <input type="file" id="lzx-file-in" accept=".txt,.lzx,text/plain" hidden>' +
            '  </div>' +
            '  <textarea id="lzx-code-in" class="lzx-code" placeholder="也可以把 save.txt 拖进来，或直接粘贴存档内容"></textarea>' +
            '  <div class="lzx-save-btns">' +
            '    <button id="lzx-do-check">校验</button>' +
            '    <button id="lzx-do-import" disabled>导入并合并</button>' +
            '    <button id="lzx-do-undo" hidden>撤销上次导入</button>' +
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
        function refreshUndo() { var b = T.lastBackup(); undoBtn.hidden = !b; if (b) undoBtn.title = '恢复到 ' + new Date(b.at).toLocaleString() + ' 导入前的状态'; }
        refreshUndo();
        function loadText(txt) { inp.value = String(txt || '').trim(); impBtn.disabled = true; if (inp.value) body.querySelector('#lzx-do-check').click(); }
        body.querySelector('#lzx-do-paste').addEventListener('click', async function () {
            try { loadText(await navigator.clipboard.readText()); } catch (e) { say('浏览器不允许读取剪贴板，请长按输入框手动粘贴', 'bad'); }
        });
        body.querySelector('#lzx-do-file').addEventListener('click', function () { fileIn.click(); });
        fileIn.addEventListener('change', function () {
            var f = fileIn.files && fileIn.files[0]; if (!f) return;
            if (f.size > 40 * 1024 * 1024) { say('文件太大，不像存档码', 'bad'); return; }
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
            try { var n = T.undoImport(); say('已撤销上次导入，恢复 ' + n + ' 项。刷新页面后生效。', 'ok'); } catch (e) { say(String(e.message || e), 'bad'); }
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
                say((r.encrypted ? '已加密 · ' : '') + '已导出 ' + name + ' · ' + r.count + ' 项' + (r.libraryCount ? ' · osu 曲库 ' + r.libraryCount + ' 套' : '') + '，' + (r.bytes / 1024).toFixed(1) + ' KB', 'ok');
            } catch (e) { say(String(e.message || e), 'bad'); }
        });
        copyBtn.addEventListener('click', async function () {
            try { localStorage.setItem('lzx.backup.last', String(Date.now())); } catch (e) {}
            try { await navigator.clipboard.writeText(out.value); say('已复制到剪贴板', 'ok'); }
            catch (e) {
                out.select(); document.execCommand('copy'); say('已复制（兼容模式）', 'ok');
            }
        });
        body.querySelector('#lzx-do-check').addEventListener('click', async function () {
            try {
                var info = await T.inspectCode(inp.value, passEl.value);
                var d = new Date(info.at || Date.now());
                say('有效存档 · ' + info.keys.length + ' 项 · 生成于 ' + d.toLocaleString() + (info.heavy ? ' · 含 ' + info.heavy + ' 项大件' : '') + (info.libraryCount ? ' · osu 曲库 ' + info.libraryCount + ' 套' : ''), 'ok');
                impBtn.disabled = false;
            } catch (e) { say(String(e.message || e), 'bad'); impBtn.disabled = true; }
        });
        impBtn.addEventListener('click', async function () {
            try {
                var r = await T.importCode(inp.value, false, passEl.value);
                var go = window.confirm('将写入 ' + r.writes.length + ' 项，保留本机更优的 ' + r.keeps.length + ' 项。\n\n写入：' + (r.writes.slice(0, 6).join('\n') || '（无）') + '\n\n继续？');
                if (!go) { say('已取消', 'ok'); return; }
                var r2 = await T.importCode(inp.value, true, passEl.value);
                say('导入完成 · 写入 ' + r2.writes.length + ' 项，跳过 ' + r2.keeps.length + ' 项' + (r2.libraryCount ? ' · 恢复 osu 曲库 ' + r2.libraryCount + ' 套' : '') + '。刷新页面生效。', 'ok');
                refreshUndo();
                if (window.LZXAch && window.LZXAch.toast) window.LZXAch.toast('存档已合并 · ' + r2.writes.length + ' 项');
            } catch (e) { say(String(e.message || e), 'bad'); }
        });
    }

    async function renderDiag(body) {
        body.innerHTML = '<div class="lzx-tool-pane"><div class="lzx-diag-run">正在自检…</div></div>';
        var r = await T.diag();
        var pane = body.querySelector('.lzx-tool-pane');
        var html = '<div class="lzx-diag-sum">' + (r.bad ? '<b class="bad">' + r.bad + ' 项异常</b>' : '<b class="ok">全部通过</b>') + ' · ' + r.ok + ' 项正常</div><div class="lzx-diag-rows">';
        r.rows.forEach(function (row) {
            html += '<div class="lzx-diag-row ' + row.state + '"><i>' + (row.state === 'ok' ? '●' : row.state === 'warn' ? '▲' : '✕') + '</i><span>' + esc(row.name) + '</span><em>' + esc(row.detail || (row.state === 'ok' ? 'ok' : '')) + '</em></div>';
        });
        html += '</div><div class="lzx-diag-foot"><button id="lzx-diag-again">重新自检</button><button id="lzx-diag-copy">复制报告</button></div>';
        pane.innerHTML = html;
        pane.querySelector('#lzx-diag-again').addEventListener('click', function () { renderDiag(body); });
        pane.querySelector('#lzx-diag-copy').addEventListener('click', function () {
            var text = r.rows.map(function (x) { return '[' + x.state + '] ' + x.name + ' — ' + x.detail; }).join('\n');
            navigator.clipboard.writeText(text).then(function () { pane.querySelector('#lzx-diag-copy').textContent = '已复制'; });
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
;
/* ==== js/app/audio-player.js ==== */
window.CyberAudioPlayer = (function () {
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
                        { title: "BEAUTIFUL MOON FUNK", artist: "SEKIMANE、Sunji", src: "https://loopzlx.github.io/loopzlx-music/audio/beautiful-moon-funk.m4a", duration: "01:28" },
                        { title: "BrooklynBloodPop Beat!", artist: "Trispect", src: "https://loopzlx.github.io/loopzlx-music/audio/brooklynbloodpop-beat.m4a", duration: "01:48" },
                        { title: "Fallen Down (Øneheart Remix)", artist: "Øneheart、Toby Fox", src: "https://loopzlx.github.io/loopzlx-music/audio/fallen-down-oneheart-remix.m4a", duration: "02:04" },
                        { title: "Headlock (Slowed+Reverb)", artist: "Pasítea", src: "https://loopzlx.github.io/loopzlx-music/audio/headlock-slowed-reverb.m4a", duration: "03:33" },
                        { title: "Knights Corpse", artist: "Milord、juno", src: "https://loopzlx.github.io/loopzlx-music/audio/knights-corpse.m4a", duration: "03:08" },
                        { title: "Kwik Flip / YTPMV", artist: "pinkprada", src: "https://loopzlx.github.io/loopzlx-music/audio/kwik-flip-ytpmv.m4a", duration: "02:50" },
                        { title: "MONTAGEM SEM PARA (Slap House)", artist: "我叫小白李", src: "https://loopzlx.github.io/loopzlx-music/audio/montagem-sem-para.m4a", duration: "01:47" },
                        { title: "NEW START", artist: "OAO", src: "https://loopzlx.github.io/loopzlx-music/audio/new-start.m4a", duration: "02:12" },
                        { title: "nightexpress", artist: "Kim、Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/nightexpress.m4a", duration: "02:41" },
                        { title: "Sinos De Natal（我叫小白李 remix）", artist: "我叫小白李", src: "https://loopzlx.github.io/loopzlx-music/audio/sinos-de-natal-remix.m4a", duration: "03:13" },
                        { title: "wy so seriouxx_", artist: "HeyAkimbo", src: "https://loopzlx.github.io/loopzlx-music/audio/wy-so-seriouxx.m4a", duration: "01:37" },
                        { title: "Next to You", artist: "Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/next-to-you.m4a", duration: "02:04" },
                        { title: "Sleepwalker", artist: "Young God", src: "https://loopzlx.github.io/loopzlx-music/audio/sleepwalker-young-god.m4a", duration: "03:32" },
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
        if (isNaN(seconds) || seconds === Infinity) return '00:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
            const progressHandle = document.getElementById('progress-handle');
            const currentTimeEl = document.getElementById('current-time');
            const totalTimeEl = document.getElementById('total-time');
            const playIcon = document.getElementById('play-icon');
            
            if (!playBtn || !audio) return;

            allTracks = playlists.reduce((acc, g) => acc.concat(groupTracks(g)), []);
            if (allTracks.length === 0) return;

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

            // 折叠交互：一级 group 手风琴，二级 folder 同组内手风琴
            function paintFolder(el, on) {
                var ic = el.querySelector('i.fa-folder, i.fa-folder-open');
                if (ic) ic.className = 'fas ' + (on ? 'fa-folder-open' : 'fa-folder');
            }
            if (playlistList) {
                playlistList.addEventListener('click', function (e) {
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
                
                // 清除错误状态
                if (cont) { cont.classList.remove('no-signal'); cont.classList.toggle('buffering', !!autoPlay); }
                if (playIcon) playIcon.className = 'fas fa-play';
                
                clearTimeout(proxyTimer);
                usingProxy = false;
                audio.src = track.src;
                if (trackNameLabel) trackNameLabel.textContent = track.title; 
                
                if(progressFill) progressFill.style.width = '0%';
                if(progressHandle) progressHandle.style.left = '0%';
                if(currentTimeEl) currentTimeEl.textContent = '00:00';
                if(totalTimeEl) totalTimeEl.textContent = track.duration || '--:--';
                
                document.querySelectorAll('.playlist-item').forEach((el) => {
                    if(parseInt(el.dataset.index) === index) {
                        el.classList.add('active');
                        setTimeout(() => {
                            if (!playlistList) return;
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
                repBtn.title = ['循环：关', '循环：全部', '循环：单曲'][repeatMode];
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
                    if (!q) {
                        Array.prototype.forEach.call(items, function (n) { n.classList.remove('pl-hide'); });
                        Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder, .playlist-group'), function (n) { n.classList.remove('pl-hide'); });
                        restore();
                        return;
                    }
                    snap();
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
            if (prefs.repeat > 0 && repBtn) { repeatMode = prefs.repeat | 0; repBtn.classList.add('on'); repBtn.title = ['循环：关', '循环：全部', '循环：单曲'][repeatMode]; }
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
                    paint();
                    logFunc && logFunc('Sleep timer: off');
                }
                function set(min) {
                    clearInterval(tick);
                    active = min; baseVol = audio.volume > 0.05 ? audio.volume : 1;
                    endAt = Date.now() + min * 60000;
                    audio.volume = baseVol;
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
                        btn.title = (zh() ? '睡眠定时：剩余 ' : 'Sleep timer: ') + (mm ? mm + ':' : '') + String(mm ? String(ss).padStart(2, '0') : ss) + (mm ? '' : 's');
                    }, 500);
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
                paint();
            })();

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

            // 进度条逻辑
            audio.addEventListener('loadedmetadata', () => {
                if (totalTimeEl) totalTimeEl.textContent = formatTime(audio.duration);
                if (progressCont && isFinite(audio.duration)) progressCont.setAttribute('aria-valuemax', String(Math.round(audio.duration)));
            });

            audio.addEventListener('timeupdate', () => {
                if (progressBg && progressBg.classList.contains('dragging')) return; 
                
                const d = audio.duration;
                if (!isFinite(d) || d <= 0) { if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime); return; }
                const percent = (audio.currentTime / d) * 100;
                if (progressCont) { progressCont.setAttribute('aria-valuenow', String(Math.round(audio.currentTime))); progressCont.setAttribute('aria-valuetext', formatTime(audio.currentTime) + ' / ' + formatTime(d)); }
                if (progressFill) progressFill.style.width = `${percent}%`;
                if (progressHandle) progressHandle.style.left = `${percent}%`;
                if (currentTimeEl) currentTimeEl.textContent = formatTime(audio.currentTime);
            });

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
                    if (progressHandle) progressHandle.style.left = (pct * 100) + '%';
                    if (currentTimeEl && isFinite(audio.duration)) currentTimeEl.textContent = formatTime(pct * audio.duration);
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
                    if (isFinite(audio.duration) && audio.duration > 0) audio.currentTime = pctOf(e) * audio.duration;
                };
                progressCont.addEventListener('pointerup', end);
                progressCont.addEventListener('pointercancel', end);
                progressCont.addEventListener('keydown', (e) => {
                    if (!isFinite(audio.duration)) return;
                    const k = e.key; let t = null;
                    if (k === 'ArrowRight' || k === 'ArrowUp') t = audio.currentTime + 5;
                    else if (k === 'ArrowLeft' || k === 'ArrowDown') t = audio.currentTime - 5;
                    else if (k === 'Home') t = 0; else if (k === 'End') t = audio.duration - 0.5;
                    if (t === null) return;
                    e.preventDefault(); audio.currentTime = Math.max(0, Math.min(audio.duration, t));
                });
            }

            // 面板控制
            function togglePlaylist() {
                if (playlistPanel) playlistPanel.classList.toggle('show');
            }
            if (playlistBtn) playlistBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlaylist(); });
            if (trackNameLabel) trackNameLabel.addEventListener('click', togglePlaylist);
            if (closePlaylistBtn) closePlaylistBtn.addEventListener('click', () => { if (playlistPanel) playlistPanel.classList.remove('show'); });

            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (playlistPanel && playlistPanel.classList.contains('show')) playlistPanel.classList.remove('show');
                if (volPop) volPop.classList.remove('show');
            });
            document.addEventListener('click', (e) => {
                const wrapper = document.getElementById('audio-wrapper');
                if (playlistPanel && playlistPanel.classList.contains('show') && wrapper && !wrapper.contains(e.target)) {
                    playlistPanel.classList.remove('show');
                }
            });
        }
    };
})();
;
/* ==== js/app/main.js ==== */
(function () {
    'use strict';

    const themes = ['theme-cyber', 'theme-sweet-pink', 'theme-sunset', 'theme-ocean', 'theme-paper'];
    /* 7.42：主题收到 5 个，旧存档里的 hacker/sneaker/synthwave 统一回落到 cyber */
    let currentTheme = themes.includes(localStorage.getItem('theme')) ? localStorage.getItem('theme') : 'theme-cyber';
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
        straight_in_no_scroll: ['免翻 · 直接进', 'straight in · no scroll'],
        osu_celeste: ['osu! · 蔚蓝', 'osu! · Celeste'],
        '77_techs_frames': ['77 项技巧 · 帧数', '77 techs · frames'],
        subpixel_save_editor: ['亚像素 · 存档编辑', 'subpixel · save editor'],
        dev_notes: ['开发笔记', 'dev notes'],
        latest: ['最近', 'LATEST'],
        updates: ['更新', 'UPDATES'],
        full_log: ['全部更新记录 ↗', 'FULL LOG ↗'],
        code_shapes_the_logic_movement: ['代码塑造逻辑，运动对抗重力。', 'Code shapes the logic. Movement defies gravity.'],
        selected_works: ['精选作品', 'Selected Works'],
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
        swiss: ['瑞士', 'Swiss'],
        close: ['关闭', 'CLOSE'],
        tools: ['工具箱', 'TOOLS'],
        select_a_utility: ['选择一项工具', 'SELECT A UTILITY'],
        vpn_node_manager: ['VPN 节点管理器', 'VPN NODE MANAGER'],
        inspect_subscriptions_filter_nodes_test: ['解析订阅 · 筛选节点 · 测试延迟 · 导出 YAML', 'Inspect subscriptions · filter nodes · test latency · export YAML'],
        ready: ['就绪', 'READY'],
        utility_suite: ['综合工具箱', 'UTILITY SUITE'],
        developer_network_files_security_qr: ['开发者 · 网络 · 文件 · 安全 · 二维码与剪贴板', 'Developer · Network · Files · Security · QR &amp; Clipboard'],
        new: ['新增', 'NEW'],
        lan_share: ['局域网分享', 'LAN SHARE'],
        peer_to_peer_file_transfer: ['设备直连传文件 · WebRTC · 不经过文件服务器', 'Peer-to-peer file transfer · WebRTC · No file server'],
        beta: ['测试版', 'BETA'],
        desk_utilities: ['桌面小工具', 'DESK UTILITIES'],
        typing_speed_metronome_frame_monitor: ['打字测速 · 节拍器 · 帧率监视 · CSS 渐变', 'Typing speed · metronome · frame monitor · CSS gradient'],
        audio_video: ['音视频处理', 'AUDIO / VIDEO'],
        trim_convert_compress_gif_batch: ['裁剪 · 转码 · 压缩 · GIF · 批量，全程本地', 'Trim · convert · compress · GIF · batch (local only)'],
        song_id: ['识歌', 'SONG ID'],
        record_or_drop_a_clip: ['录一段或丢个文件，识别是什么歌', 'Record or drop a clip, identify the track'],
        speed_test: ['网络测速', 'SPEED TEST'],
        latency_jitter_download_upload: ['延迟 · 抖动 · 下载 · 上传', 'Latency · jitter · download · upload'],
        ascii_toolbox: ['ASCII 工具箱', 'ASCII TOOLBOX'],
        image_gif_text_to_ascii: ['图片 / GIF / 文字转字符画 · 编码', 'Image / GIF / text to ASCII · encoders'],
        unicode: ['字符查询', 'UNICODE'],
        look_up_any_character_block: ['查任意字符、区块与码位', 'Look up any character, block or code point'],
        '3_utilities_available_runs_locally': ['3 项工具可用 · 在浏览器本地运行', '3 utilities available · Runs locally in your browser'],
        i_o_interface: ['信号接口', 'I/O Interface'],
        console: ['控制台', 'CONSOLE'],
        system_output: ['系统输出', 'SYSTEM OUTPUT'],
        clear: ['清空', 'CLEAR'],
        run: ['执行', 'RUN'],
        social_links: ['社交主页', 'SOCIAL LINKS'],
        all_systems_online: ['系统运行正常', 'ALL SYSTEMS ONLINE'],
        pl_search: ['搜索曲目…', 'Search tracks…'],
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
        { cat: 'dev', act: 'terminal', title: 'Cyber Terminal', en: 'CLI Portfolio · 27 commands', zh: '终端作品集 · 27 条命令',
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
        wikiWin.querySelector('.lzx-wiki-x').focus();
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

    /* 精选作品卡片的动作表：模块没加载 / 失败时静默跳过，不抛错 */
    const PROJECT_ACTIONS = {
        terminal: () => { const el = $('danmaku-input'); const sec = $('transmission'); if (sec) sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); setTimeout(() => el && el.focus({ preventScroll: true }), 450); },
        changelog: () => { const el = $('hero-updates'); if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); },
        wiki: () => openWiki(),
        osu: () => window.OsuWarp && window.OsuWarp.open(),
        celeste: () => window.CelesteWarp && window.CelesteWarp.open(),
        gamehub: () => window.GameHubWarp && window.GameHubWarp.open()
    };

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
            if (!themes.includes(name)) return currentTheme;
            switchThemeTo(name);
            addLog('Theme: ' + name.replace('theme-', '').toUpperCase());
            return currentTheme;
        },
        current: function () { return currentTheme; },
        list: themes
    };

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
        if (!q) { addLog('Usage: /s <keyword>  (搜索博客与全站页面)'); return; }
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
                if (Date.now() - last > days * 864e5) addLog('Reminder: 已超过 ' + days + ' 天没有导出存档码（/ach 旁的存档面板可导出；/remind off 关闭提醒）');
            } catch (e) {}
        }, 4000);
    })();

    const commands = {
        '/errors': (arg) => {
            if (String(arg || '').trim() === 'clear') { try { localStorage.removeItem('lzx.errlog'); } catch (e) {} addLog('Errors: cleared'); return; }
            let a = []; try { a = JSON.parse(localStorage.getItem('lzx.errlog') || '[]'); } catch (e) {}
            if (!a.length) { addLog('Errors: none recorded'); return; }
            a.slice(-5).forEach((x) => addLog('Err ' + new Date(x.t).toLocaleString() + ' · ' + x.m));
            if (a.length > 5) addLog('Errors: 共 ' + a.length + ' 条，仅显示最近 5 条（/errors clear 清空）');
        },
        '/remind': (arg) => {
            const v = String(arg || '').trim().toLowerCase();
            let r = {}; try { r = JSON.parse(localStorage.getItem('lzx.backup.remind') || '{}') || {}; } catch (e) {}
            if (v === 'off') r.on = false; else if (v === 'on' || !v) r.on = true; else if (/^\d{1,3}$/.test(v)) { r.on = true; r.days = Math.max(1, +v); }
            else { addLog('Usage: /remind on|off|<天数>'); return; }
            try { localStorage.setItem('lzx.backup.remind', JSON.stringify(r)); } catch (e) {}
            addLog('Remind: ' + (r.on ? '每 ' + (r.days || 30) + ' 天提醒导出存档' : 'off'));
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
                cell.title = '点击填入 ' + k;
                const b = document.createElement('b'); b.textContent = k;
                const desc = String(PALETTE_DESC[k] || '').replace(/^[^：]*：/, '');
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
        },

        /* ---- 实用命令（v4.9） ---- */
        '/ls': () => {
            addLog('Modules: osu! · gamehub · celeste');
            addLog('Jump with /goto <osu|gamehub|celeste|home>');
        },
        '/goto': (arg) => {
            const t = String(arg || '').toLowerCase().replace('!', '').trim();
            if (t === 'home' || t === 'top') { resetAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); addLog('Warp: home'); return; }
            if (t === 'game') { commands['/warp']('gamehub'); return; }
            if (t === 'osu' || t === 'gamehub' || t === 'celeste') { commands['/warp'](t); return; }
            addLog('Error: /goto <osu|gamehub|celeste|home>');
        },
        '/theme': (arg) => {
            const names = ['cyber', 'ocean', 'sunset', 'sweet', 'swiss'];
            const alias = { swiss: 'paper', paper: 'paper', sweet: 'sweet-pink' };   /* swiss 的内部 id 仍是 theme-paper */
            let t = String(arg || '').toLowerCase().replace('theme-', '').trim();
            if (!t) { addLog('Themes: ' + names.join(' · ')); return; }
            if (!names.includes(t) && t !== 'paper') { addLog('Error: unknown theme, try /theme ' + names.join('|')); return; }
            const shown = t;
            t = alias[t] || t;
            switchThemeTo('theme-' + t);
            addLog('Theme: Switched to ' + shown.toUpperCase());
        },
        '/lang': (arg) => {
            const t = String(arg || '').toLowerCase().trim();
            if (t !== 'zh' && t !== 'en') { addLog('Usage: /lang zh|en'); return; }
            setLang(t);
        },
        '/ach': () => {
            if (!window.LZXAch) { addLog('Error: achievements offline'); return; }
            const n = window.LZXAch.count(), total = window.LZXAch.total();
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
            if (r.bad) addLog('Hint: 打开 /about 面板的「自检」页可复制完整报告');
        },
        '/about': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('about');
            addLog('Panel: about / shortcuts');
        },
        '/save': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog('Panel: save code (导出/导入)');
        },
        '/load': () => {
            if (!window.LZXTool) { addLog('Error: toolkit offline'); return; }
            window.LZXTool.open('save');
            addLog('Hint: 在「存档码」页粘贴旧的存档码，先校验再导入');
        },
        '/pb': () => {
            var rows = [];
            try {
                var opb = JSON.parse(localStorage.getItem('osu.best.v2') || '{}');
                var n = Object.keys(opb).length;
                var mx = 0;
                Object.keys(opb).forEach(function (k) { var v = opb[k]; var sc = (v && typeof v === 'object') ? (v.score || 0) : v; if (sc > mx) mx = sc; });
                rows.push(['osu!', n + ' 张图 · 最高 ' + (mx ? mx.toLocaleString() : '—')]);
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
            if (String(arg || '').trim().toLowerCase() !== 'yes') { addLog('Warning: /reset-ach yes 会把成就清空'); return; }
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
        document.documentElement.classList.remove(currentTheme);
        currentTheme = targetTheme;
        document.documentElement.classList.add(currentTheme);
        localStorage.setItem('theme', currentTheme);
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
    }

    /* ---- 命令面板（Cmd/Ctrl+K）与快捷键速查（?） ---- */
    const PALETTE_DESC = {
        '/s': '站内搜索：博客文章 + 全站页面（/s 关键词）',
        '/search': '同上，/search 关键词',
        '/blog': '打开博客（文章列表 + 评论）',
        '/admin': '站长入口（本地标记）',
        '/errors': '查看最近的页面错误（/errors clear 清空）',
        '/remind': '存档导出提醒（/remind on|off|天数）',
        '/projects': '作品页',
        '/warp': '进入一个模块（osu / gamehub / celeste）',
        '/goto': '跳到模块或回到首页（/goto home）',
        '/ls': '列出所有模块',
        '/theme': '切换主题（/theme paper 等）',
        '/lang': '切换语言（/lang zh|en）',
        '/ach': '查看成就进度',
        '/stats': '查看本地最佳记录',
        '/clear': '清空终端日志',
        '/whoami': '显示来访身份与会话信息',
        '/date': '显示本地时间',
        '/uptime': '显示本次会话已运行多久',
        '/coffee': '泡一杯咖啡',
        '/reset-ach': '重置成就（/reset-ach yes）',
        '/diag': '跑一遍站点自检（存储/模块/帧率/报错）',
        '/about': '打开关于面板（版本 / 快捷键）',
        '/save': '导出存档码（成绩 + 成就打包成文本）',
        '/load': '导入存档码（先校验再合并）',
        '/pb': '列出各模块个人最佳',
        '/matrix': '数字雨',
        '/glitch': '画面故障',
        '/gravity': '重力失效',
        '/vibrate': '屏幕震动',
        '/wiki': '打开站点百科（中 / 英）',
        '/echo': '回显一段文字',
        '/help': '列出全部命令',
        '/binary': '文字转二进制',
        '/exit': '复位画面特效'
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
        const rows = [
            ['⌘ / Ctrl + K', '命令面板（所有命令与模块）'],
            ['?', '这张速查表'],
            ['/', '打开命令面板（输入 / 进命令模式）'],
            ['↑ / ↓', '终端里翻命令历史'],
            ['Tab', '补全命令'],
            ['1 / 2 / 3 / 4', '快速打开 osu! / gamehub / celeste / Wiki'],
            ['Esc', '关闭当前面板']
        ];
        const wrap = document.createElement('div');
        wrap.className = 'lzx-keys';
        wrap.innerHTML = '<div class="lzx-keys-box"><h3>SHORTCUTS</h3>' +
            rows.map(r => '<div class="lzx-keys-row"><b>' + r[0] + '</b><em>' + r[1] + '</em></div>').join('') +
            '<div class="lzx-keys-hint">按 Esc 或点击空白处关闭</div></div>';
        document.body.appendChild(wrap);
        wrap.addEventListener('click', e => { if (e.target === wrap) wrap.classList.remove('open'); });

        const map = { '1': 'osu', '2': 'gamehub', '3': 'celeste' };
        document.addEventListener('keydown', e => {
            const tag = (e.target && e.target.tagName) || '';
            const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
            if (e.key === 'Escape') { wrap.classList.remove('open'); return; }
            if (typing) return;
            if (e.key === '?') { e.preventDefault(); wrap.classList.toggle('open'); return; }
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

    /* 首屏「最近更新」：读 version.json 的 changelog 前三条，跟着站点语言切中英 */
    function initHeroLaunch() {
        const list = $('hu-list'), ver = $('hu-ver');
        if (!list) return;
        let payload = null;
        const isZh = () => (document.documentElement.lang || 'en').indexOf('zh') === 0;
        function paint() {
            if (!payload) return;
            const items = (payload.items || payload.changelog || []).slice(0, 3);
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

    function initMenu() {
        const toggle = $('menu-toggle'), menu = $('mobile-menu');
        if (!toggle || !menu) return;
        function setMenu(show) {
            menu.classList.toggle('hidden', !show);
            menu.classList.toggle('flex', show);
            toggle.innerHTML = show ? '<i class="fas fa-times"></i>' : '<i class="fas fa-bars"></i>';
            toggle.setAttribute('aria-expanded', String(show));
            document.body.classList.toggle('nav-open', show);
        }
        toggle.addEventListener('click', () => setMenu(menu.classList.contains('hidden')));
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.classList.contains('hidden')) setMenu(false); });
        menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    }

    function init() {
        try {
            if (window.LZXNav) window.LZXNav.render();
            initProjects();
            initFilters();
            initRadar();
            initMenu();
            initHeroLaunch();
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
                    if (e.key === 'Enter') { sendDanmaku(); hi = -1; return; }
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
                        const v = di.value.trim();
                        if (!v.startsWith('/') || v.includes(' ')) return;
                        const hits = Object.keys(commands).filter(k => k.startsWith(v));
                        if (hits.length === 1) di.value = hits[0] + ' ';
                        else if (hits.length > 1) addLog('Match: ' + hits.join(' · '));
                    }
                });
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
        }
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

    /* 深链：404 页与外部链接用 ?tools / ?gamehub / ?osu / ?celeste 直开对应模块 */
    (function deepLink() {
        var q;
        try { q = new URLSearchParams(location.search); } catch (e) { return; }
        var want = null;
        ['tools', 'gamehub', 'osu', 'celeste'].some(function (k) { if (q.has(k)) { want = k; return true; } return false; });
        if (!want) return;
        var tries = 0, tick = setInterval(function () {
            var W = want === 'tools' ? window.ToolsWarp : want === 'gamehub' ? window.GameHubWarp : want === 'osu' ? window.OsuWarp : window.CelesteWarp;
            if (W && W.open) { clearInterval(tick); try { W.open(); } catch (e) {} }
            else if (++tries > 40) clearInterval(tick);
            else return;
            try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
        }, 200);
    })();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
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
            groups: { wiki: 'WIKI', tool: 'TOOL', post: 'POST', page: 'PAGE', game: 'GAME', cmd: 'CMD' },
        },
        zh: {
            ph: '搜技巧、工具、文章…  输入 / 用命令',
            empty: '没有匹配，试试「冲刺」「亚像素」——或者输入 / 看命令',
            tip: '↑↓ 移动 · Enter 执行 · Esc 关闭 · / 命令',
            recent: '最近',
            groups: { wiki: '百科', tool: '工具', post: '文章', page: '页面', game: '游戏', cmd: '命令' },
        },
    };
    function lang() { try { return localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } }
    function T(k) { return L[lang()][k]; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

    /* ---------- 命令 ---------- */
    var THEMES = { cyber: 'theme-cyber', sweet: 'theme-sweet-pink', sunset: 'theme-sunset', ocean: 'theme-ocean', swiss: 'theme-paper' };
    function setTheme(name) {
        var key = String(name || '').replace(/^theme-/, '').toLowerCase();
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
            id: 'theme', arg: '<cyber|sweet|sunset|ocean|swiss>',
            en: 'Switch theme', zh: '切换主题',
            hintEn: 'cyber · sweet · sunset · ocean · swiss', hintZh: 'cyber · sweet · sunset · ocean · swiss',
            run: function (a) { return setTheme(a) ? 'theme → ' + a : 'unknown theme: ' + a; },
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
        else if (t.indexOf(q) >= 0 || z.indexOf(q) >= 0) s = 60;
        else if (it.hay.indexOf(q) >= 0) s = 30;
        else {
            var ws = q.split(/\s+/).filter(Boolean);
            if (ws.length > 1 && ws.every(function (w) { return it.hay.indexOf(w) >= 0; })) s = 20;
        }
        return s;
    }

    /* ---------- 渲染 ---------- */
    function rowHTML(i, label, title, sub) {
        return '<button type="button" class="lzx-cmdk-row' + (i === 0 ? ' on' : '') + '" data-i="' + i + '" role="option">' +
            '<i>' + label + '</i><b>' + esc(title) + '</b><em>' + esc(sub) + '</em></button>';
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
        if (!hits.length) { list.innerHTML = '<div class="lzx-cmdk-empty">' + T('empty') + '</div>'; return; }
        list.innerHTML = hits.map(function (h, i) {
            var zh = lang() === 'zh';
            var title = '/' + h.cmd.id + (h.cmd.arg ? ' ' + h.cmd.arg : '');
            var sub = zh ? h.cmd.zh + (h.cmd.hintZh ? ' · ' + h.cmd.hintZh : '') : h.cmd.en + (h.cmd.hintEn ? ' · ' + h.cmd.hintEn : '');
            return rowHTML(i, g.cmd, title, sub);
        }).join('');
    }

    function renderSearch(q, scope) {
        q = String(q || '').trim().toLowerCase();
        var pool = (items || []).filter(function (it) { return !scope || it.k === scope; });
        if (q) {
            hits = pool.map(function (it) { return { it: it, s: score(it, q) }; })
                .filter(function (x) { return x.s > 0; })
                .sort(function (a, b) { return b.s - a.s; })
                .slice(0, 9).map(function (x) { return { it: x.it }; });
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
        if (!hits.length) { list.innerHTML = '<div class="lzx-cmdk-empty">' + T('empty') + '</div>'; return; }
        list.innerHTML = hits.map(function (h, i) {
            var n = names(h.it);
            return rowHTML(i, h.recent ? T('recent') : (g[h.it.k] || h.it.k), n.title, n.sub);
        }).join('');
    }

    function move(step) {
        if (!hits.length) return;
        active = (active + step + hits.length) % hits.length;
        list.querySelectorAll('.lzx-cmdk-row').forEach(function (el, i) { el.classList.toggle('on', i === active); });
        var on = list.querySelector('.lzx-cmdk-row.on');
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
            '<kbd>ESC</kbd></div>' +
            '<div class="lzx-cmdk-list" role="listbox"></div>' +
            '<div class="lzx-cmdk-tip"></div></div>';
        document.body.appendChild(box);
        input = box.querySelector('.lzx-cmdk-in');
        list = box.querySelector('.lzx-cmdk-list');
        tip = box.querySelector('.lzx-cmdk-tip');

        box.addEventListener('mousedown', function (e) { if (e.target === box) close(); });
        input.addEventListener('input', function () { render(); });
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
        if (!box) build();
        box.classList.add('open');
        document.body.classList.add('cmdk-open');
        input.value = prefill || '';
        relabel();
        load().then(function () { render(); });
        setTimeout(function () {
            input.focus({ preventScroll: true });
            try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { }
        }, 20);
    }
    function close() {
        if (!box) return;
        box.classList.remove('open');
        document.body.classList.remove('cmdk-open');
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
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButton);
    else mountButton();

    window.LZXCmdK = { open: open, close: close, toggle: toggle };
})();
