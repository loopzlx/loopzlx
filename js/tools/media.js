const $ = s => document.querySelector(s);
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.tab));
});

const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(0) + ' KB';
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function download(blob, name){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ======================= 音频 ======================= */
const A = { buf: null, file: null, dur: 0, sel: null, playing: null };

function drawWave(){
  const cv = $('#aWave');
  const dpr = devicePixelRatio || 1;
  const w = cv.clientWidth, h = 120;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!A.buf) return;
  const data = A.buf.getChannelData(0);
  const step = Math.ceil(data.length / w);
  const mid = h / 2;
  ctx.strokeStyle = 'rgba(120,150,200,.85)';
  ctx.beginPath();
  for (let x = 0; x < w; x++){
    let min = 1, max = -1;
    for (let i = 0; i < step; i++){
      const v = data[x * step + i] || 0;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    ctx.moveTo(x + .5, mid - max * (mid - 6));
    ctx.lineTo(x + .5, mid - min * (mid - 6));
  }
  ctx.stroke();
  if (A.sel){
    const [a, b] = A.sel;
    ctx.fillStyle = 'rgba(59,130,246,.22)';
    ctx.fillRect(a * w, 0, (b - a) * w, h);
    ctx.strokeStyle = 'rgba(59,130,246,.9)';
    ctx.beginPath(); ctx.moveTo(a * w, 0); ctx.lineTo(a * w, h); ctx.moveTo(b * w, 0); ctx.lineTo(b * w, h); ctx.stroke();
  }
}
window.addEventListener('resize', drawWave);

let dragFrom = null;
$('#aWave').addEventListener('pointerdown', e => {
  if (!A.buf) return;
  const r = e.currentTarget.getBoundingClientRect();
  dragFrom = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  A.sel = [dragFrom, dragFrom];
  drawWave();
});
window.addEventListener('pointermove', e => {
  if (dragFrom === null || !A.buf) return;
  const r = $('#aWave').getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  A.sel = [Math.min(dragFrom, p), Math.max(dragFrom, p)];
  drawWave();
});
window.addEventListener('pointerup', () => {
  if (dragFrom === null) return;
  dragFrom = null;
  if (!A.sel || A.sel[1] - A.sel[0] < 0.004) A.sel = null;
  else {
    $('#aStart').value = (A.sel[0] * A.dur).toFixed(2);
    $('#aEnd').value = (A.sel[1] * A.dur).toFixed(2);
  }
  drawWave();
});

async function loadAudioFile(file){
  A.file = file;
  $('#aMeta').innerHTML = TP('读取中… ', 'Reading… ') + file.name;
  const ab = await file.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    A.buf = await ctx.decodeAudioData(ab.slice(0));
  } catch(e){
    $('#aMeta').innerHTML = `<span style="color:var(--bad)">这个文件解不出音轨：${file.name}（浏览器不支持该编码，试试 mp3 / wav / m4a）</span>`;
    ctx.close();
    return;
  }
  ctx.close();
  A.dur = A.buf.duration;
  A.sel = null;
  $('#aWork').style.display = '';
  $('#aStart').value = 0;
  $('#aEnd').value = A.dur.toFixed(2);
  $('#aStart').max = $('#aEnd').max = A.dur.toFixed(2);
  $('#aMeta').innerHTML = `<span><b>${file.name}</b></span>
    <span>时长 <b>${fmtTime(A.dur)}</b></span>
    <span>采样率 <b>${A.buf.sampleRate} Hz</b></span>
    <span>声道 <b>${A.buf.numberOfChannels}</b></span>
    <span>大小 <b>${fmtSize(file.size)}</b></span>`;
  requestAnimationFrame(drawWave);
}

