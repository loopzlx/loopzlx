/* ============================================================
   通用工具
   ============================================================ */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

let toastTimer;
function toast(msg){
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
}

/* 标签页 */
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === btn.dataset.tab));
  });
});

/* ============================================================
   字符集
   ============================================================ */
const CHARSETS = {
  classic:   '@#*+=-:. ',
  detail:    '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^\`\'. ',
  block:     '█▓▒░ ',
  gray:      '@%#*+=-:. ',
  binary:    '01 ',
  threshold: '# ',
  dots:      '●◉○◌· ',
  minimal:   '@. '
};

/* 共享画布 */
const scaleCanvas = document.createElement('canvas');
const scaleCtx = scaleCanvas.getContext('2d', { willReadFrequently: true });

function fitFont(pre, cols){
  const wrap = pre.closest('.out-wrap');
  const w = (wrap ? wrap.clientWidth : 800) - 30;
  const fs = Math.max(1.5, Math.min(20, w / (cols * 0.6)));
  pre.style.fontSize = fs.toFixed(2) + 'px';
}

/* 把字符画结果转成带颜色分组的 HTML */
function asciiToHTML(res){
  const { lines, colorLines } = res;
  let html = '';
  for (let y = 0; y < lines.length; y++){
    const line = lines[y];
    const colors = colorLines[y];
    let i = 0;
    while (i < line.length){
      let j = i + 1;
      while (j < line.length &&
             colors[j][0] === colors[i][0] &&
             colors[j][1] === colors[i][1] &&
             colors[j][2] === colors[i][2]) j++;
      html += `<span style="color:rgb(${colors[i][0]},${colors[i][1]},${colors[i][2]})">${esc(line.slice(i, j))}</span>`;
      i = j;
    }
    html += '\n';
  }
  return html;
}

/* 从画布/图片源转换字符画 */
function convertToAscii(source, cols, charset, invert, colored){
  const n = charset.length;
  const sw = source.naturalWidth || source.width;
  const sh = source.naturalHeight || source.height;
  const rows = Math.max(1, Math.round(cols * (sh / sw) * 0.58));

  scaleCanvas.width = cols;
  scaleCanvas.height = rows;
  scaleCtx.filter = 'none';
  scaleCtx.fillStyle = '#ffffff';
  scaleCtx.fillRect(0, 0, cols, rows);
  scaleCtx.drawImage(source, 0, 0, cols, rows);

  const data = scaleCtx.getImageData(0, 0, cols, rows).data;

  const lines = [];
  const colorLines = colored ? [] : null;

  for (let y = 0; y < rows; y++){
    let line = '';
    const rowColors = colored ? [] : null;
    for (let x = 0; x < cols; x++){
      const i = (y * cols + x) * 4;
      const r = data[i], g = data[i+1], b = data[i+2];
      let lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (invert) lum = 1 - lum;
      let idx = Math.round(lum * (n - 1));
      idx = Math.max(0, Math.min(n - 1, idx));
      line += charset[idx];
      if (colored) rowColors.push([r, g, b]);
    }
    lines.push(line);
    if (colored) colorLines.push(rowColors);
  }

  return { text: lines.join('\n'), lines, colorLines, cols, rows };
}

/* 把字符画导出为 PNG */
function exportAsciiPNG(res, filename){
  const fontSize = 14;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const charW = mctx.measureText('M').width;
  const lineH = fontSize * 0.95;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(res.cols * charW) + 20;
  canvas.height = Math.ceil(res.rows * lineH) + 20;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f1216';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  if (res.colorLines){
    for (let y = 0; y < res.rows; y++){
      const line = res.lines[y];
      const colors = res.colorLines[y];
      for (let x = 0; x < line.length; x++){
        ctx.fillStyle = `rgb(${colors[x][0]},${colors[x][1]},${colors[x][2]})`;
        ctx.fillText(line[x], 10 + x * charW, 10 + y * lineH);
      }
    }
  } else {
    ctx.fillStyle = '#c9d4df';
    for (let y = 0; y < res.rows; y++){
      ctx.fillText(res.lines[y], 10, 10 + y * lineH);
    }
  }

  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

function downloadText(text, filename){
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ============================================================
   面板1：图片 → 字符画
   ============================================================ */
let srcImg = null;
let lastImageResult = null;
let imgRaf = null;

const fileInput = $('#fileInput');
const dropZone = $('#dropZone');

dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => { if (e.target.files[0]) loadImageFile(e.target.files[0]); });

['dragenter','dragover'].forEach(ev =>
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.add('drag'); }));
['dragleave','drop'].forEach(ev =>
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.remove('drag'); }));
dropZone.addEventListener('drop', e => {
  const f = e.dataTransfer.files[0];
  if (f) loadImageFile(f);
});

document.addEventListener('paste', e => {
  const items = e.clipboardData ? e.clipboardData.items : [];
  for (const it of items){
    if (it.type && it.type.startsWith('image/')){
      loadImageFile(it.getAsFile());
      break;
    }
  }
});

function loadImageFile(file){
  if (!file || !file.type.startsWith('image/')){ toast('请选择图片文件'); return; }
  const url = URL.createObjectURL(file);
  const im = new Image();
  im.onload = () => {
    srcImg = im;
    URL.revokeObjectURL(url);
    $('#fileInfo').textContent = `${im.naturalWidth}×${im.naturalHeight} · ${(file.size/1024).toFixed(1)} KB`;
    updatePreview();
    scheduleImageRender();
  };
  im.onerror = () => { toast('图片加载失败'); URL.revokeObjectURL(url); };
  im.src = url;
}

