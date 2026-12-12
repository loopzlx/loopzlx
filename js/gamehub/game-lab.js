/* game-lab.js —— GameHub 的两个游戏区：BRAIN（数字华容道 / 舒尔特 / 记忆翻牌）与 REFLEX（反应 / 手速 / 瞄准 / 序列 / 成绩）
   每块是独立 IIFE，DOM 在 html/gamehub/gamehub.html 的 #gl-brain / #gl-reflex，样式 css/gamehub-lab.css（限定在 .gl 下）。 */
/* 动态文案：中文随站点语言切换（静态文案见 gamehub-lab-lang.js）。
   文件里每个游戏都是独立 IIFE，所以 L 挂在顶层，别塞进第一个 IIFE。 */
var L = function (zh, en) { return (window.GH && window.GH.i18n && window.GH.i18n.lang && window.GH.i18n.lang() === 'en') ? en : zh; };

(function () {
    'use strict';
    /* 子页签：按钮 data-tab → 面板 #p-<tab>（只在各自根节点内切换） */
    function bindTabs(rootId) {
        var root = document.getElementById(rootId); if (!root) return;
        root.querySelector('.gl-nav').addEventListener('click', function (e) {
            var b = e.target.closest('button[data-tab]'); if (!b) return;
            root.querySelectorAll('.gl-nav button').forEach(function (x) { x.classList.toggle('on', x === b); });
            root.querySelectorAll('.panel').forEach(function (p) { p.classList.toggle('on', p.id === 'p-' + b.dataset.tab); });
            window.dispatchEvent(new Event('resize'));   /* 隐藏时 canvas 宽度为 0，显示后重画 */
        });
    }
    bindTabs('gl-brain'); bindTabs('gl-reflex');
    ['gh-brain', 'gh-reflex'].forEach(function (id) {
        var el = document.getElementById(id); if (!el) return;
        new MutationObserver(function () { if (el.classList.contains('is-on')) window.dispatchEvent(new Event('resize')); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    });
})();

/* ============================ BRAIN ============================ */
(function () {


const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
const pad = n => String(n).padStart(2, '0');
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;


/* ==================== 数字华容道 ==================== */
const PZ = { size: 3, tiles: [], blank: 0, moves: 0, start: 0, timer: 0, running: false };
const pzGrid = $('#pzGrid');

function pzRender(){
  pzGrid.style.gridTemplateColumns = `repeat(${PZ.size},1fr)`;
  pzGrid.innerHTML = '';
  const solved = PZ.tiles.every((v, i) => v === (i === PZ.tiles.length - 1 ? 0 : i + 1));
  PZ.tiles.forEach((v, i) => {
    const d = document.createElement('div');
    d.className = 'tile' + (v === 0 ? ' blank' : '') + (solved && v ? ' done' : '');
    d.textContent = v || '';
    d.onclick = () => pzMove(i);
    pzGrid.appendChild(d);
  });
}
function pzNew(){
  const n = PZ.size * PZ.size;
  PZ.tiles = [...Array(n - 1)].map((_, i) => i + 1).concat(0);
  PZ.blank = n - 1;
  // 随机合法走法打乱，保证可解
  let prev = -1;
  for (let k = 0; k < n * 60; k++){
    const nb = pzNeighbors(PZ.blank).filter(x => x !== prev);
    const pick = nb[Math.floor(Math.random() * nb.length)];
    prev = PZ.blank;
    [PZ.tiles[PZ.blank], PZ.tiles[pick]] = [PZ.tiles[pick], PZ.tiles[PZ.blank]];
    PZ.blank = pick;
  }
  PZ.moves = 0; PZ.running = false;
  clearInterval(PZ.timer);
  $('#pzMoves').textContent = 0;
  $('#pzTime').textContent = '00:00';
  $('#pzState').textContent = L('开始移动', 'Start moving');
  pzRender();
  pzBest();
}
function pzNeighbors(i){
  const s = PZ.size, r = Math.floor(i / s), c = i % s, out = [];
  if (r > 0) out.push(i - s);
  if (r < s - 1) out.push(i + s);
  if (c > 0) out.push(i - 1);
  if (c < s - 1) out.push(i + 1);
  return out;
}
function pzBest(){
  const b = store.get('lz_pz_' + PZ.size, null);
  $('#pzBestM').textContent = b ? b.moves : '--';
  $('#pzBestT').textContent = b ? mmss(b.sec) : '--';
}
function pzMove(i){
  if (!pzNeighbors(PZ.blank).includes(i)) return;
  [PZ.tiles[PZ.blank], PZ.tiles[i]] = [PZ.tiles[i], PZ.tiles[PZ.blank]];
  PZ.blank = i;
  PZ.moves++;
  $('#pzMoves').textContent = PZ.moves;
  if (!PZ.running){
    PZ.running = true; PZ.start = performance.now();
    $('#pzState').textContent = L('进行中', 'Running');
    PZ.timer = setInterval(() => {
      $('#pzTime').textContent = mmss((performance.now() - PZ.start) / 1000);
    }, 200);
  }
  pzRender();
  const solved = PZ.tiles.every((v, i2) => v === (i2 === PZ.tiles.length - 1 ? 0 : i2 + 1));
  if (solved){
    clearInterval(PZ.timer);
    PZ.running = false;
    const sec = (performance.now() - PZ.start) / 1000;
    $('#pzTime').textContent = mmss(sec);
    $('#pzState').textContent = L('完成！' + PZ.moves + ' 步 / ' + mmss(sec), 'Solved! ' + PZ.moves + ' moves / ' + mmss(sec));
    const key = 'lz_pz_' + PZ.size;
    const b = store.get(key, null);
    if (!b || PZ.moves < b.moves) store.set(key, { moves: PZ.moves, sec: Math.round(sec) });
    pzBest();
  }
}
$$('[data-size]').forEach(b => b.onclick = () => {
  $$('[data-size]').forEach(x => x.classList.toggle('on', x === b));
  PZ.size = Number(b.dataset.size);
  clearInterval(PZ.timer);
  pzNew();
});
$('#pzNew').onclick = pzNew;
document.addEventListener('keydown', e => {
  if (!$('#p-puzzle').classList.contains('on') || !$('#gh-brain').classList.contains('is-on')) return;
  const s = PZ.size, b = PZ.blank;
  const map = { ArrowUp: b + s, ArrowDown: b - s, ArrowLeft: b + 1, ArrowRight: b - 1 };
  if (map[e.key] !== undefined && map[e.key] >= 0 && map[e.key] < s * s){
    // 方向键表示“把哪块移进空格”
    const idx = map[e.key];
    if (e.key === 'ArrowLeft' && b % s === 0) return;
    if (e.key === 'ArrowRight' && b % s === s - 1) return;
    if (e.key === 'ArrowUp' && b >= s * (s - 1)) return;
    if (e.key === 'ArrowDown' && b < s) return;
    e.preventDefault();
    pzMove(idx);
  }
});
pzNew();


/* ==================== 舒尔特方格 ==================== */
const SC = { size: 3, order: [], next: 1, start: 0, timer: 0, running: false, err: 0 };
function scNew(){
  const n = SC.size * SC.size;
  const nums = [...Array(n)].map((_, i) => i + 1);
  for (let i = nums.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  SC.order = nums; SC.next = 1; SC.running = false; SC.err = 0;
  clearInterval(SC.timer);
  $('#scTime').textContent = '0.00';
  $('#scNext').textContent = '1';
  $('#scErr').textContent = '0';
  $('#scState').textContent = L('点 1 开始', 'Tap 1 to start');
  const g = $('#scGrid');
  g.style.gridTemplateColumns = `repeat(${SC.size},1fr)`;
  g.innerHTML = '';
  nums.forEach(v => {
    const d = document.createElement('div');
    d.textContent = v;
    d.dataset.v = v;
    d.onclick = () => scClick(d, v);
    g.appendChild(d);
  });
  const b = store.get('lz_sc_' + SC.size, null);
  $('#scBest').textContent = b ? b.toFixed(2) + 's' : '--';
}
function scClick(el, v){
  if (el.classList.contains('hit')) return;
  if (v !== SC.next){
    SC.err++;
    $('#scErr').textContent = SC.err;
    el.classList.add('bad');
    setTimeout(() => el.classList.remove('bad'), 220);
    return;
  }
  el.classList.add('hit');
  SC.next++;
  $('#scNext').textContent = SC.next > SC.size * SC.size ? L('完成', 'Done') : SC.next;
  if (!SC.running){
    SC.running = true; SC.start = performance.now();
    $('#scState').textContent = L('进行中', 'Running');
    SC.timer = setInterval(() => { $('#scTime').textContent = ((performance.now() - SC.start) / 1000).toFixed(2); }, 50);
  }
  if (SC.next > SC.size * SC.size){
    clearInterval(SC.timer);
    SC.running = false;
    const sec = (performance.now() - SC.start) / 1000;
    $('#scTime').textContent = sec.toFixed(2);
    $('#scState').textContent = L('完成 ' + sec.toFixed(2) + ' 秒', 'Done in ' + sec.toFixed(2) + ' s');
    const key = 'lz_sc_' + SC.size;
    const b = store.get(key, 0);
    if (!b || sec < b) store.set(key, sec);
    $('#scBest').textContent = (Math.min(b || 1e9, sec)).toFixed(2) + 's';
  }
}
$$('[data-ssize]').forEach(b => b.onclick = () => {
  $$('[data-ssize]').forEach(x => x.classList.toggle('on', x === b));
  SC.size = Number(b.dataset.ssize);
  scNew();
});
$('#scNew').onclick = scNew;
scNew();


/* ==================== 记忆翻牌 ==================== */
const EMOJI = ['🍎','🍇','🍉','🍋','🍑','🍒','🥝','🍍','🌰','🍄','🌽','🥕','🍆','🥑','🍞','🧀'];
const MEM = { pairs: 8, cards: [], open: [], locked: false, moves: 0, start: 0, timer: 0, running: false, done: 0 };

function mRender(){
  const g = $('#mGrid');
  const cols = MEM.pairs <= 8 ? 4 : 5;
  g.style.gridTemplateColumns = `repeat(${cols},1fr)`;
  g.innerHTML = '';
  MEM.cards.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'mcard' + (c.open ? ' open' : '') + (c.done ? ' done' : '');
    d.innerHTML = '<span></span>';
    d.querySelector('span').textContent = c.v;
    d.onclick = () => mFlip(i);
    g.appendChild(d);
  });
  $('#mMoves').textContent = MEM.moves;
  $('#mPairs').textContent = MEM.done / 2 + ' / ' + MEM.pairs;
}
function mNew(){
  const pool = EMOJI.slice(0, MEM.pairs);
  const deck = [...pool, ...pool].map(v => ({ v, open: false, done: false }));
  for (let i = deck.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  MEM.cards = deck;
  MEM.open = []; MEM.locked = false; MEM.moves = 0; MEM.done = 0; MEM.running = false;
  clearInterval(MEM.timer);
  $('#mTime').textContent = '0.0';
  $('#mState').textContent = L('点牌开始', 'Tap a card to start');
  const b = store.get('lz_mem_' + MEM.pairs, 0);
  $('#mBest').textContent = b ? b + L(' 次', ' flips') : '--';
  mRender();
}
function mFlip(i){
  const c = MEM.cards[i];
  if (MEM.locked || c.open || c.done) return;
  if (!MEM.running){
    MEM.running = true; MEM.start = performance.now();
    $('#mState').textContent = L('进行中', 'Running');
    MEM.timer = setInterval(() => {
      $('#mTime').textContent = ((performance.now() - MEM.start) / 1000).toFixed(1);
    }, 100);
  }
  c.open = true;
  MEM.moves++;
  MEM.open.push(i);
  mRender();
  if (MEM.open.length === 2){
    const [a, b] = MEM.open;
    if (MEM.cards[a].v === MEM.cards[b].v){
      MEM.cards[a].done = MEM.cards[b].done = true;
      MEM.done += 2;
      MEM.open = [];
      mRender();
      if (MEM.done === MEM.cards.length){
        clearInterval(MEM.timer);
        MEM.running = false;
        const sec = ((performance.now() - MEM.start) / 1000).toFixed(1);
        $('#mState').textContent = L('完成 · ' + MEM.moves + ' 次 / ' + sec + ' 秒', 'Done · ' + MEM.moves + ' flips / ' + sec + ' s');
        const key = 'lz_mem_' + MEM.pairs;
        const best = store.get(key, 0);
        if (!best || MEM.moves < best) store.set(key, MEM.moves);
        $('#mBest').textContent = Math.min(best || 1e9, MEM.moves) + L(' 次', ' flips');
      }
    } else {
      MEM.locked = true;
      setTimeout(() => {
        MEM.cards[a].open = MEM.cards[b].open = false;
        MEM.open = [];
        MEM.locked = false;
        mRender();
      }, 620);
    }
  }
}
$('#mNew').onclick = mNew;
document.querySelectorAll('[data-mem]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-mem]').forEach(x => x.classList.toggle('on', x === b));
  MEM.pairs = Number(b.dataset.mem);
  mNew();
});
mNew();


})();

