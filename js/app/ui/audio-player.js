window.CyberAudioPlayer = (function () {
    /* 语言助手（模块级）：循环模式按钮标题等文案要用 */
    function LZH() { var s = null; try { s = localStorage.getItem('lzx.lang'); } catch (e) {} return s ? s === 'zh' : document.documentElement.lang === 'zh-CN'; }
    // 🎵 在这里添加你的歌单和音频直链（支持 MP3/FLAC/M4A）
    /* 歌单：group 可以直接有 tracks，也可以再分一层 folders（文件夹） */
    const playlists = [
        {
            name: "SONGS",
            folders: [
                {
                    name: "FOLDER1",
                    tracks: [
                        { title: "月摇", artist: "초록물꼬기 / Narae", src: "https://loopzlx.github.io/loopzlx-music/audio/tsukiyura.m4a", duration: "02:56" },
                        { title: "r-906-まにまに 随之任之(feat. 初音ミク)", artist: "Kaozaki", src: "https://loopzlx.github.io/loopzlx-music/audio/manimani-suizhirenzhi.m4a", duration: "04:20" },
                        { title: "ノンブレス・オブリージュ", artist: "十五少女", src: "https://loopzlx.github.io/loopzlx-music/audio/nonbre-obligation.m4a", duration: "03:29" },
                        { title: "One Last Kiss", artist: "Sawako碎花", src: "https://loopzlx.github.io/loopzlx-music/audio/one-last-kiss.m4a", duration: "03:22" },
                        { title: "群青(Remix)", artist: "DJ Agos、Ayase", src: "https://loopzlx.github.io/loopzlx-music/audio/gunjo-remix.m4a", duration: "04:05" },
                    ]
                }
            ]
        },
        {
            name: "GAME MUSIC",
            folders: [
                {
                    name: "MINECRAFT",
                    tracks: [
                        { title: "Alpha", artist: "C418", src: "https://loopzlx.github.io/loopzlx-music/audio/alpha.m4a", duration: "10:03" },
                        { title: "Moog City", artist: "C418", src: "https://loopzlx.github.io/loopzlx-music/audio/moog-city.m4a", duration: "02:40" },
                    ]
                },
                {
                    name: "CELESTE OST",
                    tracks: [
                        { title: "Prologue", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/01-prologue.m4a", duration: "01:07" },
                        { title: "First Steps", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/02-first-steps.m4a", duration: "03:38" },
                        { title: "Resurrections", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/03-resurrections.m4a", duration: "09:38" },
                        { title: "Awake", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/04-awake.m4a", duration: "02:28" },
                        { title: "Postcard from Celeste Mountain", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/05-postcard-from-celeste-mountain.m4a", duration: "01:32" },
                        { title: "Checking In", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/06-checking-in.m4a", duration: "07:04" },
                        { title: "Spirit of Hospitality", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/07-spirit-of-hospitality.m4a", duration: "01:44" },
                        { title: "Scattered and Lost", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/08-scattered-and-lost.m4a", duration: "05:53" },
                        { title: "Golden", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/09-golden.m4a", duration: "08:28" },
                        { title: "Anxiety", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/10-anxiety.m4a", duration: "01:53" },
                        { title: "Quiet and Falling", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/11-quiet-and-falling.m4a", duration: "07:27" },
                        { title: "In the Mirror", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/12-in-the-mirror.m4a", duration: "09:37" },
                        { title: "Madeline and Theo", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/13-madeline-and-theo.m4a", duration: "03:08" },
                        { title: "Starjump", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/14-starjump.m4a", duration: "02:12" },
                        { title: "Reflection", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/15-reflection.m4a", duration: "05:54" },
                        { title: "Confronting Myself", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/16-confronting-myself.m4a", duration: "04:09" },
                        { title: "Little Goth", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/17-little-goth.m4a", duration: "02:58" },
                        { title: "Reach for the Summit", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/18-reach-for-the-summit.m4a", duration: "11:08" },
                        { title: "Exhale", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/19-exhale.m4a", duration: "02:20" },
                        { title: "Heart of the Mountain", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/20-heart-of-the-mountain.m4a", duration: "06:22" },
                        { title: "My Dearest Friends", artist: "Lena Raine", src: "https://loopzlx.github.io/loopzlx-music/audio/21-my-dearest-friends.m4a", duration: "02:13" },
                    ]
                },
                {
                    name: "STRAWBERRY JAM",
                    tracks: [
                        { title: "Starfruit Supernova (Pillars of Creation Mix)", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/starfruit-supernova-pillars.m4a", duration: "14:23" },
                        { title: "Passionfruit Pantheon (Apotheosis Mix)", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/passionfruit-pantheon-apotheosis.m4a", duration: "13:29" },
                        { title: "Starfruit Supernova", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/starfruit-supernova.m4a", duration: "05:46" },
                        { title: "Passionfruit Pantheon", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/passionfruit-pantheon.m4a", duration: "03:30" },
                        { title: "A Walk Down Strawberry Lane", artist: "Celeste Strawberry", src: "https://loopzlx.github.io/loopzlx-music/audio/a-walk-down-strawberry-lane.m4a", duration: "03:11" },
                        { title: "Cabinet Madeline (Pumber Edition)", artist: "Thegur90", src: "https://loopzlx.github.io/loopzlx-music/audio/cabinet-madeline-pumber.m4a", duration: "06:20" },
                        { title: "Limitless", artist: "Original Kyle", src: "https://loopzlx.github.io/loopzlx-music/audio/limitless.m4a", duration: "03:38" },
                        { title: "Polarity of Chaos", artist: "Matt Sexton", src: "https://loopzlx.github.io/loopzlx-music/audio/polarity-of-chaos.m4a", duration: "05:18" },
                        { title: "Shatter the Pantheon!", artist: "Aidan (quadratic97)", src: "https://loopzlx.github.io/loopzlx-music/audio/shatter-the-pantheon.m4a", duration: "08:15" },
                        { title: "Shattersong", artist: "Aidan (quadratic97)", src: "https://loopzlx.github.io/loopzlx-music/audio/shattersong.m4a", duration: "06:11" },
                    ]
                }
            ]
        },
        {
            name: "PHONK & DARK",
            tracks: [
                        { title: "Eyes In This Feeling", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/eyes-in-this-feeling.m4a", duration: "03:24" },
                        { title: "In Your Heart", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/in-your-heart.m4a", duration: "02:50" },
                        { title: "Haunted Love", artist: "SØRIXEN", src: "https://loopzlx.github.io/loopzlx-music/audio/haunted-love.m4a", duration: "02:21" },
                        { title: "DNA.", artist: "", src: "https://loopzlx.github.io/loopzlx-music/audio/dna.m4a", duration: "03:06" },
                        { title: "BrooklynBloodPop Beat!", artist: "Trispect", src: "https://loopzlx.github.io/loopzlx-music/audio/brooklynbloodpop-beat.m4a", duration: "01:48" },
                        { title: "Fallen Down (Øneheart Remix)", artist: "Øneheart、Toby Fox", src: "https://loopzlx.github.io/loopzlx-music/audio/fallen-down-oneheart-remix.m4a", duration: "02:04" },
                        { title: "Headlock (Slowed+Reverb)", artist: "Pasítea", src: "https://loopzlx.github.io/loopzlx-music/audio/headlock-slowed-reverb.m4a", duration: "03:33" },
                        { title: "Knights Corpse", artist: "Milord、juno", src: "https://loopzlx.github.io/loopzlx-music/audio/knights-corpse.m4a", duration: "03:08" },
                        { title: "Kwik Flip / YTPMV", artist: "pinkprada", src: "https://loopzlx.github.io/loopzlx-music/audio/kwik-flip-ytpmv.m4a", duration: "02:50" },
                        { title: "NEW START", artist: "OAO", src: "https://loopzlx.github.io/loopzlx-music/audio/new-start.m4a", duration: "02:12" },
                        { title: "nightexpress", artist: "Kim、Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/nightexpress.m4a", duration: "02:41" },
                        { title: "wy so seriouxx_", artist: "HeyAkimbo", src: "https://loopzlx.github.io/loopzlx-music/audio/wy-so-seriouxx.m4a", duration: "01:37" },
                        { title: "Next to You", artist: "Øneheart", src: "https://loopzlx.github.io/loopzlx-music/audio/next-to-you.m4a", duration: "02:04" },
                        { title: "SMOKE IT OFF!", artist: "Lumi Athena、jnhygs", src: "https://loopzlx.github.io/loopzlx-music/audio/smoke-it-off.m4a", duration: "01:58" },
                        { title: "doodle (Slowed)", artist: "Zachz Winner", src: "https://loopzlx.github.io/loopzlx-music/audio/doodle-slowed.m4a", duration: "01:33" },
                        { title: "moths (slowed + reverb)", artist: "Navjaxx、Staarz", src: "https://loopzlx.github.io/loopzlx-music/audio/moths-slowed-reverb.m4a", duration: "03:32" },
                        { title: "Graveyard Phonk (Slowed + Reverb)", artist: "DelDen", src: "https://loopzlx.github.io/loopzlx-music/audio/graveyard-phonk-slowed-reverb.m4a", duration: "02:42" },
                        { title: "Last Lovely", artist: "NEIRONe、Za4ar", src: "https://loopzlx.github.io/loopzlx-music/audio/last-lovely.m4a", duration: "02:53" },
                        { title: "meaningful love", artist: "无人区、krs", src: "https://loopzlx.github.io/loopzlx-music/audio/meaningful-love.m4a", duration: "02:01" },
                        { title: "Night Drive", artist: "Wilee", src: "https://loopzlx.github.io/loopzlx-music/audio/night-drive.m4a", duration: "02:04" },
                        { title: "Rain (Slowed + Reverb)", artist: "Toxic Phonk", src: "https://loopzlx.github.io/loopzlx-music/audio/rain-slowed-reverb.m4a", duration: "02:46" },
                        { title: "SUICIDE YEAR", artist: "WEEDMANE、Suicideyear、James Prudhomme", src: "https://loopzlx.github.io/loopzlx-music/audio/suicide-year.m4a", duration: "01:31" },
                        { title: "Ur such a shame x_x", artist: "OffAFlat、dollreal", src: "https://loopzlx.github.io/loopzlx-music/audio/ur-such-a-shame.m4a", duration: "02:00" },
            ]
        },
        {
            name: "SYNTHWAVE",
            tracks: [
                        { title: "Locke", artist: "Pylot", src: "https://loopzlx.github.io/loopzlx-music/audio/locke.m4a", duration: "05:26" },
                        { title: "Moments in Time", artist: "Timecop1983", src: "https://loopzlx.github.io/loopzlx-music/audio/moments-in-time.m4a", duration: "04:18" },
                        { title: "New Retrowave", artist: "Gerard Requena", src: "https://loopzlx.github.io/loopzlx-music/audio/new-retrowave.m4a", duration: "05:15" },
                        { title: "Signals", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/signals.m4a", duration: "04:27" },
                        { title: "SimpsonWave1995", artist: "Tax Evader & Resonance Hub & FrankJavCee", src: "https://loopzlx.github.io/loopzlx-music/audio/simpsonwave1995.m4a", duration: "02:21" },
                        { title: "Synthwave Cassette (1985)", artist: "FrankJavCee", src: "https://loopzlx.github.io/loopzlx-music/audio/synthwave-cassette-1985.m4a", duration: "03:37" },
                        { title: "Teenage Dreams", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/teenage-dreams.m4a", duration: "05:43" },
                        { title: "Time to Pretend", artist: "Lazer Boomerang", src: "https://loopzlx.github.io/loopzlx-music/audio/time-to-pretend.m4a", duration: "05:15" },
            ]
        },
        {
            name: "TOUHOU",
            tracks: [
                        { title: "蓬莱伝説", artist: "ZUN", src: "https://loopzlx.github.io/loopzlx-music/audio/hourai-legend-zun.m4a", duration: "03:43" },
                        { title: "創造の地平線を見つめて（原曲：蓬莱伝説）", artist: "兎明", src: "https://loopzlx.github.io/loopzlx-music/audio/horizon-of-creation.m4a", duration: "04:56" },
                        { title: "ナイト・オブ・ナイツ", artist: "东方Project", src: "https://loopzlx.github.io/loopzlx-music/audio/night-of-nights.m4a", duration: "03:11" },
            ]
        }
    ];

    /* 一个 group 下的全部曲目（有 folders 就拼起来），播放索引按这个顺序展平 */
    function groupTracks(group) {
        if (!group.folders) return group.tracks || [];
        return group.folders.reduce((acc, f) => acc.concat(f.tracks || []), []);
    }
    let currentTrackIndex = 0;
    let allTracks = [];
    let logFunc = console.log;
    
    function formatTime(seconds) {
        if (!isFinite(seconds) || seconds < 0) return '00:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    /* "03:22" / "1:02:03" → 秒数；流媒体在手机上常拿不到 audio.duration，用曲目表里的时长兜底 */
    function parseClock(v) {
        var m = String(v == null ? '' : v).trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/);
        if (!m) return 0;
        return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
    }

    return {
        init: function (addLogFn) {
            if (addLogFn) logFunc = addLogFn;

            const playBtn = document.getElementById('play-btn');
            const playlistBtn = document.getElementById('playlist-btn');
            const playlistPanel = document.getElementById('playlist-panel');
            const closePlaylistBtn = document.getElementById('close-playlist');
            const playlistList = document.getElementById('playlist-list');
            const trackCount = document.getElementById('track-count');
            const trackNameLabel = document.getElementById('current-track-name');
            const audio = document.getElementById('bg-audio');
            const cont = document.getElementById('audio-container');
            
            const progressBg = document.getElementById('progress-bg');
            const progressFill = document.getElementById('progress-fill');
            const railFill = document.getElementById('lzx-rail-fill');
            /* home.html 会被塞进一个带 transform 的容器里，fixed 会变成相对容器定位；
               把这条通栏挪到 body 上才是真的贴屏幕底 */
            (function hoistRail() {
                const rail = document.getElementById('lzx-rail');
                if (rail && rail.parentNode !== document.body) document.body.appendChild(rail);
            })();
            const progressHandle = document.getElementById('progress-handle');
            const currentTimeEl = document.getElementById('current-time');
            const totalTimeEl = document.getElementById('total-time');
            const playIcon = document.getElementById('play-icon');
            const discCover = document.getElementById('disc-cover');
            const artistEl = document.getElementById('current-track-artist');
            const lyricsBtn = document.getElementById('lyrics-btn');
            const lrcFile = document.getElementById('lrc-file');
            
            if (!playBtn || !audio) return;

            allTracks = playlists.reduce((acc, g) => acc.concat(groupTracks(g)), []);
            if (allTracks.length === 0) return;

            /* 手机浏览器/流式 m4a 在播放前常把 duration 报成 NaN 或 Infinity，
               提前拿元数据并准备「曲目表时长」兜底，进度与时间条就不会一直停在 00:00 */
            try { audio.preload = 'metadata'; } catch (e) {}
            function trackDur() {
                var d = audio.duration;
                if (isFinite(d) && d > 0) return d;
                var tr = allTracks[currentTrackIndex] || {};
                return parseClock(tr.duration) || 0;
            }

            // 渲染歌单（group → 可选 folders → tracks）
            if (trackCount) trackCount.textContent = allTracks.length;
            if (playlistList) {
                var itemHtml = function (idx, track) {
                    return '<li class="playlist-item ' + (idx === 0 ? 'active' : '') + '" data-index="' + idx + '">' +
                        '<div><div style="font-size:12px;">' + track.title + '</div>' +
                        '<div style="font-size:9px; opacity:0.5; margin-top:2px;">' + track.artist + '</div></div>' +
                        '<span class="track-duration">' + (track.duration || '--:--') + '</span></li>';
                };

                var base = 0;
                playlistList.innerHTML = playlists.map(function (group, gi) {
                    var startIdx = base;
                    var total = groupTracks(group).length;
                    base += total;
                    var isFirst = gi === 0;
                    var inner = '';

                    if (group.folders) {
                        var fBase = startIdx;
                        inner = group.folders.map(function (folder, fi) {
                            var fStart = fBase;
                            fBase += folder.tracks.length;
                            var openF = isFirst && fi === 0;
                            var lis = folder.tracks.map(function (track, ti) {
                                return itemHtml(fStart + ti, track);
                            }).join('');
                            return '<div class="playlist-folder">' +
                                '<div class="playlist-folder-title ' + (openF ? 'open' : '') + '" data-folder="' + gi + '-' + fi + '">' +
                                  '<i class="fas fa-folder"></i><span>' + folder.name + '</span>' +
                                  '<span class="group-badge">' + folder.tracks.length + '</span>' +
                                  '<i class="fas fa-chevron-right chev"></i>' +
                                '</div>' +
                                '<ul class="playlist-tracks ' + (openF ? 'open' : '') + '">' + lis + '</ul>' +
                              '</div>';
                        }).join('');
                    } else {
                        /* 无文件夹的组：ul 常带 open，显隐完全由父级 .playlist-group-body 控制，
                           否则非首个组展开后 body 是 open 但 ul 还是 display:none → 一片空白 */
                        inner = '<ul class="playlist-tracks open">' +
                            group.tracks.map(function (track, ti) { return itemHtml(startIdx + ti, track); }).join('') +
                            '</ul>';
                    }

                    return '<div class="playlist-group">' +
                        '<div class="playlist-group-title ' + (isFirst ? 'open active-group' : '') + '" data-group="' + gi + '">' +
                          '<span>' + group.name + '</span>' +
                          '<span class="group-badge">' + total + '</span>' +
                          '<i class="fas fa-chevron-right"></i>' +
                        '</div>' +
                        '<div class="playlist-group-body ' + (isFirst ? 'open' : '') + '" id="group-tracks-' + gi + '">' + inner + '</div>' +
                      '</div>';
                }).join('');
            }

            /* ---- 歌单三档：全部 / 最近播放 / 收藏（存 src 而不是索引，歌单增删不会串曲） ---- */
            var RECENT_KEY = 'lzx.recent', FAV_KEY = 'lzx.fav';
            var lsArr = function (k) { try { var v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
            var saveArr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
            var recentList = lsArr(RECENT_KEY), favList = lsArr(FAV_KEY);
            var plTab = 'all';
            var playlistHTML = '', baseTracksHTML = '';
            var tabEls = document.querySelectorAll('#playlist-tabs .pl-tab');
            var idxBySrc = function (src) { for (var i = 0; i < allTracks.length; i++) if (allTracks[i].src === src) return i; return -1; };
            var favBtn = document.getElementById('fav-btn');

            /* ---- 本地播放次数：给唱片架里的「最近常听 TOP 5」用，只存在本机 ---- */
            var PLAYCOUNT_KEY = 'lzx.playcount';
            var playCounts = (function () {
                try { var o = JSON.parse(localStorage.getItem(PLAYCOUNT_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
            })();
            function savePlayCounts() { try { localStorage.setItem(PLAYCOUNT_KEY, JSON.stringify(playCounts)); } catch (e) {} }
            function escP(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
            var skipNextScroll = false;

            function topFive() {
                var order = {};
                recentList.forEach(function (src, i) { order[src] = i; });
                var seen = {}, out = [];
                for (var i = 0; i < allTracks.length; i++) {
                    var t = allTracks[i];
                    if (!playCounts[t.src] || seen[t.src]) continue;
                    seen[t.src] = 1;
                    out.push({ i: i, t: t, n: playCounts[t.src] | 0, ord: order[t.src] === undefined ? 999 : order[t.src] });
                }
                out.sort(function (a, b) { return (b.n - a.n) || (a.ord - b.ord) || (a.i - b.i); });
                return out.slice(0, 5);
            }
            function top5Html() {
                var zh = LZH();
                var top = topFive();
                if (!top.length) return '<li class="pl-top-empty">' + (zh ? '还没有播放记录 · 点一首开始' : 'No plays yet · start a track') + '</li>';
                return top.map(function (x, k) {
                    return '<li><button type="button" class="pl-top-item' + (x.i === currentTrackIndex ? ' is-cur' : '') + '" data-index="' + x.i + '">' +
                        '<b>' + ('0' + (k + 1)).slice(-2) + '</b>' +
                        '<span class="pl-top-t"><i>' + escP(x.t.title) + '</i><em>' + escP(x.t.artist || '—') + '</em></span>' +
                        '<span class="pl-top-n">×' + x.n + '</span>' +
                        '<span class="pl-top-d">' + escP(x.t.duration || '--:--') + '</span>' +
                    '</button></li>';
                }).join('');
            }
            function renderTop5() {
                var el = document.getElementById('pl-top5-list');
                if (el) el.innerHTML = top5Html();
            }
            function shelfHtml() {
                var zh = LZH();
                var covers = playlists.map(function (g, gi) {
                    var total = groupTracks(g).length;
                    return '<button type="button" class="pl-cover" data-group="' + gi + '" aria-label="' + escP(g.name) + '">' +
                        '<span class="pl-cover-art art-' + (gi % 5) + '">' +
                          '<em class="pl-cover-cnt">' + total + '</em>' +
                          '<b>' + ('0' + (gi + 1)).slice(-2) + '</b>' +
                          '<i></i>' +
                        '</span>' +
                        '<span class="pl-cover-name">' + escP(g.name) + '</span>' +
                    '</button>';
                }).join('');
                return '<section class="pl-shelf-sec" aria-label="' + (zh ? '歌单' : 'Playlists') + '">' +
                    '<div class="pl-sec-head"><span>' + (zh ? '唱片架' : 'RECORD SHELF') + '</span><em>' + playlists.length + ' ' + (zh ? '张' : 'LISTS') + '</em></div>' +
                    '<div class="pl-shelf">' + covers + '</div>' +
                  '</section>' +
                  '<section class="pl-recent-top" aria-label="' + (zh ? '最近常听' : 'Most played') + '">' +
                    '<div class="pl-sec-head"><span>' + (zh ? '最近常听 · TOP 5' : 'MOST PLAYED · TOP 5') + '</span><em>' + (zh ? '仅存本机' : 'LOCAL ONLY') + '</em></div>' +
                    '<ol id="pl-top5-list" class="pl-top5">' + top5Html() + '</ol>' +
                  '</section>' +
                  '<div class="pl-shelf-sep"><span>' + (zh ? '全部曲目' : 'ALL TRACKS') + '</span><i></i></div>';
            }

            function paintActive() {
                if (!playlistList) return;
                playlistList.querySelectorAll('.playlist-item').forEach(function (el) {
                    var i = parseInt(el.dataset.index, 10);
                    el.classList.toggle('active', i === currentTrackIndex);
                    el.classList.toggle('dead', deadTracks.has(i));
                });
                playlistList.querySelectorAll('.pl-top-item').forEach(function (el) {
                    el.classList.toggle('is-cur', parseInt(el.dataset.index, 10) === currentTrackIndex);
                });
            }
            function updateFavBtn() {
                if (!favBtn) return;
                var t = allTracks[currentTrackIndex];
                var on = !!t && favList.indexOf(t.src) >= 0;
                favBtn.classList.toggle('on', on);
                favBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
            }
            function updateCounts() {
                var nAll = document.getElementById('pt-n-all'), nR = document.getElementById('pt-n-recent'), nF = document.getElementById('pt-n-fav');
                if (nAll) nAll.textContent = playlists.length;
                if (nR) nR.textContent = recentList.length;
                if (nF) nF.textContent = favList.length;
            }
            function paintTabs() {
                var zh = document.documentElement.lang === 'zh-CN';
                updateCounts();
                tabEls.forEach(function (b) {
                    var on = b.dataset.tab === plTab;
                    b.classList.toggle('on', on);
                    b.setAttribute('aria-selected', on ? 'true' : 'false');
                });
                if (playlistPanel) playlistPanel.classList.toggle('is-lyrics', plTab === 'lyrics');
                if (lyricsBtn) { lyricsBtn.classList.toggle('on', plTab === 'lyrics'); lyricsBtn.setAttribute('aria-pressed', plTab === 'lyrics' ? 'true' : 'false'); }
                if (!playlistList) return;
                if (plTab === 'lyrics') { renderLyrics(); return; }
                if (plTab === 'all') {
                    if (shelfLang !== LZH()) { shelfLang = LZH(); playlistHTML = shelfHtml() + baseTracksHTML; }
                    playlistList.innerHTML = playlistHTML;
                    renderTop5();
                    paintActive();
                    playlistList.scrollTop = 0;
                } else {
                    var srcs = plTab === 'recent' ? recentList : favList;
                    var rows = srcs.map(function (src) {
                        var i = idxBySrc(src);
                        if (i < 0) return '';
                        var t = allTracks[i];
                        return '<li class="playlist-item' + (i === currentTrackIndex ? ' active' : '') + '" data-index="' + i + '">' +
                            '<div><div style="font-size:12px">' + t.title + '</div>' +
                            '<div style="font-size:9px;opacity:.5;margin-top:2px">' + t.artist + '</div></div>' +
                            '<span class="track-duration">' + (t.duration || '--:--') + '</span>' +
                            (plTab === 'fav' ? '<button class="pl-unfav" data-src="' + encodeURIComponent(src) + '" aria-label="' +
                                (zh ? '取消收藏' : 'Unfavorite') + '"><i class="fas fa-heart"></i></button>' : '') +
                            '</li>';
                    }).join('');
                    playlistList.innerHTML = rows || '<div class="pl-empty">' +
                        (zh ? '这里还空着 · 播放几首再来看看' : 'Nothing here yet · play a few tracks') + '</div>';
                    paintActive();
                }
                var box = document.getElementById('pl-search');
                if (box && box.value.trim()) box.dispatchEvent(new Event('input'));
            }
            if (playlistList) { baseTracksHTML = playlistList.innerHTML; playlistHTML = shelfHtml() + baseTracksHTML; playlistList.innerHTML = playlistHTML; }
            var shelfLang = LZH();

            /* ---- v7.95 歌词：同名 .lrc 自动读取 + 本地 .lrc 导入，按播放进度高亮滚动 ---- */
            function groupIndexAt(index) {
                var base = 0;
                for (var gi = 0; gi < playlists.length; gi++) {
                    var total = groupTracks(playlists[gi]).length;
                    if (index < base + total) return gi;
                    base += total;
                }
                return 0;
            }
            function parseLrc(text) {
                var lines = [], off = 0;
                var raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n');
                var timeRe = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
                for (var i = 0; i < raw.length; i++) {
                    var line = raw[i], m = /^\s*\[offset:\s*([+-]?\d+)\]\s*$/i.exec(line);
                    if (m) { off = (+m[1]) / 1000; continue; }
                    var times = [], mm;
                    timeRe.lastIndex = 0;
                    while ((mm = timeRe.exec(line))) {
                        var frac = mm[3] ? parseFloat('0.' + mm[3]) : 0;
                        times.push((+mm[1]) * 60 + (+mm[2]) + frac);
                    }
                    if (!times.length) continue;
                    var txt = line.replace(timeRe, '').trim();
                    for (var k = 0; k < times.length; k++) lines.push({ t: Math.max(0, times[k] + off), text: txt });
                }
                lines.sort(function (a, b) { return a.t - b.t; });
                return lines;
            }
            var lyrCache = {}, lyrMsg = '', lyrMode = false, centerEl = null;
            function escLrc(v) { return escP(v); }
            function isInstrEntry(entry) {
                if (!entry) return false;
                if (entry.status === 'none') return true;
                if (entry.status !== 'ok' || !entry.lines || !entry.lines.length) return false;
                var texts = entry.lines.map(function (l) { return String(l.text || '').trim(); }).filter(Boolean);
                if (!texts.length) return true;
                if (entry.lines.every(function (l) { return !l.text || /^[♪\s·.]+$/.test(l.text); })) return true;
                return texts.length <= 2 && /^(纯音乐|純音樂|instrumental|music)/i.test(texts.join(' '));
            }
            function ensureLyrics(track, force) {
                if (!track || !track.src) return Promise.resolve({ status: 'none', lines: [] });
                if (!force && lyrCache[track.src]) return Promise.resolve(lyrCache[track.src]);
                var saved = '';
                try { saved = localStorage.getItem('lzx.lrc.' + track.src) || ''; } catch (e) {}
                if (!force && saved) {
                    var sl = parseLrc(saved);
                    if (sl.length) { lyrCache[track.src] = { status: 'ok', lines: sl, source: 'local' }; return Promise.resolve(lyrCache[track.src]); }
                }
                var entry = { status: 'loading', lines: [], source: '' };
                lyrCache[track.src] = entry;
                var url = String(track.src).replace(/\.m4a(\?.*)?$/i, '.lrc$1');
                var urls = [url];
                if (/^https:\/\/loopzlx\.github\.io\/loopzlx-music\//.test(url)) {
                    urls.push(url.replace('https://loopzlx.github.io/loopzlx-music/', 'https://raw.githubusercontent.com/loopzlx/loopzlx-music/main/'));
                }
                function fetchLyrics(u, i) {
                    var ctl = null, timer = 0, opt = { cache: 'no-cache' };
                    try { if (window.AbortController) { ctl = new AbortController(); opt.signal = ctl.signal; timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 10000); } } catch (e) { ctl = null; }
                    return fetch(u, opt).then(function (r) {
                        clearTimeout(timer);
                        if (!r.ok) throw new Error('no lrc');
                        return r.text();
                    }).catch(function (err) {
                        clearTimeout(timer);
                        if (i + 1 < urls.length) return fetchLyrics(urls[i + 1], i + 1);
                        if (err && err.name === 'AbortError') { var te = new Error('lyrics timeout'); te.name = 'TimeoutError'; throw te; }
                        throw err;
                    });
                }
                return fetchLyrics(urls[0], 0).then(function (txt) {
                    var l = parseLrc(txt);
                    if (!l.length) throw new Error('empty lrc');
                    entry.status = 'ok'; entry.lines = l; entry.source = 'auto';
                    return entry;
                }).catch(function (err) {
                    if (saved) { var rest = parseLrc(saved); if (rest.length) { entry.status = 'ok'; entry.lines = rest; entry.source = 'local'; return entry; } }
                    entry.lines = []; entry.source = '';
                    entry.status = (err && err.name === 'TimeoutError') ? 'error' : 'none';
                    return entry;
                });
            }
            function renderLyrics() {
                if (!playlistList) return;
                var track = allTracks[currentTrackIndex] || {};
                var zh = LZH();
                if (!track.src) { playlistList.innerHTML = ''; return; }
                var entry = lyrCache[track.src];
                if (!entry) {
                    ensureLyrics(track).then(function () { if (plTab === 'lyrics') renderLyrics(); });
                    entry = lyrCache[track.src] || { status: 'loading', lines: [], source: '' };
                }
                var body = '';
                if (entry.status === 'loading') {
                    body = '<div class="lyr-state"><i></i><span>' + (zh ? '正在寻找歌词…' : 'Looking for lyrics…') + '</span></div>';
                } else if (entry.status === 'error') {
                    body = '<div class="lyr-empty is-error"><b>' + (zh ? '歌词加载失败' : 'LYRICS UNAVAILABLE') + '</b>' +
                        '<span>' + (zh ? '网络有点慢，稍后再试，或手动载入本地 .lrc。' : 'The network is slow. Check again, or load a local .lrc.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button></div></div>';
                } else if (isInstrEntry(entry)) {
                    body = '<div class="lyr-empty is-instr"><b class="lyr-instr-title">' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b>' +
                        '<span>' + (zh ? '这首曲目没有歌词，请欣赏。' : 'No lyrics for this track — just music.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button></div>' +
                        '<em>' + (zh ? '如果这首歌其实有词，也可以手动选择文件，仅保存在这台设备' : 'If it does have lyrics, load a local .lrc — stored on this device only') + '</em></div>';
                } else if (entry.status === 'ok') {
                    var rows = entry.lines.map(function (l, i) {
                        return '<button type="button" class="lyr-line" data-t="' + l.t.toFixed(2) + '" data-i="' + i + '">' +
                            (l.text ? escLrc(l.text) : '<span class="lyr-instr" aria-label="间奏">♪</span>') + '</button>';
                    }).join('');
                    body = '<div class="lyr-lines" id="lyr-lines">' + rows + '</div>';
                } else {
                    body = '<div class="lyr-empty"><b>' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b>' +
                        '<span>' + (zh ? '这首曲目没有歌词，请欣赏。' : 'No lyrics for this track — just music.') + '</span>' +
                        '<div class="lyr-empty-acts"><button type="button" class="lyr-btn" id="lyr-upload">' + (zh ? '载入 .lrc 文件' : 'Load .lrc file') + '</button>' +
                        '<button type="button" class="lyr-btn" id="lyr-retry">' + (zh ? '重新检查' : 'Check again') + '</button></div>' +
                        '<em>' + (zh ? '如果这首歌其实有词，也可以手动选择文件，仅保存在这台设备' : 'If it does have lyrics, load a local .lrc — stored on this device only') + '</em></div>';
                }
                var badge = entry.source === 'local' ? (zh ? '本地 LRC' : 'LOCAL LRC') : (entry.source === 'auto' ? 'LRC' : '');
                playlistList.innerHTML = '<div class="lyr-view">' +
                    '<div class="lyr-head"><div class="lyr-title"><b>' + escLrc(track.title || '') + '</b><em>' + escLrc(track.artist || '—') + '</em></div>' +
                    (badge ? '<span class="lyr-badge">' + escLrc(badge) + '</span>' : '') + '</div>' +
                    body +
                    (entry.status === 'ok' ? '<div class="lyr-foot"><button type="button" class="lyr-link" id="lyr-upload">' + (zh ? '换一份 .lrc' : 'Replace .lrc') + '</button><button type="button" class="lyr-link" id="lyr-reload">' + (zh ? '重新读取' : 'Reload') + '</button></div>' : '') +
                    '</div>' + (lyrMsg ? '<em class="lyr-msg">' + escLrc(lyrMsg) + '</em>' : '');
                playlistList.scrollTop = 0;
                if (entry.status === 'ok') syncLyrics(audio.currentTime || 0, true);
                syncCenterLyrics(audio.currentTime || 0);
            }
            function syncLyrics(t, force) {
                var wrap = document.getElementById('lyr-lines');
                if (!wrap) return;
                var entry = lyrCache[(allTracks[currentTrackIndex] || {}).src];
                if (!entry || entry.status !== 'ok' || !entry.lines.length) return;
                var idx = -1;
                for (var i = 0; i < entry.lines.length; i++) {
                    if (entry.lines[i].t <= t + 0.18) idx = i; else break;
                }
                if (wrap._idx === idx && !force) return;
                wrap._idx = idx;
                var els = wrap.querySelectorAll('.lyr-line');
                for (var k = 0; k < els.length; k++) {
                    els[k].classList.toggle('is-on', k === idx);
                    els[k].classList.toggle('is-passed', k < idx);
                }
                if (idx >= 0 && els[idx] && playlistList) {
                    var r = els[idx].getBoundingClientRect(), pr = playlistList.getBoundingClientRect();
                    if (force || r.top < pr.top + 50 || r.bottom > pr.bottom - 36) {
                        var top = r.top - pr.top + playlistList.scrollTop;
                        playlistList.scrollTo({ top: Math.max(0, top - playlistList.clientHeight * 0.38), behavior: force ? 'auto' : 'smooth' });
                    }
                }
            }
            /* ---- v7.96 中部歌词层：关闭歌单/歌词面板后，歌词直接浮在屏幕中央 ---- */
            function ensureCenterEl() {
                if (centerEl) return centerEl;
                centerEl = document.getElementById('lzx-lyr-center');
                if (centerEl) return centerEl;
                centerEl = document.createElement('div');
                centerEl.id = 'lzx-lyr-center';
                centerEl.className = 'lzx-lyr-center';
                centerEl.setAttribute('aria-hidden', 'true');
                centerEl.innerHTML = '<div class="lzx-lc-box">' +
                    '<div class="lzx-lc-kicker"><i class="lzx-lc-mark" aria-hidden="true"></i><span id="lzx-lc-state">LYRICS</span><em id="lzx-lc-title"></em></div>' +
                    '<div class="lzx-lc-prev" id="lzx-lc-prev" aria-hidden="true"></div>' +
                    '<div class="lzx-lc-main" id="lzx-lc-main"></div>' +
                    '<div class="lzx-lc-next" id="lzx-lc-next" aria-hidden="true"></div>' +
                    '</div>';
                document.body.appendChild(centerEl);
                return centerEl;
            }
            function syncCenterLyrics(t) {
                var el = ensureCenterEl();
                if (!el) return;
                var open = !!(playlistPanel && playlistPanel.classList.contains('show'));
                var show = !!lyrMode && !open;
                el.classList.toggle('show', show);
                el.setAttribute('aria-hidden', show ? 'false' : 'true');
                if (lyricsBtn) {
                    var on = !!lyrMode || (open && plTab === 'lyrics');
                    lyricsBtn.classList.toggle('on', on);
                    lyricsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
                }
                if (!show) { centerEl._src = ''; return; }
                t = (typeof t === 'number' && isFinite(t)) ? t : ((audio && audio.currentTime) || 0);
                var track = allTracks[currentTrackIndex] || {};
                var zh = LZH();
                var entry = lyrCache[track.src];
                if (!entry) {
                    ensureLyrics(track).then(function () { if (lyrMode) syncCenterLyrics(audio.currentTime || 0); });
                    entry = lyrCache[track.src] || { status: 'loading', lines: [], source: '' };
                }
                var st = el.querySelector('#lzx-lc-state'), title = el.querySelector('#lzx-lc-title');
                var prev = el.querySelector('#lzx-lc-prev'), main = el.querySelector('#lzx-lc-main'), next = el.querySelector('#lzx-lc-next');
                if (!st || !main) return;
                if (title) title.textContent = (track.title || '') + (track.artist ? ' · ' + track.artist : '');
                var kind = entry.status === 'loading' ? 'loading' : (entry.status === 'error' ? 'error' : (isInstrEntry(entry) ? 'instr' : 'ok'));
                el.setAttribute('data-state', kind);
                st.textContent = zh ? '歌词' : 'LYRICS';
                if (kind === 'loading') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-state';
                    main.textContent = zh ? '正在寻找歌词…' : 'Looking for lyrics…';
                    centerEl._src = track.src + '|loading'; return;
                }
                if (kind === 'error') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-state';
                    main.textContent = zh ? '歌词暂时不可用' : 'Lyrics unavailable';
                    centerEl._src = track.src + '|error|' + (zh ? 'zh' : 'en'); return;
                }
                if (kind === 'instr') {
                    if (prev) prev.textContent = '';
                    if (next) next.textContent = '';
                    main.className = 'lzx-lc-main is-instr';
                    main.innerHTML = '<b>' + (zh ? '纯音乐' : 'INSTRUMENTAL') + '</b><span>' + (zh ? '请欣赏' : 'No lyrics — just music') + '</span>';
                    centerEl._src = track.src + '|instr|' + (zh ? 'zh' : 'en'); return;
                }
                var lines = entry.lines || [], idx = -1;
                for (var i = 0; i < lines.length; i++) { if (lines[i].t <= t + 0.18) idx = i; else break; }
                var sig = track.src + '|' + idx + '|' + (zh ? 'zh' : 'en');
                if (centerEl._src === sig) return;
                centerEl._src = sig;
                var cur = idx >= 0 ? lines[idx] : null;
                var nxt = lines[Math.max(0, idx + 1)];
                prev.textContent = idx > 0 ? (lines[idx - 1].text || '♪') : '';
                var curNode = main.querySelector('.lzx-lc-cur');
                var oldText = curNode ? curNode.textContent : '';
                var nextText = cur ? (cur.text || '♪') : (lines[0] ? (lines[0].text || '♪') : '');
                main.className = 'lzx-lc-main is-line';
                main.innerHTML = '';
                /* 旧行向上淡出，新行从下方轻轻淡入，形成交叉过渡 */
                if (oldText && oldText !== nextText) {
                    var ghost = document.createElement('span');
                    ghost.className = 'lzx-lc-ghost';
                    ghost.setAttribute('aria-hidden', 'true');
                    ghost.textContent = oldText;
                    main.appendChild(ghost);
                    setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 380);
                }
                var curSpan = document.createElement('span');
                curSpan.className = 'lzx-lc-cur';
                curSpan.textContent = nextText;
                main.appendChild(curSpan);
                next.textContent = idx >= 0 ? (nxt ? (nxt.text || '♪') : '') : (lines[1] ? (lines[1].text || '♪') : '');
            }
            function refreshCenterLyrics(forceFetch) {
                var track = allTracks[currentTrackIndex];
                if (forceFetch && track) ensureLyrics(track, true).then(function () { syncCenterLyrics(audio.currentTime || 0); });
                syncCenterLyrics(audio.currentTime || 0);
            }
            if (lrcFile) lrcFile.addEventListener('change', function () {
                var f = lrcFile.files && lrcFile.files[0];
                if (!f) return;
                var tr = allTracks[currentTrackIndex];
                var rd = new FileReader();
                rd.onload = function () {
                    var txt = String(rd.result || ''), lines = parseLrc(txt);
                    if (!tr) return;
                    if (!lines.length) {
                        lyrMsg = LZH() ? '这个文件里没有带 [mm:ss] 时间轴的歌词行' : 'No [mm:ss] timed lyric lines found in this file';
                        renderLyrics();
                    } else {
                        lyrMsg = '';
                        try { localStorage.setItem('lzx.lrc.' + tr.src, txt); } catch (e) {}
                        lyrCache[tr.src] = { status: 'ok', lines: lines, source: 'local' };
                        lyrMode = true;
                        renderLyrics();
                        syncCenterLyrics(audio.currentTime || 0);
                    }
                    lrcFile.value = '';
                };
                rd.readAsText(f, 'utf-8');
            });

            if (tabEls.length) {
                tabEls.forEach(function (b) { b.addEventListener('click', function () { plTab = b.dataset.tab; lyrMode = plTab === 'lyrics'; paintTabs(); syncCenterLyrics(audio.currentTime || 0); }); });
            }
            if (favBtn) {
                favBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    var t = allTracks[currentTrackIndex];
                    if (!t) return;
                    var at = favList.indexOf(t.src);
                    if (at >= 0) favList.splice(at, 1); else favList.unshift(t.src);
                    saveArr(FAV_KEY, favList);
                    updateFavBtn();
                    if (plTab === 'all') updateCounts(); else paintTabs();
                });
            }
            /* 收藏列表里那颗 ♥ 取消收藏，不触发播放 */
            if (playlistList) {
                playlistList.addEventListener('click', function (e) {
                    var lyr = e.target.closest('.lyr-line');
                    if (lyr) {
                        var lt = parseFloat(lyr.dataset.t);
                        if (isFinite(lt)) { try { audio.currentTime = lt; } catch (err) {} syncLyrics(lt, true); }
                        return;
                    }
                    if (e.target.closest('#lyr-upload')) { if (lrcFile) { lrcFile.value = ''; lrcFile.click(); } return; }
                    if (e.target.closest('#lyr-retry') || e.target.closest('#lyr-reload')) {
                        var trl = allTracks[currentTrackIndex];
                        if (trl) { lyrMsg = ''; ensureLyrics(trl, true).then(function () { if (plTab === 'lyrics') renderLyrics(); syncCenterLyrics(audio.currentTime || 0); }); renderLyrics(); }
                        return;
                    }
                    var un = e.target.closest('.pl-unfav');
                    if (!un) return;
                    e.stopPropagation();
                    var src = decodeURIComponent(un.dataset.src || '');
                    var at = favList.indexOf(src);
                    if (at >= 0) { favList.splice(at, 1); saveArr(FAV_KEY, favList); }
                    updateFavBtn();
                    paintTabs();
                });
            }
            updateCounts();
            updateFavBtn();
            if (lyricsBtn) lyricsBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                var open = playlistPanel && playlistPanel.classList.contains('show');
                if (open) {
                    if (plTab === 'lyrics') { playlistPanel.classList.remove('show'); lyrMode = true; syncCenterLyrics(audio.currentTime || 0); }
                    else { plTab = 'lyrics'; lyrMode = true; paintTabs(); syncCenterLyrics(audio.currentTime || 0); }
                    return;
                }
                if (lyrMode) { lyrMode = false; syncCenterLyrics(); return; }
                lyrMode = true;
                refreshCenterLyrics(true);
            });
            window.addEventListener('lzx-language-change', function () {
                if (lyricsBtn) lyricsBtn.title = LZH() ? '歌词' : 'Lyrics';
                if (plTab === 'lyrics' && playlistPanel && playlistPanel.classList.contains('show')) renderLyrics();
                syncCenterLyrics(audio.currentTime || 0);
            });

            // 折叠交互：一级 group 手风琴，二级 folder 同组内手风琴
            function paintFolder(el, on) {
                var ic = el.querySelector('i.fa-folder, i.fa-folder-open');
                if (ic) ic.className = 'fas ' + (on ? 'fa-folder-open' : 'fa-folder');
            }
            if (playlistList) {
                playlistList.addEventListener('click', function (e) {
                    var cover = e.target.closest('.pl-cover');
                    if (cover) {
                        var gi = cover.dataset.group;
                        var box = document.getElementById('pl-search');
                        if (box && box.value.trim()) { box.value = ''; box.dispatchEvent(new Event('input')); }
                        var gTitle = playlistList.querySelector('.playlist-group-title[data-group="' + gi + '"]');
                        if (gTitle) {
                            if (!gTitle.classList.contains('open')) gTitle.click();
                            var top = gTitle.getBoundingClientRect().top - playlistList.getBoundingClientRect().top + playlistList.scrollTop - 8;
                            playlistList.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                        }
                        return;
                    }
                    var topBtn = e.target.closest('.pl-top-item');
                    if (topBtn) {
                        var ti = parseInt(topBtn.dataset.index, 10);
                        if (ti >= 0) { skipNextScroll = true; loadTrack(ti, true); }
                        return;
                    }
                    var folderTitle = e.target.closest('.playlist-folder-title');
                    if (folderTitle) {
                        var willOpen = !folderTitle.classList.contains('open');
                        var body = folderTitle.closest('.playlist-group-body');
                        if (body) {
                            body.querySelectorAll('.playlist-folder-title').forEach(function (t) {
                                t.classList.remove('open');
                                paintFolder(t, false);
                            });
                            body.querySelectorAll('.playlist-tracks').forEach(function (t) { t.classList.remove('open'); });
                        }
                        if (willOpen) {
                            folderTitle.classList.add('open');
                            paintFolder(folderTitle, true);
                            var ul = folderTitle.nextElementSibling;
                            if (ul) ul.classList.add('open');
                        }
                        return;
                    }

                    var groupTitle = e.target.closest('.playlist-group-title');
                    if (groupTitle) {
                        var gIndex = groupTitle.dataset.group;
                        var willOpenG = !groupTitle.classList.contains('open');
                        document.querySelectorAll('.playlist-group-title').forEach(function (t) { t.classList.remove('open'); });
                        document.querySelectorAll('.playlist-group-body').forEach(function (t) { t.classList.remove('open'); });
                        document.querySelectorAll('.playlist-folder-title').forEach(function (t) {
                            t.classList.remove('open');
                            paintFolder(t, false);
                        });
                        if (willOpenG) {
                            groupTitle.classList.add('open');
                            var gBody = document.getElementById('group-tracks-' + gIndex);
                            if (gBody) {
                                gBody.classList.add('open');
                                gBody.querySelectorAll('ul.playlist-tracks').forEach(function (u) { u.classList.add('open'); });
                                /* 组里有文件夹时，展开组顺手打开第一个文件夹 */
                                var firstFolder = gBody.querySelector('.playlist-folder-title');
                                if (firstFolder) {
                                    firstFolder.classList.add('open');
                                    paintFolder(firstFolder, true);
                                    if (firstFolder.nextElementSibling) firstFolder.nextElementSibling.classList.add('open');
                                }
                            }
                        }
                    }
                });
            }

            /* 音源失效处理：非中国 IP 主源（GitHub Pages）→ raw.githubusercontent → jsDelivr → gh-proxy → alt；
               中国 IP 改为 gh-proxy 优先，其余镜像依次兜底。任一源失败自动切下一个镜像；
               全部失败才标记「失效」并（在用户想播放时）自动顺延下一首。
               GitHub Pages 偶尔 503，多镜像兜底避免单曲/整张歌单单点失效。attempt 编号用来忽略过期回调。 */
            let shuffleOn = false;
            let repeatMode = 0; // 0 off / 1 all / 2 one
            let attempt = 0;
            let srcIdx = 0;
            let wantPlay = false;      // 用户当前是否希望在播放（点了播放 / 选了曲目 / 自动连播）
            let failStreak = 0;        // 连续失败的曲目数
            const deadTracks = new Set();
            const MUSIC_RAW = 'https://raw.githubusercontent.com/loopzlx/loopzlx-music/main/audio/';
            const MUSIC_JSD = 'https://cdn.jsdelivr.net/gh/loopzlx/loopzlx-music@main/audio/';
            const MUSIC_PROXY = 'https://gh-proxy.com/' + MUSIC_RAW;
            const mirrorSrc = (u, base) => {
                if (typeof u !== 'string') return null;
                const m = u.match(/\/loopzlx-music\/audio\/([^?#]+)/);
                return m ? base + m[1] : null;
            };

            /* 中国线路判定：先用「IP 国家」接口（Cloudflare 小接口，无 Cookie、每次会话只查一次，
               结果记进 sessionStorage 避免翻页重复请求）；接口超时/失败就退回时区判断，非中国 IP 保持原顺序。
               先按设备时区把中国访客的预加载/首次播放直接放到 gh-proxy，IP 结果回来再纠正，
               这样不用等接口回来才开始下载。 */
            const GEO_KEY = 'lzx.cnip';
            let cnMirrorFirst = false, geoKnown = false;
            try {
                const cached = sessionStorage.getItem(GEO_KEY);
                if (cached === '1' || cached === '0') { cnMirrorFirst = cached === '1'; geoKnown = true; }
            } catch (e) {}
            if (!geoKnown) {
                try {
                    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
                    if (/^Asia\/(Shanghai|Chongqing|Urumqi|Harbin|Kashgar)$/i.test(tz)) cnMirrorFirst = true;
                } catch (e) {}
            }
            function applyGeoCN(isCN) {
                isCN = !!isCN;
                const changed = cnMirrorFirst !== isCN;
                geoKnown = true;
                cnMirrorFirst = isCN;
                try { sessionStorage.setItem(GEO_KEY, isCN ? '1' : '0'); } catch (e) {}
                if (!changed) return;
                const t = allTracks[currentTrackIndex];
                if (!t) return;
                /* 还没开始播：把预加载的源也换成对应线路；正在播就不打断，下一首生效 */
                if (!wantPlay && audio.paused && audio.currentTime === 0) {
                    const chain = sourcesFor(t);
                    if (chain[0] && audio.getAttribute('src') !== chain[0]) {
                        srcIdx = 0; attempt++;
                        audio.src = chain[0];
                    }
                }
            }
            function detectGeoCN() {
                if (geoKnown || !window.fetch) return;
                let done = false;
                const finish = (v) => {
                    if (done || !v) return;
                    done = true;
                    applyGeoCN(String(v).toUpperCase() === 'CN');
                };
                const lookup = (url, pick, ms) => new Promise((resolve) => {
                    let ctl = null, timer = 0;
                    try { ctl = window.AbortController ? new AbortController() : null; } catch (e) {}
                    timer = setTimeout(() => { try { if (ctl) ctl.abort(); } catch (e) {} resolve(null); }, ms);
                    fetch(url, ctl ? { signal: ctl.signal } : undefined).then((r) => r.ok ? r.json() : null).then((d) => {
                        clearTimeout(timer);
                        const v = d ? pick(d) : null;
                        resolve(v);
                        if (v) finish(v);
                    }, () => { clearTimeout(timer); resolve(null); });
                });
                lookup('https://api.country.is/', (d) => d && d.country, 1600).then((v) => {
                    if (!done && !v) lookup('https://get.geojs.io/v1/ip/country.json', (d) => d && d.country, 1600).then((v2) => { if (v2) finish(v2); });
                });
            }
            function sourcesFor(track) {
                const out = [], add = (u) => { if (u && out.indexOf(u) < 0) out.push(u); };
                const direct = track && track.src;
                const raw = mirrorSrc(direct, MUSIC_RAW);
                const jsd = mirrorSrc(direct, MUSIC_JSD);
                const proxy = mirrorSrc(direct, MUSIC_PROXY);
                const alt = track && track.alt;
                if (cnMirrorFirst) {
                    add(proxy); add(direct); add(raw); add(jsd); add(alt);
                } else {
                    add(direct); add(raw); add(jsd); add(proxy); add(alt);
                }
                return out;
            }
            const setDead = (i, on) => {
                if (on) deadTracks.add(i); else deadTracks.delete(i);
                document.querySelectorAll('.playlist-item').forEach((el) => {
                    if (parseInt(el.dataset.index, 10) === i) el.classList.toggle('dead', on);
                });
            };
            const nextAlive = () => {
                if (shuffleOn && allTracks.length > 1) {
                    for (let k = 0; k < 12; k++) { const r = Math.floor(Math.random() * allTracks.length); if (r !== currentTrackIndex && !deadTracks.has(r)) return r; }
                }
                for (let k = 1; k <= allTracks.length; k++) {
                    const i = (currentTrackIndex + k) % allTracks.length;
                    if (i !== currentTrackIndex && !deadTracks.has(i)) return i;
                }
                return -1;
            };
            const markOffline = (at) => {
                if (at !== undefined && at !== attempt) return;     // 过期的失败回调
                const t = allTracks[currentTrackIndex];
                const chain = t ? sourcesFor(t) : [];
                if (t && srcIdx < chain.length - 1) {                // 当前源失败 → 依次尝试下一个镜像
                    srcIdx++;
                    attempt++;
                    const atNext = attempt;
                    logFunc('Audio: source ' + srcIdx + ' failed, trying mirror ' + (srcIdx + 1) + '/' + chain.length);
                    audio.src = chain[srcIdx];
                    if (wantPlay) audio.play().catch((e) => onPlayFail(e, atNext));
                    return;
                }
                attempt++;                                           // 本曲已定性为失效，后续重复回调一律忽略
                setDead(currentTrackIndex, true);
                failStreak++;
                if (cont) { cont.classList.add('no-signal'); cont.classList.remove('playing'); }
                if (playIcon) playIcon.className = 'fas fa-exclamation-triangle';
                const next = (wantPlay && failStreak < allTracks.length) ? nextAlive() : -1;
                if (next >= 0) {
                    logFunc('Warning: track unavailable — skipping to next');
                    if (trackNameLabel) trackNameLabel.textContent = 'SKIP › ' + allTracks[next].title;
                    setTimeout(() => { if (wantPlay) loadTrack(next, true); }, 700);
                } else {
                    wantPlay = false;
                    logFunc('Warning: Audio source offline — playback stopped');
                    if (trackNameLabel) trackNameLabel.textContent = 'OFFLINE';
                }
            };

            /* play() 被拒的原因不同：AbortError = 被新的加载打断（忽略）；NotAllowedError = 浏览器拦了自动播放（不是曲目失效，回到暂停态等用户点播放）；其余才算音源失效 */
            const onPlayFail = (e, at) => {
                if (at !== undefined && at !== attempt) return;
                const n = e && e.name;
                if (n === 'AbortError') return;
                if (n === 'NotAllowedError') {
                    wantPlay = false;
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) { cont.classList.remove('playing'); cont.classList.remove('buffering'); }
                    logFunc('Playback: blocked by browser — press play');
                    return;
                }
                markOffline(at);
            };
            audio.addEventListener('error', () => markOffline(attempt));
            audio.addEventListener('waiting', () => { if (wantPlay && cont) cont.classList.add('buffering'); });
            audio.addEventListener('stalled', () => { if (wantPlay && cont) cont.classList.add('buffering'); });
            audio.addEventListener('canplay', () => { if (cont) cont.classList.remove('buffering'); });
            audio.addEventListener('playing', () => {
                failStreak = 0;
                if (cont) cont.classList.remove('buffering');
                if (deadTracks.has(currentTrackIndex)) setDead(currentTrackIndex, false);
            });

            // 切换歌曲
            /* 切歌不冷启动：给下一首的域名预连接，再空闲时拉一次 metadata */
            const preLinked = new Set();
            let warmAudio = null;
            function preconnectTo(url) {
                try {
                    const origin = new URL(url, location.href).origin;
                    if (!/^https?:/.test(origin) || preLinked.has(origin)) return;
                    preLinked.add(origin);
                    const l = document.createElement('link');
                    l.rel = 'preconnect'; l.href = origin; l.crossOrigin = 'anonymous';
                    document.head.appendChild(l);
                } catch (e) {}
            }
            function warmNext() {
                if (!allTracks.length) return;
                const nx = allTracks[(currentTrackIndex + 1) % allTracks.length];
                const nxSrc = nx ? sourcesFor(nx)[0] : null;
                if (!nxSrc || nxSrc === audio.src) return;
                preconnectTo(nxSrc);
                const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
                idle(() => {
                    try {
                        if (!warmAudio) { warmAudio = new Audio(); warmAudio.preload = 'metadata'; warmAudio.muted = true; }
                        warmAudio.src = nxSrc;
                    } catch (e) {}
                }, { timeout: 3000 });
            }

            function loadTrack(index, autoPlay = true, fromBack) {
                if (index < 0 || index >= allTracks.length) return;
                if (!fromBack && index !== currentTrackIndex) { history.push(currentTrackIndex); if (history.length > 50) history.shift(); }
                currentTrackIndex = index;
                savePrefs();
                updateMediaSession();
                srcIdx = 0;
                attempt++;
                if (autoPlay) wantPlay = true;
                const track = allTracks[index];
                /* 最近播放：真的开始播才记，src 去重后置顶，最多 12 首 */
                if (autoPlay) {
                    recentList = [track.src].concat(recentList.filter(function (x) { return x !== track.src; })).slice(0, 12);
                    saveArr(RECENT_KEY, recentList);
                    playCounts[track.src] = (playCounts[track.src] || 0) + 1;
                    savePlayCounts();
                    renderTop5();
                }
                if (plTab !== 'all') paintTabs();
                paintActive();
                updateFavBtn();
                
                // 清除错误状态
                if (cont) { cont.classList.remove('no-signal'); cont.classList.toggle('buffering', !!autoPlay); }
                if (playIcon) playIcon.className = 'fas fa-play';
                
                const chain = sourcesFor(track);
                if (chain[0]) preconnectTo(chain[0]);
                audio.src = chain[0] || track.src;
                warmNext();
                if (trackNameLabel) trackNameLabel.textContent = track.title; 
                if (artistEl) artistEl.textContent = track.artist || '';
                if (discCover) discCover.className = 'disc-anim art-' + (groupIndexAt(index) % 5);
                lyrMsg = '';
                if (plTab === 'lyrics') { renderLyrics(); if (playlistList) playlistList.scrollTop = 0; }
                centerEl && (centerEl._src = '');
                if (lyrMode) { ensureLyrics(track).then(function () { if (lyrMode) syncCenterLyrics(0); }); }
                syncCenterLyrics(0);
                
                if(progressFill) progressFill.style.width = '0%';
                if(railFill) railFill.style.width = '0%';
                if(progressHandle) progressHandle.style.left = '0%';
                if(currentTimeEl) currentTimeEl.textContent = '00:00';
                if(totalTimeEl) totalTimeEl.textContent = track.duration || '--:--';
                
                document.querySelectorAll('.playlist-item').forEach((el) => {
                    if(parseInt(el.dataset.index) === index) {
                        el.classList.add('active');
                        setTimeout(() => {
                            if (!playlistList) return;
                            if (skipNextScroll || !autoPlay) { skipNextScroll = false; return; }
                            const top = el.offsetTop - playlistList.clientHeight * 0.25;
                            playlistList.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
                        }, 100);
                    } else {
                        el.classList.remove('active');
                    }
                });

                if (autoPlay) {
                    const at = attempt;
                    audio.play().then(() => {
                        if (at !== attempt) return;
                        if (playIcon) playIcon.className = 'fas fa-pause';
                        if (cont) cont.classList.add('playing'); 
                    }).catch((e) => onPlayFail(e, at));
                }
            }

            /* 上次的音量 / 随机 / 循环 / 曲目（localStorage lzx.player） */
            const prefs = (function () { try { return JSON.parse(localStorage.getItem('lzx.player') || '{}') || {}; } catch (e) { return {}; } })();
            function savePrefs() {
                try { localStorage.setItem('lzx.player', JSON.stringify({ vol: audio.volume, shuffle: shuffleOn, repeat: repeatMode, idx: currentTrackIndex })); } catch (e) {}
            }
            const history = [];     // 随机播放时「上一首」要回到真正放过的那首
            function updateMediaSession() {
                if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
                const t = allTracks[currentTrackIndex] || {};
                try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title || '', artist: t.artist || 'LOOPZLX', album: 'LOOPZLX' }); } catch (e) {}
            }
            detectGeoCN();
            loadTrack(Number.isInteger(prefs.idx) && prefs.idx >= 0 && prefs.idx < allTracks.length ? prefs.idx : 0, false);

            // 播放暂停
            playBtn.addEventListener('click', () => {
                if (wantPlay) {            // 正在播放 / 正在自动顺延：再点一次就是「停」，并取消待执行的顺延
                    wantPlay = false; attempt++;
                    audio.pause();
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) { cont.classList.remove('playing'); cont.classList.remove('no-signal'); }
                    return;
                }
                if (cont && cont.classList.contains('no-signal')) {
                    loadTrack(currentTrackIndex, true);
                    return;
                }
                
                if (audio.paused) {
                    wantPlay = true;
                    const at = attempt;
                    audio.play().then(() => {
                        if (at !== attempt) return;
                        if (playIcon) playIcon.className = 'fas fa-pause';
                        if (cont) cont.classList.add('playing');
                    }).catch((e) => onPlayFail(e, at));
                } else {
                    wantPlay = false;
                    audio.pause();
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) cont.classList.remove('playing');
                }
            });

            // 列表点击
            if (playlistList) {
                playlistList.addEventListener('click', (e) => {
                    const item = e.target.closest('.playlist-item');
                    if (item) {
                        const index = parseInt(item.dataset.index, 10);
                        if (index !== currentTrackIndex) {
                            loadTrack(index, true);
                        }
                    }
                });
            }

            /* ---- v5.0 播放控制：随机 / 循环 / 上一首下一首 / 音量 ---- */

            function stepIndex(dir) {
                if (shuffleOn && allTracks.length > 1) {
                    let r = currentTrackIndex;
                    while (r === currentTrackIndex) r = Math.floor(Math.random() * allTracks.length);
                    return r;
                }
                for (let k = 1; k <= allTracks.length; k++) {
                    const i = (currentTrackIndex + dir * k + allTracks.length * k) % allTracks.length;
                    if (!deadTracks.has(i)) return i;
                }
                return (currentTrackIndex + dir + allTracks.length) % allTracks.length;
            }

            audio.addEventListener('ended', () => {
                if (repeatMode === 2) {
                    audio.currentTime = 0;
                    const at = attempt;
                    audio.play().catch((e) => onPlayFail(e, at));
                    return;
                }
                if (repeatMode === 0 && !shuffleOn && currentTrackIndex === allTracks.length - 1) {
                    if (playIcon) playIcon.className = 'fas fa-play';
                    if (cont) cont.classList.remove('playing');
                    logFunc('Playback: end of playlist');
                    wantPlay = false;
                    return;
                }
                loadTrack(stepIndex(1), true);
            });

            const prevBtn = document.getElementById('prev-btn');
            const nextBtn = document.getElementById('next-btn');
            const shufBtn = document.getElementById('shuffle-btn');
            const repBtn = document.getElementById('repeat-btn');
            const volBtn = document.getElementById('vol-btn');
            const volPop = document.getElementById('vol-pop');
            const volRange = document.getElementById('vol-range');

            const goPrev = () => {
                if (audio.currentTime > 3) { audio.currentTime = 0; return; }      // 播过 3 秒：先回到开头，和常见播放器一致
                if (history.length) loadTrack(history.pop(), true, true); else loadTrack(stepIndex(-1), true);
            };
            if (prevBtn) prevBtn.addEventListener('click', goPrev);
            if (nextBtn) nextBtn.addEventListener('click', () => loadTrack(stepIndex(1), true));
            if (shufBtn) shufBtn.addEventListener('click', () => {
                shuffleOn = !shuffleOn;
                shufBtn.classList.toggle('on', shuffleOn); savePrefs();
                logFunc('Playback: shuffle ' + (shuffleOn ? 'on' : 'off'));
            });
            if (repBtn) repBtn.addEventListener('click', () => {
                repeatMode = (repeatMode + 1) % 3;
                const names = ['off', 'all', 'one'];
                repBtn.classList.toggle('on', repeatMode !== 0); savePrefs();
                repBtn.title = (LZH() ? ['循环：关', '循环：全部', '循环：单曲'] : ['Repeat: off', 'Repeat: all', 'Repeat: one'])[repeatMode];
                logFunc('Playback: repeat ' + names[repeatMode]);
            });
            if (volBtn && volPop) {
                volBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    volPop.classList.toggle('show');
                });
                volPop.addEventListener('click', (e) => e.stopPropagation());
                document.addEventListener('click', () => volPop.classList.remove('show'));
            }
            if (volRange) {
                audio.volume = parseFloat(volRange.value) || 1;
                volRange.addEventListener('input', () => {
                    audio.volume = Math.max(0, Math.min(1, parseFloat(volRange.value) || 0)); savePrefs();
                    if (volBtn) {
                        const ic = volBtn.querySelector('i');
                        if (ic) ic.className = 'fas ' + (audio.volume === 0 ? 'fa-volume-xmark' : audio.volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high');
                    }
                });
            }

            /* ---- 歌单搜索：只在 DOM 上打标记，不动播放索引 ---- */
            (function initPlaylistSearch() {
                var box = document.getElementById('pl-search');
                if (!box || !playlistList) return;
                var snapshot = null;
                function snap() {
                    if (snapshot) return;
                    snapshot = {
                        groups: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-group-title'), function (n) { return n.classList.contains('open'); }),
                        folders: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-folder-title'), function (n) { return n.classList.contains('open'); }),
                        uls: Array.prototype.map.call(playlistList.querySelectorAll('.playlist-tracks'), function (n) { return n.classList.contains('open'); })
                    };
                }
                function restore() {
                    if (!snapshot) return;
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group-title'), function (n, i) { n.classList.toggle('open', !!snapshot.groups[i]); });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder-title'), function (n, i) { n.classList.toggle('open', !!snapshot.folders[i]); paintFolder(n, !!snapshot.folders[i]); });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group-body'), function (n) { n.classList.remove('pl-hide'); });
                    /* 搜索结果把 ul 都强制展开过，这里要按快照原样收回，否则清空后整本都摊开 */
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-tracks'), function (n, i) {
                        n.classList.remove('pl-hide');
                        n.classList.toggle('open', !!snapshot.uls[i]);
                    });
                    snapshot = null;
                }
                function run() {
                    var q = box.value.trim().toLowerCase();
                    var items = playlistList.querySelectorAll('.playlist-item');
                    var extras = playlistList.querySelectorAll('.pl-shelf-sec, .pl-recent-top, .pl-shelf-sep');
                    if (!q) {
                        Array.prototype.forEach.call(extras, function (n) { n.classList.remove('pl-hide'); });
                        Array.prototype.forEach.call(items, function (n) { n.classList.remove('pl-hide'); });
                        Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder, .playlist-group'), function (n) { n.classList.remove('pl-hide'); });
                        restore();
                        return;
                    }
                    snap();
                    Array.prototype.forEach.call(extras, function (n) { n.classList.add('pl-hide'); });
                    Array.prototype.forEach.call(items, function (n) {
                        n.classList.toggle('pl-hide', n.textContent.toLowerCase().indexOf(q) < 0);
                    });
                    /* 命中的自动展开，整条都没有的组直接藏掉 */
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-folder'), function (f) {
                        var hit = f.querySelectorAll('.playlist-item:not(.pl-hide)').length;
                        f.classList.toggle('pl-hide', !hit);
                        var t = f.querySelector('.playlist-folder-title');
                        if (t) t.classList.add('open');
                        var ul = f.querySelector('.playlist-tracks');
                        if (ul) ul.classList.add('open');
                    });
                    Array.prototype.forEach.call(playlistList.querySelectorAll('.playlist-group'), function (g) {
                        var hit = g.querySelectorAll('.playlist-item:not(.pl-hide)').length;
                        g.classList.toggle('pl-hide', !hit);
                        if (!hit) return;
                        var t = g.querySelector('.playlist-group-title'), b = g.querySelector('.playlist-group-body');
                        if (t) t.classList.add('open');
                        if (b) b.classList.add('open');
                    });
                }
                box.addEventListener('input', run);
                box.addEventListener('keydown', function (e) {
                    if (e.key === 'Escape') { box.value = ''; run(); box.blur(); }
                });
                /* Esc / 关面板时清掉过滤，免得下次打开一片空白 */
                if (closePlaylistBtn) closePlaylistBtn.addEventListener('click', function () { if (box.value) { box.value = ''; run(); } });
            })();

            /* 恢复上次的随机 / 循环 / 音量 */
            if (prefs.shuffle && shufBtn) { shuffleOn = true; shufBtn.classList.add('on'); }
            if (prefs.repeat > 0 && repBtn) { repeatMode = prefs.repeat | 0; repBtn.classList.add('on'); repBtn.title = (LZH() ? ['循环：关', '循环：全部', '循环：单曲'] : ['Repeat: off', 'Repeat: all', 'Repeat: one'])[repeatMode]; }
            if (typeof prefs.vol === 'number' && volRange) {
                audio.volume = Math.max(0, Math.min(1, prefs.vol)); volRange.value = String(audio.volume);
                const ic = volBtn && volBtn.querySelector('i');
                if (ic) ic.className = 'fas ' + (audio.volume === 0 ? 'fa-volume-xmark' : audio.volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high');
            }
            /* ---- 睡眠定时：最后 20 秒线性淡出，到点暂停并还原音量 ---- */
            (function initSleepTimer() {
                var btn = document.getElementById('sleep-btn'), pop = document.getElementById('sleep-pop');
                var opts = document.getElementById('sleep-opts'), titleEl = document.getElementById('sleep-title');
                if (!btn || !pop || !opts) return;
                var MIN = [15, 30, 45, 60];
                var endAt = 0, tick = 0, baseVol = audio.volume, active = -1;
                /* 刷新页面后定时器不该断：存结束时刻 + 档位 + 原音量，回来接着倒数 */
                var KEY = 'lzx.sleep.until', KEYM = 'lzx.sleep.min', KEYV = 'lzx.sleep.vol';
                function remember() {
                    try {
                        if (endAt) {
                            localStorage.setItem(KEY, String(endAt));
                            localStorage.setItem(KEYM, String(active));
                            localStorage.setItem(KEYV, String(baseVol));
                        } else { [KEY, KEYM, KEYV].forEach(function (k) { localStorage.removeItem(k); }); }
                    } catch (e) {}
                }
                function zh() { return document.documentElement.lang === 'zh-CN'; }
                function label() { titleEl.textContent = zh() ? '睡眠定时' : 'SLEEP'; }
                function paint() {
                    opts.innerHTML = '';
                    MIN.forEach(function (m) {
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.textContent = m + (zh() ? ' 分' : 'm');
                        b.classList.toggle('on', active === m);
                        b.addEventListener('click', function () { set(m); });
                        opts.appendChild(b);
                    });
                    var off = document.createElement('button');
                    off.type = 'button';
                    off.textContent = zh() ? '关' : 'OFF';
                    off.classList.toggle('on', active < 0);
                    off.addEventListener('click', function () { clear(true); });
                    opts.appendChild(off);
                    label();
                    btn.classList.toggle('on', active > 0);
                    btn.setAttribute('aria-expanded', pop.classList.contains('show') ? 'true' : 'false');
                }
                function clear(restore) {
                    clearInterval(tick); tick = 0;
                    endAt = 0; active = -1;
                    if (restore) { audio.volume = baseVol; if (volRange) volRange.value = String(baseVol); }
                    btn.title = zh() ? '睡眠定时' : 'Sleep timer';
                    btn.removeAttribute('data-left');
                    remember();
                    paint();
                    logFunc && logFunc('Sleep timer: off');
                }
                /* 每秒的那一跳抽出来，set() 和刷新恢复共用 */
                function run() {
                    clearInterval(tick);
                    tick = setInterval(function () {
                        var left = endAt - Date.now();
                        if (left <= 0) {
                            /* 走播放按钮而不是 audio.pause()，否则按钮图标和「自动连播」状态会对不上 */
                            try { if (wantPlay) playBtn.click(); else audio.pause(); } catch (e) {}
                            clear(true);
                            return;
                        }
                        if (left < 20000) audio.volume = Math.max(0, baseVol * (left / 20000));
                        var mm = Math.floor(left / 60000), ss = Math.floor(left % 60000 / 1000);
                        btn.setAttribute('data-left', mm ? mm + ':' + String(ss).padStart(2, '0') : ss + 's');
                        btn.title = (zh() ? '睡眠定时：剩余 ' : 'Sleep timer: ') + (mm ? mm + ':' : '') + String(mm ? String(ss).padStart(2, '0') : ss) + (mm ? '' : 's');
                    }, 500);
                }
                function set(min) {
                    clearInterval(tick);
                    active = min; baseVol = audio.volume > 0.05 ? audio.volume : 1;
                    endAt = Date.now() + min * 60000;
                    audio.volume = baseVol;
                    remember();
                    run();
                    paint();
                    logFunc && logFunc('Sleep timer: ' + min + 'min, fading in last 20s');
                }
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    pop.classList.toggle('show');
                    btn.setAttribute('aria-expanded', pop.classList.contains('show') ? 'true' : 'false');
                });
                pop.addEventListener('click', function (e) { e.stopPropagation(); });
                document.addEventListener('click', function () { pop.classList.remove('show'); btn.setAttribute('aria-expanded', 'false'); });
                window.addEventListener('lzx-language-change', function () { paint(); });
                (function restore() {
                    var end = 0, m = 0, v = 0;
                    try {
                        end = parseInt(localStorage.getItem(KEY) || '0', 10);
                        m = parseInt(localStorage.getItem(KEYM) || '0', 10);
                        v = parseFloat(localStorage.getItem(KEYV) || '0');
                    } catch (e) {}
                    if (!end || end <= Date.now()) { if (end) { try { localStorage.removeItem(KEY); } catch (e) {} } paint(); return; }
                    /* 直接把结束时刻写回去，不再加一整档，避免「刷新=续命」 */
                    active = MIN.indexOf(m) >= 0 ? m : -1;
                    baseVol = v > 0.05 ? v : 1;
                    endAt = end;
                    btn.dataset.left = '';
                    run();
                    paint();
                })();
            })();

            /* 键盘快捷键：空格播放/暂停、← → ±5 秒、↑ ↓ 音量、M 静音。
               输入框、终端、可编辑区域里一律让路，别跟打字抢键。 */
            document.addEventListener('keydown', function (e) {
                if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
                var t = e.target;
                if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName) || t.closest && t.closest('[contenteditable="true"], #log-window, .cmdk, .playlist-search'))) return;
                var k = e.key;
                if (k === ' ' || k === 'Spacebar') {
                    if (t && t.closest && t.closest('.audio-player')) return;  /* 按钮自己会处理 */
                    e.preventDefault();
                    playBtn.click();
                } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
                    var kd = trackDur();
                    if (!(kd > 0)) return;
                    e.preventDefault();
                    audio.currentTime = Math.max(0, Math.min(kd, audio.currentTime + (k === 'ArrowRight' ? 5 : -5)));
                    syncTimeUI();
                } else if (k === 'ArrowUp' || k === 'ArrowDown') {
                    e.preventDefault();
                    var nv = Math.max(0, Math.min(1, audio.volume + (k === 'ArrowUp' ? 0.05 : -0.05)));
                    audio.volume = nv;
                    if (volRange) volRange.value = String(nv);
                } else if (k === 'm' || k === 'M') {
                    audio.muted = !audio.muted;
                    logFunc && logFunc('Mute: ' + (audio.muted ? 'on' : 'off'));
                }
            });

            /* 快捷键清单：给全站 ? 面板用，改键位只改这一处 */
            window.LZX_KEYS_PLAYER = [
                ['Space', '播放 / 暂停', 'Play / pause'],
                ['← →', '后退 / 前进 5 秒', 'Seek ∓5s'],
                ['↑ ↓', '音量 ±5%', 'Volume ±5%'],
                ['M', '静音', 'Mute'],
            ];

            /* 系统媒体键 / 锁屏控制 */
            if ('mediaSession' in navigator) {
                const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
                set('play', () => { if (!wantPlay) playBtn.click(); });
                set('pause', () => { if (wantPlay) playBtn.click(); });
                set('previoustrack', goPrev);
                set('nexttrack', () => loadTrack(stepIndex(1), true));
                set('seekto', (d) => { if (d && isFinite(audio.duration) && typeof d.seekTime === 'number') audio.currentTime = d.seekTime; });
            }
            updateMediaSession();

            /* 对外 API：终端/外部可控制播放 */
            const api = this;
            api.next = () => loadTrack(stepIndex(1), true);
            api.prev = goPrev;
            api.toggleShuffle = () => { if (shufBtn) shufBtn.click(); return shuffleOn; };
            api.cycleRepeat = () => { if (repBtn) repBtn.click(); return repeatMode; };
            api.setVolume = (v) => {
                audio.volume = Math.max(0, Math.min(1, typeof v === 'number' ? v : 0));
                if (volRange) volRange.value = String(audio.volume);
            };
            api.playIndex = (i) => loadTrack(i, true);
            api.getAudio = () => audio;
            api.state = () => ({
                index: currentTrackIndex,
                title: (allTracks[currentTrackIndex] || {}).title,
                paused: audio.paused,
                shuffle: shuffleOn,
                repeat: repeatMode
            });
            api.tracks = () => allTracks.map((t) => t.title);

            /* 进度 / 时间 / 歌词统一由一个入口刷新。
               手机端 duration 可能晚到或是 Infinity，timeupdate 也可能被节流；
               所以既监听一串媒体事件，又在播放时用 250ms 的轻量定时器兜底。 */
            let uiTicker = 0;
            function syncTimeUI() {
                const d = trackDur();
                const cur = Math.max(0, audio.currentTime || 0);
                if (!(progressBg && progressBg.classList.contains('dragging'))) {
                    const pct = d > 0 ? Math.min(100, Math.max(0, (cur / d) * 100)) : 0;
                    if (progressFill) progressFill.style.width = pct + '%';
                    if (railFill) railFill.style.width = pct + '%';
                    if (progressHandle) progressHandle.style.left = pct + '%';
                }
                const tr = allTracks[currentTrackIndex] || {};
                if (currentTimeEl) currentTimeEl.textContent = formatTime(cur);
                if (totalTimeEl) totalTimeEl.textContent = d > 0 ? formatTime(d) : (tr.duration || '--:--');
                if (progressCont) {
                    progressCont.setAttribute('aria-valuemax', String(Math.round(d || 0)));
                    progressCont.setAttribute('aria-valuenow', String(Math.round(cur)));
                    progressCont.setAttribute('aria-valuetext', formatTime(cur) + ' / ' + (d > 0 ? formatTime(d) : '--:--'));
                }
                if (plTab === 'lyrics' && playlistPanel && playlistPanel.classList.contains('show')) syncLyrics(cur);
                if (lyrMode && !(playlistPanel && playlistPanel.classList.contains('show'))) syncCenterLyrics(cur);
            }
            function startUiTicker() {
                if (uiTicker) return;
                uiTicker = setInterval(function () {
                    syncTimeUI();
                    if (audio.paused) { clearInterval(uiTicker); uiTicker = 0; }
                }, 250);
            }
            ['loadedmetadata', 'durationchange', 'loadeddata', 'canplay', 'progress', 'seeked', 'pause', 'ended', 'volumechange']
                .forEach(function (ev) { audio.addEventListener(ev, syncTimeUI); });
            ['play', 'playing'].forEach(function (ev) {
                audio.addEventListener(ev, function () { startUiTicker(); syncTimeUI(); });
            });
            audio.addEventListener('timeupdate', syncTimeUI);

            let isDragging = false;

            /* 进度条：Pointer Events（鼠标 / 触屏 / 笔统一，拖出条外也不丢），键盘 ← → ±5 秒、Home / End */
            const progressCont = document.getElementById('progress-container');
            if (progressCont) {
                progressCont.setAttribute('role', 'slider');
                progressCont.setAttribute('tabindex', '0');
                progressCont.setAttribute('aria-label', 'Seek');
                progressCont.setAttribute('aria-valuemin', '0');
                progressCont.setAttribute('aria-valuenow', '0');
                progressCont.style.touchAction = 'none';
                const pctOf = (e) => { const r = progressBg.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
                const paint = (pct) => {
                    if (progressFill) progressFill.style.width = (pct * 100) + '%';
                    if (railFill) railFill.style.width = (pct * 100) + '%';
                    if (progressHandle) progressHandle.style.left = (pct * 100) + '%';
                    const dd = trackDur();
                    if (currentTimeEl && dd > 0) currentTimeEl.textContent = formatTime(pct * dd);
                };
                progressCont.addEventListener('pointerdown', (e) => {
                    if (e.button !== undefined && e.button !== 0) return;
                    isDragging = true; progressBg.classList.add('dragging');
                    try { progressCont.setPointerCapture(e.pointerId); } catch (err) {}
                    paint(pctOf(e));
                });
                progressCont.addEventListener('pointermove', (e) => { if (isDragging) paint(pctOf(e)); });
                const end = (e) => {
                    if (!isDragging) return;
                    isDragging = false; progressBg.classList.remove('dragging');
                    if (e.type === 'pointercancel') return;
                    const dd = trackDur();
                    if (dd > 0) { try { audio.currentTime = pctOf(e) * dd; } catch (err) {} }
                    syncTimeUI();
                };
                progressCont.addEventListener('pointerup', end);
                progressCont.addEventListener('pointercancel', end);
                progressCont.addEventListener('keydown', (e) => {
                    const dd = trackDur();
                    if (!(dd > 0)) return;
                    const k = e.key; let t = null;
                    if (k === 'ArrowRight' || k === 'ArrowUp') t = audio.currentTime + 5;
                    else if (k === 'ArrowLeft' || k === 'ArrowDown') t = audio.currentTime - 5;
                    else if (k === 'Home') t = 0; else if (k === 'End') t = dd - 0.5;
                    if (t === null) return;
                    e.preventDefault(); audio.currentTime = Math.max(0, Math.min(dd, t));
                    syncTimeUI();
                });
            }

            // 面板控制
            function togglePlaylist() {
                if (!playlistPanel) return;
                var willShow = !playlistPanel.classList.contains('show');
                playlistPanel.classList.toggle('show');
                if (willShow) {
                    updateCounts(); updateFavBtn();
                    if (plTab !== 'all') paintTabs();
                    else {
                        var box = document.getElementById('pl-search');
                        if (shelfLang !== LZH() && !(box && box.value.trim())) {
                            shelfLang = LZH(); playlistHTML = shelfHtml() + baseTracksHTML; playlistList.innerHTML = playlistHTML;
                        }
                        renderTop5(); paintActive();
                        if (playlistList && !(box && box.value.trim())) playlistList.scrollTop = 0;
                    }
                }
                syncCenterLyrics(audio.currentTime || 0);
            }
            if (playlistBtn) playlistBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePlaylist(); });
            if (trackNameLabel) trackNameLabel.addEventListener('click', togglePlaylist);
            if (closePlaylistBtn) closePlaylistBtn.addEventListener('click', () => { if (playlistPanel) playlistPanel.classList.remove('show'); syncCenterLyrics(audio.currentTime || 0); });

            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (playlistPanel && playlistPanel.classList.contains('show')) { playlistPanel.classList.remove('show'); syncCenterLyrics(audio.currentTime || 0); }
                if (volPop) volPop.classList.remove('show');
            });
            document.addEventListener('click', (e) => {
                const wrapper = document.getElementById('audio-wrapper');
                if (playlistPanel && playlistPanel.classList.contains('show') && wrapper && !wrapper.contains(e.target)) {
                    playlistPanel.classList.remove('show');
                    syncCenterLyrics(audio.currentTime || 0);
                }
            });
        }
    };
})();