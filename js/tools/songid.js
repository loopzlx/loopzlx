const $ = s => document.querySelector(s);
const S = { stream:null, rec:null, chunks:[], blob:null, ac:null, ana:null, raf:0, timer:0 };
const KEY = 'songid.cfg';

/* ---------- 配置 ---------- */
let cfg = JSON.parse(localStorage.getItem(KEY) || '{}');
if (!cfg.provider){
  const old = JSON.parse(localStorage.getItem('acrcloud') || '{}');
  cfg = { provider:'audd', audd:{ token:'test' }, acr: old.host ? old : {} };
}
if (!cfg.audd) cfg.audd = { token:'test' };
if (!cfg.acr) cfg.acr = {};

function saveCfg(){
  cfg.audd = { token: $('#auddToken').value.trim() || 'test' };
  cfg.acr = { host: $('#acrHost').value.trim(), key: $('#acrKey').value.trim(), secret: $('#acrSecret').value.trim() };
  localStorage.setItem(KEY, JSON.stringify(cfg));
  paint();
}
function paint(){
  $('#auddToken').value = cfg.audd.token || 'test';
  $('#acrHost').value = cfg.acr.host || '';
  $('#acrKey').value = cfg.acr.key || '';
  $('#acrSecret').value = cfg.acr.secret || '';
  document.querySelectorAll('#provSeg button').forEach(b => b.classList.toggle('on', b.dataset.p === cfg.provider));
  $('#boxAudd').style.display = cfg.provider === 'audd' ? '' : 'none';
  $('#boxAcr').style.display = cfg.provider === 'acr' ? '' : 'none';
  const el = $('#cfgState');
  if (cfg.provider === 'audd'){
    const t = cfg.audd.token || 'test';
    TP.set(el, t === 'test' ? 'AudD · 测试 token（10 次/天）' : 'AudD · 已配置', t === 'test' ? 'AudD · test token (10/day)' : 'AudD · configured');
    el.className = 'badge ' + (t === 'test' ? 'warn' : 'ok');
  } else {
    const ok = cfg.acr.host && cfg.acr.key && cfg.acr.secret;
    TP.set(el, ok ? 'ACRCloud · ' + cfg.acr.host : 'ACRCloud · 未配置', ok ? 'ACRCloud · ' + cfg.acr.host : 'ACRCloud · not configured');
    el.className = 'badge ' + (ok ? 'ok' : '');
  }
}
document.querySelectorAll('#provSeg button').forEach(b => b.onclick = () => {
  cfg.provider = b.dataset.p;
  saveCfg();
});
$('#auddSave').onclick = saveCfg;
$('#acrSave').onclick = saveCfg;
paint();