function updatePreview(){
  if (!srcImg) return;
  const box = $('#previewBox');
  box.style.display = 'flex';
  const c = $('#previewCanvas');
  const maxW = 120, maxH = 80;
  const ratio = Math.min(maxW / srcImg.naturalWidth, maxH / srcImg.naturalHeight, 1);
  c.width = Math.round(srcImg.naturalWidth * ratio);
  c.height = Math.round(srcImg.naturalHeight * ratio);
  c.getContext('2d').drawImage(srcImg, 0, 0, c.width, c.height);
  $('#previewMeta').innerHTML =
    `原图 ${srcImg.naturalWidth}×${srcImg.naturalHeight}<br>预览 ${c.width}×${c.height}`;
}

function scheduleImageRender(){
  if (imgRaf) return;
  imgRaf = requestAnimationFrame(() => { imgRaf = null; renderImage(); });
}

function renderImage(){
  if (!srcImg) return;
  const cols = +$('#cols').value;
  const charset = CHARSETS[$('#charset').value] || CHARSETS.classic;
  const invert = $('#invert').checked;
  const colored = $('#colored').checked;
  const bright = +$('#bright').value;
  const contrast = +$('#contrast').value;

  const sw = srcImg.naturalWidth, sh = srcImg.naturalHeight;
  const rows = Math.max(1, Math.round(cols * (sh / sw) * 0.58));
  const n = charset.length;

  scaleCanvas.width = cols;
  scaleCanvas.height = rows;
  scaleCtx.filter = 'none';
  scaleCtx.fillStyle = '#ffffff';
  scaleCtx.fillRect(0, 0, cols, rows);
  scaleCtx.filter = `brightness(${100 + bright}%) contrast(${100 + contrast}%)`;
  scaleCtx.drawImage(srcImg, 0, 0, cols, rows);
  scaleCtx.filter = 'none';

  const data = scaleCtx.getImageData(0, 0, cols, rows).data;

  const lines = [];
  const colorLines = colored ? [] : null;

  for (let y = 0; y < rows; y++){
    let line = '';
    const rowColors = colored ? [] : null;
    for (let x = 0; x < cols; x++){
      const i = (y * cols + x) * 4;
      const r = data[i], g = data[i+1], b = data[i+2];
      let lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (invert) lum = 1 - lum;
      let idx = Math.round(lum * (n - 1));
      idx = Math.max(0, Math.min(n - 1, idx));
      line += charset[idx];
      if (colored) rowColors.push([r, g, b]);
    }
    lines.push(line);
    if (colored) colorLines.push(rowColors);
  }

  lastImageResult = { text: lines.join('\n'), lines, colorLines, cols, rows };

  const out = $('#asciiOut');
  if (colored) out.innerHTML = asciiToHTML(lastImageResult);
  else out.textContent = lastImageResult.text;

  fitFont(out, cols);
  TP.set($('#stat'), `${cols} × ${rows} 字符 · ${(lastImageResult.text.length / 1024).toFixed(1)} KB`, `${cols} × ${rows} chars · ${(lastImageResult.text.length / 1024).toFixed(1)} KB`);
}

$('#cols').addEventListener('input', e => {
  $('#colsOut').textContent = e.target.value;
  scheduleImageRender();
});
$('#bright').addEventListener('input', e => {
  $('#brightOut').textContent = e.target.value;
  scheduleImageRender();
});
$('#contrast').addEventListener('input', e => {
  $('#contrastOut').textContent = e.target.value;
  scheduleImageRender();
});
['#charset','#invert','#colored'].forEach(sel => {
  $(sel).addEventListener('change', scheduleImageRender);
});

/* 示例图片 */
$('#demoBtn').addEventListener('click', () => {
  const c = document.createElement('canvas');
  c.width = 440; c.height = 300;
  const x = c.getContext('2d');

  const g = x.createLinearGradient(0, 0, 440, 300);
  g.addColorStop(0, '#ff6b6b');
  g.addColorStop(0.5, '#ffd93d');
  g.addColorStop(1, '#4d96ff');
  x.fillStyle = g;
  x.fillRect(0, 0, 440, 300);

  x.fillStyle = 'rgba(0,0,0,.75)';
  x.font = '900 84px "Arial Black", Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('ASCII', 220, 130);

  x.fillStyle = 'rgba(255,255,255,.92)';
  x.font = 'bold 38px sans-serif';
  x.fillText('字符画', 220, 215);

  const im = new Image();
  im.onload = () => {
    srcImg = im;
    $('#fileInfo').textContent = '示例图片 440×300';
    updatePreview();
    scheduleImageRender();
  };
  im.src = c.toDataURL();
});

$('#copyBtn').addEventListener('click', async () => {
  if (!lastImageResult){ toast('还没有生成内容'); return; }
  try {
    await navigator.clipboard.writeText(lastImageResult.text);
    toast('已复制到剪贴板');
  } catch { toast('复制失败，请手动选择文本'); }
});

$('#dlBtn').addEventListener('click', () => {
  if (!lastImageResult){ toast('还没有生成内容'); return; }
  downloadText(lastImageResult.text, 'ascii-art.txt');
});

$('#pngBtn').addEventListener('click', () => {
  if (!lastImageResult){ toast('还没有生成内容'); return; }
  exportAsciiPNG(lastImageResult, 'ascii-art.png');
});

/* ============================================================
   GIF 解析器
   ============================================================ */
function lzwDecode(minCodeSize, data, pixelCount){
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let dict = [];

  function resetDict(){
    dict = [];
    for (let i = 0; i < clearCode; i++) dict[i] = [i];
    dict[clearCode] = [];
    dict[eoiCode] = [];
    codeSize = minCodeSize + 1;
  }
  resetDict();

  const out = [];
  let bitPos = 0;
  let prev = null;

  function readCode(){
    let code = 0;
    for (let i = 0; i < codeSize; i++){
      const byteIdx = (bitPos + i) >> 3;
      if (byteIdx >= data.length) return -1;
      const bit = (data[byteIdx] >> ((bitPos + i) & 7)) & 1;
      code |= bit << i;
    }
    bitPos += codeSize;
    return code;
  }

  while (out.length < pixelCount){
    const code = readCode();
    if (code === -1 || code === eoiCode) break;
    if (code === clearCode){
      resetDict();
      prev = null;
      continue;
    }
    let entry;
    if (code < dict.length){
      entry = dict[code];
    } else if (code === dict.length && prev){
      entry = prev.concat(prev[0]);
    } else {
      break;
    }
    for (let k = 0; k < entry.length; k++) out.push(entry[k]);
    if (prev){
      dict.push(prev.concat(entry[0]));
      if (dict.length === (1 << codeSize) && codeSize < 12) codeSize++;
    }
    prev = entry;
  }
  return out;
}