function cropBuffer(buf, start, end){
  const sr = buf.sampleRate;
  const s = Math.max(0, Math.floor(start * sr));
  const e = Math.min(buf.length, Math.floor(end * sr));
  const len = Math.max(1, e - s);
  const out = new AudioBuffer({ length: len, numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  for (let c = 0; c < buf.numberOfChannels; c++){
    out.copyToChannel(buf.getChannelData(c).subarray(s, e), c);
  }
  return out;
}
function applyGainFade(buf, gainDb, fadeIn, fadeOut){
  const g = Math.pow(10, gainDb / 20);
  const sr = buf.sampleRate;
  const fi = Math.floor(fadeIn * sr), fo = Math.floor(fadeOut * sr);
  for (let c = 0; c < buf.numberOfChannels; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++){
      let k = g;
      if (fi && i < fi) k *= i / fi;
      if (fo && i > d.length - fo) k *= (d.length - i) / fo;
      d[i] *= k;
    }
  }
  return buf;
}
function trimSilence(buf, threshold = 0.01, pad = 0.05){
  const sr = buf.sampleRate;
  let first = -1, last = -1;
  for (let c = 0; c < buf.numberOfChannels; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++){ if (Math.abs(d[i]) > threshold){ first = i; break; } }
    for (let i = d.length - 1; i >= 0; i--){ if (Math.abs(d[i]) > threshold){ last = i; break; } }
    if (first >= 0) break;
  }
  if (first < 0 || last <= first) return buf;
  const s = Math.max(0, first - Math.floor(pad * sr));
  const e = Math.min(buf.length, last + Math.floor(pad * sr));
  return cropBuffer(buf, s / sr, e / sr);
}
function normalizeBuffer(buf, targetDb = -1){
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++){ const v = Math.abs(d[i]); if (v > peak) peak = v; }
  }
  if (!peak) return buf;
  const g = Math.pow(10, targetDb / 20) / peak;
  for (let c = 0; c < buf.numberOfChannels; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= g;
  }
  return buf;
}
function reverseBuffer(buf){
  for (let c = 0; c < buf.numberOfChannels; c++) buf.getChannelData(c).reverse();
  return buf;
}
/* 中置消除：人声通常混在中置，左右相减能把它压掉，副作用是低频也会变薄 */
function removeCenter(buf){
  if (buf.numberOfChannels < 2) return buf;
  const l = buf.getChannelData(0), r = buf.getChannelData(1);
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: 2, sampleRate: buf.sampleRate });
  const a = new Float32Array(buf.length);
  for (let i = 0; i < l.length; i++) a[i] = (l[i] - r[i]) * 0.707;
  out.copyToChannel(a, 0);
  out.copyToChannel(a, 1);
  return out;
}
function toMono(buf){
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: 1, sampleRate: buf.sampleRate });
  const mix = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < buf.length; i++) mix[i] += d[i] / buf.numberOfChannels;
  }
  out.copyToChannel(mix, 0);
  return out;
}
function toStereo(buf){
  if (buf.numberOfChannels >= 2) return buf;
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: 2, sampleRate: buf.sampleRate });
  const d = buf.getChannelData(0);
  out.copyToChannel(d, 0); out.copyToChannel(d, 1);
  return out;
}
async function resampleBuffer(buf, rate, speed){
  const target = Math.round(rate * speed);
  const len = Math.max(1, Math.round(buf.length * (rate / buf.sampleRate) / speed));
  const ctx = new OfflineAudioContext(buf.numberOfChannels, len, rate);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = target / rate;
  src.connect(ctx.destination);
  src.start();
  return await ctx.startRendering();
}
function encodeWav(buf){
  const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
  const bytes = 44 + len * ch * 2;
  const ab = new ArrayBuffer(bytes);
  const v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, bytes - 8, true); w(8, 'WAVE');
  w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, ch, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++){
    for (let c = 0; c < ch; c++){
      let s = Math.max(-1, Math.min(1, chans[c][i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([ab], { type: 'audio/wav' });
}

let lameReady = null;
function loadLame(){
  if (lameReady) return lameReady;
  lameReady = new Promise(resolve => {
    const s = document.createElement('script');
    s.src = '../../js/vendor/lame.min.js';
    s.onload = () => resolve(typeof lamejs !== 'undefined');
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
  return lameReady;
}
async function encodeMp3(buf, kbps = 192){
  const ok = await loadLame();
  if (!ok) throw new Error('MP3 编码器加载失败（离线环境），请选 WAV');
  const enc = new lamejs.Mp3Encoder(buf.numberOfChannels > 1 ? 2 : 1, buf.sampleRate, kbps);
  const chans = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
  const toI16 = f => { const a = new Int16Array(f.length); for (let i = 0; i < f.length; i++){ const s = Math.max(-1, Math.min(1, f[i])); a[i] = s < 0 ? s * 0x8000 : s * 0x7fff; } return a; };
  const L = toI16(chans[0]), R = chans[1] ? toI16(chans[1]) : null;
  const block = 1152, out = [];
  for (let i = 0; i < L.length; i += block){
    const l = L.subarray(i, i + block);
    const r = R ? R.subarray(i, i + block) : null;
    const b = R ? enc.encodeBuffer(l, r) : enc.encodeBuffer(l);
    if (b.length) out.push(new Int8Array(b));
  }
  const end = enc.flush();
  if (end.length) out.push(new Int8Array(end));
  return new Blob(out, { type: 'audio/mpeg' });
}

async function buildAudio(){
  if (!A.buf) throw new Error('先选文件');
  let start = parseFloat($('#aStart').value) || 0;
  let end = parseFloat($('#aEnd').value) || A.dur;
  if (end <= start) throw new Error('结束时间要大于开始时间');
  let buf = cropBuffer(A.buf, start, end);
  if ($('#aTrim').checked) buf = trimSilence(buf, Number($('#aThr').value));
  buf = applyGainFade(buf, parseFloat($('#aGain').value) || 0, parseFloat($('#aIn').value) || 0, parseFloat($('#aOut').value) || 0);
  if ($('#aNorm').checked) normalizeBuffer(buf, -1);
  if ($('#aRev').checked) reverseBuffer(buf);
  if ($('#aVocal').checked) buf = removeCenter(buf);
  const ch = $('#aChan').value;
  if (ch === 'mono') buf = toMono(buf);
  if (ch === 'stereo') buf = toStereo(buf);
  const rate = Number($('#aRate').value) || buf.sampleRate;
  const speed = Math.max(0.25, Math.min(4, parseFloat($('#aSpeed').value) || 1));
  if (rate !== buf.sampleRate || speed !== 1) buf = await resampleBuffer(buf, rate, speed);
  return buf;
}

$('#aPlay').onclick = async () => {
  try {
    if (A.playing) { A.playing.stop(); A.playing = null; }
    const buf = await buildAudio();
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    src.buffer = buf; src.connect(ctx.destination); src.start();
    A.playing = src;
    src.onended = () => { ctx.close(); A.playing = null; };
    $('#aProg').style.width = '100%';
  } catch(e){ alert(e.message); }
};
$('#aExport').onclick = async () => {
  try {
    $('#aExport').disabled = true;
    $('#aProg').style.width = '30%';
    const buf = await buildAudio();
    const fmt = $('#aFmt').value;
    const kbps = Number($('#aBr').value) || 192;
    let blob, name = (A.file?.name || 'audio').replace(/\.[^.]+$/, '');
    if (fmt === 'mp3') blob = await encodeMp3(buf, kbps);
    else blob = encodeWav(buf);
    const ext = fmt === 'mp3' ? 'mp3' : 'wav';
    $('#aProg').style.width = '100%';
    $('#aOut').innerHTML = '';
    const b = document.createElement('button');
    b.className = 'act';
    TP.set(b, `下载 ${name}-edit.${ext} · ${fmtSize(blob.size)}`, `Download ${name}-edit.${ext} · ${fmtSize(blob.size)}`);
    b.onclick = () => download(blob, `${name}-edit.${ext}`);
    $('#aOut').appendChild(b);
    const info = document.createElement('span');
    info.className = 'hint';
    TP.set(info, `时长 ${buf.duration.toFixed(2)} 秒 · ${buf.sampleRate} Hz · ${buf.numberOfChannels} 声道${fmt === 'mp3' ? ' · ' + kbps + ' kbps' : ''}`, `${buf.duration.toFixed(2)}s · ${buf.sampleRate} Hz · ${buf.numberOfChannels} ch${fmt === 'mp3' ? ' · ' + kbps + ' kbps' : ''}`);
    $('#aOut').appendChild(info);
    download(blob, `${name}-edit.${ext}`);
  } catch(e){
    alert(e.message);
    $('#aProg').style.width = '0';
  } finally {
    $('#aExport').disabled = false;
  }
};
$('#aDrop').onclick = () => $('#aFile').click();
$('#aFile').onchange = e => { if (e.target.files[0]) loadAudioFile(e.target.files[0]); };
['#aDrop'].forEach(sel => {
  const el = $(sel);
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', e => {
    e.preventDefault(); el.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) loadAudioFile(f);
  });
});

/* ======================= 视频 ======================= */
const V = { file: null, dur: 0, w: 0, h: 0, rec: null, running: false, blob: null };

function vLog(msg){
  const el = $('#vLog');
  el.style.display = '';
  el.textContent += msg + '\n';
  el.scrollTop = el.scrollHeight;
}

async function loadVideoFile(file){
  V.file = file;
  const url = URL.createObjectURL(file);
  const v = $('#vPrev');
  v.src = url;
  v.muted = false;
  await new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 3000); });
  // MediaRecorder 生成的 webm 常常没写时长，靠 seek 逼浏览器补上
  if (!isFinite(v.duration) || v.duration === 0){
    v.currentTime = 1e6;
    await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); });
    v.currentTime = 0;
  }
  V.dur = isFinite(v.duration) ? v.duration : 0;
  V.w = v.videoWidth; V.h = v.videoHeight;
  $('#vWork').style.display = '';
  $('#vStart').value = 0;
  $('#vEnd').value = V.dur.toFixed(2);
  $('#vStart').max = $('#vEnd').max = V.dur.toFixed(2);
  const bitrate = file.size * 8 / V.dur / 1000;
  $('#vMeta').innerHTML = `<span><b>${file.name}</b></span>
    <span>时长 <b>${fmtTime(V.dur)}</b></span>
    <span>分辨率 <b>${V.w}×${V.h}</b></span>
    <span>码率 <b>${bitrate.toFixed(0)} kbps</b></span>
    <span>大小 <b>${fmtSize(file.size)}</b></span>`;
  $('#vBr').value = Math.max(300, Math.round(bitrate * 0.6 / 100) * 100);
  $('#vOut').innerHTML = '';
}

