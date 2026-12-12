const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.tab));
});
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const pad = n => String(n).padStart(2, '0');
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;


/* ==================== 打字测速 ==================== */
const ZH = [
  '读书是一件需要耐心的事。翻开书页的那一刻，世界会暂时安静下来，只剩下文字与思绪的对话。有人喜欢在书里寻找答案，有人只是享受阅读本身带来的平静。',
  '城市醒得很早。卖早点的铺子先亮灯，接着是公交车的报站声，再后来才轮到那些匆匆忙忙的脚步声。每个人都在赶一件只有自己知道的事。',
  '写代码的乐趣往往不在写完那一刻，而在某个卡了很久的问题忽然想通的时候。屏幕上的报错消失，世界重新变得讲道理。',
];
const EN = [
  'The quiet hum of a keyboard at midnight is a kind of music. You type, you delete, you type again, and slowly the shape of the idea appears.',
  'A good tool disappears while you use it. You do not think about the hammer, you think about the nail, and the work moves forward on its own.',
  'Rain on the window is not a sound but a rhythm. It keeps time for thoughts that would otherwise wander off and forget where they were going.',
];
const TY = { lang: 'zh', text: '', started: false, start: 0, typed: 0, wrong: 0, timer: 0 };

function tyNew(){
  if (TY.lang === 'custom') return;
  const pool = TY.lang === 'zh' ? ZH : EN;
  TY.text = pool[Math.floor(Math.random() * pool.length)];
  TY.started = false; TY.typed = 0; TY.wrong = 0;
  clearInterval(TY.timer);
  $('#tyInput').value = '';
  $('#tyInput').disabled = false;
  TP.set($('#tyState'), '准备', 'Ready');
  $('#tySpeed').textContent = '--';
  $('#tyAcc').textContent = '--';
  $('#tyProg').textContent = '0%';
  tyRender();
  const b = store.get('lz_ty_' + TY.lang, 0);
  $('#tyBest').textContent = b ? b + (TY.lang === 'zh' ? ' 字/分' : ' WPM') : '--';
}
function tyRender(){
  const val = $('#tyInput').value;
  const el = $('#tyText');
  el.innerHTML = '';
  const frag = document.createDocumentFragment();
  [...TY.text].forEach((ch, i) => {
    const s = document.createElement('span');
    s.textContent = ch;
    if (i < val.length) s.className = val[i] === ch ? 'ok' : 'no';
    else if (i === val.length) s.className = 'cur';
    frag.appendChild(s);
  });
  el.appendChild(frag);
  // 进度与正确率
  let correct = 0;
  for (let i = 0; i < Math.min(val.length, TY.text.length); i++) if (val[i] === TY.text[i]) correct++;
  const prog = Math.min(100, Math.round(val.length / TY.text.length * 100));
  $('#tyProg').textContent = prog + '%';
  if (val.length) $('#tyAcc').textContent = Math.round(correct / val.length * 100) + '%';
}
function tyTick(){
  const sec = Math.max(1, (performance.now() - TY.start) / 1000);
  const val = $('#tyInput').value;
  const speed = TY.lang === 'zh' ? val.length / sec * 60 : (val.length / 5) / sec * 60;
  $('#tySpeed').textContent = speed.toFixed(0);
}
$('#tyInput').addEventListener('input', () => {
  const val = $('#tyInput').value;
  if (!TY.started && val.length){
    TY.started = true;
    TY.start = performance.now();
    TP.set($('#tyState'), '计时中', 'Timing');
    TY.timer = setInterval(tyTick, 200);
  }
  tyRender();
  if (val.length >= TY.text.length && ![...TY.text].some((ch, i) => val[i] !== ch)){
    clearInterval(TY.timer);
    TY.started = false;
    const sec = Math.max(0.5, (performance.now() - TY.start) / 1000);
    const speed = TY.lang === 'zh' ? val.length / sec * 60 : (val.length / 5) / sec * 60;
    TP.set($('#tyState'), `完成 · ${sec.toFixed(1)} 秒`, `Done · ${sec.toFixed(1)}s`);
    $('#tySpeed').textContent = speed.toFixed(0);
    $('#tyInput').disabled = true;
    if (TY.lang !== 'custom'){
      const key = 'lz_ty_' + TY.lang;
      const b = store.get(key, 0);
      if (speed > b) store.set(key, Math.round(speed));
      $('#tyBest').textContent = Math.max(b, speed).toFixed(0) + (TY.lang === 'zh' ? ' 字/分' : ' WPM');
    }
  }
});
$$('[data-lang]').forEach(b => b.onclick = () => {
  $$('[data-lang]').forEach(x => x.classList.toggle('on', x === b));
  TY.lang = b.dataset.lang;
  if (TY.lang === 'custom'){
    const t = prompt(TP('粘贴一段要打的文字（20–500 字）：', 'Paste the text to type (20–500 characters):'));
    if (t && t.trim().length > 5){ TY.text = t.trim(); TY.started = false; TY.typed = 0; clearInterval(TY.timer); $('#tyInput').value = ''; $('#tyInput').disabled = false; TP.set($('#tyState'), '自定义文本', 'Custom text'); $('#tyBest').textContent = '--'; tyRender(); }
  } else tyNew();
});
$('#tyNew').onclick = tyNew;
// 默认打字语言跟界面语言走；界面切语言时如果还没开始打，顺手换一篇
if (window.TP && TP.lang() === 'en'){
  TY.lang = 'en';
  $$('[data-lang]').forEach(x => x.classList.toggle('on', x.dataset.lang === 'en'));
}
tyNew();
if (window.TP) TP.onChange(l => {
  if (TY.started) return;
  TY.lang = l === 'zh' ? 'zh' : 'en';
  $$('[data-lang]').forEach(x => x.classList.toggle('on', x.dataset.lang === TY.lang));
  tyNew();
});