function deinterlace(pixels, w, h){
  const out = new Uint8Array(w * h);
  const passes = [[0,8],[4,8],[2,4],[1,2]];
  let src = 0;
  for (const [start, step] of passes){
    for (let y = start; y < h; y += step){
      out.set(pixels.subarray(src * w, (src + 1) * w), y * w);
      src++;
    }
  }
  return out;
}

function parseGIF(buffer){
  const bytes = new Uint8Array(buffer);
  let p = 0;
  const readU8 = () => bytes[p++];
  const readU16 = () => { const v = bytes[p] | (bytes[p+1] << 8); p += 2; return v; };
  const readStr = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(bytes[p++]); return s; };

  const sig = readStr(6);
  if (sig !== 'GIF87a' && sig !== 'GIF89a') throw new Error('不是有效的 GIF 文件');

  const sw = readU16();
  const sh = readU16();
  const packed = readU8();
  readU8(); // bgIndex
  readU8(); // aspect

  let globalPalette = null;
  if (packed & 0x80){
    const size = 2 << (packed & 7);
    globalPalette = bytes.slice(p, p + size * 3);
    p += size * 3;
  }

  const frames = [];
  let gce = null;

  function readSubBlocks(){
    const chunks = [];
    let total = 0;
    while (true){
      const len = readU8();
      if (len === 0) break;
      chunks.push(bytes.subarray(p, p + len));
      p += len;
      total += len;
    }
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks){ out.set(c, off); off += c.length; }
    return out;
  }

  while (p < bytes.length){
    const blockType = readU8();
    if (blockType === 0x3B) break; // Trailer

    if (blockType === 0x21){
      const label = readU8();
      if (label === 0xF9){
        const size = readU8();
        const flags = readU8();
        const delay = readU16();
        const transIndex = readU8();
        readU8(); // terminator
        gce = {
          disposal: (flags >> 2) & 7,
          transparent: !!(flags & 1),
          delay: delay * 10,
          transIndex
        };
        if (size !== 4) { /* 非标准，忽略 */ }
      } else {
        readSubBlocks();
      }
    } else if (blockType === 0x2C){
      const left = readU16();
      const top = readU16();
      const iw = readU16();
      const ih = readU16();
      const ipacked = readU8();

      let palette = globalPalette;
      if (ipacked & 0x80){
        const size = 2 << (ipacked & 7);
        palette = bytes.slice(p, p + size * 3);
        p += size * 3;
      }
      if (!palette) throw new Error('GIF 缺少颜色表');

      const interlaced = !!(ipacked & 0x40);
      const minCodeSize = readU8();
      const data = readSubBlocks();
      const pixels = lzwDecode(minCodeSize, data, iw * ih);

      frames.push({
        left, top, width: iw, height: ih,
        palette, pixels, interlaced,
        delay: gce ? gce.delay : 100,
        disposal: gce ? gce.disposal : 0,
        transparent: gce ? gce.transparent : false,
        transIndex: gce ? gce.transIndex : -1
      });
      gce = null;
    } else {
      break;
    }
  }

  return { width: sw, height: sh, frames };
}

/* 把每一帧合成到逻辑屏幕大小的 RGBA 数组 */
function renderGIFFrames(gif){
  const { width: sw, height: sh, frames } = gif;
  const canvas = new Uint8ClampedArray(sw * sh * 4);
  const results = [];
  let prevCanvas = null;

  for (const f of frames){
    if (f.disposal === 3) prevCanvas = canvas.slice();

    let pixels = f.pixels;
    if (f.interlaced) pixels = deinterlace(pixels, f.width, f.height);

    for (let y = 0; y < f.height; y++){
      for (let x = 0; x < f.width; x++){
        const idx = pixels[y * f.width + x];
        if (f.transparent && idx === f.transIndex) continue;
        const cx = f.left + x, cy = f.top + y;
        if (cx >= sw || cy >= sh) continue;
        const o = (cy * sw + cx) * 4;
        canvas[o]     = f.palette[idx * 3];
        canvas[o + 1] = f.palette[idx * 3 + 1];
        canvas[o + 2] = f.palette[idx * 3 + 2];
        canvas[o + 3] = 255;
      }
    }

    results.push({ data: canvas.slice(), delay: f.delay > 0 ? f.delay : 100 });

    if (f.disposal === 2){
      for (let y = 0; y < f.height; y++){
        for (let x = 0; x < f.width; x++){
          const cx = f.left + x, cy = f.top + y;
          if (cx >= sw || cy >= sh) continue;
          const o = (cy * sw + cx) * 4;
          canvas[o + 3] = 0;
        }
      }
    } else if (f.disposal === 3 && prevCanvas){
      canvas.set(prevCanvas);
    }
  }

  return results;
}

/* ============================================================
   面板2：GIF 动画
   ============================================================ */
let gifFramesData = [];   // [{data,delay,width,height}]
let gifSourceSize = { w: 0, h: 0 };
let asciiFrames = [];     // [{text,lines,colorLines,cols,rows,html,delay}]
let gifColoredFlag = false;
let gifPlaying = false;
let gifCurrentFrame = 0;
let gifRafId = null;
let gifLastTime = 0;
let gifAcc = 0;
let gifSpeed = 1;
let gifRebuildTimer = null;

const gifFrameCanvas = document.createElement('canvas');
const gifFrameCtx = gifFrameCanvas.getContext('2d', { willReadFrequently: true });

