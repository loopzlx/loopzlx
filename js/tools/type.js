/* 字体展示 + CSS 渐变（v7.50）
   - 字体：站酷意大利体（本地打包，01/02 两版）+ 4 款西文字体（站内 woff2 latin 子集，见 css/tools/type.css）+ 系统回退
   - 渐变：从 desk 工具搬过来，逻辑不变，只把 DOM 前缀留在本页 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  function TP(zh, en) {
    var lang = 'en';
    try { lang = localStorage.getItem('lzx.lang') === 'zh' ? 'zh' : 'en'; } catch (e) {}
    return lang === 'zh' ? zh : en;
  }
  function TPset(el, zh, en) { if (el) el.textContent = TP(zh, en); }

  /* ---------------- 字体数据 ---------------- */
  var FONTS = [
    {
      id: 'zcool01', name: 'ZCOOL Addict 01', cat: '手写 · 意大利斜体',
      face: 'ZCOOL Addict Italic 01',
      stack: "'ZCOOL Addict Italic 01','ZCOOL Addict Italic 02','Segoe Script','Brush Script MT',cursive",
      text: 'The quick brown fox jumps over the lazy dog.',
      local: true, note: 'assets/fonts/zcool-addict-italic-01.woff2'
    },
    {
      id: 'zcool02', name: 'ZCOOL Addict 02', cat: '手写 · 意大利斜体（B 版）',
      face: 'ZCOOL Addict Italic 02',
      stack: "'ZCOOL Addict Italic 02','ZCOOL Addict Italic 01','Segoe Script','Brush Script MT',cursive",
      text: 'The quick brown fox jumps over the lazy dog.',
      local: true, note: 'assets/fonts/zcool-addict-italic-02.woff2'
    },
    {
      id: 'great-vibes', name: 'Great Vibes', cat: '手写 · 花体签名',
      stack: "'Great Vibes','Segoe Script','Brush Script MT',cursive",
      text: 'Congratulations, my dear friend!'
    },
    {
      id: 'playfair', name: 'Playfair Display', cat: '衬线 · 杂志经典',
      stack: "'Playfair Display',Georgia,'Times New Roman',serif",
      text: 'The quick brown fox jumps over the lazy dog.'
    },
    {
      id: 'fraunces', name: 'Fraunces', cat: '衬线 · 复古可变',
      stack: "'Fraunces',Georgia,serif",
      text: 'Absence sharpens love, presence strengthens it.'
    },
    {
      id: 'space-grotesk', name: 'Space Grotesk', cat: '无衬线 · 科技几何',
      stack: "'Space Grotesk','Helvetica Neue',Arial,sans-serif",
      text: 'Design is not just what it looks like.'
    },
    {
      id: 'manrope', name: 'Manrope', cat: '无衬线 · 现代中性',
      stack: "'Manrope','PingFang SC','Microsoft YaHei',sans-serif",
      text: 'Simplicity is the ultimate sophistication.'
    },
    {
      id: 'noto-serif-sc', name: 'Noto Serif SC', cat: '中文 · 思源宋体',
      stack: "'Noto Serif SC','Songti SC','SimSun',serif",
      text: '天地玄黄，宇宙洪荒；日月盈昃，辰宿列张。'
    }
  ];
  var active = 0;
  var userSeq = 0;
  var FMT = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };
  function setHint(txt) { var h = $('#tfFontHint'); if (h) h.textContent = txt; }
  var NARROW = window.innerWidth < 640;
  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var LONG = { 'noto-serif-sc': true, 'playfair': true, 'zcool01': true, 'zcool02': true };

  /* ---------------- 切换 / 预览 ---------------- */
  function paintTabs() {
    var box = $('#tfTabs');
    box.innerHTML = '';
    FONTS.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ftab' + (i === active ? ' on' : '');
      b.innerHTML = '<i class="aa" style="font-family:' + f.stack + '">Aa</i><b>' + f.name + '</b><span>' + f.cat + '</span>';
      b.onclick = function () { active = i; paintTabs(); paintSpec(); paintGlyphs(); paintScale(); paintCode(); };
      box.appendChild(b);
    });
  }
  function paintSpec() {
    var f = FONTS[active];
    var ta = $('#tfText');
    var text = (ta.value || '').trim() || f.text;
    var size = Number($('#tfSize').value) || 92;
    if (NARROW) size = Math.min(size, 56);
    var s = $('#tfSample');
    s.style.fontFamily = f.stack;
    s.style.fontSize = size + 'px';
    s.textContent = text;
    s.className = 'spec' + (text.length > 22 ? ' long' : '');
    $('#tfSizeVal').textContent = size + 'px';
    $('#tfMeta').textContent = f.name + ' · ' + f.cat + (f.local ? ' · ' + TP('本地打包', 'self-hosted') : ' · ' + TP('在线加载', 'web font'));
  }
  function paintGlyphs() {
    var f = FONTS[active];
    var box = $('#tfGlyphs');
    box.innerHTML = '';
    var chars = (UPPER + '0123456789').split('');
    if (f.id === 'noto-serif-sc') chars = '天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏闰余成岁'.split('');
    chars.forEach(function (ch) {
      var d = document.createElement('div');
      d.className = 'glyph';
      var code = ch.charCodeAt(0).toString(16).toUpperCase();
      d.innerHTML = '<span class="ch" style="font-family:' + f.stack + '">' + ch + '</span><span class="cp">U+' + ('0000' + code).slice(-4) + '</span>';
      box.appendChild(d);
    });
  }
  function paintScale() {
    var f = FONTS[active];
    var sizes = [96, 64, 44, 30, 20, 14];
    var box = $('#tfScale');
    box.innerHTML = '';
    sizes.forEach(function (px) {
      var row = document.createElement('div');
      row.className = 'scale-row';
      row.innerHTML = '<span class="px">' + px + 'px</span><span class="sample" style="font-family:' + f.stack + ';font-size:' + px + 'px">' + (f.id === 'noto-serif-sc' ? '字体是排版的声音' : 'Type is the voice of layout') + '</span>';
      box.appendChild(row);
    });
  }
  function paintCode() {
    var f = FONTS[active];
    var code;
    if (f.upload) {
      var ext = f.ext || 'woff2';
      code = "@font-face {\n  font-family: '" + f.face + "';\n  src: url('" + f.note + "') format('" + (FMT[ext] || ext) + "');\n  font-display: swap;\n}\n\n.sample { font-family: " + f.stack + "; }";
    } else if (f.local) {
      var base = f.note.replace(/\.woff2$/, '');
      code = "@font-face {\n  font-family: '" + f.face + "';\n  src: url('" + base + ".woff2') format('woff2'),\n       url('" + base + ".ttf') format('truetype');\n  font-display: swap;\n}\n\n.sample { font-family: " + f.stack + "; }";
    } else {
      code = '<!-- 在线镜像，多字族用 &family= 并列 -->\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' +
        f.name.replace(/ /g, '+') + '&display=swap">\n\n.sample { font-family: ' + f.stack + '; }';
    }
    $('#tfCode').textContent = code;
    TPset($('#tfNote'),
      f.upload ? '本地文件只在当前页面预览，刷新即失效；正式用请把文件放进 assets/fonts/。'
        : (f.local ? '字体已随站点打包，离线可用。' : '首次加载需要联网，之后走浏览器缓存。'),
      f.upload ? 'Local file is previewed in this tab only — put it under assets/fonts/ to ship it.'
        : (f.local ? 'Bundled with the site — works offline.' : 'Needs network on first load, then cached.'));
  }

  /* 本地字体：读进 ArrayBuffer → FontFace 注册到 document.fonts → 当成一款新字体参与所有展示 */
  function loadLocalFont(file) {
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!FMT[ext]) { setHint(TP('不支持的格式：', 'unsupported: ') + ext); return; }
    setHint(TP('读取中…', 'reading…') + ' ' + file.name);
    var reader = new FileReader();
    reader.onerror = function () { setHint(TP('读取失败', 'read failed')); };
    reader.onload = function () {
      var family = 'LZXUserFont' + (++userSeq);
      var face;
      try { face = new FontFace(family, reader.result); } catch (e) { setHint(TP('字体解析失败', 'failed to parse font')); return; }
      face.load().then(function (loaded) {
        document.fonts.add(loaded);
        var base = file.name.replace(/\.[^.]+$/, '');
        FONTS.push({
          id: 'user-' + userSeq, name: base, cat: TP('本地文件', 'local file'),
          face: family, stack: "'" + family + "','PingFang SC','Microsoft YaHei',sans-serif",
          text: 'The quick brown fox jumps over the lazy dog. 字体预览 0123',
          local: true, upload: true, ext: ext, note: file.name
        });
        active = FONTS.length - 1;
        paintTabs(); paintSpec(); paintGlyphs(); paintScale(); paintCode();
        setHint(TP('已加载 ', 'loaded ') + file.name + ' · ' + Math.max(1, Math.round(file.size / 1024)) + ' KB');
      }).catch(function () { setHint(TP('字体解析失败，换个文件试试', 'failed to parse — try another file')); });
    };
    reader.readAsArrayBuffer(file);
  }
  var fontInput = $('#tfFont');
  if (fontInput) fontInput.addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (f) loadLocalFont(f);
    e.target.value = '';
  });

  $('#tfText').addEventListener('input', paintSpec);
  $('#tfSize').addEventListener('input', paintSpec);
  $('#tfCopy').addEventListener('click', function () {
    var btn = this;
    var txt = $('#tfCode').textContent;
    var done = function () { TPset(btn, '已复制', 'Copied'); setTimeout(function () { TPset(btn, '复制 CSS', 'Copy CSS'); }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallback(); });
    else fallback();
    function fallback() {
      var t = document.createElement('textarea');
      t.value = txt; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { alert(TP('复制失败，手动选中代码块吧', 'Copy failed — select the code block manually')); }
      t.remove();
    }
  });

  /* ---------------- 标签切换 ---------------- */
  document.querySelectorAll('nav [data-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('nav [data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.panel').forEach(function (p) { p.classList.toggle('on', p.id === 'p-' + b.dataset.tab); });
    });
  });

  /* ---------------- CSS 渐变（原 desk 里的功能） ---------------- */
  var GD = { colors: ['#1c3785', '#f2d9a7'] };
  function gdBuild() {
    var type = $('#gdType').value;
    var angle = Number($('#gdAngle').value) || 0;
    var stops = GD.colors.map(function (c, i) { return c + ' ' + Math.round(i / (GD.colors.length - 1) * 100) + '%'; }).join(', ');
    var css;
    if (type === 'linear') css = 'linear-gradient(' + angle + 'deg, ' + stops + ')';
    else if (type === 'radial') css = 'radial-gradient(circle at 50% 50%, ' + stops + ')';
    else css = 'conic-gradient(from ' + angle + 'deg at 50% 50%, ' + stops + ')';
    $('#gdPreview').style.background = css;
    $('#gdCode').textContent = 'background: ' + css + ';';
    return css;
  }
  function gdStopsRender() {
    var box = $('#gdStops');
    box.innerHTML = '';
    GD.colors.forEach(function (c, i) {
      var row = document.createElement('div');
      row.className = 'swatch';
      row.innerHTML = '<input type="color" value="' + c + '"><input type="text" value="' + c + '"><span class="hint">' + TP('色标', 'Stop') + ' ' + (i + 1) + '</span>';
      var cp = row.querySelector('input[type=color]'), tx = row.querySelector('input[type=text]');
      cp.oninput = function () { GD.colors[i] = cp.value; tx.value = cp.value; gdBuild(); };
      tx.oninput = function () { if (/^#[0-9a-f]{6}$/i.test(tx.value)) { GD.colors[i] = tx.value; cp.value = tx.value; gdBuild(); } };
      box.appendChild(row);
    });
  }
  $('#gdType').onchange = gdBuild;
  $('#gdAngle').oninput = gdBuild;
  $('#gdCount').onchange = function (e) {
    var n = Number(e.target.value);
    while (GD.colors.length < n) GD.colors.push('#3b82f6');
    GD.colors = GD.colors.slice(0, n);
    gdStopsRender(); gdBuild();
  };
  $('#gdRandom').onclick = function () {
    GD.colors = GD.colors.map(function () { return '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); });
    gdStopsRender(); gdBuild();
  };
  $('#gdCopy').onclick = function () {
    var btn = this, txt = 'background: ' + gdBuild() + ';';
    var done = function () { TPset(btn, '已复制', 'Copied'); setTimeout(function () { TPset(btn, '复制 CSS', 'Copy CSS'); }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { alert(TP('复制失败，手动选中下面这行吧', 'Copy failed — select the line below manually')); });
    else alert(TP('复制失败，手动选中下面这行吧', 'Copy failed — select the line below manually'));
  };

  paintTabs(); paintSpec(); paintGlyphs(); paintScale(); paintCode();
  gdStopsRender(); gdBuild();

  /* 切语言时（父页面 postMessage → tool-i18n 已处理静态文案），把动态文案重画一遍 */
  window.addEventListener('message', function (e) { if (e.data && e.data.type === 'lzx-vpn-lang') { paintSpec(); paintCode(); } });
})();