/* ============================ REFLEX ============================ */
(function () {

const $ = s => document.querySelector(s);

/* ================= 通用 ================= */
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
};
function pushHist(type, value, note){
  const h = store.get('lz_test_hist', []);
  h.unshift({ t: Date.now(), type, value, note });
  store.set('lz_test_hist', h.slice(0, 100));
  renderHist();
}
function fmtTime(ts){
  const d = new Date(ts);
  const p = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function renderHist(){
  const h = store.get('lz_test_hist', []);
  $('#hBody').innerHTML = h.length ? h.map(x =>
    `<tr><td class="mono">${fmtTime(x.t)}</td><td>${x.type}</td><td class="mono"><b>${x.value}</b></td><td class="hint">${x.note || ''}</td></tr>`).join('')
    : '<tr><td colspan="4" class="hint">' + L('还没有记录', 'No records yet') + '</td></tr>';
}
$('#hClear').onclick = () => { store.set('lz_test_hist', []); renderHist(); };
renderHist();

/* ================= 反应力 ================= */
const R = { running: false, go: false, t0: 0, timer: 0, round: 0, list: [], total: 5 };
const stage = $('#rStage');

function setStage(cls, title, desc){
  stage.className = 'stage ' + (cls || '');
  stage.innerHTML = `<h2>${title}</h2><p>${desc || ''}</p>`;
}


function renderBars(){
  const max = Math.max(1, ...R.list);
  $('#rBars').innerHTML = R.list.map(v => {
    const h = Math.max(6, Math.round(v / max * 80));
    return `<div class="bar" style="height:${h}px"><span>${v}</span></div>`;
  }).join('');
}
function summarize(){
  const l = R.list;
  if (!l.length) return;
  const avg = Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  const best = Math.min(...l), worst = Math.max(...l);
  $('#rAvg').textContent = avg + ' ms';
  $('#rBest').textContent = best + ' ms';
  $('#rWorst').textContent = worst + ' ms';
  const hist = store.get('lz_reaction_best', 0);
  $('#rHist').textContent = hist ? hist + ' ms' : '--';
  let rate = '', color = 'var(--dim)';
  if (avg < 200) { rate = L('职业级反应', 'Pro reaction'); color = 'var(--good)'; }
  else if (avg < 250) { rate = L('很快', 'Very fast'); color = 'var(--good)'; }
  else if (avg < 300) { rate = L('正常偏快', 'Above average'); color = 'var(--accent)'; }
  else if (avg < 380) { rate = L('大众平均', 'Average'); color = 'var(--warn)'; }
  else { rate = L('偏慢', 'Slow'); color = 'var(--bad)'; }
  $('#rRate').innerHTML = `<span class="badge" style="color:${color};border-color:${color}">${rate}</span>`;
  if (!hist || avg < hist) { store.set('lz_reaction_best', avg); $('#rHist').textContent = avg + ' ms'; }
  pushHist(L('反应力 · 5 轮平均', 'Reaction · 5-round avg'), avg + ' ms', L('最快 ' + best + ' / 最慢 ' + worst, 'Fastest ' + best + ' / Slowest ' + worst));
}

function nextRound(){
  if (R.round >= R.total) { finish(); return; }
  R.go = false;
  setStage('wait', L('等待绿色…', 'Wait for green…'), L('看到绿色马上点，别急', 'Click the moment it turns green'));
  $('#rRound').textContent = L('第 ' + (R.round + 1) + ' / ' + R.total + ' 轮', 'Round ' + (R.round + 1) + ' / ' + R.total);
  const delay = 1200 + Math.random() * 2800;
  R.timer = setTimeout(() => {
    R.go = true; R.t0 = performance.now();
    setStage('go', L('点！', 'GO!'), '');
  }, delay);
}
function finish(){
  R.running = false;
  const avg = Math.round(R.list.reduce((a, b) => a + b, 0) / R.list.length);
  setStage('', L('平均 ' + avg + ' ms', 'Avg ' + avg + ' ms'), L('点「重来」可以再测一次', 'Hit Retry to run it again'));
  $('#rRound').textContent = L('完成 ' + R.total + ' 轮', 'Done · ' + R.total + ' rounds');
  $('#rStart').disabled = false;
  summarize();
}
function hit(){
  if (!R.running) { $('#rStart').click(); return; }
  if (!R.go) {                        // 抢跑
    clearTimeout(R.timer);
    R.go = false;
    setStage('bad', L('抢跑了', 'Too soon'), L('等画面变绿再点，这轮重来', 'Wait for green — this round restarts'));

    setTimeout(() => { if (R.running) nextRound(); }, 900);
    return;
  }
  const ms = Math.round(performance.now() - R.t0);
  R.go = false;
  R.list.push(ms);
  R.round++;
  renderBars();
  setStage('', ms + ' ms', R.round < R.total ? L('下一轮马上开始…', 'Next round starting…') : L('五次完成', 'Five rounds done'));
  if (R.round < R.total) setTimeout(() => { if (R.running) nextRound(); }, 750);
  else setTimeout(finish, 500);
}
$('#rStart').onclick = () => {
  R.running = true; R.round = 0; R.list = []; R.go = false;
  $('#rStart').disabled = true;
  $('#rAvg').textContent = $('#rBest').textContent = $('#rWorst').textContent = '--';
  $('#rRate').innerHTML = '';
  renderBars();
  nextRound();
};
$('#rReset').onclick = () => {
  clearTimeout(R.timer);
  R.running = false; R.go = false; R.list = []; R.round = 0;
  $('#rStart').disabled = false;
  $('#rRound').textContent = L('第 0 / 5 轮', 'Round 0 / 5');
  $('#rAvg').textContent = $('#rBest').textContent = $('#rWorst').textContent = '--';
  $('#rRate').innerHTML = '';
  $('#rBars').innerHTML = '';
  setStage('', L('反应力测试', 'Reaction test'), L('点「开始测试」。画面变绿时立刻点击，五次取平均。', 'Hit Start test, click the moment it turns green. Average of five rounds.'));
};
stage.addEventListener('pointerdown', e => { e.preventDefault(); hit(); });
document.addEventListener('keydown', e => {
  if (e.code !== 'Space') return;
  if (!$('#p-react').classList.contains('on') || !$('#gh-reflex').classList.contains('is-on')) return;
  e.preventDefault();
  hit();
});

/* ================= 手速 ================= */
const C = { dur: 5, running: false, clicks: [], t0: 0, timer: 0, raf: 0 };
const area = $('#cArea');

function drawChart(){
  const cv = $('#cChart'), dpr = devicePixelRatio || 1;
  const w = cv.clientWidth, h = 90;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const buckets = new Array(C.dur).fill(0);
  for (const t of C.clicks) {
    const i = Math.floor((t - C.t0) / 1000);
    if (i >= 0 && i < C.dur) buckets[i]++;
  }
  const max = Math.max(1, ...buckets);
  const bw = w / C.dur;
  const style = getComputedStyle(document.body);
  buckets.forEach((v, i) => {
    const bh = v / max * (h - 10);
    ctx.fillStyle = v === max && v > 0 ? style.getPropertyValue('--accent') : 'rgba(120,140,170,.45)';
    ctx.fillRect(i * bw + 2, h - bh, Math.max(2, bw - 4), bh);
    ctx.fillStyle = 'rgba(150,160,175,.85)';
    ctx.font = '10px ui-monospace,monospace';
    if (bw > 18) ctx.fillText(String(i + 1), i * bw + 3, h - 1);
  });
  return buckets;
}

function startCps(){
  C.running = true; C.clicks = []; C.t0 = performance.now();
  $('#cState').textContent = L('点击中…', 'Clicking…');
  $('#cBig').textContent = '0';
  $('#cLab').textContent = L('快点！', 'Faster!');
  C.timer = setInterval(() => {
    const el = (performance.now() - C.t0) / 1000;
    const left = Math.max(0, C.dur - el);
    $('#cState').textContent = L('剩余 ' + left.toFixed(1) + ' 秒', left.toFixed(1) + ' s left');
    if (left <= 0) endCps();
  }, 100);
  drawChart();
}
function endCps(){
  clearInterval(C.timer);
  C.running = false;
  const total = C.clicks.length;
  const buckets = drawChart();
  const peak = Math.max(0, ...buckets);
  const avg = (total / C.dur).toFixed(1);
  let gap = 0;
  for (let i = 1; i < C.clicks.length; i++) {
    const g = C.clicks[i] - C.clicks[i - 1];
    if (!gap || g < gap) gap = g;
  }
  $('#cAvg').textContent = avg + ' /s';
  $('#cPeak').textContent = peak + ' /s';
  $('#cTotal').textContent = total;
  $('#cGap').textContent = gap ? Math.round(gap) + ' ms' : '--';
  $('#cBig').textContent = total;
  $('#cLab').textContent = L(C.dur + ' 秒内 ' + total + ' 次，再来一次？', total + ' clicks in ' + C.dur + ' s — again?');
  $('#cState').textContent = L('已结束', 'Finished');
  pushHist(L('手速 · ' + C.dur + ' 秒', 'Speed · ' + C.dur + ' s'), total + L(' 次', ' clicks'), L('平均 ' + avg + '/s · 峰值 ' + peak + '/s', 'Avg ' + avg + '/s · Peak ' + peak + '/s'));
}
area.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!C.running) { startCps(); return; }
  C.clicks.push(performance.now());
  const el = (performance.now() - C.t0) / 1000;
  $('#cBig').textContent = C.clicks.length;
  $('#cLab').textContent = L(el.toFixed(1) + ' 秒 · ' + (C.clicks.length / Math.max(el, .1)).toFixed(1) + ' CPS', (C.clicks.length / Math.max(el, .1)).toFixed(1) + ' CPS · ' + el.toFixed(1) + ' s');
});
document.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => {
  if (C.running) return;
  document.querySelectorAll('[data-dur]').forEach(x => x.classList.toggle('on', x === b));
  C.dur = Number(b.dataset.dur);
  $('#cState').textContent = L('准备就绪', 'Ready');
  $('#cBig').textContent = '0';
  $('#cLab').textContent = L('点这里开始 ' + C.dur + ' 秒计时', 'Tap here to start the ' + C.dur + ' s timer');
  $('#cAvg').textContent = $('#cPeak').textContent = $('#cTotal').textContent = $('#cGap').textContent = '--';
  drawChart();
});
drawChart();
window.addEventListener('resize', drawChart);