const gifInput = $('#gifInput');
const gifDrop = $('#gifDrop');

gifDrop.addEventListener('click', () => gifInput.click());
gifInput.addEventListener('change', e => { if (e.target.files[0]) loadGifFile(e.target.files[0]); });

['dragenter','dragover'].forEach(ev =>
  gifDrop.addEventListener(ev, e => { e.preventDefault(); gifDrop.classList.add('drag'); }));
['dragleave','drop'].forEach(ev =>
  gifDrop.addEventListener(ev, e => { e.preventDefault(); gifDrop.classList.remove('drag'); }));
gifDrop.addEventListener('drop', e => {
  const f = e.dataTransfer.files[0];
  if (f) loadGifFile(f);
});

async function loadGifFile(file){
  if (!file || !file.name.toLowerCase().endsWith('.gif')){
    toast('请选择 .gif 文件');
    return;
  }
  try {
    pauseGif();
    $('#gifInfo').textContent = '解析中…';
    const buffer = await file.arrayBuffer();
    const gif = parseGIF(buffer);

    if (!gif.frames.length) throw new Error('GIF 中没有图像帧');

    /* 内存保护：每帧都要存一份宽×高×4 的 RGBA，全量留着很容易把标签页撑死。
       先按总像素预算决定留几帧，再和帧数上限取小值。 */
    const MAX_SIDE = 4096;                 // 单边像素上限
    const PIXEL_BUDGET = 40e6;             // 总像素预算（≈160MB RGBA）
    if (gif.width > MAX_SIDE || gif.height > MAX_SIDE){
      throw new Error(`尺寸过大（${gif.width}×${gif.height}），单边上限 ${MAX_SIDE}px`);
    }
    const perFrame = gif.width * gif.height;
    const budgetFrames = Math.max(1, Math.floor(PIXEL_BUDGET / perFrame));
    const maxFrames = Math.min(300, budgetFrames);
    const frames = gif.frames.length > maxFrames ? gif.frames.slice(0, maxFrames) : gif.frames;
    const truncated = gif.frames.length > maxFrames;

    const rendered = renderGIFFrames({ width: gif.width, height: gif.height, frames });

    gifSourceSize = { w: gif.width, h: gif.height };
    gifFramesData = rendered.map(r => ({
      data: r.data,
      delay: r.delay,
      width: gif.width,
      height: gif.height
    }));

    $('#gifInfo').textContent =
      `${gif.width}×${gif.height} · ${frames.length} 帧` + (truncated ? '（已截断）' : '');

    rebuildGifAscii();
    enableGifControls(true);

    if (truncated) toast(`帧数较多，仅取前 ${maxFrames} 帧`);
  } catch (err){
    console.error(err);
    $('#gifInfo').textContent = '解析失败';
    toast('GIF 解析失败：' + err.message);
    enableGifControls(false);
  }
}

function enableGifControls(on){
  $('#gifPlayBtn').disabled = !on;
  $('#gifResetBtn').disabled = !on;
  $('#gifPngBtn').disabled = !on;
  $('#gifTxtBtn').disabled = !on;
  $('#gifProgress').disabled = !on;
  if (!on){
    $('#gifOut').textContent = '← 先选择一个 GIF 动图';
    $('#gifFrameInfo').textContent = '帧 0 / 0';
    $('#gifStat').textContent = '';
    $('#gifProgress').max = 0;
  }
}

function scheduleGifRebuild(){
  clearTimeout(gifRebuildTimer);
  gifRebuildTimer = setTimeout(rebuildGifAscii, 180);
}

function rebuildGifAscii(){
  if (!gifFramesData.length) return;

  const cols = +$('#gifCols').value;
  const charset = CHARSETS[$('#gifCharset').value] || CHARSETS.classic;
  const invert = $('#gifInvert').checked;
  const colored = $('#gifColored').checked;
  gifColoredFlag = colored;

  const prevFrame = gifCurrentFrame;
  asciiFrames = [];
  gifFrameCanvas.width = gifSourceSize.w;
  gifFrameCanvas.height = gifSourceSize.h;

  for (const f of gifFramesData){
    gifFrameCtx.putImageData(new ImageData(f.data, gifSourceSize.w, gifSourceSize.h), 0, 0);
    const res = convertToAscii(gifFrameCanvas, cols, charset, invert, colored);
    asciiFrames.push({
      ...res,
      html: colored ? asciiToHTML(res) : null,
      delay: f.delay
    });
  }

  gifCurrentFrame = Math.min(prevFrame, asciiFrames.length - 1);
  const progress = $('#gifProgress');
  progress.max = asciiFrames.length - 1;
  progress.value = gifCurrentFrame;

  showGifFrame(gifCurrentFrame);
  fitFont($('#gifOut'), cols);
  $('#gifStat').textContent =
    `${cols} 列 · ${asciiFrames[0].rows} 行 · 共 ${asciiFrames.length} 帧`;
}

function showGifFrame(i){
  if (!asciiFrames.length) return;
  gifCurrentFrame = (i + asciiFrames.length) % asciiFrames.length;
  const res = asciiFrames[gifCurrentFrame];
  const out = $('#gifOut');
  if (gifColoredFlag) out.innerHTML = res.html;
  else out.textContent = res.text;
  $('#gifProgress').value = gifCurrentFrame;
  TP.set($('#gifFrameInfo'), `帧 ${gifCurrentFrame + 1} / ${asciiFrames.length}`, `Frame ${gifCurrentFrame + 1} / ${asciiFrames.length}`);
}

function gifLoop(t){
  if (!gifPlaying) return;
  if (!gifLastTime) gifLastTime = t;
  let dt = t - gifLastTime;
  gifLastTime = t;
  gifAcc += dt * gifSpeed;

  let guard = 0;
  while (guard++ < 10){
    const delay = Math.max(16, asciiFrames[gifCurrentFrame].delay);
    if (gifAcc < delay) break;
    gifAcc -= delay;
    showGifFrame(gifCurrentFrame + 1);
  }
  gifRafId = requestAnimationFrame(gifLoop);
}