function pickMime(fmt){
  const cands = fmt === 'mp4'
    ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4']
    : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return cands.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

$('#vGo').onclick = async () => {
  if (!V.file) return;
  const v = $('#vPrev');
  const start = parseFloat($('#vStart').value) || 0;
  const end = parseFloat($('#vEnd').value) || V.dur;
  if (end <= start) return alert('结束时间要大于开始时间');
  const targetH = Number($('#vH').value);
  const crop = $('#vCrop').value;
  const crMap = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5 };
  const outRatio = crMap[crop] || (V.w / V.h);
  let sx = 0, sy = 0, sw = V.w, sh = V.h;
  if (crMap[crop]){
    if (V.w / V.h > outRatio) { sw = V.h * outRatio; sh = V.h; }
    else { sw = V.w; sh = V.w / outRatio; }
    sx = (V.w - sw) / 2;
    sy = (V.h - sh) / 2;
  }
  const H = Math.round((targetH || (crMap[crop] ? sh : V.h)) / 2) * 2;
  const W = Math.round(H * outRatio / 2) * 2;
  const fps = Number($('#vFps').value) || 30;
  const kbps = Math.max(200, Number($('#vBr').value) || 1500);
  const speed = Number($('#vSpeed').value) || 1;
  const mute = $('#vAudio').value === 'mute';
  const fmt = $('#vFmt').value;
  const mime = pickMime(fmt);
  if (!mime) return alert('这个浏览器不支持录制 ' + fmt.toUpperCase());

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const stream = canvas.captureStream(fps);

  v.pause();
  v.currentTime = start;
  v.playbackRate = speed;
  v.muted = mute;
  await new Promise(r => v.onseeked = r);

  if (!mute){
    try {
      const ms = v.captureStream ? v.captureStream() : v.mozCaptureStream();
      const at = ms.getAudioTracks()[0];
      if (at) stream.addTrack(at);
    } catch(e){ vLog('音轨接入失败，将输出无声视频：' + e.message); }
  }

  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: kbps * 1000, audioBitsPerSecond: 128000 });
  V.rec = rec;
  const chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise(r => rec.onstop = r);

  V.running = true;
  $('#vGo').disabled = true; $('#vCancel').disabled = false;
  $('#vState').textContent = '录制中…';
  $('#vLog').textContent = '';
  vLog(`参数：${W}×${H} · ${fps}fps · ${kbps}kbps · ${mime} · ${speed}×`);

  rec.start(500);
  await v.play();

  const span = end - start;
  await new Promise(resolve => {
    const tick = () => {
      if (!V.running) return resolve();
      ctx.drawImage(v, sx, sy, sw, sh, 0, 0, W, H);
      const p = Math.min(1, (v.currentTime - start) / span);
      $('#vProg').style.width = (p * 100).toFixed(1) + '%';
      TP.set($('#vState'), `处理中 ${Math.round(p * 100)}% · ${fmtTime(Math.max(0, v.currentTime - start))} / ${fmtTime(span)}`, `Encoding ${Math.round(p * 100)}% · ${fmtTime(Math.max(0, v.currentTime - start))} / ${fmtTime(span)}`);
      if (v.currentTime >= end - 0.02 || v.ended) return resolve();
      requestAnimationFrame(tick);
    };
    tick();
  });

  v.pause();
  rec.stop();
  await done;
  V.running = false;
  $('#vGo').disabled = false; $('#vCancel').disabled = true;
  $('#vProg').style.width = '100%';

  const blob = new Blob(chunks, { type: mime });
  V.blob = blob;
  $('#vState').textContent = '完成';
  const name = (V.file.name || 'video').replace(/\.[^.]+$/, '');
  const ext = fmt;
  const ratio = ((1 - blob.size / V.file.size) * 100).toFixed(0);
  $('#vInfo').innerHTML = `输出 <b>${fmtSize(blob.size)}</b> · 原文件 <b>${fmtSize(V.file.size)}</b> · ${ratio > 0 ? '减少 ' + ratio + '%' : '增加了 ' + Math.abs(ratio) + '%'}`;
  $('#vOut').innerHTML = '';
  const b = document.createElement('button');
  b.className = 'act';
  TP.set(b, `下载 ${name}-compressed.${ext} · ${fmtSize(blob.size)}`, `Download ${name}-compressed.${ext} · ${fmtSize(blob.size)}`);
  b.onclick = () => download(blob, `${name}-compressed.${ext}`);
  $('#vOut').appendChild(b);
  vLog('完成：' + fmtSize(blob.size));
};