/* ---------- 工具 ---------- */
async function hmacSha1(secret, str){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name:'HMAC', hash:'SHA-1' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(str));
  let bin = '';
  new Uint8Array(sig).forEach(b => bin += String.fromCharCode(b));
  return btoa(bin);
}
function encodeWav(buf){
  const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
  const bytes = 44 + len * ch * 2;
  const ab = new ArrayBuffer(bytes), v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, bytes - 8, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, len * ch * 2, true);
  let o = 44;
  for (let i = 0; i < len; i++){
    for (let c = 0; c < ch; c++){
      const s = Math.max(-1, Math.min(1, buf.getChannelData(c)[i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([ab], { type:'audio/wav' });
}
async function toWav(blob, maxSec){
  const ac = new AudioContext();
  const dec = await ac.decodeAudioData((await blob.arrayBuffer()).slice(0));
  await ac.close();
  const dur = Math.min(dec.duration, maxSec || 12);
  const target = 16000;
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.round(dur * target)), target);
  const src = ctx.createBufferSource();
  src.buffer = dec;
  src.connect(ctx.destination);
  src.start();
  return encodeWav(await ctx.startRendering());
}

/* ---------- 录音 ---------- */
function drawMeter(){
  const cv = $('#meter');
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)){ cv.width = w * dpr; cv.height = h * dpr; }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const bins = 64, bw = w / bins;
  const data = new Uint8Array(S.ana ? S.ana.frequencyBinCount : 0);
  if (S.ana) S.ana.getByteFrequencyData(data);
  for (let i = 0; i < bins; i++){
    const v = S.ana ? data[Math.floor(i * data.length / bins / 2)] / 255 : 0;
    const bh = Math.max(1, v * h);
    g.fillStyle = v > 0.8 ? '#f2555a' : v > 0.5 ? '#f0b429' : '#4f9dff';
    g.fillRect(i * bw + 1, h - bh, bw - 2, bh);
  }
  if (S.ana) S.raf = requestAnimationFrame(drawMeter);
}
async function startRec(){
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false } });
  } catch(e){
    TP.set($('#recState'), '麦克风不可用', 'Microphone unavailable');
    $('#recState').className = 'badge bad';
    alert(TP('拿不到麦克风：' + e.message + '\n可以改用下面上传文件。', 'No microphone access: ' + e.message + '\nTry uploading a file instead.'));
    return;
  }
  S.ac = new AudioContext();
  const src = S.ac.createMediaStreamSource(S.stream);
  S.ana = S.ac.createAnalyser();
  S.ana.fftSize = 2048;
  src.connect(S.ana);
  drawMeter();

  S.chunks = [];
  const mime = ['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  S.rec = new MediaRecorder(S.stream, mime ? { mimeType: mime } : undefined);
  S.rec.ondataavailable = e => { if (e.data.size) S.chunks.push(e.data); };
  S.rec.onstop = () => {
    S.blob = new Blob(S.chunks, { type: S.rec.mimeType || 'audio/webm' });
    $('#prev').src = URL.createObjectURL(S.blob);
    $('#prev').style.display = 'block';
    $('#recPlay').disabled = false;
    $('#recGo').disabled = false;
    TP.set($('#recState'), '录好了 · ' + (S.blob.size / 1024).toFixed(0) + ' KB', 'Recorded · ' + (S.blob.size / 1024).toFixed(0) + ' KB');
    $('#recState').className = 'badge ok';
    stopAll();
  };
  S.rec.start();

  const secs = Number($('#recSec').value);
  const t0 = performance.now();
  TP.set($('#recBtn'), '停止', 'Stop');
  $('#recBtn').classList.remove('rec');
  TP.set($('#recState'), '录音中…', 'Recording…');
  $('#recState').className = 'badge warn';
  S.timer = requestAnimationFrame(function tick(){
    const p = Math.min(1, (performance.now() - t0) / (secs * 1000));
    $('#recProg').style.width = (p * 100).toFixed(1) + '%';
    if (p >= 1){ stopRec(); return; }
    S.timer = requestAnimationFrame(tick);
  });
}
function stopAll(){
  if (S.raf) cancelAnimationFrame(S.raf);
  if (S.timer) cancelAnimationFrame(S.timer);
  S.raf = 0; S.timer = 0;
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  if (S.ac) S.ac.close();
  S.stream = null; S.ac = null; S.ana = null;
}
function stopRec(){
  if (S.rec && S.rec.state === 'recording') S.rec.stop();
  else stopAll();
  TP.set($('#recBtn'), '开始录音', 'Start recording');
  $('#recBtn').classList.add('rec');
  $('#recProg').style.width = '0';
}
$('#recBtn').onclick = () => {
  if (S.rec && S.rec.state === 'recording') stopRec();
  else startRec();
};
$('#recPlay').onclick = () => { const a = $('#prev'); a.paused ? a.play() : a.pause(); };

