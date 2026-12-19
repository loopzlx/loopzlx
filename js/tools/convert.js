/* 格式转换：图片 → ICO / SVG，视频 → GIF。全部本地计算，不联网。
   三块互不依赖：ICO 用 canvas + 手写容器；SVG 分「色块矢量化 / 位图嵌入 / 源文件直通」；GIF 自写 GIF89a 编码器。 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var T = function (zh, en) { return window.TP ? TP(zh, en) : zh; };
  var fmtSize = function (n) { return n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };

  document.querySelectorAll('nav button').forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll('nav button').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.panel').forEach(function (p) { p.classList.toggle('on', p.id === 'p-' + b.dataset.tab); });
    };
  });

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function dropZone(el, input, onFile) {
    el.onclick = function () { input.click(); };
    input.onchange = function () { if (input.files[0]) onFile(input.files[0]); };
    ['dragenter', 'dragover'].forEach(function (e) {
      el.addEventListener(e, function (ev) { ev.preventDefault(); el.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (e) {
      el.addEventListener(e, function (ev) { ev.preventDefault(); el.classList.remove('over'); });
    });
    el.addEventListener('drop', function (ev) {
      if (ev.dataTransfer.files[0]) onFile(ev.dataTransfer.files[0]);
    });
  }
  function outButton(label, blob, name, cls) {
    var b = document.createElement('button');
    b.className = cls || 'act';
    b.textContent = label;
    b.onclick = function () { download(blob, name); };
    return b;
  }
  function baseName(name) { return (name || 'file').replace(/\.[^.]+$/, ''); }

  /* ============================================================
     一、图片 → ICO
     ICO 里塞 PNG（Vista 以后都认），每档尺寸一张，容器手写。
     ============================================================ */
  var I = { bmp: null, file: null, w: 0, h: 0 };

  function squareDraw(ctx, size, bmp, opts) {
    var pad = Math.round(size * opts.pad / 100);
    var box = size - pad * 2;
    ctx.clearRect(0, 0, size, size);
    if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, size, size); }
    var sw = bmp.width, sh = bmp.height, dw, dh, dx, dy;
    if (opts.fit === 'stretch') { dw = box; dh = box; }
    else if (opts.fit === 'cover') { var s = Math.max(box / sw, box / sh); dw = sw * s; dh = sh * s; }
    else { var s2 = Math.min(box / sw, box / sh); dw = sw * s2; dh = sh * s2; }
    dx = pad + (box - dw) / 2; dy = pad + (box - dh) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // 目标尺寸很小时直接一次缩放会糊成一团，分两步降采样
    if (Math.max(dw, dh) < 96) {
      var mid = document.createElement('canvas');
      var mw = Math.max(dw, Math.min(sw, 256)), mh = Math.max(dh, Math.min(sh, 256));
      mid.width = Math.round(mw); mid.height = Math.round(mh);
      var mc = mid.getContext('2d');
      mc.imageSmoothingQuality = 'high';
      mc.drawImage(bmp, 0, 0, mid.width, mid.height);
      ctx.drawImage(mid, dx, dy, dw, dh);
    } else {
      ctx.drawImage(bmp, dx, dy, dw, dh);
    }
    if (opts.radius > 0) {
      // 圆角用 destination-in 裁一次
      var r = size * opts.radius / 100;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      var x0 = 0, y0 = 0, x1 = size, y1 = size;
      ctx.moveTo(x0 + r, y0);
      ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r);
      ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r);
      ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function buildIco(entries) {
    // entries: [{size, png: ArrayBuffer}]
    var off = 6 + 16 * entries.length;
    var head = new Uint8Array(6 + 16 * entries.length);
    var dv = new DataView(head.buffer);
    dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, entries.length, true);
    var parts = [head];
    entries.forEach(function (e, i) {
      var p = 6 + i * 16;
      head[p] = e.size >= 256 ? 0 : e.size;
      head[p + 1] = e.size >= 256 ? 0 : e.size;
      head[p + 2] = 0; head[p + 3] = 0;
      dv.setUint16(p + 4, 1, true);
      dv.setUint16(p + 6, 32, true);
      dv.setUint32(p + 8, e.png.byteLength, true);
      dv.setUint32(p + 12, off, true);
      off += e.png.byteLength;
      parts.push(new Uint8Array(e.png));
    });
    return new Blob(parts, { type: 'image/x-icon' });
  }

  dropZone($('#iDrop'), $('#iFile'), function (f) {
    if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(f.name)) return;
    createImageBitmap(f).then(function (bmp) {
      if (I.bmp && I.bmp.close) I.bmp.close();
      I.bmp = bmp; I.file = f; I.w = bmp.width; I.h = bmp.height;
      $('#iThumb').src = URL.createObjectURL(f);
      $('#iThumb').style.display = 'block';
      $('#iMeta').innerHTML = '<span>' + T('文件', 'File') + ' <b>' + f.name + '</b></span><span>' + T('尺寸', 'Size') + ' <b>' + bmp.width + '×' + bmp.height + '</b></span><span>' + T('大小', 'Bytes') + ' <b>' + fmtSize(f.size) + '</b></span>';
      $('#iWork').style.display = 'block';
      $('#iPreview').innerHTML = '';
      $('#iOut').innerHTML = '';
    }).catch(function () {
      $('#iMeta').textContent = T('这张图读不出来，换一张试试', 'Could not decode this image');
    });
  });

  $('#iSizes').addEventListener('change', function (e) {
    var lab = e.target.closest('.chip');
    if (lab) lab.classList.toggle('on', e.target.checked);
  });

  $('#iGo').onclick = async function () {
    if (!I.bmp) return;
    var sizes = [].slice.call($('#iSizes').querySelectorAll('input:checked')).map(function (x) { return +x.value; }).sort(function (a, b) { return a - b; });
    if (!sizes.length) sizes = [32];
    var opts = {
      pad: +$('#iPad').value, radius: +$('#iRadius').value,
      fit: $('#iFit').value, bg: $('#iBg').value || ''
    };
    $('#iGo').disabled = true;
    $('#iProg').style.width = '0%';
    $('#iPreview').innerHTML = '';
    $('#iOut').innerHTML = '';
    var entries = [];
    for (var k = 0; k < sizes.length; k++) {
      var size = sizes[k];
      var cv = document.createElement('canvas');
      cv.width = size; cv.height = size;
      squareDraw(cv.getContext('2d'), size, I.bmp, opts);
      var blob = await new Promise(function (res) { cv.toBlob(res, 'image/png'); });
      entries.push({ size: size, png: await blob.arrayBuffer() });
      $('#iProg').style.width = Math.round((k + 1) / sizes.length * 100) + '%';
      // 预览：同一张 canvas 缩放到 32/48 显示
      var fig = document.createElement('figure');
      var img = document.createElement('img');
      img.src = URL.createObjectURL(blob);
      var show = Math.min(96, Math.max(24, size));
      img.width = show; img.height = show;
      fig.appendChild(img);
      var cap = document.createElement('figcaption');
      cap.textContent = size + 'px';
      fig.appendChild(cap);
      $('#iPreview').appendChild(fig);
    }
    var ico = buildIco(entries);
    var name = baseName(I.file.name) + '.ico';
    $('#iOut').appendChild(outButton(T('下载 ' + name + ' · ' + fmtSize(ico.size), 'Download ' + name + ' · ' + fmtSize(ico.size)), ico, name));
    var badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = sizes.join(' / ') + ' · ' + entries.length + T(' 层', ' layers');
    $('#iOut').appendChild(badge);
    $('#iGo').disabled = false;
  };

  /* ============================================================
     二、图片 → SVG
     trace：量化成 N 色，按行合并矩形，输出纯矢量 <rect>
     embed：位图 base64 塞进 <image>
     passthrough：输入就是 svg，原样整理后输出
     ============================================================ */
  var S = { bmp: null, file: null, w: 0, h: 0, mode: 'trace', svgText: null };

  $('#sMode').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (!b) return;
    S.mode = b.dataset.mode;
    [].slice.call($('#sMode').children).forEach(function (x) { x.classList.toggle('on', x === b); });
    $('#sTraceOpts').style.display = S.mode === 'trace' ? 'flex' : 'none';
    $('#sEmbedOpts').style.display = S.mode === 'embed' ? 'flex' : 'none';
    var hints = {
      trace: T('色块：把图压成有限种颜色，用矩形拼出来，是真正可缩放的矢量图形。', 'Blocks: reduce the image to a few colours and rebuild it from rectangles — genuinely scalable vector output.'),
      embed: T('嵌入：位图原样装进 SVG 容器，保真但体积大，只适合必须交一个 .svg 的场合。', 'Embed: wrap the bitmap in an SVG container. Faithful but heavy — only when the deliverable must be a .svg.'),
      passthrough: T('直通：输入已经是 SVG，这里只整理 viewBox 和宽高，输出仍是矢量。', 'Pass-through: the input is already SVG; this only normalises viewBox and size, still vector.')
    };
    $('#sModeHint').textContent = hints[S.mode];
  });

  dropZone($('#sDrop'), $('#sFile'), function (f) {
    var isSvg = /svg/i.test(f.type) || /\.svg$/i.test(f.name);
    $('#sWork').style.display = 'block';
    $('#sOut').innerHTML = '';
    $('#sStat').textContent = T('未处理', 'Idle');
    if (isSvg) {
      var rd = new FileReader();
      rd.onload = function () {
        S.svgText = String(rd.result);
        S.file = f; S.bmp = null;
        var vb = /viewBox="([^"]+)"/i.exec(S.svgText);
        var wh = /width="([\d.]+)"/i.exec(S.svgText);
        var hh = /height="([\d.]+)"/i.exec(S.svgText);
        S.w = wh ? Math.round(+wh[1]) : 0;
        S.h = hh ? Math.round(+hh[1]) : 0;
        if (vb) { var p = vb[1].split(/[\s,]+/); S.w = S.w || Math.round(+p[2]); S.h = S.h || Math.round(+p[3]); }
        $('#sMeta').innerHTML = '<span>' + T('文件', 'File') + ' <b>' + f.name + '</b></span><span>' + T('类型', 'Type') + ' <b>SVG</b></span><span>' + T('画布', 'Canvas') + ' <b>' + (S.w || '?') + '×' + (S.h || '?') + '</b></span><span>' + T('大小', 'Bytes') + ' <b>' + fmtSize(f.size) + '</b></span>';
        var img = $('#sThumb');
        img.src = URL.createObjectURL(new Blob([S.svgText], { type: 'image/svg+xml' }));
        img.style.display = 'block';
        // 自动切到直通模式
        var pb = $('#sMode').querySelector('[data-mode="passthrough"]');
        if (pb) pb.click();
      };
      rd.readAsText(f);
      return;
    }
    createImageBitmap(f).then(function (bmp) {
      if (S.bmp && S.bmp.close) S.bmp.close();
      S.bmp = bmp; S.file = f; S.w = bmp.width; S.h = bmp.height; S.svgText = null;
      $('#sThumb').src = URL.createObjectURL(f);
      $('#sThumb').style.display = 'block';
      $('#sMeta').innerHTML = '<span>' + T('文件', 'File') + ' <b>' + f.name + '</b></span><span>' + T('尺寸', 'Size') + ' <b>' + bmp.width + '×' + bmp.height + '</b></span><span>' + T('大小', 'Bytes') + ' <b>' + fmtSize(f.size) + '</b></span>';
      // 块大小默认跟着尺寸走：栅格控制在 ~250px 一边，避免大图默认出来 1MB+
      $('#sBlock').value = Math.max(1, Math.min(16, Math.round(Math.max(bmp.width, bmp.height) / 250)));
      var tb = $('#sMode').querySelector('[data-mode="trace"]');
      if (tb) tb.click();
    }).catch(function () {
      $('#sMeta').textContent = T('这张图读不出来，换一张试试', 'Could not decode this image');
    });
  });

  /* 量化：中位切分，返回调色板 + 每像素索引 */
  function quantize(rgba, maxColors, alpha) {
    var n = rgba.length / 4;
    var hist = new Map();
    var step = n > 400000 ? 3 : 1;   // 大图抽样建直方图，省时间
    for (var i = 0; i < n; i += step) {
      if (alpha && rgba[i * 4 + 3] < 24) continue;
      var k = ((rgba[i * 4] >> 3) << 10) | ((rgba[i * 4 + 1] >> 3) << 5) | (rgba[i * 4 + 2] >> 3);
      hist.set(k, (hist.get(k) || 0) + 1);
    }
    if (!hist.size) hist.set(0, 1);
    var boxes = [{ keys: Array.from(hist.keys()) }];
    function info(box) {
      var mn = [31, 31, 31], mx = [0, 0, 0];
      box.keys.forEach(function (k) {
        var c = [(k >> 10) & 31, (k >> 5) & 31, k & 31];
        for (var j = 0; j < 3; j++) { if (c[j] < mn[j]) mn[j] = c[j]; if (c[j] > mx[j]) mx[j] = c[j]; }
      });
      var rg = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
      var axis = rg.indexOf(Math.max(rg[0], rg[1], rg[2]));
      return { axis: axis, range: rg[axis] };
    }
    while (boxes.length < maxColors) {
      var bi = -1, best = 0;
      for (var b = 0; b < boxes.length; b++) {
        if (boxes[b].keys.length < 2) continue;
        var inf = info(boxes[b]);
        if (inf.range > best) { best = inf.range; bi = b; }
      }
      if (bi < 0 || best === 0) break;
      var box = boxes[bi], ax = info(box).axis;
      var sh = ax === 0 ? 10 : ax === 1 ? 5 : 0;
      box.keys.sort(function (p, q) { return ((p >> sh) & 31) - ((q >> sh) & 31); });
      var total = 0;
      box.keys.forEach(function (k) { total += hist.get(k); });
      var acc = 0, cut = box.keys.length - 1;
      for (var q2 = 0; q2 < box.keys.length - 1; q2++) {
        acc += hist.get(box.keys[q2]);
        if (acc >= total / 2) { cut = q2 + 1; break; }
      }
      cut = Math.max(1, Math.min(box.keys.length - 1, cut));
      boxes.splice(bi, 1, { keys: box.keys.slice(0, cut) }, { keys: box.keys.slice(cut) });
    }
    var palette = [], lut = new Int16Array(32768).fill(-1);
    boxes.forEach(function (bx) {
      var r = 0, g = 0, bl = 0, tot = 0;
      bx.keys.forEach(function (k) {
        var c = hist.get(k) || 1;
        r += ((k >> 10) & 31) * c; g += ((k >> 5) & 31) * c; bl += (k & 31) * c; tot += c;
      });
      var idx = palette.length;
      palette.push([Math.round(r / tot * 255 / 31), Math.round(g / tot * 255 / 31), Math.round(bl / tot * 255 / 31)]);
      bx.keys.forEach(function (k) { lut[k] = idx; });
    });
    var index = new Uint8Array(n);
    for (var m = 0; m < n; m++) {
      if (alpha && rgba[m * 4 + 3] < 24) { index[m] = 255; continue; }   // 255 留给透明
      var kk = ((rgba[m * 4] >> 3) << 10) | ((rgba[m * 4 + 1] >> 3) << 5) | (rgba[m * 4 + 2] >> 3);
      index[m] = lut[kk] < 0 ? 0 : lut[kk];
    }
    return { palette: palette, index: index };
  }

  function toHex(c) {
    return '#' + c.map(function (v) { return Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'); }).join('');
  }

  async function traceSvg(bmp, colors, block, merge, alpha) {
    var w = Math.max(1, Math.floor(bmp.width / block)), h = Math.max(1, Math.floor(bmp.height / block));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(bmp, 0, 0, w, h);
    var data = cx.getImageData(0, 0, w, h).data;
    var q = quantize(data, colors, alpha);
    var rows = [];
    var total = 0;
    var size = (bmp.width / w).toFixed(2).replace(/\.00$/, '');
    for (var y = 0; y < h; y++) {
      var xs = [];
      var x = 0;
      while (x < w) {
        var idx = q.index[y * w + x];
        var run = 1;
        if (merge) while (x + run < w && q.index[y * w + x + run] === idx) run++;
        xs.push([x, run, idx]);
        total++;
        x += run;
      }
      rows.push(xs);
    }
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + bmp.width + '" height="' + bmp.height + '" shape-rendering="crispEdges">');
    // 背景层：非透明模式下先铺一块最大面积的颜色
    if (!alpha) {
      var counts = new Array(q.palette.length).fill(0);
      for (var i = 0; i < q.index.length; i++) counts[q.index[i]] = (counts[q.index[i]] || 0) + 1;
      var top = counts.indexOf(Math.max.apply(null, counts));
      parts.push('<rect width="' + w + '" height="' + h + '" fill="' + toHex(q.palette[top] || [0, 0, 0]) + '"/>');
    }
    var groups = {};
    for (var yy = 0; yy < h; yy++) {
      rows[yy].forEach(function (r) {
        if (alpha && r[2] === 255) return;
        var key = r[2];
        (groups[key] = groups[key] || []).push('<rect x="' + r[0] + '" y="' + yy + '" width="' + r[1] + '" height="1"/>');
      });
    }
    Object.keys(groups).forEach(function (k) {
      if (k === '255') return;
      parts.push('<g fill="' + toHex(q.palette[+k] || [0, 0, 0]) + '">' + groups[k].join('') + '</g>');
    });
    parts.push('</svg>');
    return { text: parts.join(''), rects: total, w: bmp.width, h: bmp.height, px: w + '×' + h };
  }

  async function embedSvg(bmp, maxSide, fmt) {
    var scale = maxSide > 0 ? Math.min(1, maxSide / Math.max(bmp.width, bmp.height)) : 1;
    var w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var cx = cv.getContext('2d');
    if (fmt === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(bmp, 0, 0, w, h);
    var blob = await new Promise(function (res) { cv.toBlob(res, fmt, 0.92); });
    var b64 = await new Promise(function (res) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result).split(',')[1]); };
      fr.readAsDataURL(blob);
    });
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<image width="' + w + '" height="' + h + '" xlink:href="data:' + fmt + ';base64,' + b64 + '"/></svg>';
    return { text: svg, w: w, h: h, bytes: blob.size };
  }

  $('#sGo').onclick = async function () {
    if (S.mode !== 'passthrough' && !S.bmp) return;
    if (S.mode === 'passthrough' && !S.svgText) return;
    $('#sGo').disabled = true;
    $('#sProg').style.width = '30%';
    $('#sOut').innerHTML = '';
    try {
      var res;
      if (S.mode === 'trace') {
        res = await traceSvg(S.bmp, +$('#sColors').value, Math.max(1, +$('#sBlock').value || 1), $('#sMerge').value === '1', $('#sAlpha').checked);
      } else if (S.mode === 'embed') {
        res = await embedSvg(S.bmp, +$('#sMax').value || 0, $('#sFmt').value);
      } else {
        var t = S.svgText;
        if (!/viewBox=/i.test(t) && S.w && S.h) {
          t = t.replace(/<svg([^>]*)>/i, '<svg$1 viewBox="0 0 ' + S.w + ' ' + S.h + '">');
        }
        t = t.replace(/<\?xml[^>]*\?>/i, '').trim();
        res = { text: t, w: S.w, h: S.h, rects: 0 };
      }
      $('#sProg').style.width = '100%';
      var blob = new Blob([res.text], { type: 'image/svg+xml' });
      var name = baseName(S.file.name) + (S.mode === 'trace' ? '-vector.svg' : '.svg');
      $('#sOut').appendChild(outButton(T('下载 ' + name + ' · ' + fmtSize(blob.size), 'Download ' + name + ' · ' + fmtSize(blob.size)), blob, name));
      var b2 = document.createElement('button');
      b2.className = 'ghost';
      b2.textContent = T('预览', 'Preview');
      b2.onclick = function () {
        var old = document.getElementById('sPreviewImg');
        if (old) { old.remove(); return; }
        var img = document.createElement('img');
        img.id = 'sPreviewImg';
        img.src = URL.createObjectURL(new Blob([res.text], { type: 'image/svg+xml' }));
        $('#sOut').appendChild(img);
      };
      $('#sOut').appendChild(b2);
      var meta = [];
      meta.push(res.w + '×' + res.h);
      if (res.rects) meta.push(res.rects + T(' 段矩形', ' rect runs'));
      if (res.px) meta.push(T('栅格 ', 'grid ') + res.px);
      meta.push(fmtSize(blob.size));
      $('#sStat').textContent = meta.join(' · ');
      if (S.mode === 'trace' && blob.size > 400 * 1024) {
        var warn = document.createElement('div');
        warn.className = 'hint';
        warn.style.width = '100%';
        warn.textContent = T('超过 400 KB：块大小调大一点，或者色数减几档，体积会成倍下来。', 'Over 400 KB — raise the block size or cut the palette; size drops fast.');
        $('#sOut').appendChild(warn);
      }
    } catch (err) {
      $('#sStat').textContent = T('失败：', 'Failed: ') + err.message;
    }
    $('#sGo').disabled = false;
  };

  /* ============================================================
     三、视频 → GIF
     逐帧 seek → 画到画布 → 量化 → GIF89a（LZW）
     ============================================================ */
  var G = { file: null, dur: 0, w: 0, h: 0, frames: [], busy: false, cancel: false };

  dropZone($('#gDrop'), $('#gFile'), async function (f) {
    var v = $('#gPrev');
    v.src = URL.createObjectURL(f);
    v.style.display = 'block';
    G.file = f;
    await new Promise(function (r) {
      v.onloadedmetadata = r;
      setTimeout(r, 1500);
    });
    G.dur = v.duration || 0;
    G.w = v.videoWidth || 0;
    G.h = v.videoHeight || 0;
    $('#gStart').value = '0';
    $('#gEnd').value = (Math.min(G.dur, 10)).toFixed(1);
    $('#gMeta').innerHTML = '<span>' + T('文件', 'File') + ' <b>' + f.name + '</b></span><span>' + T('画面', 'Frame') + ' <b>' + G.w + '×' + G.h + '</b></span><span>' + T('时长', 'Length') + ' <b>' + G.dur.toFixed(1) + ' s</b></span><span>' + T('大小', 'Bytes') + ' <b>' + fmtSize(f.size) + '</b></span>';
    $('#gWork').style.display = 'block';
    $('#gOut').innerHTML = '';
    $('#gInfo').textContent = '';
    $('#gProg').style.width = '0%';
  });

  /* --- GIF 编码器 --- */
  function lzw(pixels, minCode) {
    var clear = 1 << minCode, eoi = clear + 1;
    var dict = new Map(), next = eoi + 1, codeSize = minCode + 1;
    var out = [];
    var cur = 0, bits = 0;
    function emit(code) {
      cur |= code << bits;
      bits += codeSize;
      while (bits >= 8) { out.push(cur & 255); cur >>= 8; bits -= 8; }
    }
    emit(clear);
    var prefix = pixels[0];
    for (var i = 1; i < pixels.length; i++) {
      var k = pixels[i];
      var key = (prefix << 8) | k;
      if (dict.has(key)) { prefix = dict.get(key); continue; }
      emit(prefix);
      if (next < 4096) {
        dict.set(key, next);
        if (next === (1 << codeSize) && codeSize < 12) codeSize++;
        next++;
      } else {
        emit(clear);
        dict = new Map(); next = eoi + 1; codeSize = minCode + 1;
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (bits > 0) out.push(cur & 255);
    return out;
  }

  function gifEncode(frames, w, h, delayCs, paletteSize, globalPal) {
    var out = [];
    var str = function (s) { for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    var u16 = function (v) { out.push(v & 255, (v >> 8) & 255); };
    var bits = Math.max(2, Math.round(Math.log2(paletteSize)));
    var tableSize = 1 << bits;
    str('GIF89a');
    u16(w); u16(h);
    if (globalPal) {
      out.push(0x80 | ((bits - 1) & 7), 0, 0);
      for (var g = 0; g < tableSize; g++) {
        var gc = globalPal[g] || [0, 0, 0];
        out.push(gc[0], gc[1], gc[2]);
      }
    } else {
      out.push(0x70, 0, 0);
    }
    out.push(0x21, 0xFF, 0x0B);
    str('NETSCAPE2.0');
    out.push(3, 1); u16(0); out.push(0);
    for (var fi = 0; fi < frames.length; fi++) {
      var fr = frames[fi];
      out.push(0x21, 0xF9, 4, 0x04); u16(Math.max(2, delayCs)); out.push(0, 0);
      out.push(0x2C); u16(0); u16(0); u16(w); u16(h);
      if (globalPal) {
        out.push(0x00);
      } else {
        out.push(0x80 | ((bits - 1) & 7));
        for (var i2 = 0; i2 < tableSize; i2++) {
          var c = fr.palette[i2] || [0, 0, 0];
          out.push(c[0], c[1], c[2]);
        }
      }
      out.push(Math.max(2, bits));
      var data = lzw(fr.index, Math.max(2, bits));
      for (var o = 0; o < data.length; o += 255) {
        var blk = data.slice(o, o + 255);
        out.push(blk.length);
        for (var b = 0; b < blk.length; b++) out.push(blk[b]);
      }
      out.push(0);
    }
    out.push(0x3B);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  }

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return v / 16 - 0.5; });

  function toIndex(rgba, w, h, colors, dither, palette, alphaKeep) {
    // 有外部调色板（全局）时复用，否则自己量化
    var q = palette ? null : quantize(rgba, colors, true);
    var pal = palette || q.palette;
    var baseIdx = q ? q.index : null;
    var n = w * h;
    var index = new Uint8Array(n);
    var lutCache = palette ? buildLut(pal) : null;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x;
        if (rgba[i * 4 + 3] < 24) { index[i] = 0; continue; }   // 透明按 0 号色近似（GIF 无 alpha）
        if (!dither) {
          index[i] = baseIdx ? baseIdx[i] : lutCache[((rgba[i * 4] >> 3) << 10) | ((rgba[i * 4 + 1] >> 3) << 5) | (rgba[i * 4 + 2] >> 3)];
          continue;
        }
        var d = BAYER[(y & 3) * 4 + (x & 3)] * 24;
        var r = Math.max(0, Math.min(255, rgba[i * 4] + d));
        var g = Math.max(0, Math.min(255, rgba[i * 4 + 1] + d));
        var bl = Math.max(0, Math.min(255, rgba[i * 4 + 2] + d));
        index[i] = nearest(pal, r, g, bl);
      }
    }
    return { palette: pal, index: index };
  }

  function buildLut(pal) {
    var lut = new Uint8Array(32768);
    for (var k = 0; k < 32768; k++) {
      var r = ((k >> 10) & 31) * 8 + 4, g = ((k >> 5) & 31) * 8 + 4, b = (k & 31) * 8 + 4;
      lut[k] = nearest(pal, r, g, b);
    }
    return lut;
  }
  function nearest(pal, r, g, b) {
    var best = 0, bd = Infinity;
    for (var i = 0; i < pal.length; i++) {
      var c = pal[i];
      var d = (c[0] - r) * (c[0] - r) * .3 + (c[1] - g) * (c[1] - g) * .59 + (c[2] - b) * (c[2] - b) * .11;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function padPalette(pal, colors) {
    var p = pal.slice(0, colors);
    while (p.length < colors) p.push([0, 0, 0]);
    return p;
  }

  $('#gStop').onclick = function () { G.cancel = true; };

  $('#gGo').onclick = async function () {
    if (!G.file || G.busy) return;
    var v = $('#gPrev');
    var start = Math.max(0, parseFloat($('#gStart').value) || 0);
    var end = parseFloat($('#gEnd').value) || G.dur;
    if (end <= start) { $('#gInfo').textContent = T('结束时间要大于开始时间', 'End must be after start'); return; }
    if (end - start > 30) { end = start + 30; $('#gEnd').value = end.toFixed(1); }
    var tw = +$('#gW').value, fps = +$('#gFps').value, colors = +$('#gColors').value;
    var palMode = $('#gPal').value, dither = $('#gDither').value === '1';
    var th = Math.max(2, Math.round(tw * G.h / G.w / 2) * 2);
    var totalFrames = Math.min(900, Math.ceil((end - start) * fps));
    var delayCs = Math.max(2, Math.round(100 / fps));

    var cv = document.createElement('canvas');
    cv.width = tw; cv.height = th;
    var cx = cv.getContext('2d', { willReadFrequently: true });

    G.busy = true; G.cancel = false; G.frames = [];
    $('#gGo').disabled = true; $('#gStop').disabled = false;
    $('#gOut').innerHTML = '';
    $('#gProg').style.width = '0%';
    var t0 = performance.now();

    v.pause();
    var seam = function (t) {
      if (Math.abs(v.currentTime - t) < 0.004) {
        return new Promise(function (res) { setTimeout(res, 0); });
      }
      return new Promise(function (res) {
        var done = false;
        var fin = function () { if (done) return; done = true; v.removeEventListener('seeked', fin); res(); };
        v.addEventListener('seeked', fin);
        try { v.currentTime = t; } catch (e) { fin(); }
        setTimeout(fin, 1500);
      });
    };

    var globalPal = null;
    if (palMode === 'global') {
      $('#gInfo').textContent = T('采样建全局调色板…', 'Sampling a global palette…');
      var sample = [];
      var sampleCount = Math.min(8, totalFrames);
      for (var s = 0; s < sampleCount; s++) {
        var st = start + (end - start) * (s + 0.5) / sampleCount;
        await seam(st);
        cx.drawImage(v, 0, 0, tw, th);
        sample.push(cx.getImageData(0, 0, tw, th).data);
      }
      var merged = new Uint8ClampedArray(sample.length * tw * th * 4);
      sample.forEach(function (d, i) { merged.set(d, i * tw * th * 4); });
      globalPal = padPalette(quantize(merged, colors, true).palette, colors);
      $('#gProg').style.width = '0%';
    }

    for (var f = 0; f < totalFrames; f++) {
      if (G.cancel) break;
      var t = start + f / fps;
      if (t >= end) break;
      await seam(t);
      cx.drawImage(v, 0, 0, tw, th);
      var rgba = cx.getImageData(0, 0, tw, th).data;
      var q = toIndex(rgba, tw, th, colors, dither, globalPal, true);
      if (!globalPal) q.palette = padPalette(q.palette, colors);
      G.frames.push(q);
      var pct = (f + 1) / totalFrames;
      $('#gProg').style.width = (pct * 82).toFixed(1) + '%';
      var spent = (performance.now() - t0) / 1000;
      var eta = pct > 0 ? Math.max(0, Math.round(spent / pct - spent)) : 0;
      $('#gInfo').textContent = T('取帧 ', 'Frames ') + (f + 1) + ' / ' + totalFrames + ' · ' + T('剩余约 ', '~') + eta + T(' 秒', 's left');
      if (f % 4 === 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    $('#gInfo').textContent = T('编码 GIF…', 'Encoding GIF…');
    await new Promise(function (r) { setTimeout(r, 20); });
    var blob = gifEncode(G.frames, tw, th, delayCs, colors, globalPal);
    $('#gProg').style.width = '100%';
    var name = baseName(G.file.name) + '.gif';
    var secs = ((performance.now() - t0) / 1000).toFixed(1);
    $('#gInfo').textContent = T('完成 · ', 'Done · ') + G.frames.length + T(' 帧 · ', ' frames · ') + tw + '×' + th + ' · ' + fmtSize(blob.size) + ' · ' + secs + ' s';
    $('#gOut').appendChild(outButton(T('下载 ' + name + ' · ' + fmtSize(blob.size), 'Download ' + name + ' · ' + fmtSize(blob.size)), blob, name));
    var img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    img.style.maxHeight = '220px';
    $('#gOut').appendChild(img);
    if (G.cancel) {
      var warn = document.createElement('span');
      warn.className = 'badge';
      warn.textContent = T('已取消，只编码了前面这些帧', 'Cancelled — only the frames so far were encoded');
      $('#gOut').appendChild(warn);
    }
    G.busy = false;
    $('#gGo').disabled = false; $('#gStop').disabled = true;
  };
})();