$('#vSnap').onclick = () => {
  const v = $('#vPrev');
  if (!v.videoWidth) return alert('先选一个视频');
  const c = document.createElement('canvas');
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const name = (V.file?.name || 'video').replace(/\.[^.]+$/, '');
  const stamp = v.currentTime.toFixed(2);
  c.toBlob(b => {
    download(b, `${name}-frame-${stamp}s.png`);
    const info = document.createElement('span');
    info.className = 'hint';
    TP.set(info, `已截取 ${stamp}s 处画面 · ${c.width}×${c.height} · ${fmtSize(b.size)}`, `Grabbed frame at ${stamp}s · ${c.width}×${c.height} · ${fmtSize(b.size)}`);
    $('#vOut').appendChild(info);
  }, 'image/png');
};

$('#vCancel').onclick = () => {
  V.running = false;
  try { V.rec?.stop(); } catch(e){}
  $('#vPrev').pause();
  $('#vGo').disabled = false; $('#vCancel').disabled = true;
  $('#vState').textContent = '已取消';
};
$('#vDrop').onclick = () => $('#vFile').click();
$('#vFile').onchange = e => { if (e.target.files[0]) loadVideoFile(e.target.files[0]); };
{
  const el = $('#vDrop');
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', e => {
    e.preventDefault(); el.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) loadVideoFile(f);
  });
}

