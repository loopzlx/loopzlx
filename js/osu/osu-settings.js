/* osu-settings.js —— osu!lazer 风格设置面板（分类 + 滑杆 + 开关 + 键位 + 维护） */
var OSUS = window.Osu = window.Osu || {};

(function () {
  'use strict';
  /* 写入 innerHTML 前转义（名称 / 段位 / 币种码等可能来自存档码、分享链接或外部接口） */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }


  var KEY = 'osu_settings';
  var DEF = {
    master: 75,      // 主音量 %
    music: 80,       // 音乐 %
    sfx: 85,         // 音效 %
    bgDim: 50,       // 背景暗度 %
    bgVideo: 1,      // 背景视频（谱面自带 Video 时播放）
    storyboard: 1,   // 故事板（.osb / [Events] 的 Sprite、Animation）
    bgBlur: 0,       // 背景模糊
    scroll: 100,     // 滚动速度 %（100 = 默认）
    showFps: 0,      // 显示帧率
    hitError: 1,     // 打击误差条
    comboNum: 1,     // 连击数字跟随光标
    hitLight: 1,     // 命中光效
    judgeText: 1,    // 判定文字
    maniaKeys: 4,    // mania 键数 1–10K
    fpsLimit: 0,     // 帧率上限：0 = 不限制
    hitOffset: 0,    // 音频/视觉偏移（ms），校准写入，判定前补偿
    inputOffset: 0,  // 输入延迟补偿（ms），与音频偏移分开，蓝牙耳机场景单独调
    odOverride: -1,  // 判定难度覆盖：-1 跟随谱面，0–10 强制
    calibBpm: 120,   // 校准节拍器速度
    hudScale: 1,     // HUD 尺寸：0 紧凑 / 1 标准 / 2 大号
    wake: 1,         // 游玩时防熄屏（Screen Wake Lock）
    haptic: 1,       // 命中触感反馈（手机）
    trail: 0,        // 指针拖尾
    mirror: 0,       // 左右手镜像（mania / taiko / catch 的键位条左右对调）
    padHeight: 56,   // 触屏键位条高度 px
    padOpacity: 100, // 触屏键位条不透明度 %
    cursorSize: 100, // 光标大小 %
    colorblind: 0,   // 色盲友好判定配色
    reduceMotion: 0, // 减少动效
    rate: 100        // 播放速度 %（80–120），不改判定窗口
  };

  var cur = {};
  var mounted = false;
  var activeTab = 'general';

  var SET = OSUS.settings = {};
  SET.DEF = DEF;

  function load() {
    var raw = null;
    try { raw = JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) {}
    cur = {};
    Object.keys(DEF).forEach(function (k) {
      cur[k] = (raw && typeof raw[k] === 'number') ? raw[k] : DEF[k];
    });
  }
  load();

  SET.get = function (k) {
    if (k in cur) return cur[k];
    return DEF[k];
  };
  SET.all = function () { return cur; };
  SET.num = function (k, d) { var v = SET.get(k); return typeof v === 'number' ? v : d; };
  SET.on = function (k) { return !!SET.get(k); };

  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
  }

  SET.set = function (k, v) {
    cur[k] = v;
    persist();
    SET.apply();
  };

  SET.reset = function () {
    cur = {};
    Object.keys(DEF).forEach(function (k) { cur[k] = DEF[k]; });
    persist();
    SET.apply();
    SET.refresh();
    if (OSUS.log) OSUS.log('SETTINGS // restored defaults');
  };

  /* 把设置推给音频与渲染层 */
  SET.apply = function () {
    var hud = document.getElementById('osu-hud');
    if (hud) {
      var sc = cur.hudScale;
      hud.classList.toggle('hud-size-compact', sc === 0);
      hud.classList.toggle('hud-size-large', sc === 2);
    }
    var app = document.getElementById('osu-app');
    if (app) {
      app.classList.toggle('is-reduce-motion', !!cur.reduceMotion);
      app.classList.toggle('is-mirror', !!cur.mirror);
      app.style.setProperty('--pad-h', (cur.padHeight || 56) + 'px');
      app.style.setProperty('--pad-op', String((cur.padOpacity == null ? 100 : cur.padOpacity) / 100));
    }
    if (OSUS.C && OSUS.C.JUDGE) {
      var C = OSUS.C;
      if (!C._cbBase) {
        C._cbBase = {};
        C.JUDGE.forEach(function (j) { C._cbBase[j.key] = j.color; });
      }
      var CB = { PERFECT: '#4fc3f7', GREAT: '#81c784', GOOD: '#ffd54f', OK: '#ffb74d', MEH: '#b39ddb', MISS: '#ef5350', BREAK: '#ef5350' };
      C.JUDGE.forEach(function (j) { j.color = cur.colorblind ? (CB[j.key] || j.color) : (C._cbBase[j.key] || j.color); });
    }
    if (OSUS.audio && OSUS.audio.applyMix) {
      OSUS.audio.applyMix({ master: cur.master, music: cur.music, sfx: cur.sfx });
    }
  };

  /* ---------------- 键位 ---------------- */
  var KBKEY = 'osu_keybinds';
  var MANIA_DEF = {
    1: ['Space'],
    2: ['KeyF', 'KeyJ'],
    3: ['KeyD', 'KeyF', 'KeyJ'],
    4: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
    5: ['KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK'],
    6: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'],
    7: ['KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL'],
    8: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
    9: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
    10: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon']
  };
  var KB_DEF = { taiko: ['KeyZ', 'KeyX', 'KeyC', 'KeyV'], std: ['KeyZ', 'KeyX'] };

  function kbLoad() {
    var kb = null;
    try { kb = JSON.parse(window.localStorage.getItem(KBKEY) || 'null'); } catch (e) {}
    kb = kb || {};
    for (var n = 1; n <= 10; n++) {
      if (!kb[n] || kb[n].length !== n) kb[n] = MANIA_DEF[n].slice();
    }
    if (!kb.taiko || kb.taiko.length !== 4) { var oldTaiko = kb.taiko; kb.taiko = KB_DEF.taiko.slice(); if (oldTaiko && oldTaiko.length === 2) { kb.taiko[0] = oldTaiko[0]; kb.taiko[1] = oldTaiko[1]; } }
    if (!kb.std || kb.std.length !== 2) kb.std = KB_DEF.std.slice();
    return kb;
  }
  function kbSave(kb) {
    try { window.localStorage.setItem(KBKEY, JSON.stringify(kb)); } catch (e) {}
  }
  SET.keys = function () { return kbLoad(); };
  SET.keyDef = KB_DEF;
  SET.maniaDef = MANIA_DEF;
  SET.maniaK = function () {
    var n = Math.round(SET.num('maniaKeys', 4));
    return n < 1 ? 1 : (n > 10 ? 10 : n);
  };

  function keyLabel(code) {
    if (!code) return '?';
    var map = { Space: 'SPACE', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';', Quote: "'", Comma: ',', Period: '.' };
    if (map[code]) return map[code];
    return code.replace('Key', '').replace('Digit', '').replace('Numpad', 'NUM');
  }

  /* ---------------- UI ---------------- */
  var TABS = [
    { k: 'general', n: 'GENERAL', cn: '通用' },
    { k: 'audio', n: 'AUDIO', cn: '音频' },
    { k: 'graphics', n: 'GRAPHICS', cn: '画面' },
    { k: 'gameplay', n: 'GAMEPLAY', cn: '游玩' },
    { k: 'input', n: 'INPUT', cn: '输入' },
    { k: 'maintenance', n: 'MAINTENANCE', cn: '维护' }
  ];

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  function rowBox(title, desc) {
    var row = el('div', 'osu-set-row');
    var left = el('div', 'osu-set-info');
    left.appendChild(el('div', 'osu-set-name', title));
    if (desc) left.appendChild(el('div', 'osu-set-desc', desc));
    row.appendChild(left);
    return row;
  }

  function rr(lo, hi, v) {
    var r = el('div', 'osu-range');
    var input = el('input', 'osu-range-input');
    input.type = 'range';
    input.min = String(lo); input.max = String(hi); input.value = String(v);
    var val = el('span', 'osu-range-val', v + '%');
    r.appendChild(input); r.appendChild(val);
    return { box: r, input: input, val: val };
  }

  function addSlider(page, key, title, desc, lo, hi, fmt) {
    var row = rowBox(title, desc);
    var r = rr(lo, hi, cur[key]);
    r.val.textContent = fmt ? fmt(cur[key]) : cur[key] + '%';
    r.input.addEventListener('input', function () {
      var v = Number(r.input.value);
      r.val.textContent = fmt ? fmt(v) : v + '%';
      SET.set(key, v);
    });
    row.appendChild(r.box);
    page.appendChild(row);
  }

  function addToggle(page, key, title, desc) {
    var row = rowBox(title, desc);
    var sw = el('button', 'osu-switch');
    sw.type = 'button';
    function paint() {
      var on = SET.on(key);
      sw.classList.toggle('is-on', on);
      sw.setAttribute('aria-pressed', on ? 'true' : 'false');
      sw.innerHTML = '<i></i>';
    }
    paint();
    sw.addEventListener('click', function () {
      SET.set(key, SET.on(key) ? 0 : 1);
      paint();
    });
    row.appendChild(sw);
    page.appendChild(row);
  }

  var FPS_LIMITS = [
    { v: 0, label: '不限制', en: 'Unlimited' },
    { v: 240, label: '240', en: '240 FPS' },
    { v: 144, label: '144', en: '144 FPS' },
    { v: 120, label: '120', en: '120 FPS' },
    { v: 60, label: '60', en: '60 FPS' },
    { v: 30, label: '30', en: '30 FPS' }
  ];

  function addFpsLimit(page) {
    var row = rowBox('帧率上限', '和 osu!lazer 的 Frame limiter 一样：限制渲染帧率可以省电 / 稳定帧时间');
    var box = el('div', 'osu-chips');
    FPS_LIMITS.forEach(function (o) {
      var labTxt = (OSUS.i18n && OSUS.i18n.lang() === 'en') ? o.en : o.label;
      var b = el('button', 'osu-chip' + (SET.num('fpsLimit', 0) === o.v ? ' is-on' : ''), labTxt);
      b.type = 'button';
      b.setAttribute('title', o.en);
      b.addEventListener('click', function () {
        SET.set('fpsLimit', o.v);
        Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('is-on'); });
        b.classList.add('is-on');
        if (OSUS.log) OSUS.log('FRAME LIMIT // ' + (o.v ? o.v + ' fps' : 'unlimited'));
      });
      box.appendChild(b);
    });
    row.appendChild(box);
    page.appendChild(row);
  }

  function addHudScale(page) {
    var opts = [{ v: 0, zh: '紧凑', en: 'Compact' }, { v: 1, zh: '标准', en: 'Standard' }, { v: 2, zh: '大号', en: 'Large' }];
    var row = rowBox('HUD 尺寸', '左上分数、右上 pp、底部判定统计的大小；横屏小屏选紧凑，平板选大号');
    var box = el('div', 'osu-chips');
    opts.forEach(function (o) {
      var label = (OSUS.i18n && OSUS.i18n.lang() === 'en') ? o.en : o.zh;
      var b = el('button', 'osu-chip' + (SET.num('hudScale', 1) === o.v ? ' is-on' : ''), label);
      b.type = 'button';
      b.addEventListener('click', function () {
        SET.set('hudScale', o.v);
        Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('is-on'); });
        b.classList.add('is-on');
        if (OSUS.log) OSUS.log('HUD SIZE // ' + label);
      });
      box.appendChild(b);
    });
    row.appendChild(box);
    page.appendChild(row);
  }

  function addAction(page, title, desc, label, fn) {
    var row = rowBox(title, desc);
    var b = el('button', 'osu-btn', label);
    b.type = 'button';
    b.addEventListener('click', fn);
    row.appendChild(b);
    page.appendChild(row);
  }

  function addProfile(page) {
    var row = rowBox('本地档案', '每套档案独立保存 PB 与本地榜；切档等于换一整套成绩，互不污染');
    var box = el('div', 'osu-chips');
    var list = (OSUS.ui && OSUS.ui.profiles) ? OSUS.ui.profiles() : ['main'];
    var cur = (OSUS.ui && OSUS.ui.profile) ? OSUS.ui.profile() : 'main';
    list.forEach(function (name) {
      var b = el('button', 'osu-chip' + (cur === name ? ' is-on' : ''), name.toUpperCase());
      b.type = 'button';
      b.addEventListener('click', function () {
        if (OSUS.ui && OSUS.ui.setProfile) OSUS.ui.setProfile(name);
        render();
        if (OSUS.log) OSUS.log('PROFILE // ' + name.toUpperCase());
      });
      box.appendChild(b);
    });
    var nb = el('button', 'osu-chip osu-chip-add', '+ NEW');
    nb.type = 'button';
    nb.addEventListener('click', function () {
      var name = window.prompt('新档案名（字母/数字/下划线，≤12 字符）', 'alt');
      if (!name) return;
      if (OSUS.ui && OSUS.ui.setProfile) OSUS.ui.setProfile(name);
      render();
      if (OSUS.log) OSUS.log('PROFILE // ' + name.toUpperCase() + ' created');
    });
    box.appendChild(nb);
    row.appendChild(box);
    page.appendChild(row);
  }

  function addSkin(page) {
    var row = rowBox('皮肤配色', '覆盖强调色与判定色，不跟随站点主题；AUTO 表示跟随当前主题');
    var box = el('div', 'osu-chips osu-skin-chips');
    var SK = OSUS.SKINS || {};
    var curId = OSUS.skinId ? OSUS.skinId() : 'auto';
    Object.keys(SK).forEach(function (id) {
      var sk = SK[id];
      var b = el('button', 'osu-chip osu-skin-chip' + (curId === id ? ' is-on' : ''));
      b.type = 'button';
      var dots = sk.accent
        ? '<i style="background:' + esc(sk.accent[0]) + '"></i><i style="background:' + esc(sk.accent[1]) + '"></i>'
        : '<i class="auto-a"></i><i class="auto-b"></i>';
      b.innerHTML = dots + '<span>' + esc(sk.name) + '</span>';
      b.setAttribute('title', sk.cn || sk.name);
      b.addEventListener('click', function () {
        if (OSUS.setSkin) OSUS.setSkin(id);
        render();
      });
      box.appendChild(b);
    });
    row.appendChild(box);
    page.appendChild(row);
  }


  /* .osk 导入：读 skin.ini 的 Combo 配色与 CursorSize，生成 CUSTOM 皮肤 */
  function addOsk(page) {
    var row = rowBox('导入 .osk 皮肤', '读原版皮肤的圆圈 / 滑条 / 光标 / 音符 / 太鼓 / 水果贴图、打击与滑动音效、滑条球动画 + Combo 配色 + 光标大小，读一次就存在本地');
    /* 皮肤解析还在补齐（判定图 / 结算面板 / 特效件陆续接），先打个 BETA 标 */
    var nameEl = row.querySelector('.osu-set-name');
    if (nameEl) {
      /* 标题文字单独包一层，BETA 挂在旁边：整块 textContent 带上 BETA 就查不到 i18n 词典了 */
      var tx = nameEl.textContent;
      nameEl.textContent = '';
      nameEl.appendChild(el('span', 'osu-set-name-tx', tx));
      var beta = el('span', 'osu-beta', 'BETA');
      beta.title = en() ? 'Skin support is still being completed' : '皮肤支持还在补齐中';
      nameEl.appendChild(beta);
    }
    var btn = el('button', 'osu-btn ghost small');
    btn.type = 'button';
    btn.textContent = '选择 .osk';
    var clr = el('button', 'osu-btn ghost small');
    clr.type = 'button';
    clr.textContent = '清除';
    var inp = el('input');
    inp.type = 'file'; inp.accept = '.osk,.zip'; inp.style.display = 'none';
    var st = el('div', 'osu-hint');
    st.style.marginTop = '6px';
    st.style.fontSize = '11.5px';
    st.style.opacity = '.75';

    function en() { return OSUS.i18n && OSUS.i18n.lang() === 'en'; }
    function toast(m) { if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast(m); }
    function paint() {
      var pk = OSUS.skinpack;
      var has = pk && pk.ready && pk.name;
      var sndN = pk && pk.snd ? Object.keys(pk.snd).length : 0;
      st.textContent = has
        ? (en() ? 'Loaded: ' : '已加载：') + pk.name + ' · ' + Object.keys(pk.imgs).length + (en() ? ' textures' : ' 张贴图') + (sndN ? (en() ? ' + ' + sndN + ' sounds' : ' + ' + sndN + ' 个音效') : '')
        : (en() ? 'No skin loaded (site style)' : '当前未加载皮肤（用本站样式）');
      clr.style.display = has ? '' : 'none';
    }

    function hex(v) {
      v = String(v || '').trim();
      var m = /^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(v);
      if (m) {
        function h(n) { n = Math.max(0, Math.min(255, +n)).toString(16); return n.length < 2 ? '0' + n : n; }
        return '#' + h(m[1]) + h(m[2]) + h(m[3]);
      }
      if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
      if (/^[0-9a-f]{6}$/i.test(v)) return '#' + v.toLowerCase();
      return '';
    }
    function parse(txt) {
      var sec = '', cols = [], gen = {};
      txt.split(/\r?\n/).forEach(function (line) {
        line = line.trim();
        if (!line || line.charAt(0) === ';' || line.charAt(0) === '/') return;
        var sm = /^\[(.+)\]$/.exec(line);
        if (sm) { sec = sm[1].toLowerCase(); return; }
        var i = line.indexOf(':');
        if (i < 0) return;
        var k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
        if (sec === 'colours' && /^combo[1-4]$/.test(k)) cols.push(hex(v));
        else if (sec === 'general') gen[k] = v;
      });
      return { cols: cols.filter(Boolean), name: gen.name || 'CUSTOM', cursor: parseFloat(gen.cursorsize || '') };
    }

    function load(file) {
      var pk = OSUS.skinpack;
      toast(en() ? 'Reading ' + file.name + ' …' : '正在读取 ' + file.name + ' …');
      /* 贴图包优先：走 skinpack（解图 + 存 IndexedDB），配色它自己会带 */
      if (pk && pk.load) {
        pk.load(file).then(function (r) {
          toast(en() ? 'Skin ' + r.name + ' · ' + r.count + ' textures'
                     : '皮肤 ' + r.name + ' · ' + r.count + ' 张贴图');
          paint(); render();
        }).catch(function (e) {
          toast(en() ? 'No usable textures in that .osk' : '这个 .osk 里没有可用贴图');
        });
        return;
      }
      if (!window.JSZip) { if (window.OsuLoadZip) window.OsuLoadZip().then(function () { load(file); }); return; }
      window.JSZip.loadAsync(file).then(function (zip) {
        var names = Object.keys(zip.files), ini = null;
        for (var i = 0; i < names.length; i++) if (/(^|\/)skin\.ini$/i.test(names[i])) { ini = zip.files[names[i]]; break; }
        if (!ini) throw new Error('no skin.ini');
        return ini.async('string');
      }).then(function (txt) {
        var d = parse(txt);
        if (!d.cols.length) throw new Error('no colours');
        if (OSUS.setOskSkin) OSUS.setOskSkin(d.name, d.cols);
        if (d.cursor > 0) {
          var pct = Math.round(Math.max(60, Math.min(160, (d.cursor <= 2 ? d.cursor * 100 : d.cursor))));
          OSUS.settings.set('cursorSize', pct);
        }
        paint(); render();
      }).catch(function () {
        toast(en() ? 'Import failed: no skin.ini colours' : '导入失败：这个包里没有 skin.ini 的 Combo 配色');
      });
    }

    inp.addEventListener('change', function () { if (inp.files && inp.files[0]) load(inp.files[0]); inp.value = ''; });
    btn.addEventListener('click', function () { inp.click(); });
    clr.addEventListener('click', function () {
      if (OSUS.skinpack && OSUS.skinpack.clear) OSUS.skinpack.clear().then(function () {
        toast(en() ? 'Skin cleared' : '已清除皮肤贴图'); paint(); render();
      });
    });
    row.appendChild(btn); row.appendChild(clr); row.appendChild(inp);
    /* 状态行放进说明列，窄屏不至于和按钮挤在同一行 */
    var info = row.querySelector('.osu-set-info');
    if (info) info.appendChild(st); else row.appendChild(st);
    paint();
    page.appendChild(row);
  }

  function addKeys(page) {
    var kb = kbLoad();
    var K = SET.maniaK();

    /* 键数选择：1K – 10K */
    var krow = rowBox('osu!mania 键数', '1K – 10K，切换后立即生效（导入谱面时以谱面 CircleSize 为准）');
    var kchips = el('div', 'osu-chips');
    for (var n = 1; n <= 10; n++) {
      (function (num) {
        var b = el('button', 'osu-chip' + (num === K ? ' is-on' : ''), num + 'K');
        b.type = 'button';
        b.addEventListener('click', function () {
          SET.set('maniaKeys', num);
          if (OSUS.modes && OSUS.modes.mania) OSUS.modes.mania.setCols(num, kbLoad());
          SET.refresh();
        });
        kchips.appendChild(b);
      })(n);
    }
    krow.appendChild(kchips);
    page.appendChild(krow);

    var groups = [
      { k: 'mania', n: K, name: 'osu!mania ' + K + 'K', keys: kb[K], hint: '点击按钮再按键即可重绑' },
      { k: 'taiko', name: 'osu!taiko', keys: kb.taiko, hint: 'DON-L / KAT-L / DON-R / KAT-R（大音符需左右同色键）' },
      { k: 'std', name: 'osu!std', keys: kb.std, hint: '左右键（也可用鼠标）' }
    ];

    groups.forEach(function (g) {
      var row = rowBox(g.name, g.hint);
      var box = el('div', 'osu-keybinds');
      g.keys.forEach(function (code, i) {
        var b = el('button', 'osu-key', keyLabel(code));
        b.type = 'button';
        b.addEventListener('click', function () {
          capture = { group: g.k, lane: i, btn: b, n: g.n };
          b.textContent = '…';
          b.classList.add('is-capturing');
        });
        box.appendChild(b);
      });
      row.appendChild(box);
      page.appendChild(row);
    });

    var resetRow = rowBox('重置键位', '恢复为 mania D F J K / taiko Z X C V');
    var rb = el('button', 'osu-btn', 'RESET KEYS');
    rb.type = 'button';
    rb.addEventListener('click', function () {
      var d = {};
      for (var q = 1; q <= 10; q++) d[q] = MANIA_DEF[q].slice();
      d.taiko = KB_DEF.taiko.slice();
      d.std = KB_DEF.std.slice();
      kbSave(d);
      SET.refresh();
      if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast('键位已重置');
      if (OSUS.modes && OSUS.modes.mania) OSUS.modes.mania.setCols(SET.maniaK(), kbLoad());
    });
    resetRow.appendChild(rb);
    page.appendChild(resetRow);
  }

  var capture = null;

  document.addEventListener('keydown', function (e) {
    if (!capture) return;
    e.preventDefault();
    e.stopPropagation();
    var kb = kbLoad();
    var groupKeys = capture.group === 'mania' ? kb[capture.n] : kb[capture.group];
    /* 同一模式同一组内禁止重复绑定：laneOf() 只能解析一个 lane，重复键会让另一列永远无法独立输入。 */
    var duplicateLane = groupKeys && groupKeys.some(function (code, index) { return index !== capture.lane && code === e.code; });
    if (duplicateLane) {
      capture.btn.textContent = keyLabel(groupKeys[capture.lane]);
      capture.btn.classList.remove('is-capturing');
      if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast('该按键已绑定其他轨道，请使用不同按键');
      capture = null;
      return;
    }
    if (capture.group === 'mania') kb[capture.n][capture.lane] = e.code;
    else kb[capture.group][capture.lane] = e.code;
    kbSave(kb);
    capture.btn.textContent = keyLabel(e.code);
    capture.btn.classList.remove('is-capturing');
    if (capture.group === 'mania' && OSUS.modes && OSUS.modes.mania) OSUS.modes.mania.setCols(capture.n, kb);
    if (OSUS.log) OSUS.log('KEYBIND // ' + capture.group + '[' + capture.lane + '] → ' + e.code);
    capture = null;
  }, true);

  /* ---------------- 数据备份：设置 / 键位 / 歌单 / 收藏 / 成绩全在 localStorage ---------------- */
  var BK_RE = /^(osu[._]|lzx\.osu)/;
  function msg(zh, en) { return (OSUS.i18n && OSUS.i18n.lang && OSUS.i18n.lang() === 'en') ? en : zh; }
  function backupCollect() {
    var out = {};
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && BK_RE.test(k)) out[k] = window.localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }
  function addBackup(page) {
    var row = rowBox('备份成绩与设置', '导出成 JSON：设置、键位、歌单、收藏、历史成绩与回放（不含谱面音频）', '');
    var exp = el('button', 'osu-btn', 'EXPORT');
    exp.type = 'button';
    var imp = el('button', 'osu-btn', 'IMPORT');
    imp.type = 'button';
    var file = el('input');
    file.type = 'file'; file.accept = '.json,application/json'; file.style.display = 'none';
    exp.addEventListener('click', function () {
      var payload = { app: 'loopzlx-osu', v: 1, at: new Date().toISOString(), data: backupCollect() };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'loopzlx-osu-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast(msg('已导出 ' + Object.keys(payload.data).length + ' 项数据', 'Exported ' + Object.keys(payload.data).length + ' items'));
    });
    imp.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var obj = null;
        try { obj = JSON.parse(String(rd.result)); } catch (e) {}
        var data = obj && obj.data && typeof obj.data === 'object' ? obj.data : null;
        if (!data) { if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast(msg('文件格式不对', 'Unrecognised file')); return; }
        var n = 0;
        Object.keys(data).forEach(function (k) {
          if (!BK_RE.test(k)) return;
          if (typeof data[k] !== 'string') return;
          try { window.localStorage.setItem(k, data[k]); n++; } catch (e) {}
        });
        if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast(msg('已导入 ' + n + ' 项，刷新中…', 'Imported ' + n + ' items, reloading…'));
        setTimeout(function () { location.reload(); }, 700);
      };
      rd.readAsText(f);
    });
    /* EXPORT / IMPORT 挨着放，别被 row 的 space-between 拉到两头 */
    var bkRow = el('div', 'osu-set-btnrow');
    bkRow.appendChild(exp); bkRow.appendChild(imp);
    row.appendChild(bkRow); row.appendChild(file);
    page.appendChild(row);
  }

  function buildPage(tab) {
    var page = el('div', 'osu-set-page');
    page.setAttribute('data-page', tab);

    if (tab === 'general') {
      addProfile(page);
      addAction(page, '计分系统 / Score Mode', 'V1 连击加成计分（本项目近似）；V2 当前归一化分数模型。', OSUS.scoreMode && OSUS.scoreMode() === 'v1' ? '切换至 ScoreV2' : '切换至 ScoreV1', function () { if (OSUS.setScoreMode) OSUS.setScoreMode(OSUS.scoreMode() === 'v1' ? 'v2' : 'v1'); render(); });
      addToggle(page, 'judgeText', '显示判定文字', 'PERFECT / GREAT / MISS 等弹字');
      addToggle(page, 'showFps', '显示帧率', '游玩界面右下角显示实时 FPS');
      addHudScale(page);
      addToggle(page, 'hitLight', '命中光效', '打击时的粒子、扩散环与皮肤光斑 hitlighting');
      var tip = el('p', 'osu-set-tip', 'osu!lazer 的皮肤、音频设备、语言等系统级选项在此为浏览器实现版：字体与配色跟随站点主题，音频设备由浏览器接管。');
      page.appendChild(tip);
    }

    if (tab === 'audio') {
      addSlider(page, 'master', '主音量', '总输出增益', 0, 100);
      addSlider(page, 'music', '音乐音量', '谱面 / 演示曲音量', 0, 100);
      addSlider(page, 'sfx', '音效音量', '打击音、滑块 tick、判定音', 0, 100);
      addSlider(page, 'hitOffset', '音频偏移', '画面与音频的差值；校准面板写入的就是这一项', -150, 150, function (v) { return (v > 0 ? '+' : '') + v + ' ms'; });
      addSlider(page, 'inputOffset', '输入偏移', '触屏 / 键盘到判定的固定延迟，蓝牙耳机与无线键盘单独调', -150, 150, function (v) { return (v > 0 ? '+' : '') + v + ' ms'; });
      addAction(page, '延迟校准', '敲击节拍，测出输入与音频的偏移', '开始校准', function () {
        if (OSUS.ui && OSUS.ui.startCalib) OSUS.ui.startCalib();
      });
    }

    if (tab === 'graphics') {
      addSlider(page, 'bgDim', '背景暗度', '0% 原图 · 100% 全黑', 0, 100);
      addToggle(page, 'bgVideo', '背景视频', '谱面自带 Video 时播放（静音，跟随音乐进度）');
      addToggle(page, 'storyboard', '故事板', '播放谱面自带的故事板动画（Sprite / Animation）');
      addToggle(page, 'bgBlur', '背景模糊', '模糊游玩背景，让音符更清楚');
      addSlider(page, 'cursorSize', '光标大小', 'std / catch 的指针尺寸', 60, 160);
      addToggle(page, 'colorblind', '色盲友好配色', '判定色换成蓝 / 绿 / 黄 / 紫，红绿色弱也能分清');
      addToggle(page, 'reduceMotion', '减少动效', '关掉界面过渡与粒子动画，低端机更稳');
      addSlider(page, 'scroll', '滚动速度', '影响 std 打圈收缩与 mania 下落速度', 80, 160);
      addSlider(page, 'odOverride', '判定难度 OD', '决定判定窗口宽度；-1 表示跟随每张谱面自己的 OD', -1, 10, function (v) { var en = OSUS.i18n && OSUS.i18n.lang && OSUS.i18n.lang() === 'en'; return v < 0 ? (en ? 'Beatmap OD' : '谱面默认') : 'OD ' + v; });
      var note = el('p', 'osu-set-tip', '滚动速度 100% 对应 osu! 标准 AR 表现；调高会让前奏更短、判断更紧。');
      page.appendChild(note);
      addFpsLimit(page);
      addSkin(page);
      addOsk(page);
    }

    if (tab === 'gameplay') {
      addToggle(page, 'hitError', '打击误差条', '游玩时显示最近判定的偏差（左早右晚）');
      addToggle(page, 'comboNum', '连击数字跟随光标', 'std / catch 的 combo 显示在指针旁');
      addToggle(page, 'showFps', '显示帧率', '游玩界面右下角显示实时 FPS');
      addHudScale(page);
      addToggle(page, 'wake', '游玩时防熄屏', '锁住屏幕，长图不会打到一半自动变暗（浏览器支持时生效）');
      addToggle(page, 'trail', '指针拖尾', 'std / catch 的光标后面拖一串渐隐残影');
      addToggle(page, 'mirror', '左右手镜像', 'mania / taiko / catch 的键位与触屏条左右对调，左手习惯用');
      addSlider(page, 'padHeight', '键位条高度', '触屏按键的高度（像素），手大或小屏可以调高', 44, 110, function (v) { return v + ' px'; });
      addSlider(page, 'padOpacity', '键位条透明度', '按键挡住谱面时调低，30% 起仍可点', 30, 100);
      addAction(page, '播放速度', '谱面整体加速或减速，判定窗口不变；与 DT / HT 相乘', (OSUS.settings.num('rate', 100) / 100).toFixed(1) + '×', function () {
        var list = [80, 90, 100, 110, 120];
        var now = OSUS.settings.num('rate', 100);
        var nx = list[(Math.max(0, list.indexOf(now)) + 1) % list.length];
        OSUS.settings.set('rate', nx); render();
      });
      addAction(page, '震动强度', '手机打击反馈的强弱；关掉就不再震', '切换', function () {
        var v = (OSUS.settings.num('haptic', 1) + 1) % 3;   /* 0 关 / 1 标准 / 2 强 */
        OSUS.settings.set('haptic', v); render();
      });
    }

    if (tab === 'input') {
      addKeys(page);
      /* 手机强制横屏（全局开关，和蔚蓝共用 site.landscape.v1） */
      if (window.MobileLandscape) {
        var landRow = rowBox('强制横屏 + 全屏', '进 osu 时自动全屏并锁横屏（安卓 Chrome 生效；iOS 会提示把手机横过来）');
        var landSw = el('button', 'osu-switch');
        landSw.type = 'button';
        function paintLand() {
          var on = window.MobileLandscape.isEnabled();
          landSw.classList.toggle('is-on', on);
          landSw.setAttribute('aria-pressed', on ? 'true' : 'false');
          landSw.innerHTML = '<i></i>';
        }
        paintLand();
        landSw.addEventListener('click', function () {
          window.MobileLandscape.setEnabled(!window.MobileLandscape.isEnabled());
          paintLand();
        });
        landRow.appendChild(landSw);
        page.appendChild(landRow);
      }
    }

    if (tab === 'maintenance') {
      addAction(page, '恢复默认设置', '音效、画面、游玩选项全部回到默认', 'RESTORE', function () { SET.reset(); });
      addAction(page, '清空自定义键位', '只重置按键，不影响其他选项', 'RESET KEYS', function () {
        var d = {};
        for (var q = 1; q <= 10; q++) d[q] = MANIA_DEF[q].slice();
        d.taiko = KB_DEF.taiko.slice();
        d.std = KB_DEF.std.slice();
        kbSave(d);
        SET.refresh();
        if (OSUS.modes && OSUS.modes.mania) OSUS.modes.mania.setCols(SET.maniaK(), kbLoad());
        if (OSUS.ui && OSUS.ui.toast) OSUS.ui.toast('键位已重置');
      });
      addAction(page, '退出 osu!', '卸载覆盖层回到主页（等同顶栏 HOME）', 'EXIT', function () {
        if (window.OsuWarp) window.OsuWarp.close();
      });
      addBackup(page);

      /* 清除缓存歌曲：二次确认，说清后果再动手 */
      var warnRow = rowBox('清除缓存歌曲', '删除全部已导入的谱面（含音频与背景），此操作不可恢复；内置演示谱不受影响', '');
      var clsBtn = el('button', 'osu-btn danger', 'CLEAR LIBRARY');
      clsBtn.type = 'button';
      var armT = 0;
      clsBtn.addEventListener('click', function () {
        if (!clsBtn.classList.contains('is-armed')) {
          clsBtn.classList.add('is-armed');
          clsBtn.textContent = '确认清除？点第二次执行';
          warnRow.querySelector('.osu-set-desc').textContent = '警告：将清除所有导入歌曲与音频缓存，且无法恢复（演示谱保留）';
          clearTimeout(armT);
          armT = setTimeout(function () {
            clsBtn.classList.remove('is-armed');
            clsBtn.textContent = 'CLEAR LIBRARY';
          }, 4000);
          return;
        }
        clearTimeout(armT);
        clsBtn.classList.remove('is-armed');
        clsBtn.textContent = 'CLEAR LIBRARY';
        if (OSUS.ui && OSUS.ui.clearLibrary) OSUS.ui.clearLibrary();
        warnRow.querySelector('.osu-set-desc').textContent = '已清除全部导入歌曲';
      });
      warnRow.appendChild(clsBtn);
      page.appendChild(warnRow);

      /* 本地占用：曲库音频与背景都在 IndexedDB，给出真实体积方便判断要不要清 */
      var useRow = rowBox('本地占用', '导入谱面的音频与背景存在浏览器 IndexedDB 里，这里是实际占用体积', '');
      var useVal = el('div', 'osu-set-value', '…');
      useRow.appendChild(useVal);
      function paintUsage() {
        if (!navigator.storage || !navigator.storage.estimate) { useVal.textContent = 'N/A'; return; }
        navigator.storage.estimate().then(function (e) {
          var mb = (e.usage || 0) / 1048576;
          useVal.textContent = mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB';
        }, function () { useVal.textContent = 'N/A'; });
      }
      paintUsage();
      page.appendChild(useRow);

      var p = el('p', 'osu-set-tip', '设置与键位保存在 localStorage（osu_settings / osu_keybinds）；导入的谱面和音频已存进浏览器 IndexedDB，刷新、重开站点都还在，可在选曲页逐张删除，或在这里一键清空。');
      page.appendChild(p);
    }

    return page;
  }

  /* 设置面板的英文文案（按中文原文查表替换，避免给每项都加字段） */
  var EN = {
    '显示判定文字': 'Judgement text', 'PERFECT / GREAT / MISS 等弹字': 'pop-up PERFECT / GREAT / MISS',
    '显示帧率': 'Show FPS', '游玩界面右下角显示实时 FPS': 'live FPS counter in the bottom-right',
    '命中光效': 'Hit lighting', '打击时的粒子、扩散环与皮肤光斑 hitlighting': 'particles, shockwaves and the skin\'s hitlighting sprite on every hit',
    '本地档案': 'Local profiles', '每套档案独立保存 PB 与本地榜；切档等于换一整套成绩，互不污染': 'each profile keeps its own PB and local boards — switching is like swapping scorebooks',
    '计分系统 / Score Mode': 'Score mode', 'V1 连击加成计分（本项目近似）；V2 当前归一化分数模型。': 'V1 rewards combo; V2 is the normalised model used now.',
    '切换至 ScoreV1': 'Switch to ScoreV1', '切换至 ScoreV2': 'Switch to ScoreV2',
    '导入 .osk 皮肤': 'Import .osk skin', '读取皮肤包里的 Combo1–4 配色与 CursorSize，生成一套 CUSTOM 皮肤；谱面元素仍用本站样式': 'read Combo1–4 colours and CursorSize from skin.ini and add a CUSTOM palette; gameplay elements stay native',
    '选择 .osk': 'Choose .osk',
    '皮肤配色': 'Skin palette', '覆盖强调色与判定色，不跟随站点主题；AUTO 表示跟随当前主题': 'override accent and judgement colours independently of the site theme; AUTO follows the theme',
    'DON-L / KAT-L / DON-R / KAT-R（大音符需左右同色键）': 'DON-L / KAT-L / DON-R / KAT-R (big notes need both keys of the same colour)',
    '强制横屏 + 全屏': 'Force landscape + fullscreen', '进 osu 时自动全屏并锁横屏（安卓 Chrome 生效；iOS 会提示把手机横过来）': 'go fullscreen and lock landscape when osu opens (Android Chrome; iOS shows the rotate hint)',
    '背景模糊': 'Background blur', '模糊游玩背景，让音符更清楚': 'blur the playfield so notes stand out',
    '背景视频': 'Background video', '谱面自带 Video 时播放（静音，跟随音乐进度）': 'play the beatmap’s own video, muted and synced to the song',
    '故事板': 'Storyboard', '播放谱面自带的故事板动画（Sprite / Animation）': 'play the beatmap’s storyboard animations (Sprite / Animation)',
    '打击误差条': 'Hit error meter', '游玩时显示最近判定的偏差（左早右晚）': 'recent timing offsets (early left, late right)',
    '连击数字跟随光标': 'Combo counter follows cursor', 'std / catch 的 combo 显示在指针旁': 'combo shown next to the pointer in std / catch',
    '主音量': 'Master volume', '总输出增益': 'overall output gain',
    '音乐音量': 'Music volume', '谱面 / 演示曲音量': 'beatmap / demo track level',
    '音效音量': 'Effects volume', '打击音、滑块 tick、判定音': 'hit sounds, slider ticks, judgements',
    '背景暗度': 'Background dim', '0% 原图 · 100% 全黑': '0% original · 100% fully black',
    '滚动速度': 'Scroll speed', '影响 std 打圈收缩与 mania 下落速度': 'approach rate in std, fall speed in mania',
    '延迟校准': 'Delay calibration', '敲击节拍，测出输入与音频的偏移': 'tap to the beat to measure input latency',
    '音频偏移': 'Audio offset', '画面与音频的差值；校准面板写入的就是这一项': 'picture vs. audio difference — what the calibration wizard writes',
    '输入偏移': 'Input offset', '触屏 / 键盘到判定的固定延迟，蓝牙耳机与无线键盘单独调': 'fixed input latency from touch or keyboard; tune separately for Bluetooth gear',
    '判定难度 OD': 'Overall difficulty', '决定判定窗口宽度；-1 表示跟随每张谱面自己的 OD': 'width of the hit windows; -1 follows each beatmap\'s own OD',
    '谱面默认': 'Beatmap default',
    '备份成绩与设置': 'Backup scores & settings', '导出成 JSON：设置、键位、歌单、收藏、历史成绩与回放（不含谱面音频）': 'export JSON: settings, keybinds, playlist, favourites, scores and replays (no audio)',
    '文件格式不对': 'Unrecognised file',
    '游玩时防熄屏': 'Keep screen awake', '锁住屏幕，长图不会打到一半自动变暗（浏览器支持时生效）': 'hold a screen wake lock so long maps do not dim the display (where supported)',
    '播放速度': 'Playback rate', '谱面整体加速或减速，判定窗口不变；与 DT / HT 相乘': 'speed the chart up or down without changing hit windows; multiplies with DT / HT',
    '左右手镜像': 'Mirror layout', 'mania / taiko / catch 的键位与触屏条左右对调，左手习惯用': 'flip lanes and touch pads left-to-right for left-handed play',
    '键位条高度': 'Pad height', '触屏按键的高度（像素），手大或小屏可以调高': 'height of the touch pads in pixels',
    '键位条透明度': 'Pad opacity', '按键挡住谱面时调低，30% 起仍可点': 'lower it when pads cover the playfield; still tappable at 30%',
    '震动强度': 'Vibration', '手机打击反馈的强弱；关掉就不再震': 'strength of the haptic feedback on phones; off disables it',
    '切换': 'Cycle',
    '光标大小': 'Cursor size', 'std / catch 的指针尺寸': 'pointer size in std / catch',
    '色盲友好配色': 'Colour-blind palette', '判定色换成蓝 / 绿 / 黄 / 紫，红绿色弱也能分清': 'judgement colours switch to blue / green / amber / violet',
    '减少动效': 'Reduce motion', '关掉界面过渡与粒子动画，低端机更稳': 'disable UI transitions and particle animation',
    '指针拖尾': 'Cursor trail', 'std / catch 的光标后面拖一串渐隐残影': 'fade a short ghost trail behind the cursor in std / catch',
    '命中触感反馈': 'Hit haptics', '手机上每一下判定轻震一下，MISS 稍长；桌面浏览器无效果': 'a short vibration per judgement on phones, longer on misses; no effect on desktop',
    '本地占用': 'Local storage', '导入谱面的音频与背景存在浏览器 IndexedDB 里，这里是实际占用体积': 'audio and backgrounds of imported beatmaps live in IndexedDB — this is the real footprint',
    'HUD 尺寸': 'HUD size', '左上分数、右上 pp、底部判定统计的大小；横屏小屏选紧凑，平板选大号': 'size of the score, pp and judgement row — compact on small landscape screens, large on tablets',
    '紧凑': 'Compact', '标准': 'Standard', '大号': 'Large',
    '恢复默认设置': 'Restore defaults', '音效、画面、游玩选项全部回到默认': 'reset audio, graphics and gameplay options',
    '清空自定义键位': 'Reset keybinds', '只重置按键，不影响其他选项': 'only the keys, nothing else',
    '退出 osu!': 'Exit osu!', '卸载覆盖层回到主页（等同顶栏 HOME）': 'unload the overlay back to home',
    '清除缓存歌曲': 'Clear cached songs', '删除全部已导入的谱面（含音频与背景），此操作不可恢复；内置演示谱不受影响': 'delete every imported beatmap (audio + background). cannot be undone; demos stay',
    'MANIA 键位': 'MANIA keys', '点击按钮再按键即可重绑': 'click a key then press the new one',
    '重置键位': 'Reset keybinds', '恢复为 mania D F J K / taiko Z X C V': 'back to mania D F J K / taiko Z X',
    '设置与键位保存在 localStorage（osu_settings / osu_keybinds）；导入的谱面和音频已存进浏览器 IndexedDB，刷新、重开站点都还在，可在选曲页逐张删除，或在这里一键清空。':
      'Settings and keybinds live in localStorage (osu_settings / osu_keybinds). Imported beatmaps and audio are stored in IndexedDB, so they survive reloads — delete them one by one in the song list or wipe everything here.',
    '警告：将清除所有导入歌曲与音频缓存，且无法恢复（演示谱保留）': 'WARNING: this wipes all imported songs and audio cache permanently (demos are kept)',
    '已清除全部导入歌曲': 'all imported songs cleared',
    '确认清除？点第二次执行': 'SURE? click again',
    '帧率上限': 'Frame limit', '和 osu!lazer 的 Frame limiter 一样：限制渲染帧率可以省电 / 稳定帧时间': 'same idea as lazer\'s frame limiter: cap the render rate to save power / steady frame time',
    '导入 .osk 皮肤': 'Import .osk skin',
    '读原版皮肤的圆圈 / 滑条 / 光标 / 音符 / 太鼓 / 水果贴图、打击与滑动音效、滑条球动画 + Combo 配色 + 光标大小，读一次就存在本地':
      'read a real osu! skin: circles, sliders, cursor, notes, taiko drums, catch fruits, hit & slider sounds and slider-ball frames, plus combo colours and cursor size — stored locally once',
    '选择 .osk': 'Choose .osk', '清除': 'Clear',
    'osu!mania 键数': 'osu!mania key count', '1K – 10K，切换后立即生效（导入谱面时以谱面 CircleSize 为准）': '1K – 10K, applied immediately (imported maps still use their own CircleSize)',
    '左右键（也可用鼠标）': 'left / right (mouse works too)',
    '开始校准': 'Start calibration',
    '键位已重置': 'keybinds reset',
    '滚动速度 100% 对应 osu! 标准 AR 表现；调高会让前奏更短、判断更紧。': '100% matches standard AR; higher shortens the lead-in and tightens the read.',
    'osu!lazer 的皮肤、音频设备、语言等系统级选项在此为浏览器实现版：字体与配色跟随站点主题，音频设备由浏览器接管。': 'lazer\'s skin / audio device / language options are browser-side here: fonts and colors follow the site theme, audio output is owned by the browser.',
    '跟着节拍敲击（空格 / 点击）…': 'tap along to the beat (space / click)…',
    'MANIA 键位': 'MANIA keys'
  };

  function applyLang(cats, body) {
    var en = OSUS.i18n && OSUS.i18n.lang() === 'en';
    if (cats) {
      Array.prototype.forEach.call(cats.querySelectorAll('.tab-cn'), function (n) {
        n.style.display = en ? 'none' : '';
      });
    }
    if (!en || !body) return;
    Array.prototype.forEach.call(body.querySelectorAll('.osu-set-name, .osu-set-name-tx, .osu-set-desc, .osu-set-tip, .osu-set-row .osu-btn'), function (n) {
      var txt = n.textContent.trim();
      if (EN[txt]) n.textContent = EN[txt];
    });
  }

  function render() {
    var cats = document.getElementById('osu-set-cats');
    var body = document.getElementById('osu-set-pages');
    if (!cats || !body) return;

    cats.innerHTML = '';
    TABS.forEach(function (t) {
      var b = el('button', 'osu-set-tab' + (t.k === activeTab ? ' is-on' : ''));
      b.type = 'button';
      b.innerHTML = '<span class="tab-en">' + t.n + '</span><span class="tab-cn">' + t.cn + '</span>';
      b.addEventListener('click', function () {
        activeTab = t.k;
        render();
      });
      cats.appendChild(b);
    });

    body.innerHTML = '';
    body.appendChild(buildPage(activeTab));
    applyLang(cats, body);
  }

  SET.refresh = function () { if (mounted) render(); };
  SET.tab = function (k) { activeTab = k || 'general'; if (mounted) render(); return activeTab; };
  SET.activeTab = function () { return activeTab; };

  SET.mount = function () {
    if (!mounted) {
      mounted = true;
      render();
    } else render();
    SET.apply();
  };
})();

  /* 挂载即应用皮肤（覆盖层打开后如果有 #osu-app，data-skin 立刻生效） */
  try { if (OSUS.applySkin) OSUS.applySkin(); } catch (e) {}
