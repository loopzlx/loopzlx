const $ = s => document.querySelector(s);
const CF = 'https://speed.cloudflare.com';
const state = { running: false, abort: null, samples: [], total: 0, phase: '' };

/* ---------- 图表 ---------- */
const cv = $('#chart');
function drawChart(){
  const dpr = devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = w * dpr; cv.height = h * dpr; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const pad = 26;
  const maxT = Math.max(12, Math.ceil((state.samples.at(-1)?.t || 0) / 2) * 2);
  const maxV = Math.max(10, Math.ceil(Math.max(0, ...state.samples.map(s => s.v)) / 10) * 10);
  ctx.strokeStyle = 'rgba(140,150,165,.18)';
  ctx.fillStyle = 'rgba(150,160,175,.75)';
  ctx.font = '10px ui-monospace,monospace';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++){
    const y = pad + (h - pad * 1.6) * i / 4;
    ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(w - 6, y); ctx.stroke();
    ctx.fillText(String(Math.round(maxV * (4 - i) / 4)), 2, y + 3);
  }
  ctx.fillText(TP('秒', 's'), w - 16, h - 6);
  const X = t => 30 + (w - 36) * t / maxT;
  const Y = v => pad + (h - pad * 1.6) * (1 - v / maxV);
  if (state.samples.length > 1){
    ctx.beginPath();
    state.samples.forEach((s, i) => { const x = X(s.t), y = Y(s.v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2; ctx.stroke();
    const g = ctx.createLinearGradient(0, pad, 0, h);
    g.addColorStop(0, 'rgba(59,130,246,.28)'); g.addColorStop(1, 'rgba(59,130,246,0)');
    ctx.lineTo(X(state.samples.at(-1).t), h - 8); ctx.lineTo(30, h - 8); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    for (const p of state.samples.filter(s => s.up)){
      ctx.fillStyle = '#22c55e'; ctx.fillRect(X(p.t) - 1, Y(p.v), 2, Math.max(1, h - 8 - Y(p.v)));
    }
  }
  ctx.fillStyle = 'rgba(150,160,175,.6)';
  ctx.fillText(maxT + TP(' 秒', ' s'), w - 46, h - 6);
}
window.addEventListener('resize', drawChart);

/* ---------- 请求日志 ---------- */
let reqN = 0;
function logReq(kind, name, size, ms, ok, pct){
  reqN++;
  const mbps = size > 0 && ms > 0 ? (size * 8 / 1e6) / (ms / 1000) : 0;
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${reqN}</td><td>${name}</td>
    <td><span class="tag ${kind}">${ok ? kind.toUpperCase() : 'ERR'}</span></td>
    <td>${size ? (size > 1048576 ? (size / 1048576).toFixed(1) + ' MB' : Math.round(size / 1024) + ' KB') : '-'}</td>
    <td>${ms ? Math.round(ms) + ' ms' : '-'}</td>
    <td>${mbps ? mbps.toFixed(1) : '-'}</td>
    <td class="bar"><div style="width:${Math.max(2, Math.min(100, pct || (ms / 60)))}%"></div></td>`;
  $('#log').prepend(tr);
  TP.set($('#reqcount'), reqN + ' 个请求', reqN + ' requests');
}

/* ---------- 采样 ---------- */
let lastBytes = 0, lastT = 0, sampler = 0;
function startSample(){
  lastBytes = 0; lastT = performance.now();
  sampler = setInterval(() => {
    const now = performance.now();
    const dt = (now - lastT) / 1000;
    const v = dt > 0 ? ((state.total - lastBytes) * 8 / 1e6) / dt : 0;
    lastBytes = state.total; lastT = now;
    state.samples.push({ t: (now - state.t0) / 1000, v, up: state.phase === 'up' });
    const peak = Math.max(0, ...state.samples.map(s => s.v));
    TP.set($('#peak'), '峰值 ' + peak.toFixed(1) + ' Mbps', 'Peak ' + peak.toFixed(1) + ' Mbps');
    drawChart();
  }, 200);
}
function stopSample(){ clearInterval(sampler); }

/* ---------- 延迟 ---------- */
async function pingPhase(){
  state.phase = 'ping'; TP.set($('#phase'), '延迟测试…', 'Testing latency…');
  const rs = [];
  let fails = 0;
  for (let i = 0; i < 10; i++){
    const t = performance.now();
    try {
      await fetch(`${CF}/__down?bytes=1`, { cache: 'no-store', signal: state.abort.signal });
      const ms = performance.now() - t;
      rs.push(ms);
      logReq('ping', `ping #${i + 1}`, 0, ms, true, 6);
    } catch(e){
      if (e.name === 'AbortError') throw e;
      fails++;
      logReq('ping', `ping #${i + 1}`, 0, 0, false);
    }
    $('#bar').style.width = (i + 1) * 1.5 + '%';
    await new Promise(r => setTimeout(r, 60));
  }
  if (!rs.length) throw new Error('无法连接测速端点');
  const jit = rs.map((v, i) => i ? Math.abs(v - rs[i - 1]) : 0).reduce((a, b) => a + b, 0) / Math.max(1, rs.length - 1);
  const sorted = [...rs].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  const loss = Math.round(fails / 10 * 100);
  $('#kPing').textContent = med.toFixed(0);
  $('#kJitter').textContent = jit.toFixed(1);
  $('#kLoss').textContent = loss;
  return { med, jit, loss };
}