/* ======================= GIF 编码 ======================= */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++){
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf){
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function medianCut(hist, maxColors){
  const info = box => {
    const mins = [31, 31, 31], maxs = [0, 0, 0];
    for (const k of box.keys){
      const c = [(k >> 10) & 31, (k >> 5) & 31, k & 31];
      for (let i = 0; i < 3; i++){ if (c[i] < mins[i]) mins[i] = c[i]; if (c[i] > maxs[i]) maxs[i] = c[i]; }
    }
    const ranges = [maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2]];
    const axis = ranges.indexOf(Math.max(...ranges));
    return { axis, range: ranges[axis] };
  };
  const boxes = [{ keys: [...hist.keys()] }];
  while (boxes.length < maxColors){
    let bi = -1, best = 0;
    for (let i = 0; i < boxes.length; i++){
      if (boxes[i].keys.length < 2) continue;
      const inf = info(boxes[i]);
      if (inf.range > best){ best = inf.range; bi = i; }
    }
    if (bi < 0 || best === 0) break;
    const box = boxes[bi];
    const axis = info(box).axis;
    const shift = axis === 0 ? 10 : axis === 1 ? 5 : 0;
    box.keys.sort((a, b) => ((a >> shift) & 31) - ((b >> shift) & 31));
    let total = 0;
    for (const k of box.keys) total += hist.get(k);
    let acc = 0, cut = box.keys.length - 1;
    for (let i = 0; i < box.keys.length - 1; i++){
      acc += hist.get(box.keys[i]);
      if (acc >= total / 2){ cut = i + 1; break; }
    }
    cut = Math.max(1, Math.min(box.keys.length - 1, cut));
    boxes.splice(bi, 1, { keys: box.keys.slice(0, cut) }, { keys: box.keys.slice(cut) });
  }
  const palette = [], lut = new Int16Array(32768).fill(-1);
  for (const box of boxes){
    let r = 0, g = 0, b = 0, tot = 0;
    for (const k of box.keys){
      const c = hist.get(k) || 1;
      r += ((k >> 10) & 31) * c; g += ((k >> 5) & 31) * c; b += (k & 31) * c; tot += c;
    }
    const idx = palette.length;
    palette.push([Math.round(r / tot * 255 / 31), Math.round(g / tot * 255 / 31), Math.round(b / tot * 255 / 31)]);
    for (const k of box.keys) lut[k] = idx;
  }
  while (palette.length < 256) palette.push([0, 0, 0]);
  return { palette, lut };
}