/* ==================== 节拍器 ==================== */
const MT = { bpm: 120, playing: false, beat: 0, next: 0, timer: 0, ctx: null, taps: [] };
const LOOKAHEAD = 0.12, TICK = 25;

function mtInitCtx(){
  if (!MT.ctx) MT.ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (MT.ctx.state === 'suspended') MT.ctx.resume();
  return MT.ctx;
}
function mtClick(time, accent){
  const ctx = MT.ctx;
  const tone = $('#mtTone').value;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  let freq = accent ? 1600 : 1000;
  if (tone === 'wood') freq = accent ? 900 : 600;
  if (tone === 'beep') freq = accent ? 1400 : 880;
  osc.type = tone === 'beep' ? 'square' : 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  if (tone === 'wood'){
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + 0.06);
  }
  const dur = tone === 'click' ? 0.03 : 0.09;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.22, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}
function mtSchedule(){
  const ctx = MT.ctx;
  const sig = Number($('#mtSig').value);
  const mode = $('#mtAccent').value;
  while (MT.next < ctx.currentTime + LOOKAHEAD){
    const accent = mode === 'all' ? true : mode === 'none' ? false : MT.beat === 0;
    mtClick(MT.next, accent);
    const beatIdx = MT.beat;
    const delay = Math.max(0, (MT.next - ctx.currentTime) * 1000);
    setTimeout(() => mtPaint(beatIdx, accent, sig), delay);
    MT.beat = (MT.beat + 1) % sig;
    MT.next += 60 / MT.bpm;
  }
}
function mtPaint(idx, accent, sig){
  const dots = $('#mtBeats').children;
  for (const d of dots) d.classList.remove('on', 'accent');
  const d = dots[idx];
  if (d){ d.classList.add('on'); if (accent) d.classList.add('accent'); }
  setTimeout(() => d && d.classList.remove('on', 'accent'), 90);
}
function mtPaintDots(){
  const sig = Number($('#mtSig').value);
  $('#mtBeats').innerHTML = Array.from({ length: sig }, () => '<span class="beat"></span>').join('');
}
function mtStart(){
  mtInitCtx();
  mtPaintDots();
  MT.playing = true;
  MT.beat = 0;
  MT.next = MT.ctx.currentTime + 0.1;
  TP.set($('#mtToggle'), '停止', 'Stop');
  mtSchedule();
  MT.timer = setInterval(mtSchedule, TICK);
}
function mtStop(){
  MT.playing = false;
  clearInterval(MT.timer);
  TP.set($('#mtToggle'), '开始', 'Start');
  $('#mtBeats').querySelectorAll('.beat').forEach(d => d.classList.remove('on', 'accent'));
}
$('#mtToggle').onclick = () => MT.playing ? mtStop() : mtStart();
$('#mtRange').oninput = e => {
  MT.bpm = Number(e.target.value);
  $('#mtBpm').textContent = MT.bpm;
};
$('#mtSig').onchange = () => { mtPaintDots(); MT.beat = 0; };
$('#mtTap').onclick = () => {
  const now = performance.now();
  MT.taps = MT.taps.filter(t => now - t < 3000);
  MT.taps.push(now);
  if (MT.taps.length >= 2){
    const gaps = MT.taps.slice(1).map((t, i) => t - MT.taps[i]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const bpm = Math.round(60000 / avg);
    if (bpm >= 20 && bpm <= 300){
      MT.bpm = bpm;
      $('#mtBpm').textContent = bpm;
      $('#mtRange').value = bpm;
    }
  }
};
mtPaintDots();


/* ==================== 性能监视 ==================== */
const PF = { running: false, deltas: [], last: 0, raf: 0, start: 0 };
const pfCv = $('#pfCanvas');
function pfDraw(){
  const dpr = devicePixelRatio || 1;
  const w = pfCv.clientWidth, h = 140;
  pfCv.width = w * dpr; pfCv.height = h * dpr;
  const ctx = pfCv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const arr = PF.deltas.slice(-240);
  if (!arr.length) return;
  const max = Math.max(33, ...arr);
  ctx.strokeStyle = 'rgba(140,150,165,.2)';
  for (let i = 0; i <= 3; i++){
    const y = 10 + (h - 24) * i / 3;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  const step = w / Math.max(1, arr.length - 1);
  ctx.beginPath();
  arr.forEach((d, i) => {
    const x = i * step, y = 10 + (h - 24) * (1 - Math.min(1, d / max));
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(150,160,175,.75)';
  ctx.font = '10px ui-monospace,monospace';
  ctx.fillText('0', 2, h - 4);
  ctx.fillText(max.toFixed(0) + 'ms', 2, 12);
}
function pfLoop(ts){
  if (!PF.running) return;
  if (PF.last){
    const d = ts - PF.last;
    if (d < 1000) PF.deltas.push(d);
    if (PF.deltas.length > 3000) PF.deltas.shift();
  }
  PF.last = ts;
  pfDraw();
  const n = PF.deltas.length;
  if (n > 10 && n % 5 === 0){
    const sorted = [...PF.deltas].sort((a, b) => a - b);
    const med = sorted[Math.floor(n / 2)];
    const p95 = sorted[Math.floor(n * 0.95)];
    const long = PF.deltas.filter(d => d > 50).length;
    const avg = PF.deltas.reduce((a, b) => a + b, 0) / n;
    $('#pfFps').textContent = (1000 / avg).toFixed(1);
    $('#pfMed').textContent = med.toFixed(1) + 'ms';
    $('#pfP95').textContent = p95.toFixed(1) + 'ms';
    $('#pfLong').textContent = long;
    TP.set($('#pfInfo'), `已采样 ${n} 帧 · 约 ${(n * avg / 1000).toFixed(1)} 秒 · 最大间隔 ${Math.max(...PF.deltas).toFixed(0)}ms`, `${n} frames · about ${(n * avg / 1000).toFixed(1)}s · worst gap ${Math.max(...PF.deltas).toFixed(0)}ms`);
  }
  PF.raf = requestAnimationFrame(pfLoop);
}
$('#pfToggle').onclick = () => {
  if (PF.running){
    PF.running = false;
    cancelAnimationFrame(PF.raf);
    TP.set($('#pfToggle'), '开始测量', 'Start');
    TP.set($('#pfState'), '已停止', 'Stopped');
    return;
  }
  PF.running = true; PF.deltas = []; PF.last = 0;
  TP.set($('#pfToggle'), '结束测量', 'Stop');
  TP.set($('#pfState'), '测量中', 'Measuring');
  PF.raf = requestAnimationFrame(pfLoop);
};
$('#pfReset').onclick = () => {
  PF.deltas = []; PF.last = 0;
  ['#pfFps', '#pfMed', '#pfP95', '#pfLong'].forEach(s => $(s).textContent = '--');
  TP.set($('#pfInfo'), '还没采样。', 'No samples yet.');
  pfDraw();
};
window.addEventListener('resize', pfDraw);


/* ==================== CSS 渐变 ==================== */
const GD = { colors: ['#1c3785', '#f2d9a7'] };
function gdBuild(){
  const type = $('#gdType').value;
  const angle = Number($('#gdAngle').value) || 0;
  const stops = GD.colors.map((c, i) => `${c} ${Math.round(i / (GD.colors.length - 1) * 100)}%`).join(', ');
  let css;
  if (type === 'linear') css = `linear-gradient(${angle}deg, ${stops})`;
  else if (type === 'radial') css = `radial-gradient(circle at 50% 50%, ${stops})`;
  else css = `conic-gradient(from ${angle}deg at 50% 50%, ${stops})`;
  $('#gdPreview').style.background = css;
  $('#gdCode').textContent = 'background: ' + css + ';';
  return css;
}
function gdStopsRender(){
  const box = $('#gdStops');
  box.innerHTML = '';
  GD.colors.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'swatch';
    row.innerHTML = `<input type="color" value="${c}"><input type="text" value="${c}"><span class="hint">${TP('色标', 'Stop')} ${i + 1}</span>`;
    const [cp, tx] = row.querySelectorAll('input');
    cp.oninput = () => { GD.colors[i] = cp.value; tx.value = cp.value; gdBuild(); };
    tx.oninput = () => {
      if (/^#[0-9a-f]{6}$/i.test(tx.value)) { GD.colors[i] = tx.value; cp.value = tx.value; gdBuild(); }
    };
    box.appendChild(row);
  });
}
$('#gdType').onchange = gdBuild;
$('#gdAngle').oninput = gdBuild;
$('#gdCount').onchange = e => {
  const n = Number(e.target.value);
  while (GD.colors.length < n) GD.colors.push('#3b82f6');
  GD.colors = GD.colors.slice(0, n);
  gdStopsRender(); gdBuild();
};
$('#gdRandom').onclick = () => {
  GD.colors = GD.colors.map(() => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'));
  gdStopsRender(); gdBuild();
};
$('#gdCopy').onclick = async () => {
  try { await navigator.clipboard.writeText('background: ' + gdBuild() + ';'); TP.set($('#gdCopy'), '已复制', 'Copied'); setTimeout(() => TP.set($('#gdCopy'), '复制 CSS', 'Copy CSS'), 1200); }
  catch(e){ alert(TP('复制失败，手动选中下面这行吧', 'Copy failed — select the line below manually')); }
};
gdStopsRender();
gdBuild();
pfDraw();