/* ---------- 下载 ---------- */
async function downPhase(){
  state.phase = 'down'; TP.set($('#phase'), '下载测试…', 'Testing download…');
  const custom = $('#custom').value.trim();
  const url = custom || `${CF}/__down?bytes=`;
  let chunk = custom ? 0 : 4 * 1024 * 1024;
  const DUR = Number($('#dur').value) * 1000, CONC = 4;
  const t0 = performance.now();
  state.total = 0;
  let idx = 0;

  async function worker(n){
    while (performance.now() - t0 < DUR && state.running){
      idx++;
      const id = idx;
      const target = custom ? (custom + (custom.includes('?') ? '&' : '?') + 'r=' + Math.random()) : url + chunk;
      const st = performance.now();
      let got = 0, ok = true;
      try {
        const res = await fetch(target, { cache: 'no-store', signal: state.abort.signal });
        if (!res.ok) throw new Error(res.status);
        const reader = res.body.getReader();
        while (true){
          const { done, value } = await reader.read();
          if (done) break;
          got += value.length;
          state.total += value.length;
          if (performance.now() - t0 > DUR) { try { reader.cancel(); } catch(e){} break; }
        }
      } catch(e){
        if (e.name === 'AbortError') return;
        ok = false;
      }
      const ms = performance.now() - st;
      logReq('down', `down #${id}${custom ? '' : ' · ' + (chunk / 1048576).toFixed(0) + 'MB'}`, got, ms, ok, Math.min(100, ms / DUR * 100));
      if (!custom && ok && ms < 1500 && chunk < 25 * 1048576) chunk *= 2;
    }
  }
  await Promise.all(Array.from({ length: CONC }, (_, i) => worker(i)));
  const sec = (performance.now() - t0) / 1000;
  const mbps = (state.total * 8 / 1e6) / sec;
  $('#kDown').textContent = mbps.toFixed(1);
  $('#bar').style.width = '70%';
  return mbps;
}

/* ---------- 上传 ---------- */
function uploadChunk(blob){
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    const st = performance.now();
    let sent = 0;
    xhr.open('POST', `${CF}/__up`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = e => {
      const d = e.loaded - sent;
      sent = e.loaded;
      state.total += d;
    };
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, ms: performance.now() - st, size: blob.size });
    xhr.onerror = () => resolve({ ok: false, ms: performance.now() - st, size: blob.size });
    xhr.onabort = () => resolve({ ok: false, ms: performance.now() - st, size: blob.size });
    state.abort.signal.addEventListener('abort', () => xhr.abort());
    xhr.send(blob);
  });
}

async function upPhase(){
  state.phase = 'up'; TP.set($('#phase'), '上传测试…', 'Testing upload…');
  const DUR = Math.min(6000, Number($('#dur').value) * 1000), CONC = 3;
  const blob = new Blob([new Uint8Array(1024 * 1024)]);
  const t0 = performance.now();
  state.total = 0;
  let idx = 0;
  async function worker(){
    while (performance.now() - t0 < DUR && state.running){
      idx++;
      const id = idx;
      const r = await uploadChunk(blob);
      logReq('up', `up #${id} · 1MB`, r.size, r.ms, r.ok, Math.min(100, r.ms / DUR * 100));
    }
  }
  await Promise.all(Array.from({ length: CONC }, () => worker()));
  const sec = (performance.now() - t0) / 1000;
  const mbps = (state.total * 8 / 1e6) / sec;
  $('#kUp').textContent = mbps.toFixed(1);
  $('#bar').style.width = '100%';
  return mbps;
}