function quantizeFrame(rgba){
  const n = rgba.length / 4;
  const hist = new Map();
  for (let i = 0; i < n; i++){
    const k = ((rgba[i * 4] >> 3) << 10) | ((rgba[i * 4 + 1] >> 3) << 5) | (rgba[i * 4 + 2] >> 3);
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  const { palette, lut } = medianCut(hist, 256);
  const index = new Uint8Array(n);
  for (let i = 0; i < n; i++){
    const k = ((rgba[i * 4] >> 3) << 10) | ((rgba[i * 4 + 1] >> 3) << 5) | (rgba[i * 4 + 2] >> 3);
    index[i] = lut[k] < 0 ? 0 : lut[k];
  }
  return { palette, index };
}

function lzwEncode(pixels, minCodeSize){
  const clear = 1 << minCodeSize, eoi = clear + 1;
  let dict = new Map(), next = eoi + 1, codeSize = minCodeSize + 1;
  const out = [];
  let cur = 0, bits = 0;
  const emit = code => {
    cur |= code << bits;
    bits += codeSize;
    while (bits >= 8){ out.push(cur & 255); cur >>= 8; bits -= 8; }
  };
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++){
    const k = pixels[i];
    const key = (prefix << 8) | k;
    if (dict.has(key)){ prefix = dict.get(key); continue; }
    emit(prefix);
    if (next < 4096){
      dict.set(key, next);
      if (next === (1 << codeSize) && codeSize < 12) codeSize++;
      next++;
    } else {
      emit(clear);
      dict = new Map();
      next = eoi + 1;
      codeSize = minCodeSize + 1;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out.push(cur & 255);
  return out;
}

function gifEncode(frames, w, h, delayMs){
  const out = [];
  const str = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
  const u16 = v => out.push(v & 255, (v >> 8) & 255);
  str('GIF89a');
  u16(w); u16(h);
  out.push(0x70, 0, 0);
  out.push(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); out.push(3, 1); u16(0); out.push(0);
  const delay = Math.max(2, Math.round(delayMs / 10));
  for (const fr of frames){
    out.push(0x21, 0xF9, 4, 0x04); u16(delay); out.push(0, 0);
    out.push(0x2C); u16(0); u16(0); u16(w); u16(h); out.push(0x80 | 0x07);
    for (let i = 0; i < 256; i++){
      const c = fr.palette[i] || [0, 0, 0];
      out.push(c[0], c[1], c[2]);
    }
    out.push(8);
    const data = lzwEncode(fr.index, 8);
    for (let i = 0; i < data.length; i += 255){
      const blk = data.slice(i, i + 255);
      out.push(blk.length);
      for (const b of blk) out.push(b);
    }
    out.push(0);
  }
  out.push(0x3B);
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

$('#vGif').onclick = async () => {
  if (!V.file) return alert('先选一个视频');
  const v = $('#vPrev');
  const start = parseFloat($('#vStart').value) || 0;
  let end = parseFloat($('#vEnd').value) || V.dur;
  if (end <= start) return alert('结束时间要大于开始时间');
  if (end - start > 8){
    end = start + 8;
    $('#vEnd').value = end.toFixed(2);
  }
  const w = Number($('#gifW').value) || 480;
  const fps = Number($('#gifFps').value) || 12;
  const h = Math.max(2, Math.round(w * V.h / V.w / 2) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  $('#vGif').disabled = true;
  $('#vState').textContent = '采集帧…';
  v.pause();
  v.currentTime = start;
  await new Promise(r => { v.onseeked = r; setTimeout(r, 800); });
  v.playbackRate = 1;

  const frames = [];
  const gap = 1000 / fps;
  const total = Math.min(200, Math.ceil((end - start) * fps));
  v.pause();
  for (let i = 0; i < total; i++){
    const t = start + i / fps;
    if (t >= end) break;
    v.currentTime = t;
    await new Promise(r => { v.onseeked = r; setTimeout(r, 500); });
    ctx.drawImage(v, 0, 0, w, h);
    frames.push(quantizeFrame(ctx.getImageData(0, 0, w, h).data));
    $('#vProg').style.width = (((i + 1) / total) * 100).toFixed(1) + '%';
  }
  $('#vState').textContent = '编码 GIF…';
  await new Promise(r => setTimeout(r, 30));
  const blob = gifEncode(frames, w, h, gap);
  const name = (V.file.name || 'video').replace(/\.[^.]+$/, '');
  TP.set($('#vState'), `GIF 完成 · ${frames.length} 帧`, `GIF done · ${frames.length} frames`);
  $('#vProg').style.width = '100%';
  const b = document.createElement('button');
  b.className = 'act';
  TP.set(b, `下载 ${name}.gif · ${fmtSize(blob.size)}`, `Download ${name}.gif · ${fmtSize(blob.size)}`);
  b.onclick = () => download(blob, `${name}.gif`);
  $('#vOut').innerHTML = '';
  $('#vOut').appendChild(b);
  const info = document.createElement('span');
  info.className = 'hint';
  info.textContent = `${w}×${h} · ${fps}fps · ${frames.length} 帧`;
  $('#vOut').appendChild(info);
  $('#vGif').disabled = false;
};

/* ======================= 批量 ======================= */
const B = { files: [], busy: false };

function bRender(){
  const box = $('#bList');
  if (!B.files.length){
    box.innerHTML = '<div class="hint">还没有文件</div>';
    return;
  }
  box.innerHTML = B.files.map((f, i) =>
    `<div class="row" style="justify-content:space-between;background:var(--bg3);border:1px solid var(--line);border-radius:8px;padding:6px 10px">
      <span class="hint" style="color:var(--fg)">${f.name}</span>
      <span class="row" style="gap:12px">
        <span class="hint">${fmtSize(f.size)}</span>
        <button data-del="${i}" style="background:none;border:1px solid var(--line);color:var(--dim);border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer">移除</button>
      </span>
    </div>`).join('');
}
$('#bList').addEventListener('click', e => {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  B.files.splice(Number(b.dataset.del), 1);
  bRender();
});
function bAdd(list){
  for (const f of list){
    if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(f.name)) continue;
    if (B.files.some(x => x.name === f.name && x.size === f.size)) continue;
    B.files.push(f);
  }
  if (B.files.length > 20) B.files = B.files.slice(0, 20);
  bRender();
}
$('#bDrop').onclick = () => $('#bFile').click();
$('#bFile').onchange = e => { bAdd([...e.target.files]); e.target.value = ''; };
{
  const el = $('#bDrop');
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', e => {
    e.preventDefault(); el.classList.remove('over');
    bAdd([...e.dataTransfer.files]);
  });
}
$('#bClear').onclick = () => { B.files = []; bRender(); $('#bOut').innerHTML = ''; $('#bProg').style.width = '0'; };
bRender();

async function bDecode(file){
  const ab = await file.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    return await ctx.decodeAudioData(ab.slice(0));
  } finally { ctx.close(); }
}
async function bProcess(buf){
  let out = buf;
  if ($('#bTrim').checked) out = trimSilence(out, 0.01);
  out = applyGainFade(out, parseFloat($('#bGain').value) || 0, 0, 0);
  if ($('#bNorm').checked) normalizeBuffer(out, -1);
  if ($('#bVocal').checked) out = removeCenter(out);
  const ch = $('#bChan').value;
  if (ch === 'mono') out = toMono(out);
  if (ch === 'stereo') out = toStereo(out);
  const rate = Number($('#bRate').value) || out.sampleRate;
  const speed = Math.max(0.25, Math.min(4, parseFloat($('#bSpeed').value) || 1));
  if (rate !== out.sampleRate || speed !== 1) out = await resampleBuffer(out, rate, speed);
  return out;
}
async function bEncode(buf, name, fmt){
  const base = name.replace(/\.[^.]+$/, '');
  if (fmt === 'mp3'){
    const kbps = Number($('#bBr').value) || 192;
    try { return { name: base + '.mp3', blob: await encodeMp3(buf, kbps) }; }
    catch(e){ return { name: base + '.wav', blob: encodeWav(buf) }; }
  }
  return { name: base + '.wav', blob: encodeWav(buf) };
}
function makeZip(items){
  const chunks = [], central = [], enc = new TextEncoder();
  let offset = 0;
  for (const it of items){
    const nameB = enc.encode(it.name);
    const crc = crc32(it.data);
    const local = new Uint8Array(30 + nameB.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, it.data.length, true); dv.setUint32(22, it.data.length, true);
    dv.setUint16(26, nameB.length, true);
    local.set(nameB, 30);
    chunks.push(local, it.data);
    const cd = new Uint8Array(46 + nameB.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, it.data.length, true); cv.setUint32(24, it.data.length, true);
    cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true);
    cd.set(nameB, 46);
    central.push(cd);
    offset += local.length + it.data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, items.length, true); ev.setUint16(10, items.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, end], { type: 'application/zip' });
}

