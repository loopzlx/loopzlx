/*!
 * osu-skin.js — 原版 .osk 皮肤贴图加载器
 * 解析 osu!stable 皮肤 zip 里的 hitcircle / approachcircle / cursor / mania 音符等图，
 * 存进 IndexedDB（loopzlx-osu / skin），下次进站自动恢复。
 * 对外：OSU.skinpack.has(key) / .img(key) / .draw(ctx,key,x,y,w,h,alpha) / .load(file) / .clear()
 */
(function () {
  var OSU = window.OSU = window.OSU || {};
  if (OSU.skinpack) return;

  /* 独立库：不与谱面库 loopzlx-osu 抢版本号，避免升级被旧的 v1 连接卡住 */
  var DB_NAME = 'loopzlx-osu-skin', DB_VER = 1, STORE = 'skin';

  /* zip 里认得的文件名（去扩展、去 @2x，小写比较）→ 本站 key */
  var MAP = {
    'cursor': 'cursor',
    'cursortrail': 'cursortrail',
    'cursormiddle': 'cursormiddle',
    'hitcircle': 'hitcircle',
    'hitcircleoverlay': 'hitcircleoverlay',
    'approachcircle': 'approachcircle',
    'sliderb': 'sliderb',
    'sliderb0': 'sliderb0', 'sliderb1': 'sliderb1', 'sliderb2': 'sliderb2', 'sliderb3': 'sliderb3',
    'sliderb4': 'sliderb4', 'sliderb5': 'sliderb5', 'sliderb6': 'sliderb6', 'sliderb7': 'sliderb7',
    'sliderb8': 'sliderb8', 'sliderb9': 'sliderb9',
    'sliderfollowcircle': 'sliderfollowcircle',
    'sliderendcircle': 'sliderEnd',
    'followpoint': 'followpoint',
    'followpoint-0': 'follow0', 'followpoint-1': 'follow1',
    'followpoint-2': 'follow2', 'followpoint-3': 'follow3',
    'scorebar-bg': 'scorebarBg', 'scorebar-colour': 'scorebarColour',
    'scorebar-marker': 'scorebarMarker',
    'scorebar-ki': 'scorebarKi', 'scorebar-kidanger': 'scorebarKiDanger',
    'scorebar-kidanger2': 'scorebarKiDanger2',
    'pause-continue': 'pauseContinue', 'pause-retry': 'pauseRetry',
    'pause-replay': 'pauseReplay', 'pause-back': 'pauseBack',
    'pause-overlay': 'pauseOverlay', 'pause-button': 'pauseButton',
    'menu-background': 'menuBg', 'menu-background-old': 'menuBgOld',
    'menu-button-background': 'menuBtnBg',
    'button-left': 'btnLeft', 'button-middle': 'btnMiddle', 'button-right': 'btnRight', 'welcome_text': 'welcomeText', 'star2': 'star2',
    'ranking-panel': 'rankingPanel', 'ranking-perfect': 'rankingPerfect',
    'ranking-graph': 'rankingGraph',
    /* 评级字母贴图（原版结算中间那张大字母） */
    'ranking-a': 'rankingA', 'ranking-b': 'rankingB', 'ranking-c': 'rankingC',
    'ranking-d': 'rankingD', 'ranking-s': 'rankingS', 'ranking-ss': 'rankingSS',
    'ranking-sh': 'rankingSH', 'ranking-xh': 'rankingXH', 'ranking-f': 'rankingF',
    /* inputoverlay：左下角按键提示框 */
    'inputoverlay-background': 'inputBg', 'inputoverlay-key': 'inputKey',
    'mania-stage-light': 'stageLight', 'lightingn': 'lightN', 'lightingl': 'lightL',
    'fruit-catcher-fail': 'catcherFail',
    'hit300': 'hit300', 'hit100': 'hit100', 'hit50': 'hit50', 'hit0': 'hit0',
    'default-0': 'combo0', 'default-1': 'combo1', 'default-2': 'combo2', 'default-3': 'combo3',
    'default-4': 'combo4', 'default-5': 'combo5', 'default-6': 'combo6', 'default-7': 'combo7',
    'default-8': 'combo8', 'default-9': 'combo9',
    'default-comma': 'comboComma', 'default-dot': 'comboDot',
    'default-percent': 'comboPercent', 'default-x': 'comboX',
    'score-0': 'score0', 'score-1': 'score1', 'score-2': 'score2', 'score-3': 'score3',
    'score-4': 'score4', 'score-5': 'score5', 'score-6': 'score6', 'score-7': 'score7',
    'score-8': 'score8', 'score-9': 'score9',
    'score-comma': 'scoreComma', 'score-dot': 'scoreDot',
    'score-percent': 'scorePercent', 'score-x': 'scoreX',
    'mania-stage-left': 'stageLeft', 'mania-stage-right': 'stageRight',
    'mania-stage-bottom': 'stageBottom', 'mania-stage-light': 'stageLight',
    'mania-stage-hint': 'stageHint',
    'hitlighting': 'hitlighting', 'lighting': 'lighting',
    'mania-note1': 'mania-note1',
    'mania-note2': 'mania-note2',
    'mania-note1h': 'mania-note1h',
    'mania-note2h': 'mania-note2h',
    'mania-hit300': 'mania-hit300', 'mania-hit300g': 'mania-hit300g',
    'mania-hit200': 'mania-hit200', 'mania-hit100': 'mania-hit100',
    'mania-hit50': 'mania-hit50', 'mania-hit0': 'mania-hit0',
    /* mania 键盘列：原版 4 列用 key1/key2 交替，8 列还有 keyS（特殊键），D 后缀是按下态 */
    'mania-key1': 'maniakey1', 'mania-key1d': 'maniakey1D',
    'mania-key2': 'maniakey2', 'mania-key2d': 'maniakey2D',
    'mania-keys': 'maniakeyS', 'mania-keysd': 'maniakeySD',
    'mania-note1l': 'mania-note1L', 'mania-note2l': 'mania-note2L', 'mania-notesl': 'mania-noteSL',
    'mania-notes': 'mania-noteS', 'mania-notesh': 'mania-noteSH',
    'menu-back': 'menuBack',
    'reversearrow': 'reverseArrow',
    'sliderstartcircle': 'sliderStart',
    'taikobigcircle': 'taikobigcircle', 'taikobigcircleoverlay': 'taikobigcircleoverlay',
    'taiko-barline': 'taikoBarline', 'taiko-drum-inner': 'taikoDrumInner',
    'taiko-drum-outer': 'taikoDrumOuter', 'taiko-glow': 'taikoGlow',
    'taiko-slider': 'taikoSlider', 'taiko-slider-fail': 'taikoSliderFail',
    'taiko-flower-group': 'taikoFlower',
    'pippidonidle': 'pippidonIdle', 'pippidonkiai': 'pippidonKiai',
    'pippidonclear': 'pippidonClear', 'pippidonfail': 'pippidonFail',
    'count1': 'count1', 'count2': 'count2', 'count3': 'count3', 'go': 'go', 'ready': 'ready',
    'ranking-accuracy': 'rankingAccuracy', 'ranking-title': 'rankingTitle',
    'ranking-maxcombo': 'rankingMaxcombo', 'ranking-back': 'rankingBack',
    'ranking-retry': 'rankingRetry', 'ranking-replay': 'rankingReplay',
    'fruit-plate': 'fruitPlate',
    'maniakey1': 'maniakey1',
    'mania-stage-light0': 'stageLight0', 'mania-stage-light1': 'stageLight1',
    'mania-stage-light2': 'stageLight2', 'mania-stage-light3': 'stageLight3',
    'mania-stage-light4': 'stageLight4', 'mania-stage-light5': 'stageLight5',
    'mania-stage-light6': 'stageLight6', 'mania-stage-light7': 'stageLight7',
    'mania-stage-light8': 'stageLight8', 'mania-stage-light9': 'stageLight9',
    'maniakey2': 'maniakey2',
    'taikohitcircle': 'taikohitcircle',
    'taikohitcircleoverlay': 'taikohitcircleoverlay',
    'taiko-bar-left': 'taikoBarLeft', 'taiko-bar-right': 'taikoBarRight',
    'taiko-roll-middle': 'taikoRollMid', 'taiko-roll-end': 'taikoRollEnd',
    'fruit-apple': 'fruit-apple', 'fruit-orange': 'fruit-orange',
    'fruit-grapes': 'fruit-grapes', 'fruit-pear': 'fruit-pear',
    'fruit-drop': 'fruit-drop', 'fruit-banana': 'fruit-banana',
    'fruit-catcher-idle': 'catcher', 'fruit-catcher-kiai': 'catcherKiai',
    'fruit-ryuuta': 'fruit-apple', 'sliderslide': '', 'sliderwhistle': '',
    'spinner-background': 'spinnerBg', 'spinner-circle': 'spinnerCircle',
    'spinner-metre': 'spinnerMetre', 'spinner-approachcircle': 'spinnerApproach',
    'spinner-warning': 'spinnerWarn', 'spinner-osu': 'spinnerOsu',
    'spinner-glow': 'spinnerGlow', 'spinner-clear': 'spinnerClear',
    'spinner-top': 'spinnerTop', 'spinner-bottom': 'spinnerBottom', 'spinner-middle': 'spinnerMiddle',
    'spinner-spin': 'spinnerSpin'
  };

  var pack = OSU.skinpack = {
    snd: {},
    name: '',
    combo: null,
    imgs: {},
    ready: false
  };

  /* 1×1 的贴图在 osu 里是"隐藏这个元素"的占位符（followpoint / sliderendcircle 常这么干），
     对外一律当不存在；imgs 里仍留着，方便判断"皮肤主动关掉了它" */
  function blankIm(im) { return !im || im.width <= 1 || im.height <= 1; }
  pack.declared = function (k) { return !!pack.imgs[k]; };
  pack.has = function (k) { return !blankIm(pack.imgs[k]); };
  /* 皮肤图的 objectURL（给 DOM/CSS 用，比如 HP 条、分数数字），按 img 缓存一份 */
  pack.url = function (k) {
    var im = pack.imgs[k];
    if (!im) return '';
    if (!im._url) {
      try {
        var cv = document.createElement('canvas');
        cv.width = im.width; cv.height = im.height;
        cv.getContext('2d').drawImage(im, 0, 0);
        im._url = cv.toDataURL('image/png');
      } catch (e) { im._url = ''; }
    }
    return im._url;
  };
  pack.img = function (k) { var im = pack.imgs[k]; return blankIm(im) ? null : im; };
  /* 动画帧：pippidonidle0..5 这类按帧号取，缺帧回退主图 */
  pack.frame = function (k, i) { var im = pack.imgs[k + '#' + i]; return blankIm(im) ? pack.img(k) : im; };
  pack.frameCount = function (k) {
    var n = 0;
    while (pack.imgs[k + '#' + n]) n++;
    return n || (pack.img(k) ? 1 : 0);
  };
  /* 原版 hitcircle 是灰白图，靠 combo 色染上去；这里用离屏 source-in 染色并缓存 */
  var tintCache = {};
  pack.tinted = function (k, color, w, h) {
    var im = pack.imgs[k];
    if (!im) return null;
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
    var key = k + '|' + color + '|' + w + 'x' + h;
    if (tintCache[key]) return tintCache[key];
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c2 = cv.getContext('2d');
    c2.drawImage(im, 0, 0, w, h);
    c2.globalCompositeOperation = 'source-in';
    c2.fillStyle = color;
    c2.fillRect(0, 0, w, h);
    tintCache[key] = cv;
    return cv;
  };
  pack.clearTint = function () { tintCache = {}; };

  pack.draw = function (ctx, k, x, y, w, h, alpha) {
    var im = pack.imgs[k];
    if (!im) return false;
    var a0 = ctx.globalAlpha;
    if (alpha != null) ctx.globalAlpha = a0 * alpha;
    ctx.drawImage(im, x, y, w, h);
    ctx.globalAlpha = a0;
    return true;
  };

  /* zip 里的音效文件名（去扩展名小写）→ 本站 key。只收常用的几类，避免把整包 bgm 塞进库 */
  /* 音效名 → key。三套采样（normal/soft/drum）分开存，播放时按 timing point 选；
     不在表里的 <set>-<hitxxx> 交给 soundKey() 的正则收（finish/whistle 就那么来的） */
  var AUDIO_MAP = {
    'hitnormal': 'snd:hitnormal', 'hitclap': 'snd:hitclap',
    'hitfinish': 'snd:hitfinish', 'hitwhistle': 'snd:hitwhistle',
    'normal-hitnormal': 'snd:normal:hitnormal', 'soft-hitnormal': 'snd:soft:hitnormal',
    'normal-hitclap': 'snd:normal:hitclap', 'soft-hitclap': 'snd:soft:hitclap',
    'drum-hitnormal': 'snd:drumHit', 'normal-hitnormal-drum': 'snd:drumHit',
    'taiko-normal-hitnormal': 'snd:drumHit', 'taiko-normal-hitclap': 'snd:taikoClap',
    'combobreak': 'snd:combobreak', 'spinnertick': 'snd:spinnertick',
    'spinnerbonus': 'snd:spinnerbonus',
    'sliderslide': 'snd:sliderslide', 'sliderwhistle': 'snd:sliderwhistle'
  };
  function soundKey(nm) {
    var k = AUDIO_MAP[nm];
    if (k) return k;
    var m = /^(normal|soft|drum)-(hitnormal|hitclap|hitfinish|hitwhistle)$/.exec(nm);
    return m ? 'snd:' + m[1] + ':' + m[2] : '';
  }

  /* ---------- IndexedDB ---------- */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!('indexedDB' in window)) { rej(new Error('no idb')); return; }
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'key' });
      };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error || new Error('idb fail')); };
      req.onblocked = function () { rej(new Error('idb blocked')); };
    });
    return dbP;
  }

  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out = null;
        out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error || new Error('tx fail')); };
        t.onabort = function () { rej(t.error || new Error('tx abort')); };
      });
    });
  }

  function bytesToImg(blob) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode fail')); };
      im.src = url;
    });
  }

  /* ---------- 读取 / 恢复 ---------- */
  pack.restore = function () {
    return db().then(function (d) {
      return new Promise(function (res) {
        var t = d.transaction(STORE, 'readonly'), st = t.objectStore(STORE), rows = [];
        var rq = st.openCursor();
        rq.onsuccess = function () {
          var c = rq.result;
          if (c) { rows.push(c.value); c.continue(); return; }
          t.oncomplete = function () {
            var jobs = [];
            pack.imgs = {}; pack.name = ''; pack.combo = null; pack.snd = {};
            rows.forEach(function (r) {
              if (r.key === '__meta') {
                pack.name = r.name || ''; pack.combo = r.combo || null;
                if (r.ini) { try { pack.applyIni(JSON.parse(r.ini)); } catch (e) {} }
                return;
              }
              if (!r.blob) return;
              if (String(r.key).indexOf('snd:') === 0) {
                if (OSU.audio && OSU.audio.decode) {
                  jobs.push(OSU.audio.decode(r.blob).then(function (buf) { pack.snd[r.key] = buf; }).catch(function () {}));
                }
                return;
              }
              jobs.push(bytesToImg(r.blob).then(function (im) {
                im._key = r.key; pack.imgs[r.key] = im;
              }).catch(function () {}));
            });
            Promise.all(jobs).then(function () {
              pack.ready = Object.keys(pack.imgs).length > 0;
              if (OSU.settings && pack.combo && OSU.setOskSkin) OSU.setOskSkin(pack.name, pack.combo);
              res(pack);
            });
          };
        };
        rq.onerror = function () { res(pack); };
      });
    }).catch(function () { return pack; });
  };

  /* ---------- 解析 .osk ---------- */
  function baseName(p) {
    var b = String(p).split('/').pop().split('\\').pop();
    var hd = /@2x/i.test(b);
    var n = b.replace(/\.[^.]+$/, '').replace(/@2x/i, '').trim().toLowerCase();
    var k = MAP[n];
    if (!k) {
      /* 已知键带 -数字 后缀 = 该元素的动画帧（scorebar-colour-0、hitcircleoverlay-0/1/2、
         lighting-0..13 这类），归到同一个键上，取第 0 帧当主图 */
      var mf = /^(.+)-([0-9]+)$/.exec(n);
      if (mf && MAP[mf[1]]) return { key: MAP[mf[1]], hd: hd, raw: b, frame: +mf[2] };
      /* pippidon 的帧名没有连字符：pippidonidle0..5 / kiai0..3 / clear0..6 / fail0..1 */
      var mp = /^(pippidon(idle|kiai|clear|fail))([0-9]+)$/.exec(n);
      if (mp) return { key: MAP[mp[1]], hd: hd, raw: b, frame: +mp[3] };
      /* 任意 <前缀>-<数字>.png 都当一套数字图（HitCirclePrefix / 自定义字体都靠这个） */
      var m = /^([a-z0-9_]+)-([0-9])$/.exec(n);
      if (m) k = 'num:' + m[1] + ':' + m[2];
    }
    return { key: k || '', hd: hd, raw: b };
  }

  function realZipName(z) {
    /* 有些皮肤把文件放在子目录里，挑名字最短的那份（根目录优先） */
    var keys = Object.keys(z.files);
    var best = {};
    keys.forEach(function (k) {
      var f = z.files[k];
      if (!f || f.dir) return;
      var b = baseName(k);
      if (!b.key) return;
      var cur = best[b.key];
      /* 没编号的原图优先，其次第 0 帧，再按帧号（动画帧只是没有原图时的替代） */
      var score = (b.hd ? 10 : 0) - (k.split('/').length - 1) * 3 - (b.frame != null ? b.frame + 1 : 0);
      if (!cur || score > cur.score) best[b.key] = { path: k, score: score, hd: b.hd, frames: cur && cur.frames };
      if (b.frame != null) {
        var fm = best[b.key].frames || (best[b.key].frames = {});
        if (!fm[b.frame] || score > fm[b.frame].score) fm[b.frame] = { path: k, score: score };
      }
    });
    return best;
  }

  function hex3(rgb) {
    var r = rgb.map(function (x) { return Math.max(0, Math.min(255, parseInt(x, 10) || 0)); });
    return '#' + r.slice(0, 3).map(function (x) { var v = x.toString(16); return v.length < 2 ? '0' + v : v; }).join('');
  }

  /* 完整解析 skin.ini：保留重复的 [Mania] 段（一份 ini 里每种键数一段），
     把 colours / fonts / general / mania 都摊成对象，UI 和渲染层直接读 */
  function parseIni(text) {
    var secs = [], cur = null;
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      ln = ln.replace(/\uFEFF/g, '').trim();
      if (!ln || ln.slice(0, 2) === '//' || ln[0] === ';') return;
      var m = /^\[(.+)\]$/.exec(ln);
      if (m) { cur = { name: m[1].trim().toLowerCase(), vals: {} }; secs.push(cur); return; }
      var i = ln.indexOf(':');
      if (i < 0 || !cur) return;
      cur.vals[ln.slice(0, i).trim().toLowerCase()] = ln.slice(i + 1).trim();
    });
    function first(name, key) {
      for (var i = 0; i < secs.length; i++) {
        if (secs[i].name === name && secs[i].vals[key.toLowerCase()] != null) return secs[i].vals[key.toLowerCase()];
      }
      return null;
    }
    function rgbOf(name, key) {
      var v = first(name, key);
      if (!v) return null;
      var parts = v.split(',').map(function (x) { return x.trim(); });
      if (parts.length < 3) return null;
      return hex3(parts);
    }
    var combo = [];
    for (var ci = 1; ci <= 8; ci++) {
      var c = rgbOf('colours', 'combo' + ci);
      if (c) combo.push(c);
    }
    var mania = [];
    secs.forEach(function (sec) {
      if (sec.name !== 'mania') return;
      var keys = parseInt(sec.vals.keys, 10);
      if (!keys) return;
      mania.push({
        keys: keys,
        columnWidth: (sec.vals.columnwidth || '').split(/[,\s]+/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x); }),
        columnStart: parseFloat(sec.vals.columnstart),
        columnSpacing: (sec.vals.columnspacing || '').split(/[,\s]+/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x); }),
        columnLineWidth: (sec.vals.columnlinewidth || sec.vals.columnline || '').split(/[,\s]+/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x); }),
        upsideDown: sec.vals.upsidedown === '1',
        specialStyle: sec.vals.specialstyle === '1'
      });
    });
    var fonts = {
      scorePrefix: (first('fonts', 'scoreprefix') || '').trim(),
      scoreOverlap: parseFloat(first('fonts', 'scoreoverlap')) || 0,
      comboPrefix: (first('fonts', 'comboprefix') || '').trim(),
      hitCirclePrefix: (first('fonts', 'hitcircleprefix') || '').trim(),
      hitCircleOverlap: parseFloat(first('fonts', 'hitcircleoverlap')) || 0
    };
    return {
      sections: secs,
      combo: combo,
      cursorSize: parseFloat(first('general', 'cursorsize')) || null,
      cursorExpand: first('general', 'cursorexpand') === '1',
      overlayAboveNumber: first('general', 'hitcircleoverlayabovenumber') !== '0',
      /* 缺省就是 1（居中对齐）；只有明确写 0 才是老式左上角锚点 */
      cursorCentre: first('general', 'cursorcentre') !== '0',
      name: first('general', 'name') || '',
      colors: {
        sliderBorder: rgbOf('colours', 'sliderborder'),
        sliderTrack: rgbOf('colours', 'slidertrackoverride'),
        spinnerApproach: rgbOf('colours', 'spinnerapproachcircle'),
        hyperDash: rgbOf('colours', 'hyperdash') || rgbOf('catchingthebeat', 'hyperdash'),
        combo: combo
      },
      fonts: fonts,
      mania: mania
    };
  }

  /* 把 ini 结果挂到 pack 上（渲染层读 pack.colors / pack.fonts / pack.maniaFor） */
  pack.applyIni = function (ini) {
    if (!ini) return;
    pack.colors = ini.colors || {};
    pack.fonts = ini.fonts || {};
    pack.cursorSize = ini.cursorSize || null;
    pack.cursorExpand = !!ini.cursorExpand;
    pack.overlayAboveNumber = ini.overlayAboveNumber !== false;
    pack.cursorCentre = !!ini.cursorCentre;
    pack.maniaSections = ini.mania || [];
    if (ini.combo && ini.combo.length) pack.combo = ini.combo;
  };

  pack.maniaFor = function (keys) {
    var list = pack.maniaSections || [];
    for (var i = 0; i < list.length; i++) if (list[i].keys === keys) return list[i];
    return null;
  };

  /* 皮肤指定的数字字体前缀 → 我们内部的 key 前缀（default-N 收到 comboN，score-N 收到 scoreN） */
  /* 某个前缀的数字图是否存在（skin.ini [Fonts] HitCirclePrefix 之类） */
  pack.numFor = function (prefix, d) {
    if (!prefix) return null;
    return pack.img('num:' + String(prefix).toLowerCase().replace(/\\/g, '/').split('/').pop() + ':' + d);
  };
  pack.hasNumSet = function (prefix) {
    return !!(prefix && pack.img('num:' + prefix + ':0') && pack.img('num:' + prefix + ':1'));
  };
  /* 皮肤 [Colours] Combo1-4…：谱面自己没写 combo 色时才用 */
  pack.comboColor = function (i) {
    var arr = (pack.colors && pack.colors.combo) || [];
    if (!arr.length) return null;
    return arr[((i % arr.length) + arr.length) % arr.length];
  };

  pack.digitBase = function (kind) {
    var f = pack.fonts || {};
    var pref = String((kind === 'score' ? f.scorePrefix : f.comboPrefix) || '').toLowerCase().replace(/\\/g, '/').trim();
    pref = pref.split('/').pop().replace(/[^a-z]/g, '');
    if (kind === 'score') {
      if (pref === 'score' && pack.img('score0')) return 'score';
      if (pref === 'default' && pack.img('combo0')) return 'combo';
    } else {
      if (pref === 'default' && pack.img('combo0')) return 'combo';
      if (pref === 'score' && pack.img('score0')) return 'score';
    }
    if (kind === 'combo') return pack.img('combo0') ? 'combo' : (pack.img('score0') ? 'score' : '');
    return pack.img('score0') ? 'score' : (pack.img('combo0') ? 'combo' : '');
  };

  /* 皮肤图的 objectURL（给 DOM/CSS 用，比如 HP 条、分数数字），按 img 缓存一份 */
  pack.url = function (k) {
    var im = pack.imgs[k];
    if (!im) return '';
    if (!im._url) {
      try {
        var cv = document.createElement('canvas');
        cv.width = im.width; cv.height = im.height;
        cv.getContext('2d').drawImage(im, 0, 0);
        im._url = cv.toDataURL('image/png');
      } catch (e) { im._url = ''; }
    }
    return im._url;
  };
  pack.img = function (k) { var im = pack.imgs[k]; return blankIm(im) ? null : im; };
  /* 动画帧：pippidonidle0..5 这类按帧号取，缺帧回退主图 */
  pack.frame = function (k, i) { var im = pack.imgs[k + '#' + i]; return blankIm(im) ? pack.img(k) : im; };
  pack.frameCount = function (k) {
    var n = 0;
    while (pack.imgs[k + '#' + n]) n++;
    return n || (pack.img(k) ? 1 : 0);
  };
  /* 原版 hitcircle 是灰白图，靠 combo 色染上去；这里用离屏 source-in 染色并缓存 */
  var tintCache = {};
  pack.tinted = function (k, color, w, h) {
    var im = pack.imgs[k];
    if (!im) return null;
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
    var key = k + '|' + color + '|' + w + 'x' + h;
    if (tintCache[key]) return tintCache[key];
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c2 = cv.getContext('2d');
    c2.drawImage(im, 0, 0, w, h);
    c2.globalCompositeOperation = 'source-in';
    c2.fillStyle = color;
    c2.fillRect(0, 0, w, h);
    tintCache[key] = cv;
    return cv;
  };
  pack.clearTint = function () { tintCache = {}; };

  pack.draw = function (ctx, k, x, y, w, h, alpha) {
    var im = pack.imgs[k];
    if (!im) return false;
    var a0 = ctx.globalAlpha;
    if (alpha != null) ctx.globalAlpha = a0 * alpha;
    ctx.drawImage(im, x, y, w, h);
    ctx.globalAlpha = a0;
    return true;
  };

  /* zip 里的音效文件名（去扩展名小写）→ 本站 key。只收常用的几类，避免把整包 bgm 塞进库 */
  /* 音效名 → key。三套采样（normal/soft/drum）分开存，播放时按 timing point 选；
     不在表里的 <set>-<hitxxx> 交给 soundKey() 的正则收（finish/whistle 就那么来的） */
  var AUDIO_MAP = {
    'hitnormal': 'snd:hitnormal', 'hitclap': 'snd:hitclap',
    'hitfinish': 'snd:hitfinish', 'hitwhistle': 'snd:hitwhistle',
    'normal-hitnormal': 'snd:normal:hitnormal', 'soft-hitnormal': 'snd:soft:hitnormal',
    'normal-hitclap': 'snd:normal:hitclap', 'soft-hitclap': 'snd:soft:hitclap',
    'drum-hitnormal': 'snd:drumHit', 'normal-hitnormal-drum': 'snd:drumHit',
    'taiko-normal-hitnormal': 'snd:drumHit', 'taiko-normal-hitclap': 'snd:taikoClap',
    'combobreak': 'snd:combobreak', 'spinnertick': 'snd:spinnertick',
    'spinnerbonus': 'snd:spinnerbonus',
    'sliderslide': 'snd:sliderslide', 'sliderwhistle': 'snd:sliderwhistle'
  };
  function soundKey(nm) {
    var k = AUDIO_MAP[nm];
    if (k) return k;
    var m = /^(normal|soft|drum)-(hitnormal|hitclap|hitfinish|hitwhistle)$/.exec(nm);
    return m ? 'snd:' + m[1] + ':' + m[2] : '';
  }

  /* ---------- IndexedDB ---------- */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!('indexedDB' in window)) { rej(new Error('no idb')); return; }
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'key' });
      };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error || new Error('idb fail')); };
      req.onblocked = function () { rej(new Error('idb blocked')); };
    });
    return dbP;
  }

  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out = null;
        out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error || new Error('tx fail')); };
        t.onabort = function () { rej(t.error || new Error('tx abort')); };
      });
    });
  }

  function bytesToImg(blob) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode fail')); };
      im.src = url;
    });
  }

  /* ---------- 读取 / 恢复 ---------- */
  pack.restore = function () {
    return db().then(function (d) {
      return new Promise(function (res) {
        var t = d.transaction(STORE, 'readonly'), st = t.objectStore(STORE), rows = [];
        var rq = st.openCursor();
        rq.onsuccess = function () {
          var c = rq.result;
          if (c) { rows.push(c.value); c.continue(); return; }
          t.oncomplete = function () {
            var jobs = [];
            pack.imgs = {}; pack.name = ''; pack.combo = null; pack.snd = {};
            rows.forEach(function (r) {
              if (r.key === '__meta') {
                pack.name = r.name || ''; pack.combo = r.combo || null; return;
              }
              if (!r.blob) return;
              if (String(r.key).indexOf('snd:') === 0) {
                if (OSU.audio && OSU.audio.decode) {
                  jobs.push(OSU.audio.decode(r.blob).then(function (buf) { pack.snd[r.key] = buf; }).catch(function () {}));
                }
                return;
              }
              jobs.push(bytesToImg(r.blob).then(function (im) {
                im._key = r.key; pack.imgs[r.key] = im;
              }).catch(function () {}));
            });
            Promise.all(jobs).then(function () {
              pack.ready = Object.keys(pack.imgs).length > 0;
              if (OSU.settings && pack.combo && OSU.setOskSkin) OSU.setOskSkin(pack.name, pack.combo);
              res(pack);
            });
          };
        };
        rq.onerror = function () { res(pack); };
      });
    }).catch(function () { return pack; });
  };

  /* ---------- 解析 .osk ---------- */
  function baseName(p) {
    var b = String(p).split('/').pop().split('\\').pop();
    var hd = /@2x/i.test(b);
    var n = b.replace(/\.[^.]+$/, '').replace(/@2x/i, '').trim().toLowerCase();
    var k = MAP[n];
    if (!k) {
      /* 已知键带 -数字 后缀 = 该元素的动画帧（scorebar-colour-0、hitcircleoverlay-0/1/2、
         lighting-0..13 这类），归到同一个键上，取第 0 帧当主图 */
      var mf = /^(.+)-([0-9]+)$/.exec(n);
      if (mf && MAP[mf[1]]) return { key: MAP[mf[1]], hd: hd, raw: b, frame: +mf[2] };
      /* pippidon 的帧名没有连字符：pippidonidle0..5 / kiai0..3 / clear0..6 / fail0..1 */
      var mp = /^(pippidon(idle|kiai|clear|fail))([0-9]+)$/.exec(n);
      if (mp) return { key: MAP[mp[1]], hd: hd, raw: b, frame: +mp[3] };
      /* 任意 <前缀>-<数字>.png 都当一套数字图（HitCirclePrefix / 自定义字体都靠这个） */
      var m = /^([a-z0-9_]+)-([0-9])$/.exec(n);
      if (m) k = 'num:' + m[1] + ':' + m[2];
    }
    return { key: k || '', hd: hd, raw: b };
  }

  function realZipName(z) {
    /* 有些皮肤把文件放在子目录里，挑名字最短的那份（根目录优先） */
    var keys = Object.keys(z.files);
    var best = {};
    keys.forEach(function (k) {
      var f = z.files[k];
      if (!f || f.dir) return;
      var b = baseName(k);
      if (!b.key) return;
      var cur = best[b.key];
      /* 没编号的原图优先，其次第 0 帧，再按帧号（动画帧只是没有原图时的替代） */
      var score = (b.hd ? 10 : 0) - (k.split('/').length - 1) * 3 - (b.frame != null ? b.frame + 1 : 0);
      if (!cur || score > cur.score) best[b.key] = { path: k, score: score, hd: b.hd, frames: cur && cur.frames };
      if (b.frame != null) {
        var fm = best[b.key].frames || (best[b.key].frames = {});
        if (!fm[b.frame] || score > fm[b.frame].score) fm[b.frame] = { path: k, score: score };
      }
    });
    return best;
  }

  pack.unzip = function () {
    return window.JSZip;
  };

  /* 皮肤里的 UI 组件（暂停按钮、结果页面板）落到 DOM 上，仅在有对应贴图时改，保证没皮肤时完全不动 */
  pack.applyUi = function () {
    var P = pack;
    function bg(id, key, hideText) {
      var el = document.getElementById(id);
      if (!el) return;
      var im = P.img(key);
      if (!im) return;
      el.style.backgroundImage = 'url(' + P.url(key) + ')';
      el.style.backgroundSize = hideText ? '100% 100%' : 'contain';
      el.style.backgroundRepeat = 'no-repeat';
      el.style.backgroundPosition = 'center';
      if (hideText) {
        el.style.color = 'transparent';
        el.style.border = '0';
        el.style.boxShadow = 'none';
        el.style.borderRadius = '0';
        el.style.background = el.style.background;  /* 保留图片，清掉底色 */
        el.style.backgroundColor = 'transparent';
      }
    }
    /* 暂停按钮贴图先不铺：这类贴图常是"深色底 + 白字"，铺到深色卡片上等于按钮消失（本轮踩过），
       只保留 pause-overlay 做整屏底图 */
    bg('osu-btn-pause', 'pauseButton');
    /* 主菜单：menu-background 当底图（压暗保证文字可读），welcome_text 顶在标题上方 */
    var menu = document.getElementById('osu-menu');
    if (menu) {
      if (P.img('menuBg')) {
        menu.style.backgroundImage =
          'linear-gradient(rgba(8,5,14,.72), rgba(8,5,14,.86)), url(' + P.url('menuBg') + ')';
        menu.style.backgroundSize = 'cover, cover';
        menu.style.backgroundPosition = 'center, center';
        menu.style.backgroundRepeat = 'no-repeat, no-repeat';
      } else {
        menu.style.backgroundImage = '';
      }
      /* 三片式按钮（button-left/middle/right）：原版就是左右端帽 + 中间横向平铺 */
      var bl = P.img('btnLeft'), bm = P.img('btnMiddle'), br = P.img('btnRight');
      if (bl && bm && br) {
        var hRef = 34;
        var side = Math.round(hRef * (bl.width / Math.max(1, bl.height)));
        menu.style.setProperty('--btn9-side', Math.max(8, Math.min(60, side)) + 'px');
        menu.style.setProperty('--skin-btn9-left', 'url(' + P.url('btnLeft') + ')');
        menu.style.setProperty('--skin-btn9-mid', 'url(' + P.url('btnMiddle') + ')');
        menu.style.setProperty('--skin-btn9-right', 'url(' + P.url('btnRight') + ')');
        menu.classList.add('has-skin-btn9');
      } else {
        menu.classList.remove('has-skin-btn9');
        menu.style.removeProperty('--skin-btn9-left');
        menu.style.removeProperty('--skin-btn9-mid');
        menu.style.removeProperty('--skin-btn9-right');
      }
      var btnBg = P.img('menuBtnBg');
      if (btnBg) {
        menu.style.setProperty('--skin-btnbg', 'url(' + P.url('menuBtnBg') + ')');
        menu.classList.add('has-skin-btnbg');
      } else {
        menu.classList.remove('has-skin-btnbg');
        menu.style.removeProperty('--skin-btnbg');
      }
      var hero = menu.querySelector('.osu-menu-hero');
      if (hero) {
        var wel = hero.querySelector('.skin-welcome');
        if (P.img('welcomeText')) {
          if (!wel) {
            wel = document.createElement('img');
            wel.className = 'skin-welcome';
            wel.alt = 'welcome';
            hero.appendChild(wel);
          }
          wel.src = P.url('welcomeText');
        } else if (wel && wel.parentNode) wel.parentNode.removeChild(wel);
      }
    }
    /* 暂停三键：原版是整块贴图（pause-continue / pause-retry / pause-back），
       哪张有就只替换哪一颗，缺的仍用站点圆形图标兜底 */
    var pz = document.getElementById('osu-pause');
    if (pz) {
      var pbtn = { resume: 'pauseContinue', retry: 'pauseRetry', quit: 'pauseBack' };
      /* 三颗要么全换、要么全不换：只换一颗会出现"一个圆图标 + 一个裸字图"的错位（unko 就只带 retry） */
      var allP = Object.keys(pbtn).every(function (n) { return !!P.img(pbtn[n]); });
      Object.keys(pbtn).forEach(function (n) {
        var k = pbtn[n], use = allP && !!P.img(k);
        pz.classList.toggle('skin-p-' + n, use);
        if (use) pz.style.setProperty('--skin-pbtn-' + n, 'url(' + P.url(k) + ')');
        else pz.style.removeProperty('--skin-pbtn-' + n);
      });
    }
    pack.layoutInput();
    var ov = P.img('pauseOverlay');
    var pz = document.getElementById('osu-pause');
    if (pz) {
      if (ov) {
        pz.style.backgroundImage = 'url(' + P.url('pauseOverlay') + ')';
        pz.style.backgroundSize = 'cover';
        pz.style.backgroundPosition = 'center';
        pz.style.backgroundRepeat = 'no-repeat';
      } else {
        pz.style.backgroundImage = '';
      }
    }
  };

  /* 结果页：ranking-panel 只做很淡的底纹（直接铺图会变成一块黑板），全 300 盖 ranking-perfect 印章 */
  /* 结算评级字母：皮肤有 ranking-S / ranking-A… 就贴图，没有就留文字 */
  pack.applyRank = function (rank) {
    var el = document.getElementById('osu-result-rank');
    if (!el) return;
    var map = {
      'SS': 'rankingSS', 'XH': 'rankingXH', 'S': 'rankingS', 'SH': 'rankingSH',
      'A': 'rankingA', 'B': 'rankingB', 'C': 'rankingC', 'D': 'rankingD', 'F': 'rankingF'
    };
    var k = map[String(rank || '').toUpperCase()] || '';
    if (k && pack.img(k)) {
      el.classList.add('has-skin-rank');
      el.style.backgroundImage = 'url(' + pack.url(k) + ')';
    } else {
      el.classList.remove('has-skin-rank');
      el.style.backgroundImage = '';
    }
  };

  /* 左下角按键提示：皮肤有 inputoverlay-key 才出现（原版也是皮肤件） */
  var inputCells = null, inputSig = '';
  function keyLabel(code) {
    if (!code) return '';
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code === 'ArrowLeft') return '\u2190';
    if (code === 'ArrowRight') return '\u2192';
    if (code === 'Space') return 'SP';
    return code;
  }
  pack.layoutInput = function () {
    var play = document.getElementById('osu-play');
    if (!play) return;
    var el = document.getElementById('osu-inputov');
    if (!el) { el = document.createElement('div'); el.id = 'osu-inputov'; play.appendChild(el); }
    var hasKey = !!pack.img('inputKey');
    el.classList.toggle('is-on', hasKey);
    if (!hasKey) { inputCells = null; return; }
    var bg = pack.img('inputBg');
    el.style.backgroundImage = bg ? 'url(' + pack.url('inputBg') + ')' : 'none';
    var S = OSU.S || {};
    var keys = S.keys || [], mode = S.mode || 'std';
    var spec;
    if (mode === 'mania') spec = keys.map(function (c, i) { return [keyLabel(c), i]; });
    else if (mode === 'taiko') spec = [['Z', 0], ['X', 1], ['C', 2], ['V', 3]];
    else if (mode === 'catch') spec = [['\u2190', 0], ['\u2192', 1]];
    else spec = [['Z', 0], ['X', 0]];
    var sig = mode + ':' + spec.map(function (x) { return x[0]; }).join(',');
    el.style.setProperty('--skin-inkey', 'url(' + pack.url('inputKey') + ')');
    el.style.setProperty('--inkeys', spec.length);
    if (sig !== inputSig) {
      inputSig = sig;
      el.innerHTML = '';
      inputCells = [];
      spec.forEach(function (sp) {
        var d = document.createElement('i');
        d.className = 'osu-inkey';
        d.textContent = sp[0];
        el.appendChild(d);
        inputCells.push({ el: d, lane: sp[1] });
      });
    }
  };
  pack.updateInput = function (held) {
    if (!inputCells || !inputCells.length) return;
    /* 躲开底部触屏键条：#osu-pads 的高度随模式/屏宽变，进来再量一次 */
    var ovl = document.getElementById('osu-inputov'), pads = document.getElementById('osu-pads');
    var ph = pads ? pads.offsetHeight : 0;
    if (ovl && ph && ovl._pb !== ph) { ovl._pb = ph; ovl.style.bottom = (ph + 10) + 'px'; }
    var list = held || [];
    for (var i = 0; i < inputCells.length; i++) {
      var c = inputCells[i], down = !!list[c.lane];
      if (c.el._down !== down) { c.el._down = down; c.el.classList.toggle('is-down', down); }
    }
  };

  pack.applyResult = function (perfect) {
    var P = pack;
    var box = document.getElementById('osu-result');
    if (!box) return;
    var panel = P.img('rankingPanel');
    if (panel) {
      box.style.setProperty('--skin-panel', 'url(' + P.url('rankingPanel') + ')');
      box.classList.add('has-skin-panel');
    } else {
      box.classList.remove('has-skin-panel');
      box.style.removeProperty('--skin-panel');
    }
    var title = P.img('rankingTitle');
    if (title) box.style.setProperty('--skin-title', 'url(' + P.url('rankingTitle') + ')');
    else box.style.removeProperty('--skin-title');
    var titleEl = box.querySelector('.osu-result-title');
    if (titleEl) titleEl.classList[title ? 'add' : 'remove']('has-skin-title');
    var accLb = P.img('rankingAccuracy'), comboLb = P.img('rankingMaxcombo');
    box.classList[accLb ? 'add' : 'remove']('has-skin-acc');
    box.classList[comboLb ? 'add' : 'remove']('has-skin-combo');
    if (accLb) box.style.setProperty('--skin-acclbl', 'url(' + P.url('rankingAccuracy') + ')');
    if (comboLb) box.style.setProperty('--skin-combolbl', 'url(' + P.url('rankingMaxcombo') + ')');
    /* 结算按钮：原版三颗 RETRY / REPLAY / BACK，皮肤给了贴图就用贴图（文字藏起来） */
    var btnMap = [['rankingRetry', 'osu-btn-retry'], ['rankingReplay', 'osu-btn-replay'], ['rankingBack', 'osu-btn-tomenu']];
    for (var bi = 0; bi < btnMap.length; bi++) {
      var bel = document.getElementById(btnMap[bi][1]);
      if (!bel) continue;
      var bim = P.img(btnMap[bi][0]);
      if (bim && bim.width && bim.height) {
        var bh = 46, bw = Math.max(96, Math.min(240, Math.round(bim.width * bh / bim.height)));
        bel.classList.add('has-skin-btn');
        bel.style.setProperty('--btn-img', 'url(' + P.url(btnMap[bi][0]) + ')');
        bel.style.setProperty('--btn-w', bw + 'px');
      } else {
        bel.classList.remove('has-skin-btn');
        bel.style.removeProperty('--btn-img');
        bel.style.removeProperty('--btn-w');
      }
    }
    var graph = P.img('rankingGraph');
    box.style.setProperty('--skin-graph', graph ? 'url(' + P.url('rankingGraph') + ')' : 'none');
    var star = P.img('star2');
    box.style.setProperty('--skin-star', star ? 'url(' + P.url('star2') + ')' : 'none');
    var head = box.querySelector('.osu-result-head');
    var old = head && head.querySelector('.skin-perfect');
    if (perfect && P.img('rankingPerfect')) {
      if (!old && head) {
        var im = document.createElement('img');
        im.className = 'skin-perfect';
        im.src = P.url('rankingPerfect');
        im.alt = 'PERFECT';
        head.appendChild(im);
      }
    } else if (old && old.parentNode) old.parentNode.removeChild(old);
  };

  pack.load = function (file, onProgress) {
    var Zip = pack.unzip();
    if (!Zip) {
      if (window.OsuLoadZip) return window.OsuLoadZip().then(function () { return pack.load(file, onProgress); });
      return Promise.reject(new Error('no jszip'));
    }
    return file.arrayBuffer().then(function (buf) {
      return Zip.loadAsync(buf);
    }).then(function (z) {
      var picks = realZipName(z);
      var iniEntry = null;
      Object.keys(z.files).forEach(function (k) {
        if (!iniEntry && /(^|\/)skin\.ini$/i.test(k)) iniEntry = z.files[k];
      });
      var meta = { combo: [], cursorSize: null, name: '', ini: null };
      var iniP = iniEntry ? iniEntry.async('string').then(function (txt) {
        var r = parseIni(txt);
        meta.ini = r;
        meta.combo = r.colors.combo;
        meta.cursorSize = r.cursorSize;
        if (r.name) meta.name = r.name;
        return txt;
      }).catch(function (e) { if (window.console) console.warn('[osu] skin.ini parse failed', e); }) : Promise.resolve();

      return iniP.then(function () {
        var keys = Object.keys(picks);
        var total = keys.length, done = 0;
        var rows = [];
        /* 音效：按 AUDIO_MAP 归一，目录层数少的优先（同 key 只留一份） */
        var sndPicks = {};
        Object.keys(z.files).forEach(function (k) {
          var f = z.files[k]; if (!f || f.dir) return;
          var b = String(k).split('/').pop().toLowerCase();
          if (!/\.(wav|ogg|mp3)$/.test(b)) return;
          var nm = b.replace(/\.[^.]+$/, '');
          var sk = soundKey(nm);
          if (!sk) return;
          var lay = k.split('/').length - 1;
          if (!sndPicks[sk] || lay < sndPicks[sk].layers) sndPicks[sk] = { path: k, layers: lay };
        });
        /* 主图 + 该元素的动画帧（key#帧号）一起解出来 */
        var jobs = [];
        keys.forEach(function (k) {
          jobs.push({ store: k, path: picks[k].path });
          var fr = picks[k].frames;
          if (fr) Object.keys(fr).forEach(function (f) { jobs.push({ store: k + '#' + f, path: fr[f].path }); });
        });
        return Promise.all(jobs.map(function (job) {
          var p = job;
          return z.files[p.path].async('blob').then(function (blob) {
            if (blob && blob.size && blob.size < 2.5 * 1024 * 1024) {
              rows.push({ key: p.store, blob: blob, name: meta.name });
            }
            done++; if (onProgress) onProgress(done, total);
          }).catch(function () { done++; });
        })).then(function () {
          if (!rows.length) throw new Error('no usable images');
          return Promise.all(Object.keys(sndPicks).map(function (sk) {
            return z.files[sndPicks[sk].path].async('blob').then(function (blob) {
              if (blob && blob.size && blob.size < 6 * 1024 * 1024) rows.push({ key: sk, blob: blob, name: meta.name });
            }).catch(function () {});
          }));
        }).then(function () {
          if (!rows.length) throw new Error('no usable images');
          var iniJson = '';
          if (meta.ini) {
            try {
              iniJson = JSON.stringify({
                colors: meta.ini.colors, fonts: meta.ini.fonts, mania: meta.ini.mania,
                cursorSize: meta.ini.cursorSize, cursorExpand: meta.ini.cursorExpand,
                overlayAboveNumber: meta.ini.overlayAboveNumber,
                cursorCentre: meta.ini.cursorCentre, combo: meta.ini.combo
              });
            } catch (e) {}
          }
          rows.push({ key: '__meta', name: meta.name || file.name.replace(/\.osk$/i, ''), combo: meta.combo, ini: iniJson });
          return tx('readwrite', function (st) {
            st.clear();
            rows.forEach(function (r) { st.put(r); });
          }).then(function () {
            pack.name = rows[rows.length - 1].name;
            pack.combo = meta.combo;
            if (meta.ini) pack.applyIni(meta.ini);
            if (OSU.setOskSkin) OSU.setOskSkin(pack.name, meta.combo);
            return pack.restore();
          }).then(function () {
            if (pack.applyUi) pack.applyUi();
            return { name: pack.name, count: Object.keys(pack.imgs).length };
          });
        });
      });
    });
  };

  pack.hasSnd = function (k) { return !!(pack.snd && pack.snd[k]); };
  pack.sndBuf = function (k) { return (pack.snd && pack.snd[k]) || null; };

  pack.clear = function () {
    pack.imgs = {}; pack.snd = {}; tintCache = {}; pack.name = ''; pack.combo = null; pack.ready = false;
    return tx('readwrite', function (st) { st.clear(); }).catch(function () {});
  };

  /* 启动时静默恢复 */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { pack.restore(); }, 200); });
  } else {
    setTimeout(function () { pack.restore(); }, 200);
  }
})();