function playGif(){
  if (!asciiFrames.length || gifPlaying) return;
  gifPlaying = true;
  gifLastTime = performance.now();
  gifAcc = 0;
  $('#gifPlayBtn').textContent = '⏸ 暂停';
  gifRafId = requestAnimationFrame(gifLoop);
}

function pauseGif(){
  gifPlaying = false;
  if (gifRafId){ cancelAnimationFrame(gifRafId); gifRafId = null; }
  $('#gifPlayBtn').textContent = '▶ 播放';
}

$('#gifPlayBtn').addEventListener('click', () => {
  if (!asciiFrames.length) return;
  if (gifPlaying) pauseGif();
  else playGif();
});

$('#gifResetBtn').addEventListener('click', () => {
  pauseGif();
  showGifFrame(0);
});

$('#gifProgress').addEventListener('input', e => {
  pauseGif();
  showGifFrame(+e.target.value);
});

$('#gifSpeed').addEventListener('input', e => {
  gifSpeed = +e.target.value;
  $('#gifSpeedOut').textContent = gifSpeed.toFixed(1) + 'x';
});

$('#gifCols').addEventListener('input', e => {
  $('#gifColsOut').textContent = e.target.value;
  scheduleGifRebuild();
});
$('#gifCharset').addEventListener('change', scheduleGifRebuild);
$('#gifInvert').addEventListener('change', scheduleGifRebuild);
$('#gifColored').addEventListener('change', scheduleGifRebuild);

$('#gifPngBtn').addEventListener('click', () => {
  if (!asciiFrames.length) return;
  exportAsciiPNG(asciiFrames[gifCurrentFrame], `gif-frame-${gifCurrentFrame + 1}.png`);
});

$('#gifTxtBtn').addEventListener('click', () => {
  if (!asciiFrames.length) return;
  let out = '';
  asciiFrames.forEach((res, i) => {
    out += `=== Frame ${i + 1} / ${asciiFrames.length} (delay ${res.delay}ms) ===\n`;
    out += res.text + '\n\n';
  });
  downloadText(out, 'gif-ascii-frames.txt');
});

/* ============================================================
   面板3：ASCII 编码查询
   ============================================================ */
$('#charIn').addEventListener('input', e => {
  const v = e.target.value;
  const box = $('#charResult');

  if (!v){
    box.innerHTML = '<p class="hint">输入字符后显示十进制 / 十六进制 / 八进制 / 二进制 / UTF-8 字节。</p>';
    return;
  }

  let html = '';
  for (const ch of [...v]){
    const cp = ch.codePointAt(0);
    const utf8 = [...new TextEncoder().encode(ch)]
      .map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    html += `<div class="res-row">
      <span class="rch">${esc(ch)}</span>
      <span>十进制 <b>${cp}</b></span>
      <span>十六进制 <b>0x${cp.toString(16).toUpperCase()}</b></span>
      <span>八进制 <b>0o${cp.toString(8)}</b></span>
      <span>二进制 <b>0b${cp.toString(2)}</b></span>
      <span>UTF-8 <b>${utf8}</b></span>
    </div>`;
  }
  box.innerHTML = html;
});

$('#codeIn').addEventListener('input', e => {
  const raw = e.target.value.trim();
  const box = $('#codeResult');
  if (!raw){ box.textContent = '—'; return; }

  let num = NaN;
  if (/^0x[0-9a-f]+$/i.test(raw))       num = parseInt(raw.slice(2), 16);
  else if (/^0b[01]+$/i.test(raw))       num = parseInt(raw.slice(2), 2);
  else if (/^0o[0-7]+$/i.test(raw))      num = parseInt(raw.slice(2), 8);
  else if (/^\d+$/.test(raw))            num = parseInt(raw, 10);

  if (isNaN(num) || num < 0 || num > 0x10FFFF){
    box.textContent = '无效的编码值';
    return;
  }

  let ch;
  try { ch = String.fromCodePoint(num); }
  catch { box.textContent = '无效的编码值'; return; }

  box.innerHTML = `字符：<b style="color:#7ee787;font-size:18px">${esc(ch)}</b>` +
                  `　U+${num.toString(16).toUpperCase().padStart(4, '0')}`;
});

/* 可打印 ASCII 表 */
(function buildAsciiTable(){
  const grid = $('#asciiTable');
  let html = '';
  for (let c = 32; c <= 126; c++){
    const ch = String.fromCharCode(c);
    html += `<div class="cell" data-c="${c}" title="点击复制">
      <span class="ch">${esc(ch)}</span>
      <span class="dec">${c} · ${c.toString(16).toUpperCase().padStart(2, '0')}</span>
    </div>`;
  }
  grid.innerHTML = html;

  grid.addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const ch = String.fromCharCode(+cell.dataset.c);
    navigator.clipboard.writeText(ch)
      .then(() => toast(`已复制 "${ch}"`))
      .catch(() => toast('复制失败'));
  });
})();

/* 控制字符表 */
(function buildCtrlTable(){
  const names = [
    'NUL','SOH','STX','ETX','EOT','ENQ','ACK','BEL','BS','HT','LF','VT','FF','CR','SO','SI',
    'DLE','DC1','DC2','DC3','DC4','NAK','SYN','ETB','CAN','EM','SUB','ESC','FS','GS','RS','US'
  ];
  const grid = $('#ctrlTable');
  let html = '';
  for (let c = 0; c <= 31; c++){
    html += `<div class="cell" data-c="${c}" title="点击复制转义形式">
      <span class="ch" style="font-size:11px;color:#f0b86e">${names[c]}</span>
      <span class="dec">${c} · ${c.toString(16).toUpperCase().padStart(2, '0')}</span>
    </div>`;
  }
  html += `<div class="cell" data-c="127" title="点击复制转义形式">
    <span class="ch" style="font-size:11px;color:#f0b86e">DEL</span>
    <span class="dec">127 · 7F</span>
  </div>`;
  grid.innerHTML = html;

  grid.addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const c = +cell.dataset.c;
    const escStr = '\\x' + c.toString(16).toUpperCase().padStart(2, '0');
    navigator.clipboard.writeText(escStr)
      .then(() => toast(`已复制 ${escStr}`))
      .catch(() => toast('复制失败'));
  });
})();