$('#bZip').onclick = async () => {
  if (!B.files.length || B.busy) return;
  B.busy = true;
  $('#bZip').disabled = true;
  $('#bOut').innerHTML = '';
  const fmt = $('#bFmt').value;
  const items = [];
  try {
    for (let i = 0; i < B.files.length; i++){
      const f = B.files[i];
      $('#bProg').style.width = ((i / B.files.length) * 100).toFixed(1) + '%';
      try {
        const buf = await bProcess(await bDecode(f));
        const { name, blob } = await bEncode(buf, f.name, fmt);
        items.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
      } catch(e){
        console.warn('skip', f.name, e.message);
      }
    }
    $('#bProg').style.width = '100%';
    if (!items.length) throw new Error('没有可导出的文件');
    const zip = makeZip(items);
    const b = document.createElement('button');
    b.className = 'act';
    b.textContent = `下载 batch-audio.zip · ${items.length} 个 · ${fmtSize(zip.size)}`;
    b.onclick = () => download(zip, 'batch-audio.zip');
    $('#bOut').innerHTML = '';
    $('#bOut').appendChild(b);
  } catch(e){
    alert(e.message);
  } finally {
    B.busy = false;
    $('#bZip').disabled = false;
  }
};

$('#bJoin').onclick = async () => {
  if (B.files.length < 2 || B.busy) return alert('至少放两个文件');
  B.busy = true;
  $('#bJoin').disabled = true;
  $('#bOut').innerHTML = '';
  try {
    const bufs = [];
    for (let i = 0; i < B.files.length; i++){
      $('#bProg').style.width = ((i / B.files.length) * 100).toFixed(1) + '%';
      bufs.push(await bProcess(await bDecode(B.files[i])));
    }
    const sr = Math.max(...bufs.map(b => b.sampleRate));
    const ch = Math.max(...bufs.map(b => b.numberOfChannels));
    const len = bufs.reduce((a, b) => a + Math.ceil(b.duration * sr), 0);
    const merged = new AudioBuffer({ length: len, numberOfChannels: ch, sampleRate: sr });
    let pos = 0;
    for (const b of bufs){
      for (let c = 0; c < ch; c++){
        const src = b.getChannelData(Math.min(c, b.numberOfChannels - 1));
        merged.getChannelData(c).set(src, pos);
      }
      pos += Math.ceil(b.duration * sr);
    }
    const fmt = $('#bFmt').value;
    const { name, blob } = await bEncode(merged, 'merged', fmt);
    $('#bProg').style.width = '100%';
    const btn = document.createElement('button');
    btn.className = 'act';
    TP.set(btn, `下载 ${name} · ${fmtTime(merged.duration)} · ${fmtSize(blob.size)}`, `Download ${name} · ${fmtTime(merged.duration)} · ${fmtSize(blob.size)}`);
    btn.onclick = () => download(blob, name);
    $('#bOut').innerHTML = '';
    $('#bOut').appendChild(btn);
  } catch(e){
    alert(e.message);
  } finally {
    B.busy = false;
    $('#bJoin').disabled = false;
  }
};
/* ======================= 压缩预设 ======================= */
const PRESETS = {
  hi:   { fmt: 'mp3', br: '320', rate: '0',     chan: 'keep' },
  std:  { fmt: 'mp3', br: '192', rate: '0',     chan: 'keep' },
  lite: { fmt: 'mp3', br: '96',  rate: '44100', chan: 'mono' },
  tiny: { fmt: 'mp3', br: '64',  rate: '22050', chan: 'mono' }
};
function applyPreset(key, p){
  const cfg = PRESETS[key];
  if (!cfg) return;
  document.getElementById(p + 'Fmt').value = cfg.fmt;
  document.getElementById(p + 'Br').value = cfg.br;
  document.getElementById(p + 'Rate').value = cfg.rate;
  document.getElementById(p + 'Chan').value = cfg.chan;
}
document.getElementById('aPreset').onchange = e => applyPreset(e.target.value, 'a');
document.getElementById('bPreset').onchange = e => applyPreset(e.target.value, 'b');
