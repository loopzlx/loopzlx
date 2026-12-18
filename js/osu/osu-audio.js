/* osu-audio.js —— 音频上下文、解码、命中音效、内置演示曲合成 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;

  var ctx = null, master = null, musicBus = null, noise = null, src = null, demoStep = 0;
  var mix = { master: .75, music: .8, sfx: .85 };

  var A = OSU.audio = {};

  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(function () {}); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = mix.master;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = mix.music;
    musicBus.connect(master);
    var len = Math.floor(ctx.sampleRate * 0.6);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  };

  A.setMuted = function (m) {
    A.muted = !!m;
    if (master) master.gain.value = A.muted ? 0 : mix.master;
  };

  /* 设置面板调用：主 / 音乐 / 音效 三档增益（0–100） */
  A.applyMix = function (o) {
    if (!o) return;
    if (typeof o.master === 'number') mix.master = Math.max(0, Math.min(1, o.master / 100));
    if (typeof o.music === 'number') mix.music = Math.max(0, Math.min(1, o.music / 100));
    if (typeof o.sfx === 'number') mix.sfx = Math.max(0, Math.min(1, o.sfx / 100));
    if (master) master.gain.value = A.muted ? 0 : mix.master;
    if (musicBus) musicBus.gain.value = mix.music;
  };
  A.mixState = function () { return mix; };

  A.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {}); };
  A.suspend = function () { if (ctx) try { ctx.suspend(); } catch (e) {} };
  A.now = function () { return ctx ? ctx.currentTime : 0; };
  /* 音频是否真的在走：被浏览器挂起时 currentTime 冻结，谱面必须改走墙钟 */
  A.isLive = function () { return !!ctx && ctx.state === 'running'; };

  A.decode = function (blob) {
    return new Promise(function (res, rej) {
      A.init();
      if (!ctx) { rej(new Error('no audio')); return; }
      var fr = new FileReader();
      fr.onload = function (e) { ctx.decodeAudioData(e.target.result, res, rej); };
      fr.onerror = rej;
      fr.readAsArrayBuffer(blob);
    });
  };

  function env(node, t, vol, dur) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol * mix.sfx, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g); g.connect(master);
    return g;
  }

  A.blip = function (freq, vol, dur, type) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    env(o, t, vol || .12, dur || .09);
    o.start(t); o.stop(t + (dur || .09) + .02);
  };

  A.noiseHit = function (vol, freq, dur) {
    if (!ctx || !noise) return;
    var t = ctx.currentTime;
    var s = ctx.createBufferSource(); s.buffer = noise;
    var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq || 3000;
    s.connect(f);
    env(f, t, vol, dur || .04);
    s.start(t); s.stop(t + (dur || .04) + .02);
  };

  /* 皮肤采样音效：.osk 里的 hitnormal / drum-hitnormal 等，有采样就用采样，没有回退合成音 */
  A.playSnd = function (key, vol, rate) {
    if (!ctx) return false;
    var P = OSU.skinpack;
    var buf = P && P.sndBuf ? P.sndBuf(key) : null;
    if (!buf) return false;
    var t = ctx.currentTime;
    var s = ctx.createBufferSource(); s.buffer = buf;
    if (rate) s.playbackRate.value = rate;
    var g = ctx.createGain(); g.gain.value = (vol == null ? .8 : vol) * mix.sfx;
    s.connect(g); g.connect(master);
    try { s.start(t); } catch (e) { return false; }
    return true;
  };

  /* 滑条滑动音：原版是循环播放 sliderslide.wav，这里跟着"是否正在跟滑条"开关 */
  var slideSrc = null, slideGain = null;
  A.slideOn = function (on) {
    if (!ctx) return;
    var buf = OSU.skinpack && OSU.skinpack.sndBuf ? OSU.skinpack.sndBuf('snd:sliderslide') : null;
    if (!buf) { if (slideSrc) A.slideOn(false); return; }
    if (on) {
      if (slideSrc) return;
      slideSrc = ctx.createBufferSource(); slideSrc.buffer = buf; slideSrc.loop = true;
      slideGain = ctx.createGain(); slideGain.gain.value = .45 * mix.sfx;
      slideSrc.connect(slideGain); slideGain.connect(master);
      try { slideSrc.start(); } catch (e) { slideSrc = null; }
    } else if (slideSrc) {
      var s = slideSrc, g = slideGain; slideSrc = null; slideGain = null;
      try { g.gain.setTargetAtTime(0, ctx.currentTime, .03); } catch (e) {}
      setTimeout(function () { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} try { g.disconnect(); } catch (e) {} }, 120);
    }
  };

  /* 命中音效：按 timing point / 物件的 sample set 走（normal｜soft｜drum），
     whistle(2) / finish(4) / clap(8) 三个 addition 是叠在 hitnormal 上层的 */
  A.hitSfx = function (res) {
    if (!ctx) return;
    if (S.mods.AT) return;
    var info = OSU.sampleAt ? OSU.sampleAt((S.songTime || 0) * 1000) : null;
    var set = (info && info.set) || 'normal', add = info ? info.add : 0;
    var vol = info && info.volume ? info.volume / 100 : 1;
    var played = A.playSnd('snd:' + set + ':hitnormal', .75 * vol);
    if (!played) played = A.playSnd('snd:hitnormal', .75 * vol);
    if (add & 2) { if (!A.playSnd('snd:' + set + ':hitwhistle', .55 * vol)) A.playSnd('snd:hitwhistle', .55 * vol); }
    if (add & 4) { if (!A.playSnd('snd:' + set + ':hitfinish', .5 * vol)) A.playSnd('snd:hitfinish', .5 * vol); }
    if (add & 8) { if (!A.playSnd('snd:' + set + ':hitclap', .55 * vol)) A.playSnd('snd:hitclap', .55 * vol); }
    if (played) return;
    var map = { PERFECT: [520, .16], GREAT: [420, .13], GOOD: [330, .1], OK: [260, .07], MEH: [180, .05] };
    var m = map[res];
    A.blip(m ? m[0] : 260, m ? m[1] : .05, .07);
    A.noiseHit(res === 'PERFECT' ? .1 : .06, res === 'PERFECT' ? 5200 : 3400, .03);
  };

  /* 模式专属打击音 */
  A.don = function () {
    if (!ctx) return;
    if (A.playSnd('snd:drum:hitnormal', .85)) return;
    if (A.playSnd('snd:drumHit', .85)) return;
    var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(70, t + .09);
    g.gain.setValueAtTime(.5 * mix.sfx, t);
    g.gain.exponentialRampToValueAtTime(.001, t + .18);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + .2);
  };
  A.kat = function () {
    if (A.playSnd('snd:taikoClap', .7)) return;
    A.noiseHit(.22, 5200, .05);
    A.blip(880, .06, .05, 'square');
  };
  A.catchFruit = function (n) { A.blip(420 + (n || 0) * 20, .1, .06); };
  /* 断连音：原版 combobreak.wav */
  A.comboBreak = function () {
    if (!ctx) return;
    if (A.playSnd('snd:combobreak', .8)) return;
    A.blip(300, .18, .06, 'sawtooth');
    A.blip(180, .22, .05, 'sawtooth');
  };
  /* 转盘转满后继续转的奖励音：spinnerbonus.wav */
  A.spinnerBonus = function () {
    if (!ctx) return;
    if (A.playSnd('snd:spinnerbonus', .7)) return;
    A.blip(1480, .09, .05);
  };
  /* 转盘每转一圈的滴答：spinnertick.wav */
  A.spinnerTick = function () {
    if (!ctx) return;
    if (A.playSnd('snd:spinnertick', .5)) return;
    A.blip(1150, .03, .04, 'square');
  };
  A.sliderTick = function () { A.noiseHit(.05, 2600, .02); };

  /* 歌曲播放 */
  A.playBuffer = function (buffer, speed, offsetSec, atTime) {
    if (!ctx || !buffer) return;
    A.stopBuffer();
    src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = speed || 1;
    src.connect(musicBus || master);
    try { src.start(atTime || ctx.currentTime, Math.max(0, offsetSec || 0)); }
    catch (e) { try { src.start(); } catch (_) {} }
  };
  A.stopBuffer = function () {
    if (!src) return;
    try { src.stop(); } catch (e) {}
    try { src.disconnect(); } catch (e) {}
    src = null;
  };

  /* 演示曲合成：按拍点排布 kick/snare/hat/旋律 */
  A.resetDemoSynth = function () { demoStep = 0; };
  A.demoSynth = function (songTime, speed) {
    if (!ctx || !S.demo) return;
    var beat = 60 / ((S && S.bpm) || OSU.DEMO.bpm);
    var totalSteps = (OSU.DEMO.steps || 320);
    var horizon = songTime + 0.5;
    while (demoStep < totalSteps) {
      var t = OSU.DEMO.limit + demoStep * (beat / 4);
      if (t > horizon) break;
      var when = S.songStartAt + (t - songTime) / (speed || 1);
      if (when < ctx.currentTime) when = ctx.currentTime;
      var step = demoStep;
      /* 每 4 步一小节，kick 1/3 拍、hat 全部 */
      if (step % 4 === 0) A.donAt(when);
      if (step % 8 === 4) A.snareAt(when);
      if (step % 2 === 1) A.hatAt(when, 0.03);
      var scale = [261.63, 329.63, 392.00, 523.25, 440.00];
      if (step % 4 === 2) A.pitchAt(when, scale[(step >> 3) % scale.length], .04);
      demoStep++;
    }
  };
  A.donAt = function (t) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .1);
    g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g); g.connect(musicBus || master); o.start(t); o.stop(t + .22);
  };
  A.snareAt = function (t) {
    if (!ctx || !noise) return;
    var s = ctx.createBufferSource(); s.buffer = noise;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .9;
    var g = ctx.createGain();
    g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .14);
    s.connect(f); f.connect(g); g.connect(musicBus || master); s.start(t); s.stop(t + .16);
  };
  A.hatAt = function (t, v) {
    if (!ctx || !noise) return;
    var s = ctx.createBufferSource(); s.buffer = noise;
    var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7600;
    var g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .04);
    s.connect(f); f.connect(g); g.connect(musicBus || master); s.start(t); s.stop(t + .05);
  };
  A.pitchAt = function (t, freq, vol) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .05, t + .01);
    g.gain.exponentialRampToValueAtTime(.0001, t + .14);
    o.connect(g); g.connect(musicBus || master); o.start(t); o.stop(t + .16);
  };

  /* 连击里程碑：50 / 100 / 150… 一声音高递进的小提示 */
  A.milestone = function (n) {
    if (!ctx) return;
    var step = Math.min(8, Math.floor(n / 50) - 1);
    A.blip(680 + step * 55, .18, .1, 'sine');
  };
  /* 低血心跳：HP < 30% 时每 0.9s 一下 */
  A.heart = function () {
    if (!ctx) return;
    A.blip(72, .16, .11, 'sine');
  };

  /* 节拍器（延迟校准用） */
  A.tick = function () { A.blip(1000, .4, .05, 'sine'); };
})();