/* ============================================================
   面板4：文字 → 字符画
   ============================================================ */
let lastTextResult = null;
let textRaf = null;

function scheduleTextRender(){
  if (textRaf) return;
  textRaf = requestAnimationFrame(() => { textRaf = null; renderTextArt(); });
}

function renderTextArt(){
  const text = $('#textIn').value || 'ASCII';
  const cols = +$('#textCols').value;
  const charset = CHARSETS[$('#textCharset').value] || CHARSETS.classic;
  const fontFamily = $('#textFont').value;
  const bold = $('#textBold').checked;
  const n = charset.length;
  const out = $('#textOut');

  const lines = text.split('\n');
  const measureCtx = document.createElement('canvas').getContext('2d');
  let fontSize = 200;
  const weight = bold ? '900' : '400';

  measureCtx.font = `${weight} ${fontSize}px ${fontFamily}`;
  let maxW = 0;
  for (const l of lines) maxW = Math.max(maxW, measureCtx.measureText(l).width);
  if (maxW > 6000) fontSize = Math.floor(fontSize * 6000 / maxW);

  const font = `${weight} ${fontSize}px ${fontFamily}`;
  const lineH = fontSize * 1.15;
  const pad = 60;

  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = font;
  let textW = 0;
  for (const l of lines) textW = Math.max(textW, ctx.measureText(l).width);

  c.width  = Math.max(240, Math.ceil(textW + pad * 2));
  c.height = Math.ceil(lines.length * lineH + pad * 2);

  ctx.font = font;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => {
    ctx.fillText(l, c.width / 2, pad + i * lineH + lineH / 2);
  });

  const rows = Math.max(1, Math.round(cols * (c.height / c.width) * 0.58));

  scaleCanvas.width = cols;
  scaleCanvas.height = rows;
  scaleCtx.filter = 'none';
  scaleCtx.fillStyle = '#000';
  scaleCtx.fillRect(0, 0, cols, rows);
  scaleCtx.drawImage(c, 0, 0, cols, rows);

  const data = scaleCtx.getImageData(0, 0, cols, rows).data;

  const resultLines = [];
  for (let y = 0; y < rows; y++){
    let line = '';
    for (let x = 0; x < cols; x++){
      const i = (y * cols + x) * 4;
      const lum = (0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2]) / 255;
      let idx = Math.round((1 - lum) * (n - 1));
      idx = Math.max(0, Math.min(n - 1, idx));
      line += charset[idx];
    }
    resultLines.push(line.replace(/\s+$/, ''));
  }

  lastTextResult = {
    text: resultLines.join('\n').replace(/\n+$/, ''),
    lines: resultLines,
    colorLines: null,
    cols,
    rows
  };

  out.textContent = lastTextResult.text;
  fitFont(out, cols);
}

$('#textIn').addEventListener('input', scheduleTextRender);
$('#textCharset').addEventListener('change', scheduleTextRender);
$('#textFont').addEventListener('change', scheduleTextRender);
$('#textBold').addEventListener('change', scheduleTextRender);
$('#textCols').addEventListener('input', e => {
  $('#textColsOut').textContent = e.target.value;
  scheduleTextRender();
});

$('#textCopyBtn').addEventListener('click', async () => {
  if (!lastTextResult){ toast('还没有生成内容'); return; }
  try {
    await navigator.clipboard.writeText(lastTextResult.text);
    toast('已复制到剪贴板');
  } catch { toast('复制失败，请手动选择文本'); }
});

$('#textDlBtn').addEventListener('click', () => {
  if (!lastTextResult){ toast('还没有生成内容'); return; }
  downloadText(lastTextResult.text, 'text-ascii.txt');
});

$('#textPngBtn').addEventListener('click', () => {
  if (!lastTextResult){ toast('还没有生成内容'); return; }
  exportAsciiPNG(lastTextResult, 'text-ascii.png');
});

/* ============================================================
   全局初始化
   ============================================================ */
window.addEventListener('resize', () => {
  fitFont($('#asciiOut'), +$('#cols').value);
  fitFont($('#gifOut'), +$('#gifCols').value);
  fitFont($('#textOut'), +$('#textCols').value);
});

$('#colsOut').textContent = $('#cols').value;
$('#brightOut').textContent = $('#bright').value;
$('#contrastOut').textContent = $('#contrast').value;
$('#gifColsOut').textContent = $('#gifCols').value;
$('#gifSpeedOut').textContent = gifSpeed.toFixed(1) + 'x';
$('#textColsOut').textContent = $('#textCols').value;

renderTextArt();
/* ============================================================
   面板5：图片批次（压缩转换 / 元数据 / 九宫格）
   ============================================================ */
const bItems = [];
let bBusy = false;

const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
const baseName = s => String(s).replace(/\.[^.]+$/, '') || 'image';