/* ---------- 识别 ---------- */
const ACR_ERR = {
  1001:'没认出来（这段没匹配上）', 1002:'参数不对', 1003:'项目没开对应权限', 2004:'音频太短或太大',
  3001:'缺少参数', 3003:'Access Key / Secret 不对', 3014:'签名过期（看下电脑时间）', 3015:'签名算法不对'
};
function fail(title, msg, extra){
  $('#result').innerHTML = `<div class="res"><div><h3>${title}</h3><div class="meta">${msg}</div>${extra ? '<div class="hint">' + extra + '</div>' : ''}</div></div>`;
}
async function identify(blob){
  if (!blob) return;
  $('#recGo').disabled = true;
  $('#fileBtn').disabled = true;
  $('#idProg').style.width = '10%';
  $('#result').innerHTML = '<div class="hint">' + TP('转成 16kHz 单声道…', 'Converting to 16kHz mono…') + '</div>';
  try {
    const wav = await toWav(blob, 12);
    $('#idProg').style.width = '35%';
    $('#result').innerHTML = `<div class="hint">${TP('上传', 'Uploading')} ${(wav.size / 1024).toFixed(0)} KB，${TP('等云端比对…', 'waiting for the cloud match…')}</div>`;
    if (cfg.provider === 'audd') await identifyAudd(wav);
    else await identifyAcr(wav);
    $('#idProg').style.width = '100%';
  } catch(e){
    $('#idProg').style.width = '0';
    const cors = /Failed to fetch|NetworkError|Load failed/i.test(e.message);
    fail(TP('出错了', 'Something went wrong'), e.message, cors ? TP('这类报错一般是网络或浏览器扩展拦截，接口本身是允许浏览器直连的。', 'Errors like this are usually a network or extension block; the API itself allows direct browser calls.') : '');
  } finally {
    $('#recGo').disabled = !S.blob;
    $('#fileBtn').disabled = false;
  }
}

async function identifyAudd(wav){
  const fd = new FormData();
  fd.append('api_token', cfg.audd.token || 'test');
  fd.append('return', 'spotify,apple_music');
  fd.append('file', wav, 'sample.wav');
  const res = await fetch('https://api.audd.io/', { method:'POST', body:fd });
  const text = await res.text();
  $('#raw').textContent = text;
  let j;
  try { j = JSON.parse(text); } catch(e){ throw new Error('返回不是 JSON：' + text.slice(0, 160)); }
  $('#idProg').style.width = '80%';
  if (j.status !== 'success'){
    const m = (j.error && j.error.error_message) || '未知错误';
    fail(TP('没识别成功', 'Identification failed'), m, /token/i.test(m) ? TP('token 无效或这个 token 今天次数用完了。', 'The token is invalid or has hit its daily limit.') : '');
    return;
  }
  if (!j.result){ fail(TP('没认出这首歌', 'No match found'), TP('AudD 库里没有匹配到。换一段更靠中间、伴奏别太吵的片段再试。', 'Nothing matched in the AudD library. Try a clip from the middle of the song with less background noise.')); return; }
  renderAudd(j.result);
}

function renderAudd(x){
  const title = x.title || TP('未知曲名', 'Unknown title');
  const artist = x.artist || TP('未知艺人', 'Unknown artist');
  const album = x.album || '';
  const sp = x.spotify || {}, am = x.apple_music || {};
  let cover = '';
  if (sp.album && sp.album.images && sp.album.images.length) cover = sp.album.images[0].url;
  else if (am.artwork && am.artwork.url) cover = am.artwork.url.replace('{w}', '400').replace('{h}', '400');
  const q = encodeURIComponent(title + ' ' + artist);
  const links = [
    x.song_link ? `<a href="${x.song_link}" target="_blank">song_link</a>` : '',
    `<a href="https://music.163.com/#/search/m/?s=${q}" target="_blank">${TP('网易云', 'NetEase')}</a>`,
    `<a href="https://y.qq.com/n/ryqq/search?w=${q}" target="_blank">${TP('QQ 音乐', 'QQ Music')}</a>`,
    `<a href="https://www.youtube.com/results?search_query=${q}" target="_blank">YouTube</a>`,
    sp.external_urls && sp.external_urls.spotify ? `<a href="${sp.external_urls.spotify}" target="_blank">Spotify</a>` : ''
  ].join('');
  const meta = [artist, album ? '《' + album + '》' : '', x.release_date || '', x.label || '', x.timecode ? '片段 ' + x.timecode : '']
    .filter(Boolean).join(' · ');
  const prev = (am.previews && am.previews[0] && am.previews[0].url) || sp.preview_url || '';
  $('#result').innerHTML = `
    <div class="res">
      <div class="cover">${cover ? `<img src="${cover}" alt="">` : TP('无封面', 'No cover')}</div>
      <div style="flex:1">
        <h3>${title}</h3>
        <div class="meta">${meta}</div>
        <div class="links">${links}</div>
        ${prev ? `<audio controls preload="none" src="${prev}" style="width:100%;margin-top:10px"></audio>` : ''}
      </div>
    </div>`;
}

