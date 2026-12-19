/* osu-i18n.js —— osu! 覆盖层的中英切换（独立于 GameHub，存 localStorage osu_lang） */
var OSUN = window.Osu = window.Osu || {};

(function () {
  'use strict';

  var KEY = 'osu_lang';

  var D = {
    zh: {
      'menu.play': '游玩',
      'menu.import': '导入 .OSZ',
      'menu.download': '下载谱面',
      'menu.settings': '设置',
      'menu.editor': '编辑器',
      'ed.title': '标题', 'ed.artist': '作者',
      'ed.test': '▶ 试玩', 'ed.export': '⤓ 导出 .OSU', 'ed.back': '返回',
      'ed.bars': '小节', 'ed.clear': '清空', 'ed.len': '时长',
      'ed.hint': '点格子放 / 删音符 · 可拖动连刷 · 每行 1/4 拍',
      'ed.hintHold': '从起点按住往下拖，松手就是一条长条 · 再点一次删掉',
      'ed.stdHint': '点空白加圈 · 拖圈移动位置 · 右键删除',
      'mode.std.tag': 'AIM 定位',
      'mode.std.desc': '精准锁定 · 环环命中',
      'mode.taiko.tag': 'DRUM 鼓击',
      'mode.taiko.desc': '双色连打 · 鼓点炸裂',
      'mode.catch.tag': 'CATCH 接果',
      'mode.catch.desc': '瞬息横移 · 全果收齐',
      'mode.mania.tag': 'KEYS 键阵',
      'mode.mania.desc': '多轨齐发 · 十指风暴',
      'menu.hint': '选一个模式进入选曲 · 演示谱面可直接游玩',
      'select.tip': '选一张谱面 → 开始',
      'select.start': '开始 ▶',
      'select.share': '分享谱面',
      'share.title': '分享谱面',
      'share.copy': '复制链接',
      'share.save': '保存图片',
      'share.native': '系统分享',
      'share.hint': '存图直接发群；链接对方点开会自动下载同一张谱面',
      'share.saved': '卡片已保存',
      'share.wait': '卡片还在生成…',
      'share.fetching': '正在下载谱面',
      'share.failed': '谱面下载失败',
      'share.local': '这张谱面是本机导入的：链接只在你这台设备有效，发给别人请用上面的图片',
      'select.practice': '练习',
      'select.search': '搜索谱面…',
      'sort.all': '全部', 'sort.fav': '★ 收藏', 'sort.recentOnly': '最近', 'sort.rec': '★ 推荐',
      'chal.copied': '挑战链接已复制', 'chal.pick': '先选一张谱面', 'chal.missing': '本地没有这张谱面，先导入 .osz',
      'sort.recent': '最近添加', 'sort.played': '最近游玩', 'sort.title': '标题 A–Z',
      'sort.stars': '难度', 'sort.bpm': 'BPM', 'sort.length': '时长',
      'practice.title': '练习模式',
      'practice.sub': '不计成绩：变速、无限血、A-B 循环，专门用来啃难点',
      'practice.speed': '速度', 'practice.nofail': '无限血',
      'practice.tip': '进入后暂停，可把当前时间设成 A / B 两个点，之后就在这段里循环',
      'practice.start': '开始练习',
      'practice.setA': '设 A', 'practice.setB': '设 B', 'practice.clearAB': '清除',
      'practice.noAB': '还没有设 A / B', 'practice.bBeforeA': 'B 必须晚于 A',
      'practice.badge': '练习', 'practice.nfOn': '无限血', 'practice.looped': '已回到 A 点',
      'classics.head': 'CLASSICS · 经典曲目',
      'classics.note': '经典曲目从 osu! 镜像站在线下载（需要能访问镜像站），保存在你浏览器本地；下载完成前仍可使用内置演示谱。谱面与音乐版权归原作者 / mapper 所有。',
      'classics.auto': '首次打开时自动后台下载「入门」文件夹',
      'classics.getAll': '下载本文件夹 · GET ALL',
      'classics.busy': '正在下载其他曲目，请稍候',
      'classics.done': '经典曲目：成功 ',
      'classics.partial': '，失败 ',
      'classics.partialWhy': '（镜像站不可达或没找到）',
      'classics.loadFail': '经典曲目目录加载失败',
      'classics.bg': '正在后台下载入门经典曲目（内置演示谱可先玩）…',
      'pl.title': '歌单',
      'pl.shuffle': '随机播放',
      'pl.repeat': '列表循环',
      'pl.repeatOne': '单曲循环',
      'pl.repeatOff': '不循环',
      'pl.add': '＋ 加入歌单',
      'pl.inList': '✓ 已在歌单',
      'pl.playAll': '▶ 全部播放',
      'pl.clear': '清空',
      'pl.next': '下一首',
      'pl.empty': '歌单还是空的。在选曲页点「加入歌单」，或把谱面拖进来。',
      'pl.added': '已加入歌单',
      'pl.removed': '已从歌单移除',
      'pl.cleared': '歌单已清空',
      'pl.end': '歌单播完了',
      'select.copied': '链接已复制',
      'play.quit': '✕',
      'play.pause': '❚❚',
      'pause.title': '已暂停',
      'pause.resume': '继续',
      'pause.retry': '重来',
      'pause.quit': '退出',
      'result.retry': '重来',
      'result.card': '成绩卡',
      'result.copy': '复制战绩',
      'result.replay': '回放',
      'result.menu': '返回菜单',
      'dl.search': '搜索歌名 / 谱师 / 谱面集 ID',
      'dl.all': '全部',
      'dl.latest': '最新',
      'dl.ranked': '已 Ranked',
      'dl.back': '← 菜单',
      'dl.download': '下载',
      'common.back': '← 菜单',
      'common.home': '← 主页',
      'select.empty': '这个模式还没有谱面，点右上 IMPORT 导入 .osz',
      'select.diffs': '难度',
      'select.deleted': '已删除',
      'select.objects': '个物件',
      'select.mappedby': '谱师',
      'set.clear': '清除缓存歌曲',
      'set.clearDesc': '删除全部已导入的谱面（含音频与背景），此操作不可恢复；内置演示谱不受影响',
      'set.clearWarn': '警告：将清除所有导入歌曲与音频缓存，且无法恢复（演示谱保留）',
      'set.cleared': '已清除所有导入歌曲',
      'set.clearBtn': '清除曲库',
      'set.clearSure': '确认清除？点第二次执行',
      'dl.reading': '正在读取谱面包…',
      'dl.fail': '导入失败',
      'dl.pick': '请选择 .osz 或 .osu（可同时带音频）',
      'dl.imported': '已导入',
      'dl.searching': '搜索中…',
      'dl.noresult': '没有结果',
      'dl.unreachable': '接口不可达 · 可直接输入谱面集 ID（纯数字）下载',
      'dl.more': '加载更多',
      'dl.direct': '直接下载 · 谱面集',
      'result.pp': 'pp（估算）',
      'result.score': '分',
      'pause.countdown': '继续',
      'np.open': '选择 ▸',
      'np.sets': '套',
      'dl.nomore': '没有更多了',
      'dl.saveDisk': '保存 .OSZ 到本地',
      'dl.viewOsu': '在 osu! 官网查看',
      'dl.saved': '已保存',
      'dl.saveFail': '保存失败',
      'dl.importFull': '导入整套（.OSZ）',
      'dl.importDiff': '导入选中难度',
      'dl.failed': '下载失败',
      'parse.fail': '谱面解析失败',
      'calib.title': '延迟校准',
      'calib.bpmHint': '挑一首你熟的歌的速度',
      'calib.offset': '偏移',
      'calib.jitter': '抖动',
      'calib.taps': '次数',
      'calib.startMetro': '启动节拍器',
      'calib.stopMetro': '停止',
      'calib.last': '最近一次',
      'calib.tap': '跟着节拍敲击（空格 / 点击）…',
      'calib.avg': '平均偏移',
      'calib.hint': '跟着节拍敲空格，或点下面这条轨道',
      'calib.apply': '应用偏移',
      'calib.clear': '清零',
      'calib.applied': '偏移已应用',
      'calib.current': '当前偏移',
      'calib.sd': '波动',
      'calib.ready': '可以应用了',
      'calib.need': '至少敲 3 下再应用',
      'calib.cleared': '偏移已清零'
    },
    en: {
      'menu.play': 'PLAY',
      'menu.import': 'IMPORT .OSZ',
      'menu.download': 'DOWNLOAD',
      'menu.settings': 'SETTINGS',
      'menu.editor': 'EDITOR',
      'ed.test': '▶ TEST', 'ed.export': '⤓ .OSU', 'ed.back': 'BACK',
      'ed.title': 'Title', 'ed.artist': 'Artist',
      'ed.bars': 'BARS', 'ed.clear': 'CLEAR', 'ed.len': 'LENGTH',
      'ed.hint': 'tap a cell to add / remove · drag to paint · 1/4 beat per row',
      'ed.hintHold': 'press a cell and drag down to draw a hold · tap again to remove',
      'ed.stdHint': 'click empty space to add · drag a circle to move · right-click to delete',
      'mode.std.tag': 'AIM',
      'mode.std.desc': 'precision aim · every circle on point',
      'mode.taiko.tag': 'DRUM',
      'mode.taiko.desc': 'dual-color strikes · thunder beat',
      'mode.catch.tag': 'CATCH',
      'mode.catch.desc': 'lightning reflexes · full fruit parade',
      'mode.mania.tag': 'KEYS',
      'mode.mania.desc': 'multi-lane storm · ten-finger barrage',
      'menu.hint': 'pick a mode to browse songs · demo charts are playable',
      'select.tip': 'pick a beatmap → START',
      'select.start': 'START ▶',
      'select.share': 'SHARE BEATMAP',
      'share.title': 'SHARE BEATMAP',
      'share.copy': 'COPY LINK',
      'share.save': 'SAVE IMAGE',
      'share.native': 'SHARE',
      'share.hint': 'Send the image straight to a chat — the link auto-downloads the same beatmap for whoever opens it',
      'share.saved': 'Card saved',
      'share.wait': 'Still rendering…',
      'share.fetching': 'Downloading beatmap',
      'share.failed': 'Beatmap download failed',
      'share.local': 'This beatmap was imported locally — the link only works on this device, send the image instead',
      'select.practice': 'PRACTICE',
      'select.search': 'Search beatmaps…',
      'sort.all': 'ALL', 'sort.fav': '★ FAV', 'sort.recentOnly': 'RECENT', 'sort.rec': '★ REC',
      'chal.copied': 'Challenge link copied', 'chal.pick': 'Pick a beatmap first', 'chal.missing': 'That beatmap is not in your library — import the .osz first',
      'sort.recent': 'Recently added', 'sort.played': 'Recently played', 'sort.title': 'Title A–Z',
      'sort.stars': 'Difficulty', 'sort.bpm': 'BPM', 'sort.length': 'Length',
      'practice.title': 'PRACTICE',
      'practice.sub': 'Not scored: change speed, no fail, and loop an A-B section to grind a hard part',
      'practice.speed': 'SPEED', 'practice.nofail': 'NO FAIL',
      'practice.tip': 'Pause during play to drop A and B at the current time, then it loops that section',
      'practice.start': 'START ▶',
      'practice.setA': 'SET A', 'practice.setB': 'SET B', 'practice.clearAB': 'CLEAR',
      'practice.noAB': 'no A/B yet', 'practice.bBeforeA': 'B must be after A',
      'practice.badge': 'PRACTICE', 'practice.nfOn': 'NO FAIL', 'practice.looped': 'back to A',
      'classics.head': 'CLASSICS',
      'classics.note': 'Classic maps download from osu! mirror sites (the mirror must be reachable) and are stored in your browser. The built-in demo charts work before anything downloads. Maps and music belong to their original artists and mappers.',
      'classics.auto': 'Auto-download the “Beginner” folder in the background on first open',
      'classics.getAll': 'GET THIS FOLDER',
      'classics.busy': 'Another download is running, hang on',
      'classics.done': 'Classics: ',
      'classics.partial': ' ok, ',
      'classics.partialWhy': ' failed (mirror unreachable or not found)',
      'classics.loadFail': 'Could not load the classics index',
      'classics.bg': 'Downloading beginner classics in the background (demo charts are playable now)…',
      'pl.title': 'PLAYLIST',
      'pl.shuffle': 'Shuffle',
      'pl.repeat': 'Repeat all',
      'pl.repeatOne': 'Repeat one',
      'pl.repeatOff': 'No repeat',
      'pl.add': '＋ ADD TO PLAYLIST',
      'pl.inList': '✓ IN PLAYLIST',
      'pl.playAll': '▶ PLAY ALL',
      'pl.clear': 'CLEAR',
      'pl.next': 'NEXT',
      'pl.empty': 'Playlist is empty. Use “Add to playlist” on a beatmap, or drop a file in.',
      'pl.added': 'Added to playlist',
      'pl.removed': 'Removed from playlist',
      'pl.cleared': 'Playlist cleared',
      'pl.end': 'Playlist finished',
      'select.copied': 'Link copied',
      'play.quit': '✕',
      'play.pause': '❚❚',
      'pause.title': 'PAUSED',
      'pause.resume': 'RESUME',
      'pause.retry': 'RETRY',
      'pause.quit': 'QUIT',
      'result.retry': 'RETRY',
      'result.card': 'SCORE CARD',
      'result.copy': 'COPY',
      'result.replay': 'REPLAY',
      'result.menu': 'MENU',
      'dl.search': 'search title / mapper / beatmapset id',
      'dl.all': 'All',
      'dl.latest': 'Latest',
      'dl.ranked': 'Ranked',
      'dl.back': '← MENU',
      'dl.download': 'DOWNLOAD',
      'common.back': '← MENU',
      'common.home': '← HOME',
      'select.empty': 'no beatmaps in this mode yet · hit IMPORT to load an .osz',
      'select.diffs': 'DIFFICULTIES',
      'select.deleted': 'deleted',
      'select.objects': 'objects',
      'select.mappedby': 'mapped by',
      'set.clear': 'Clear cached songs',
      'set.clearDesc': 'Deletes every imported beatmap (audio + background included). This cannot be undone; the built-in demos stay.',
      'set.clearWarn': 'Warning: this wipes all imported songs and audio cache permanently (demos are kept).',
      'set.cleared': 'all imported songs cleared',
      'set.clearBtn': 'CLEAR LIBRARY',
      'set.clearSure': 'SURE? click again',
      'dl.reading': 'reading beatmap package…',
      'dl.fail': 'import failed',
      'dl.pick': 'choose an .osz or .osu file (audio optional)',
      'dl.imported': 'imported',
      'dl.searching': 'searching…',
      'dl.noresult': 'no results',
      'dl.unreachable': 'mirrors unreachable · type a beatmapset id (digits) to download directly',
      'dl.more': 'Load more',
      'dl.direct': 'DIRECT DOWNLOAD · SET',
      'result.pp': 'pp (estimated)',
      'result.score': 'score',
      'pause.countdown': 'resume',
      'np.open': 'SELECT ▸',
      'np.sets': 'SETS',
      'dl.nomore': 'no more results',
      'dl.saveDisk': 'SAVE .OSZ',
      'dl.viewOsu': 'VIEW ON OSU!',
      'dl.saved': 'saved',
      'dl.saveFail': 'save failed',
      'dl.importFull': 'IMPORT FULL SET',
      'dl.importDiff': 'IMPORT SELECTED',
      'dl.failed': 'download failed',
      'parse.fail': 'beatmap parse failed',
      'calib.title': 'DELAY CALIBRATION',
      'calib.bpmHint': 'match the tempo of a song you know',
      'calib.offset': 'OFFSET',
      'calib.jitter': 'JITTER',
      'calib.taps': 'TAPS',
      'calib.startMetro': 'START METRONOME',
      'calib.stopMetro': 'STOP',
      'calib.last': 'last',
      'calib.tap': 'tap along to the beat (space / click)…',
      'calib.avg': 'average offset',
      'calib.hint': 'hit space or tap the track below on every beat',
      'calib.apply': 'APPLY OFFSET',
      'calib.clear': 'CLEAR',
      'calib.applied': 'offset applied',
      'calib.current': 'current offset',
      'calib.sd': 'jitter',
      'calib.ready': 'ready to apply',
      'calib.need': 'tap at least 3 times first',
      'calib.cleared': 'offset cleared'
    }
  };


  var cur = 'zh';
  var I = OSUN.i18n = {};

  function siteLang() {
    try {
      /* lzx.lang 是站点主语言键：有值就听它的，没值再退回老键 */
      var s = window.localStorage.getItem('lzx.lang') || window.localStorage.getItem('lang') || window.localStorage.getItem('site_lang') || window.localStorage.getItem('gh_lang');
      if (s && /en/i.test(s)) return 'en';
      if (s && /zh/i.test(s)) return 'zh';
    } catch (e) {}
    return (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
  }

  I.lang = function () { return cur; };
  I.t = function (k) {
    var d = D[cur] || D.zh;
    return d[k] != null ? d[k] : (D.en[k] != null ? D.en[k] : (D.zh[k] != null ? D.zh[k] : k));
  };

  I.load = function () {
    var s = null;
    try { s = window.localStorage.getItem(KEY); } catch (e) {}
    cur = (s === 'en' || s === 'zh') ? s : siteLang();
    I.apply();
    setTimeout(function () { I.apply(); }, 0);
    return cur;
  };

  I.set = function (lang) {
    cur = lang === 'en' ? 'en' : 'zh';
    try { window.localStorage.setItem(KEY, cur); } catch (e) {}
    /* 先重绘（重绘会覆盖静态文案），再统一套一遍字典 */
    if (OSUN.ui && OSUN.ui.renderMenu) OSUN.ui.renderMenu();
    if (OSUN.ui && OSUN.ui.renderSelect && OSUN.S && OSUN.S.view === 'select') OSUN.ui.renderSelect();
    I.apply();
    setTimeout(function () { I.apply(); }, 0);
  };

  I.toggle = function () { I.set(cur === 'zh' ? 'en' : 'zh'); };

  /* 站点切语言时跟着切：除非用户在 osu 里自己按过 EN / ZH（会写入 osu_lang） */
  window.addEventListener('lzx-language-change', function (e) {
    var own = null;
    try { own = window.localStorage.getItem(KEY); } catch (er) {}
    var next = (e && e.detail && e.detail.lang) === 'zh' ? 'zh' : 'en';
    if (own === 'en' || own === 'zh') return;
    if (next !== cur) I.set(next);
  });

  I.apply = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#osu-layer [data-o], #osu-layer [data-o-ph]'), function (n) {
      var k = n.getAttribute('data-o') || n.getAttribute('data-o-ph');
      if (n.hasAttribute('data-o-ph')) n.setAttribute('placeholder', I.t(k));
      else n.textContent = I.t(k);
    });
    /* 语言按钮组（和主页 .lang-switch 一样：EN / ZH 两个，当前语言高亮） */
    var sw = document.getElementById('osu-lang-switch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('[data-olang]'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-olang') === cur);
      });
    }
    if (OSUN.editor && OSUN.editor.refreshLang) OSUN.editor.refreshLang();
    if (OSUN.settings && OSUN.settings.refresh) OSUN.settings.refresh();
    if (OSUN.classics && OSUN.classics.refresh) OSUN.classics.refresh();
  };
})();
