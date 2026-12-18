/* osu-beatmap.js —— .osu 解析 / .osz 解包 / 曲目对象 / 各模式谱面构建入口 */
var OSU = window.Osu = window.Osu || {};

(function () {
  'use strict';
  var S = OSU.S;

  var B = OSU.bm = {};

  function dist(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
  function sliderPath(type, points, wantedLength) {
    var src = points && points.length ? points : [{ x: 0, y: 0 }];
    var raw = [];
    function push(p) { if (!raw.length || dist(raw[raw.length - 1], p) > 0.01) raw.push({ x: p.x, y: p.y }); }
    if (type === 'L' || src.length < 3) {
      src.forEach(push);
    } else if (type === 'P' && src.length === 3) {
      var a=src[0], b=src[1], c=src[2], d=2*(a.x*(b.y-c.y)+b.x*(c.y-a.y)+c.x*(a.y-b.y));
      if (Math.abs(d) < 1e-5) src.forEach(push);
      else {
        var ux=((a.x*a.x+a.y*a.y)*(b.y-c.y)+(b.x*b.x+b.y*b.y)*(c.y-a.y)+(c.x*c.x+c.y*c.y)*(a.y-b.y))/d;
        var uy=((a.x*a.x+a.y*a.y)*(c.x-b.x)+(b.x*b.x+b.y*b.y)*(a.x-c.x)+(c.x*c.x+c.y*c.y)*(b.x-a.x))/d;
        var r=Math.hypot(a.x-ux,a.y-uy), ang=[Math.atan2(a.y-uy,a.x-ux),Math.atan2(b.y-uy,b.x-ux),Math.atan2(c.y-uy,c.x-ux)];
        var ccw=(ang[1]-ang[0]+Math.PI*2)%(Math.PI*2), ccwEnd=(ang[2]-ang[0]+Math.PI*2)%(Math.PI*2);
        var throughMid=ccw <= ccwEnd;
        var sweep=throughMid?ccwEnd:ccwEnd-2*Math.PI;
        for(var j=0;j<=48;j++){var t=j/48, q=ang[0]+sweep*t; push({x:ux+r*Math.cos(q),y:uy+r*Math.sin(q)});}
      }
    } else if (type === 'C') {
      for (var i=0;i<src.length;i++) {
        var p0=src[Math.max(0,i-1)], p1=src[i], p2=src[Math.min(src.length-1,i+1)], p3=src[Math.min(src.length-1,i+2)];
        if (i===src.length-1) { push(p1); continue; }
        for(var k=0;k<12;k++){var t=k/12,t2=t*t,t3=t2*t;var xx=.5*(2*p1.x+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3);var yy=.5*(2*p1.y+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3);push({x:xx,y:yy});}
      }
      push(src[src.length-1]);
    } else {
      /* Bezier: repeated control points split into independent segments */
      var seg=[], groups=[];
      src.forEach(function(pt){ if(seg.length && dist(seg[seg.length-1],pt)<0.01){groups.push(seg);seg=[pt];}else seg.push(pt); });
      if(seg.length) groups.push(seg);
      groups.forEach(function(g){
        var n=g.length-1;
        for(var step=0;step<=Math.max(12,n*12);step++){
          var t=step/Math.max(12,n*12), work=g.map(function(q){return {x:q.x,y:q.y};});
          for(var level=n;level>0;level--) for(var z=0;z<level;z++){work[z].x=work[z].x*(1-t)+work[z+1].x*t;work[z].y=work[z].y*(1-t)+work[z+1].y*t;}
          push(work[0]);
        }
      });
    }
    if(raw.length<2) raw=[{x:src[0].x,y:src[0].y},{x:src[0].x,y:src[0].y}];
    var lengths=[0], total=0; for(var q=1;q<raw.length;q++){total+=dist(raw[q-1],raw[q]);lengths.push(total);}
    wantedLength=Math.max(0,wantedLength||total); var clipped=[];
    for(var r=0;r<raw.length;r++){if(lengths[r]<=wantedLength) clipped.push(raw[r]);else {var prev=r-1, f=(wantedLength-lengths[prev])/Math.max(.001,lengths[r]-lengths[prev]);clipped.push({x:raw[prev].x+(raw[r].x-raw[prev].x)*f,y:raw[prev].y+(raw[r].y-raw[prev].y)*f});break;}}
    if(total<wantedLength && raw.length){var last=raw[raw.length-1], prev=raw[raw.length-2], l=Math.max(.001,dist(prev,last)); clipped.push({x:last.x+(last.x-prev.x)/l*(wantedLength-total),y:last.y+(last.y-prev.y)/l*(wantedLength-total)});}
    if(clipped.length<2) clipped.push(clipped[0]);
    var cumulative=[0], len=0;for(var m=1;m<clipped.length;m++){len+=dist(clipped[m-1],clipped[m]);cumulative.push(len);}
    return {points:clipped,length:len,cumulative:cumulative};
  }
  function sliderPoint(path, progress) {
    if(!path || !path.points || path.points.length<2) return {x:0,y:0};
    var target=path.length*Math.max(0,Math.min(1,progress)), arr=path.cumulative, i=1;
    while(i<arr.length && arr[i]<target) i++;
    var a=path.points[i-1],b=path.points[Math.min(i,path.points.length-1)],f=(target-arr[i-1])/Math.max(.001,arr[i]-arr[i-1]);
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
  }

  /* ---------------- .osu 文本解析 ---------------- */
  B.parseOsu = function (text, fallbackVersion) {
    function meta(key) {
      var m = text.match(new RegExp('^\\s*' + key + '\\s*:\\s*(.+?)\\s*$', 'm'));
      return m ? m[1].trim() : '';
    }
    function num(key, fb) {
      var v = parseFloat(meta(key));
      return isFinite(v) ? v : fb;
    }

    var modeNum = parseInt(meta('Mode') || '0', 10);
    var mode = ['std', 'taiko', 'catch', 'mania'][modeNum] || 'std';
    var cs = num('CircleSize', 4);

    /* TimingPoints：保留红线 BPM 与绿线 Slider Velocity；动态按物件时间取值 */
    var timingPoints=[], bpm=0, sliderMultiplier=num('SliderMultiplier',1.4), tickRate=num('SliderTickRate',1);
    var tp=text.split('[TimingPoints]')[1];
    if(tp){tp=tp.split('[')[0];tp.split('\n').forEach(function(line){var p=line.trim().split(',');if(p.length<2)return;var t=parseFloat(p[0]),beat=parseFloat(p[1]),sv=1,eff=0;if(p.length>7){eff=parseInt(p[7],10)||0;if(beat<0)sv=Math.max(.1,Math.min(10,100/Math.abs(beat)));}if(isFinite(t)&&isFinite(beat)&&beat!==0){/* uninherited 按 beatLength 正负判定（官方就是这条规则），p[7] 是 effects 位，bit0 = kiai */timingPoints.push({time:t,beatLength:beat,sv:sv,uninherited:beat>0,kiai:(eff&1)===1,sampleSet:parseInt(p[3],10)||0});if(!bpm&&beat>0)bpm=Math.round(60000/beat);}});}
    timingPoints.sort(function(a,b){return a.time-b.time;});
    function timingAt(ms){var active={beatLength:60000/(bpm||120),sv:1};for(var ti=0;ti<timingPoints.length&&timingPoints[ti].time<=ms;ti++){var tp0=timingPoints[ti];if(tp0.uninherited)active.beatLength=tp0.beatLength;else active.sv=tp0.sv;}return active;}

    /* 背景图 */
    var bgName = null, videoName = null, videoOffset = 0;
    var ev = text.split('[Events]')[1];
    var breaks = [];
    if (ev) {
      ev = ev.split('[')[0];
      var m = ev.match(/^\s*0\s*,\s*0\s*,\s*"([^"]+)"/m);
      if (m) bgName = m[1];
      /* 背景视频：Video,offset,"file.mp4"（原版有视频就放视频，没有才用背景图） */
      var vm = ev.match(/^\s*Video\s*,\s*(-?[0-9.]+)\s*,\s*"([^"]+)"/mi);
      if (vm) { videoName = vm[2]; videoOffset = parseFloat(vm[1]) || 0; }
      /* Break 段：Events 里 2,start,end（毫秒）。原版 break 期间不掉血 */
      ev.split('\n').forEach(function (line) {
        var q = line.trim().split(',');
        if (q[0] !== '2' || q.length < 3) return;
        var ba = parseFloat(q[1]), bb = parseFloat(q[2]);
        if (isFinite(ba) && isFinite(bb) && bb > ba) breaks.push({ a: ba, b: bb });
      });
    }

    /* [Colours]：Combo1..8 : r,g,b（没有就用站点主题色） */
    var comboColours = [];
    var cm = text.split('[Colours]')[1];
    if (cm) {
      cm.split('[')[0].split('\n').forEach(function (ln) {
        var m = ln.match(/^\s*Combo(\d+)\s*:\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (m) comboColours[parseInt(m[1], 10) - 1] = '#' + [m[2], m[3], m[4]].map(function (v) { return ('0' + Math.min(255, +v).toString(16)).slice(-2); }).join('');
      });
      comboColours = comboColours.filter(Boolean);
    }

    /* 物件 */
    var ho = text.split('[HitObjects]')[1] || '';
    ho = ho.split('[Colours]')[0];
    var objects = [];
    var lines2 = ho.split('\n');
    for (var k = 0; k < lines2.length; k++) {
      var line = lines2[k].trim();
      if (!line || line.charAt(0) === '/') continue;
      var q = line.split(',');
      if (q.length < 5) continue;
      var x = parseInt(q[0], 10), y = parseInt(q[1], 10), time = parseInt(q[2], 10), type = parseInt(q[3], 10);
      if (!isFinite(x) || !isFinite(time)) continue;
      var hs = parseInt(q[4], 10) || 0;
      var obj = { x: x, y: y, time: time / 1000, hitSound: hs, type: 'circle', newCombo: !!(type & 4), comboSkip: (type >> 4) & 7 };
      /* hitSample = "normalSet:additionSet:index:volume:filename"，0 = 跟随 timing point */
      function pickSample(idx) {
        var raw = q[idx];
        if (!raw || raw.indexOf(':') < 0) return;
        var sp = raw.split(':');
        var ns = parseInt(sp[0], 10) || 0, as = parseInt(sp[1], 10) || 0;
        if (ns) obj.sampleSet = ns;
        if (as) obj.addSet = as;
        var vol = parseInt(sp[3], 10);
        if (vol > 0) obj.volume = vol;
        if (sp[4]) obj.sampleFile = sp[4];
      }

      if (!(type & 128) && !(type & 2) && !(type & 8)) pickSample(5);   /* 纯 circle 的 hitSample */
      if (type & 128) {                     /* mania hold */
        obj.type = 'hold';
        var endT = parseInt((q[5] || '').split(':')[0], 10) / 1000;
        obj.endTime = isFinite(endT) && endT > obj.time ? endT : obj.time;
      } else if (type & 2) {                /* slider */
        obj.type = 'slider';
        var curve = q[5] || '';
        var slides = parseInt(q[6], 10) || 1;
        var length = parseFloat(q[7]) || 0;
        var beatMs = isFinite(bpm) && bpm > 0 ? 60000 / bpm : 500;
        var pts = [{x:x,y:y}], cs2 = curve.split('|'), curveType=(cs2[0]||'B').toUpperCase();
        for (var ci = 1; ci < cs2.length; ci++) { var xy=cs2[ci].split(':');if(xy.length>=2){var px=parseFloat(xy[0]),py=parseFloat(xy[1]);if(isFinite(px)&&isFinite(py))pts.push({x:px,y:py});} }
        var timing=timingAt(time), beatMs=timing.beatLength>0?timing.beatLength:500, sv=timing.sv||1;
        var path=sliderPath(curveType,pts,length), endpoint=sliderPoint(path,1);
        pickSample(10);   /* slider 的 hitSample 在第 11 个字段 */
        obj.endX=endpoint.x;obj.endY=endpoint.y;obj.pts=pts;obj.curveType=curveType;obj.path=path;
        obj.slides=slides;obj.length=length;obj.sliderVelocity=sv;obj.tickRate=tickRate;
        obj.tickDistance=100*sliderMultiplier*sv/Math.max(.1,tickRate);
        /* osu slider duration: pixel length / velocity × beat duration × repeat count */
        var durMs=(length/(100*sliderMultiplier*sv))*beatMs*(slides||1);
        obj.endTime=obj.time+Math.max(.02,durMs/1000);
      } else if (type & 8) {                /* spinner */
        obj.type = 'spinner';
        var endT2 = parseInt((q[5] || '').split(':')[0], 10) / 1000;
        obj.endTime = isFinite(endT2) ? endT2 : obj.time + 2;
        pickSample(6);
        obj.x = null; obj.y = null;
      } else {
        obj.type = 'circle';
      }
      objects.push(obj);
    }
    objects.sort(function (a, c) { return a.time - c.time; });

    return {
      mode: mode, cs: cs, bpm: bpm, sliderMultiplier: sliderMultiplier, sliderTickRate: tickRate, timingPoints: timingPoints,
      kiai: timingPoints.map(function (p) { return { time: p.time, kiai: !!p.kiai }; }),
      breaks: breaks,
      od: num('OverallDifficulty', 5),
      ar: num('ApproachRate', num('OverallDifficulty', 5)),     /* 老格式没有 AR 行时 AR = OD */
      stackLeniency: num('StackLeniency', 0.7),
      colours: comboColours,
      hp: num('HPDrainRate', 5),
      title: meta('Title') || 'Untitled',
      artist: meta('Artist') || 'Unknown',
      creator: meta('Creator') || '—',
      version: meta('Version') || fallbackVersion || 'Normal',
      audioName: meta('AudioFilename'),
      previewTime: Math.max(0, num('PreviewTime', 0) / 1000),
      bgName: bgName,
      videoName: videoName,
      videoOffset: videoOffset,
      sb: OSU.sb ? OSU.sb.parse(text) : null,
      objects: objects,
      length: objects.length ? objects[objects.length - 1].time + 2 : 0
    };
  };

  /* ---------------- .osz 解包 ---------------- */
  B.readOsz = function (file, onProgress) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('no file')); return; }
      if (!/\.osz$/i.test(file.name)) {
        /* 单个 .osu：直接读文本 */
        if (/\.osu$/i.test(file.name)) {
          var fr = new FileReader();
          fr.onload = function () { resolve({ osuText: String(fr.result), osuTexts: [String(fr.result)], audioBlob: null, bgBlob: null }); };
          fr.onerror = reject;
          fr.readAsText(file);
          return;
        }
        reject(new Error('不支持的文件类型'));
        return;
      }
      /* JSZip 现在是按需拉取：没有就先把它取回来，再走一遍解包 */
      if (!window.JSZip) {
        if (!window.OsuLoadZip) { reject(new Error('JSZip 未加载')); return; }
        window.OsuLoadZip().then(function () {
          B.readOsz(file, onProgress).then(resolve, reject);
        }, function () { reject(new Error('JSZip 加载失败')); });
        return;
      }
      JSZip.loadAsync(file).then(function (zip) {
        var osuEntries = [], osbEntries = [], byName = Object.create(null), firstAudio = null, firstBg = null;
        var names = Object.keys(zip.files);
        for (var i = 0; i < names.length; i++) {
          var n = names[i], ent = zip.files[n];
          if (ent.dir) continue;
          byName[n.replace(/\\/g, '/').toLowerCase()] = ent;
          if (/\.osu$/i.test(n)) osuEntries.push(ent);
          else if (/\.osb$/i.test(n)) osbEntries.push(ent);
          else if (/\.(mp3|ogg|wav)$/i.test(n)) firstAudio = firstAudio || ent;
          else if (/\.(jpg|jpeg|png)$/i.test(n)) firstBg = firstBg || ent;
        }
        if (!osuEntries.length) { reject(new Error('.osz 内没有 .osu 文件')); return; }
        var total = osuEntries.length + osbEntries.length + 3, done = 0;
        function tick() { if (onProgress) try { onProgress(++done / total); } catch (e) {} }
        /* 先读出所有难度文本（很小），再按谱面里声明的 AudioFilename / 背景图名精确取一个文件：
           以前是“包里第一个 mp3/wav / 第一张图”，既慢（可能把大图、hitsound 都解出来）也可能取错 */
        return Promise.all(osuEntries.map(function (e) {
          return e.async('text').then(function (txt) { tick(); return { text: txt, name: e.name }; });
        })).then(function (maps) {
          /* .osb 是整套谱面共用的故事板（可能在难度之外），一起读出来 */
          return Promise.all(osbEntries.map(function (e) {
            return e.async('text').then(function (txt) { tick(); return txt; }).catch(function () { tick(); return ''; });
          })).then(function (osbTexts) {
          var osbText = osbTexts.join('\n');
          var head = maps[0].text, am = head.match(/^\s*AudioFilename\s*:\s*(.+?)\s*$/mi);
          var bm = head.match(/^\s*0\s*,\s*0\s*,\s*"([^"]+)"/m);
          function pick(name, fallback) {
            if (name) { var hit = byName[String(name).replace(/\\/g, '/').toLowerCase()]; if (hit) return hit; }
            return fallback;
          }
          var audioEntry = pick(am && am[1], firstAudio), bgEntry = pick(bm && bm[1], firstBg);
          var vem = head.match(/^\s*Video\s*,\s*(-?[0-9.]+)\s*,\s*"([^"]+)"/mi);
          var videoEntry = vem ? pick(vem[2], null) : null;
          return Promise.all([
            audioEntry ? audioEntry.async('blob').then(function (b) { tick(); return b; }) : (tick(), null),
            bgEntry ? bgEntry.async('blob').then(function (b) { tick(); return b; }) : (tick(), null),
            /* 视频动辄几十兆，超过 60MB 就不进库，免得把 IndexedDB 塞爆 */
            videoEntry ? videoEntry.async('blob').then(function (b) { tick(); return (b && b.size && b.size < 60 * 1024 * 1024) ? b : null; }).catch(function () { tick(); return null; }) : (tick(), null)
          ]).then(function (ab) {
            /* 故事板：把各难度内联的 [Events] 和 .osb 合起来，找出真正引用到的图片，逐个精确取 blob */
            var sb = OSU.sb ? OSU.sb.merge(maps.map(function (x) { return x.text; }).concat(osbText ? [osbText] : [])) : { sprites: [] };
            var want = OSU.sb ? OSU.sb.files(sb) : [];
            var sbBlobs = {}, picked = 0;
            var jobs = want.map(function (fn) {
              var ent = byName[fn] || byName[fn.replace(/^[^\/]*\//, '')];
              if (!ent) return Promise.resolve();
              return ent.async('blob').then(function (bl) {
                if (!bl || !bl.size || bl.size > 8 * 1024 * 1024) return;
                if (picked >= 200) return;
                picked++;
                sbBlobs[fn] = bl;
              }).catch(function () {});
            });
            return Promise.all(jobs).then(function () {
              resolve({
                osuText: maps[0].text,
                osuTexts: maps.map(function (x) { return x.text; }),
                osuNames: maps.map(function (x) { return x.name; }),
                audioBlob: ab[0], bgBlob: ab[1], videoBlob: ab[2] || null,
                sbBlobs: picked ? sbBlobs : null, osbText: osbText || '', zipName: file.name
              });
            });
          });
        });
        });
      }).catch(reject);
    });
  };

  /* ---------------- 曲库存档（IndexedDB：刷新后导入的歌还在） ---------------- */
  var DB_NAME = 'loopzlx-osu', DB_STORE = 'library', dbPromise = null;

  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('no indexedDB')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb error')); };
    });
    return dbPromise;
  }

  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(DB_STORE, mode);
        var store = t.objectStore(DB_STORE);
        var out = fn(store);
        t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  B.storeItem = function (item) {
    var rec = {
      id: item.id, mode: item.mode, title: item.title, artist: item.artist,
      creator: item.creator, charts: item.charts, dl: item.dl || 0,
      audioBlob: item.audioBlob || null, bgBlob: item.bgBlob || null,
      videoBlob: item.videoBlob || null,
      sbBlobs: item.sbBlobs || null, osbText: item.osbText || '',
      zipName: item.zipName || '',
      setId: item.setId || '', savedAt: Date.now()
    };
    return tx('readwrite', function (s) { return s.put(rec); }).catch(function () { return null; });
  };

  B.allItems = function () {
    return tx('readonly', function (s) { return s.getAll(); }).catch(function () { return []; });
  };

  B.deleteItem = function (id) {
    return tx('readwrite', function (s) { return s.delete(id); }).catch(function () { return null; });
  };

  B.clearItems = function () {
    return tx('readwrite', function (s) { return s.clear(); }).catch(function () { return null; });
  };

  /* ---------------- 构建游戏音符 ---------------- */
  B.buildNotes = function (chart, modeKey) {
    var impl = OSU.modes[modeKey];
    if (!impl || !impl.build) return [];
    var notes = impl.build(chart);
    notes.sort(function (a, c) { return (a.time || 0) - (c.time || 0); });
    return notes;
  };

  /* 演示谱 → 统一 chart 结构 */
  B.demoChart = function (modeKey) {
    var d = OSU.DEMO[modeKey];
    return {
      mode: modeKey, title: d.title, artist: d.artist, version: d.version,
      creator: 'LOOPZLX', cs: modeKey === 'mania' ? (OSU.settings ? OSU.settings.maniaK() : 4) : 4,
      od: 5, hp: 5, bpm: OSU.DEMO.bpm,
      objects: d.objects, length: d.length, demo: true
    };
  };

})();