async function identifyAcr(wav){
  const c = cfg.acr;
  if (!c.host || !c.key || !c.secret){ fail(TP('还没配 ACRCloud', 'ACRCloud is not configured'), TP('补上 host / access key / access secret 再点保存。', 'Fill in host / access key / access secret, then save.')); return; }
  const ts = Math.floor(Date.now() / 1000);
  const sign = await hmacSha1(c.secret, `POST\n/v1/identify\n${c.key}\naudio\n1\n${ts}`);
  const fd = new FormData();
  fd.append('access_key', c.key);
  fd.append('data_type', 'audio');
  fd.append('signature_version', '1');
  fd.append('signature', sign);
  fd.append('sample_bytes', String(wav.size));
  fd.append('timestamp', String(ts));
  fd.append('sample', wav, 'sample.wav');
  const res = await fetch(`https://${c.host}/v1/identify`, { method:'POST', body:fd });
  const text = await res.text();
  $('#raw').textContent = text;
  let j;
  try { j = JSON.parse(text); } catch(e){ throw new Error('返回不是 JSON：' + text.slice(0, 160)); }
  $('#idProg').style.width = '80%';
  const code = j.status && j.status.code;
  if (code !== 0){ fail('没识别成功', (ACR_ERR[code] || j.status.msg || '未知错误') + ' · code ' + code); return; }
  const md = j.metadata || {};
  const m = (md.music && md.music[0]) || (md.humming && md.humming[0]);
  if (!m){ fail(TP('认出来了但没曲目信息', 'Matched, but no track metadata'), TP('返回里没有 music 字段', 'The response has no music field')); return; }
  const title = m.title || TP('未知曲名', 'Unknown title');
  const artist = (m.artists || []).map(a => a.name).filter(Boolean).join(' / ') || TP('未知艺人', 'Unknown artist');
  const q = encodeURIComponent(title + ' ' + artist);
  $('#result').innerHTML = `
    <div class="res">
      <div class="cover">${TP('无封面', 'No cover')}</div>
      <div>
        <h3>${title}</h3>
        <div class="meta">${[artist, m.album && m.album.name ? '《' + m.album.name + '》' : '', m.release_date || '', m.score ? '匹配 ' + m.score : ''].filter(Boolean).join(' · ')}</div>
        <div class="links">
          <a href="https://music.163.com/#/search/m/?s=${q}" target="_blank">${TP('网易云', 'NetEase')}</a>
          <a href="https://y.qq.com/qqmusic/search?w=${q}" target="_blank">${TP('QQ 音乐', 'QQ Music')}</a>
          <a href="https://www.youtube.com/results?search_query=${q}" target="_blank">YouTube</a>
        </div>
      </div>
    </div>`;
}

$('#recGo').onclick = () => identify(S.blob);
$('#fileBtn').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  $('#fileName').textContent = f.name + ' · ' + (f.size / 1024 / 1024).toFixed(2) + ' MB';
  $('#result').innerHTML = '<div class="hint">' + TP('解析中…', 'Parsing…') + '</div>';
  try { await identify(f); }
  catch(err){ fail('这个文件读不了', err.message); }
  e.target.value = '';
};