/* ================= 瞄准 ================= */
const AIM = { running: false, total: 20, hits: 0, miss: 0, times: [], spawnT: 0 };
const arena = $('#aimArena');

function aimSpawn(){
  arena.querySelectorAll('.target').forEach(n => n.remove());
  const size = Number($('#aimSize').value);
  const w = arena.clientWidth, h = arena.clientHeight;
  const d = document.createElement('div');
  d.className = 'target';
  d.style.width = d.style.height = size + 'px';
  d.style.left = (Math.random() * Math.max(1, w - size - 8) + 4) + 'px';
  d.style.top = (Math.random() * Math.max(1, h - size - 8) + 4) + 'px';
  d.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (!AIM.running) return;
    AIM.times.push(performance.now() - AIM.spawnT);
    AIM.hits++;
    d.remove();
    if (AIM.hits >= AIM.total) aimFinish();
    else aimSpawn();
  });
  arena.appendChild(d);
  AIM.spawnT = performance.now();
}
function aimRipple(x, y){
  const m = document.createElement('div');
  m.className = 'miss';
  m.style.left = (x - 13) + 'px';
  m.style.top = (y - 13) + 'px';
  arena.appendChild(m);
  setTimeout(() => m.remove(), 320);
}
arena.addEventListener('pointerdown', e => {
  if (!AIM.running) return;
  AIM.miss++;
  const r = arena.getBoundingClientRect();
  aimRipple(e.clientX - r.left, e.clientY - r.top);
});
function aimFinish(){
  AIM.running = false;
  arena.querySelectorAll('.target').forEach(n => n.remove());
  const avg = Math.round(AIM.times.reduce((a, b) => a + b, 0) / AIM.times.length);
  const best = Math.round(Math.min(...AIM.times));
  const acc = Math.round(AIM.hits / (AIM.hits + AIM.miss) * 100);
  $('#aimAvg').textContent = avg + ' ms';
  $('#aimBest').textContent = best + ' ms';
  $('#aimAcc').textContent = acc + '%';
  const key = 'lz_aim_' + AIM.total;
  const hist = store.get(key, 0);
  if (!hist || avg < hist) store.set(key, avg);
  $('#aimHist').textContent = Math.min(hist || 1e9, avg) + ' ms';
  $('#aimState').textContent = L('完成 ' + AIM.hits + ' 个 · 平均 ' + avg + 'ms', 'Done · ' + AIM.hits + ' targets · avg ' + avg + ' ms');
  pushHist(L('瞄准 · ' + AIM.total + ' 个', 'Aim · ' + AIM.total + ' targets'), avg + ' ms', L('命中率 ' + acc + '% · 最快 ' + best + 'ms', 'Accuracy ' + acc + '% · Best ' + best + ' ms'));
}
$('#aimStart').onclick = () => {
  if (AIM.running) return;
  AIM.running = true; AIM.hits = 0; AIM.miss = 0; AIM.times = [];
  $('#aimAvg').textContent = $('#aimBest').textContent = $('#aimAcc').textContent = '--';
  $('#aimState').textContent = `0 / ${AIM.total}`;
  aimSpawn();
  const t = setInterval(() => {
    if (!AIM.running) { clearInterval(t); return; }
    $('#aimState').textContent = `${AIM.hits} / ${AIM.total}`;
  }, 150);
};
document.querySelectorAll('[data-targets]').forEach(b => b.onclick = () => {
  if (AIM.running) return;
  document.querySelectorAll('[data-targets]').forEach(x => x.classList.toggle('on', x === b));
  AIM.total = Number(b.dataset.targets);
});
{
  const h = store.get('lz_aim_20', 0);
  $('#aimHist').textContent = h ? h + ' ms' : '--';
}