function downloadBlob(blob, name){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- EXIF 读取（只处理 JPG 的 APP1） ---------- */
function parseTiff(t){
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const le = t[0] === 0x49 && t[1] === 0x49;
  const u16 = o => dv.getUint16(o, le);
  const u32 = o => dv.getUint32(o, le);
  if (u16(2) !== 42) return null;

  const out = {};
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

  const readIFD = (off, tag) => {
    if (!off || off + 2 > t.length) return;
    const n = u16(off);
    for (let i = 0; i < n; i++){
      const e = off + 2 + i * 12;
      if (e + 12 > t.length) break;
      const id = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      const bytes = (SIZE[type] || 1) * cnt;
      const dOff = bytes > 4 ? u32(e + 8) : e + 8;
      if (dOff + Math.min(bytes, 8) > t.length) continue;
      const val = idx => {
        if (type === 2) return String.fromCharCode(...t.subarray(dOff, dOff + cnt)).replace(/\0[\s\S]*$/, '').trim();
        if (type === 3) return u16(dOff + idx * 2);
        if (type === 4) return u32(dOff + idx * 4);
        if (type === 5) return u32(dOff + idx * 8) / (u32(dOff + idx * 8 + 4) || 1);
        return null;
      };
      tag(id, val, cnt);
    }
  };

  let exifOff = 0, gpsOff = 0;
  readIFD(u32(4), (id, val) => {
    if (id === 0x010F) out.make = val(0);
    if (id === 0x0110) out.model = val(0);
    if (id === 0x0132) out.date = val(0).replace(/:/g, '-').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$1-$2-$3 ');
    if (id === 0x8769) exifOff = val(0);
    if (id === 0x8825) gpsOff = val(0);
  });
  readIFD(exifOff, (id, val) => {
    if (id === 0x9003) out.date = val(0).replace(/:(\d{2}):(\d{2})$/, ' $1:$2');
    if (id === 0xA002) out.px = val(0);
  });

  let latRef = '', lonRef = '', lat = null, lon = null;
  const dms = (val, cnt) => cnt >= 3 ? val(0) + val(1) / 60 + val(2) / 3600 : null;
  readIFD(gpsOff, (id, val, cnt) => {
    if (id === 0x0001) latRef = val(0);
    if (id === 0x0003) lonRef = val(0);
    if (id === 0x0002) lat = dms(val, cnt);
    if (id === 0x0004) lon = dms(val, cnt);
  });
  if (lat != null && lon != null){
    out.gps = `${lat.toFixed(5)}${latRef || ''}, ${lon.toFixed(5)}${lonRef || ''}`;
  }
  return (out.make || out.model || out.date || out.gps) ? out : null;
}

async function readExif(file){
  if (!/jpe?g$/i.test(file.type)) return null;
  try {
    const buf = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer());
    let p = 2;
    while (p + 4 <= buf.length){
      if (buf[p] !== 0xFF) break;
      const marker = buf[p + 1];
      if (marker === 0xDA || marker === 0xD9) break;
      const len = (buf[p + 2] << 8) | buf[p + 3];
      if (marker === 0xE1 && len >= 8 && buf[p + 4] === 0x45 && buf[p + 5] === 0x78 &&
          buf[p + 6] === 0x69 && buf[p + 7] === 0x66){
        return parseTiff(buf.subarray(p + 10, p + 2 + len));
      }
      p += 2 + len;
    }
  } catch (e) { /* 读不到就当没有 */ }
  return null;
}

/* 只删 APP1（Exif/XMP）和注释段，保留 JFIF、ICC 与图像数据 */
async function stripJpegMeta(file){
  const buf = new Uint8Array(await file.arrayBuffer());
  const parts = [buf.subarray(0, 2)];
  let p = 2;
  while (p + 4 <= buf.length){
    if (buf[p] !== 0xFF) return new Blob([buf], { type: 'image/jpeg' });
    const marker = buf[p + 1];
    if (marker === 0xDA){ parts.push(buf.subarray(p)); break; }
    const len = (buf[p + 2] << 8) | buf[p + 3];
    if (marker !== 0xE1 && marker !== 0xFE) parts.push(buf.subarray(p, p + 2 + len));
    p += 2 + len;
  }
  return new Blob(parts, { type: 'image/jpeg' });
}

/* ---------- ZIP（store，不压缩） ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++){
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(u8){
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function makeZip(entries){
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  for (const e of entries){
    const nameB = enc.encode(e.name), crc = crc32(e.data), len = e.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true);
    lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), nameB, e.data);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true); cd.setUint16(12, 0, true);
    cd.setUint16(14, 0, true); cd.setUint32(16, crc, true); cd.setUint32(20, len, true);
    cd.setUint32(24, len, true); cd.setUint16(28, nameB.length, true); cd.setUint16(30, 0, true);
    cd.setUint16(32, 0, true); cd.setUint16(34, 0, true); cd.setUint16(36, 0, true);
    cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), nameB);
    offset += 30 + nameB.length + len;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, entries.length, true); eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, cdSize, true); eocd.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(eocd.buffer)], { type: 'application/zip' });
}

/* ---------- 列表渲染 ---------- */
function exifLine(ex){
  const bits = [];
  const cam = [ex.make, ex.model].filter(Boolean).join(' ');
  if (cam) bits.push(cam);
  if (ex.date) bits.push(ex.date);
  if (ex.gps) bits.push('GPS ' + ex.gps);
  return bits.join(' · ');
}

function bRender(){
  const box = $('#bList');
  if (!bItems.length){
    box.innerHTML = '<div class="empty">还没有图片。拖进来或按 Ctrl+V 粘贴。</div>';
    return;
  }
  box.innerHTML = bItems.map((it, i) => {
    const after = it.out
      ? `${fmtSize(it.file.size)} → <b class="ok">${fmtSize(it.out.blob.size)}</b> · ${it.out.w}×${it.out.h}`
      : `${fmtSize(it.file.size)} · ${it.w ? it.w + '×' + it.h : '读取失败'}`;
    const save = it.out ? Math.round((1 - it.out.blob.size / it.file.size) * 100) : null;
    const ex = it.exif ? exifLine(it.exif) : '';
    return `<div class="brow">
      <img class="bthumb" src="${it.url}" alt="">
      <div class="bmeta">
        <div class="bname">${esc(it.name)}</div>
        <div>${after}${save !== null ? (save >= 0 ? `（−${save}%）` : `（+${-save}%）`) : ''}</div>
        ${ex ? `<div class="bexif">${esc(ex)}</div>` : ''}
      </div>
      <div class="bact">
        ${it.out ? `<button class="btn" data-act="dl" data-i="${i}">下载</button>` : ''}
        ${/jpe?g$/i.test(it.file.type) ? `<button class="btn" data-act="strip" data-i="${i}">清元数据</button>` : ''}
        <button class="btn" data-act="del" data-i="${i}">移出</button>
      </div>
    </div>`;
  }).join('');
}