/* ---------- 主流程 ---------- */
$('#go').onclick = async () => {
  state.running = true;
  state.abort = new AbortController();
  state.samples = []; state.total = 0; reqN = 0;
  $('#log').innerHTML = '';
  $('#kDown').textContent = $('#kUp').textContent = $('#kPing').textContent = $('#kJitter').textContent = '--';
  TP.set($('#peak'), '峰值 --', 'Peak --');
  $('#go').disabled = true; $('#stop').disabled = false;
  $('#bar').style.width = '3%';
  state.t0 = performance.now();
  startSample();
  const res = { t: Date.now(), colo: state.colo || '' };
  try {
    const p = await pingPhase();
    res.ping = Math.round(p.med); res.jitter = +p.jit.toFixed(1); res.loss = p.loss;
    if (state.running){ res.down = +(await downPhase()).toFixed(1); }
    if (state.running){ res.up = +(await upPhase()).toFixed(1); }
    TP.set($('#phase'), '完成', 'Done');
    if (state.running){
      saveResult(res);
      state.last = res;
    }
  } catch(e){
    TP.set($('#phase'), '出错：' + (e.message || e), 'Error: ' + (e.message || e));
  } finally {
    stopSample();
    state.running = false;
    $('#go').disabled = false; $('#stop').disabled = true;
    drawChart();
  }
};
$('#stop').onclick = () => {
  state.running = false;
  try { state.abort.abort(); } catch(e){}
  TP.set($('#phase'), '已停止', 'Stopped');
  stopSample();
  $('#go').disabled = false; $('#stop').disabled = true;
};

/* ---------- 历史 ---------- */
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
function saveResult(res){
  const list = store.get('lz_speed_hist', []);
  list.unshift(res);
  store.set('lz_speed_hist', list.slice(0, 30));
  renderHist();
}
function renderHist(){
  const list = store.get('lz_speed_hist', []);
  const tb = $('#hist');
  if (!list.length){ tb.innerHTML = '<tr><td colspan="7" style="color:var(--dim)">' + TP('还没有记录', 'No records yet') + '</td></tr>'; return; }
  tb.innerHTML = list.map(r => {
    const d = new Date(r.t);
    const p = n => String(n).padStart(2, '0');
    return `<tr><td>${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}</td>
      <td>${r.down ?? '-'} Mbps</td><td>${r.up ?? '-'} Mbps</td>
      <td>${r.ping ?? '-'} ms</td><td>${r.jitter ?? '-'} ms</td><td>${r.loss ?? 0}%</td>
      <td>${r.colo || '-'}</td></tr>`;
  }).join('');
}
$('#exp').onclick = () => {
  const list = store.get('lz_speed_hist', []);
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'speedtest-history.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
$('#clr').onclick = () => { store.set('lz_speed_hist', []); renderHist(); };
$('#dur').onchange = () => {
  const d = Number($('#dur').value);
  TP.set($('#useHint'), `约 ${d + 12} 秒，消耗 ${Math.round(d * 2.5 + 5)}–${Math.round(d * 5 + 10)} MB 流量`, `About ${d + 12}s, ${Math.round(d * 2.5 + 5)}–${Math.round(d * 5 + 10)} MB of data`);
};
renderHist();

/* ---------- 节点信息 ---------- */
(async () => {
  try {
    const res = await fetch(`${CF}/__down?bytes=1`, { cache: 'no-store' });
    const ip = res.headers.get('cf-meta-ip') || '';
    const colo = res.headers.get('cf-meta-colo') || '';
    const country = res.headers.get('cf-meta-country') || '';
    state.colo = colo || '';
    TP.set($('#site'), [colo && '节点 ' + colo, country, ip].filter(Boolean).join(' · ') || '节点信息不可用', [colo && 'Node ' + colo, country, ip].filter(Boolean).join(' · ') || 'Node info unavailable');
  } catch(e){
    TP.set($('#site'), '节点信息不可用（可能离线或被拦截）', 'Node info unavailable (offline or blocked)');
  }
  drawChart();
})();