/* ================= 序列记忆 ================= */
const SEQ = { size: 3, seq: [], input: [], level: 0, playing: false, running: false };

function seqBuild(){
  const g = $('#seqGrid');
  g.style.gridTemplateColumns = `repeat(${SEQ.size},1fr)`;
  g.innerHTML = '';
  for (let i = 0; i < SEQ.size * SEQ.size; i++){
    const d = document.createElement('div');
    d.dataset.i = i;
    d.onclick = () => seqPress(i, d);
    g.appendChild(d);
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function seqPlay(){
  SEQ.playing = true;
  $('#seqState').textContent = L('记住顺序…', 'Watch the order…');
  await sleep(400);
  for (const idx of SEQ.seq){
    const d = $('#seqGrid').children[idx];
    d.classList.add('lit');
    await sleep(400);
    d.classList.remove('lit');
    await sleep(140);
  }
  SEQ.playing = false;
  SEQ.input = [];
  $('#seqState').textContent = L('轮到你了', 'Your turn');
}
async function seqNext(){
  SEQ.level++;
  $('#seqLevel').textContent = SEQ.level;
  const n = SEQ.size * SEQ.size;
  let pick = Math.floor(Math.random() * n);
  if (SEQ.seq.length) while (pick === SEQ.seq[SEQ.seq.length - 1]) pick = Math.floor(Math.random() * n);
  SEQ.seq.push(pick);
  await seqPlay();
}
function seqPress(i, el){
  if (!SEQ.running || SEQ.playing) return;
  el.classList.add('lit');
  setTimeout(() => el.classList.remove('lit'), 130);
  const step = SEQ.input.length;
  if (SEQ.seq[step] !== i){
    el.classList.add('wrong');
    setTimeout(() => el.classList.remove('wrong'), 300);
    seqOver();
    return;
  }
  SEQ.input.push(i);
  if (SEQ.input.length === SEQ.seq.length) setTimeout(seqNext, 320);
}
function seqOver(){
  SEQ.running = false;
  const reached = SEQ.level - 1;
  $('#seqState').textContent = L('结束 · 记住 ' + Math.max(0, reached) + ' 个', 'Over · ' + Math.max(0, reached) + ' steps');
  const best = store.get('lz_seq_best', 0);
  if (reached > best) store.set('lz_seq_best', reached);
  $('#seqBest').textContent = Math.max(best, reached) + L(' 个', ' steps');
  if (reached > 0) pushHist(L('序列记忆', 'Sequence'), reached + L(' 个', ' steps'), SEQ.size + '×' + SEQ.size);
}
$('#seqStart').onclick = () => {
  SEQ.seq = []; SEQ.input = []; SEQ.level = 0; SEQ.running = true; SEQ.playing = false;
  $('#seqLevel').textContent = '0';
  seqBuild();
  seqNext();
};
document.querySelectorAll('[data-seqgrid]').forEach(b => b.onclick = () => {
  if (SEQ.running) return;
  document.querySelectorAll('[data-seqgrid]').forEach(x => x.classList.toggle('on', x === b));
  SEQ.size = Number(b.dataset.seqgrid);
  seqBuild();
});
{
  const b = store.get('lz_seq_best', 0);
  $('#seqBest').textContent = b ? b + ' 个' : '--';
}
seqBuild();

})();