$('#bList').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const i = +btn.dataset.i, it = bItems[i];
  if (!it) return;
  if (btn.dataset.act === 'dl' && it.out) downloadBlob(it.out.blob, it.out.name);
  if (btn.dataset.act === 'strip'){
    try {
      const blob = await stripJpegMeta(it.file);
      downloadBlob(blob, baseName(it.name) + '-clean.jpg');
      toast(`已导出不含元数据的 JPG（${fmtSize(it.file.size)} → ${fmtSize(blob.size)}）`);
    } catch (err){ toast('清除失败：' + err.message); }
  }
  if (btn.dataset.act === 'del'){
    URL.revokeObjectURL(it.url);
    bItems.splice(i, 1);
    bRender();
  }
});

/* ---------- 添加文件 ---------- */
async function bAdd(files){
  const list = [...files].filter(f => f && f.type && f.type.startsWith('image/'));
  if (!list.length){ toast('没有可用的图片'); return; }
  for (const f of list){
    if (bItems.length >= 30){ toast('一次最多 30 张'); break; }
    const url = URL.createObjectURL(f);
    const img = new Image();
    await new Promise(res => { img.onload = res; img.onerror = res; img.src = url; });
    if (!img.naturalWidth){ URL.revokeObjectURL(url); toast('无法解码：' + f.name); continue; }
    bItems.push({ file: f, name: f.name, url, img, w: img.naturalWidth, h: img.naturalHeight, exif: await readExif(f), out: null });
  }
  TP.set($('#bInfo'), `${bItems.length} 张待处理`, `${bItems.length} queued`);
  bRender();
}

$('#bInput').addEventListener('change', e => { bAdd(e.target.files); e.target.value = ''; });
$('#bDrop').addEventListener('click', () => $('#bInput').click());
['dragenter','dragover'].forEach(ev => $('#bDrop').addEventListener(ev, e => { e.preventDefault(); $('#bDrop').classList.add('drag'); }));
['dragleave','drop'].forEach(ev => $('#bDrop').addEventListener(ev, e => { e.preventDefault(); $('#bDrop').classList.remove('drag'); }));
$('#bDrop').addEventListener('drop', e => bAdd(e.dataTransfer.files));
document.addEventListener('paste', e => {
  if (!$('#panelBatch').classList.contains('active')) return;
  const fs = e.clipboardData ? [...e.clipboardData.files] : [];
  if (fs.length) bAdd(fs);
});

$('#bQuality').addEventListener('input', e => { $('#bQOut').textContent = e.target.value; });
$('#bMax').addEventListener('input', e => { $('#bMaxOut').textContent = e.target.value; });
$('#bClear').addEventListener('click', () => {
  bItems.forEach(it => URL.revokeObjectURL(it.url));
  bItems.length = 0;
  $('#bInfo').textContent = '支持 JPG、PNG、WebP、AVIF';
  bRender();
});

/* ---------- 压缩 / 转格式 ---------- */
$('#bRun').addEventListener('click', async () => {
  if (bBusy) return;
  if (!bItems.length){ toast('先添加图片'); return; }
  bBusy = true;
  const btn = $('#bRun');
  btn.disabled = true; btn.textContent = '处理中…';

  const fmt = $('#bFormat').value;
  const q = +$('#bQuality').value / 100;
  const max = +$('#bMax').value;
  const ext = fmt === 'image/webp' ? 'webp' : fmt === 'image/png' ? 'png' : 'jpg';

  for (const it of bItems){
    let w = it.w, h = it.h;
    if (max > 0){
      const r = Math.min(max / w, max / h, 1);
      w = Math.max(1, Math.round(w * r));
      h = Math.max(1, Math.round(h * r));
    }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    if (fmt === 'image/jpeg'){ cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
    cx.drawImage(it.img, 0, 0, w, h);
    const blob = await new Promise(res => c.toBlob(res, fmt, fmt === 'image/png' ? undefined : q));
    it.out = blob ? { blob, name: baseName(it.name) + '.' + ext, w, h } : null;
  }

  bBusy = false;
  btn.disabled = false; btn.textContent = '开始处理';
  bRender();
  const total = bItems.reduce((s, it) => s + (it.out ? it.out.blob.size : 0), 0);
  toast(`处理完成，合计 ${fmtSize(total)}`);
});

/* ---------- 九宫格切图 ---------- */
$('#bGridRun').addEventListener('click', async () => {
  if (!bItems.length){ toast('先添加图片'); return; }
  const [cs, rs] = $('#bGrid').value.split('x').map(Number);
  const entries = [];
  for (const it of bItems){
    const tw = Math.floor(it.w / cs), th = Math.floor(it.h / rs);
    if (tw < 1 || th < 1){ toast(`${it.name} 太小，切不出 ${cs}×${rs}`); continue; }
    for (let r = 0; r < rs; r++){
      for (let c = 0; c < cs; c++){
        const cv = document.createElement('canvas');
        cv.width = tw; cv.height = th;
        cv.getContext('2d').drawImage(it.img, c * tw, r * th, tw, th, 0, 0, tw, th);
        const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
        if (!blob) continue;
        entries.push({ name: `${baseName(it.name)}-r${r + 1}c${c + 1}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
      }
    }
  }
  if (!entries.length){ toast('没有生成任何切片'); return; }
  const zip = makeZip(entries);
  downloadBlob(zip, `grid-${cs}x${rs}.zip`);
  toast(`已打包 ${entries.length} 张切片`);
});
