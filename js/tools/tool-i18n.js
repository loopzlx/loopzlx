/* 工具页双语层
   - 每页一个「中文原文 → 英文」字典，按文件名自动选表
   - 遍历文本节点 / placeholder / title / aria-label 做替换，切回中文靠原始快照还原
   - 页面 JS 里的动态文案用 TP('中文','English') 或 TP.set(el, '中文', 'English')
   - 语言跟站点一致（localStorage.lzx.lang），默认英文；切换时同步给父页面
*/
(function () {
    'use strict';

    var KEY = 'lzx.lang';
    var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');

    var DESK = {
        '桌面小工具 · LOOPZLX': 'Desk Tools · LOOPZLX',
        '打字测速、节拍器、帧率监视、CSS 渐变生成。都是本地算，不上传任何东西。': 'Typing speed, metronome, frame monitor, CSS gradients — all computed locally, nothing uploaded.',
        '打字测速、节拍器、帧率监视，都在本地算。CSS 渐变挪到了「字体与渐变」工具里。': 'Typing speed, metronome, frame monitor — all local. CSS gradients moved to the Type & CSS tool.',
        '打字测速': 'Typing',
        '节拍器': 'Metronome',
        '性能监视': 'Performance',
        'CSS 渐变': 'Gradients',
        '自定义': 'Custom',
        '英文': 'English',
        '换一篇': 'New text',
        '准备': 'Ready',
        '点这里开始打字，第一次按键开始计时': 'Start typing here — the clock starts on your first keystroke',
        '速度': 'Speed',
        '正确率': 'Accuracy',
        '进度': 'Progress',
        '历史最佳': 'Best',
        '中文按字/分统计，英文按 WPM（每 5 个字符算一个词）。打完自动结算。': 'Chinese counts characters per minute, English counts WPM (5 characters = 1 word). It settles as soon as you finish.',
        '开始': 'Start',
        '点拍测速': 'Tap tempo',
        '拍号': 'Signature',
        '重音': 'Accent',
        '音色': 'Tone',
        '首拍重音': 'Downbeat only',
        '每拍重音': 'Every beat',
        '无重音': 'None',
        '短促': 'Click',
        '木鱼': 'Wood',
        '电子': 'Beep',
        '用 WebAudio 前瞻调度，切后台也不会漂。点拍测速：连点几下取平均。': 'Scheduled ahead with WebAudio, so it stays steady in a background tab. Tap tempo averages your last few taps.',
        '开始测量': 'Start',
        '清空': 'Clear',
        '测量时保持页面可见，可以像平时一样滚动': 'Keep this page visible while measuring — scroll as usual',
        '空闲': 'Idle',
        '平均帧率': 'Avg FPS',
        '帧间隔中位数': 'Median frame',
        '95 百分位': '95th percentile',
        '超过 50ms': 'Frames > 50ms',
        '还没采样。': 'No samples yet.',
        '这块页面在干嘛': 'What this page does',
        '用 requestAnimationFrame 采样帧间隔，实时画最近 240 帧的间隔曲线。中位数反映常态流畅度，95 百分位和长帧次数反映卡顿。': 'Samples frame deltas with requestAnimationFrame and plots the last 240 frames live. The median shows typical smoothness; the 95th percentile and long-frame count show stutter.',
        '类型': 'Type',
        '线性': 'Linear',
        '径向': 'Radial',
        '锥形': 'Conic',
        '角度': 'Angle',
        '色标数': 'Stops',
        '复制 CSS': 'Copy CSS',
        '随机配色': 'Randomize'
    };

    var SPEED = {
        "自定义地址需要允许跨域（CORS），否则浏览器会拦掉，这是浏览器安全策略，不是页面问题。": "A custom endpoint must send CORS headers, otherwise the browser blocks the request — that is browser security policy, not a bug here.",
        '网络测速 · LOOPZLX': 'Speed Test · LOOPZLX',
        '网络测速': 'Speed test',
        '按开发工具网络面板的方式跑：先量延迟与抖动，再分多线程拉下载、推上传，每个请求的耗时和速率都列在下面。': 'Runs the way a devtools network panel does: latency and jitter first, then parallel download and upload, with every request timed and listed below.',
        '节点信息读取中…': 'Reading node info…',
        '开始测速': 'Start test',
        '停止': 'Stop',
        '快速（5 秒）': 'Quick (5s)',
        '标准（8 秒）': 'Standard (8s)',
        '长测（20 秒）': 'Long (20s)',
        '约 20 秒，消耗 20–40 MB 流量': 'About 20s, 20–40 MB of data',
        '空闲': 'Idle',
        '下载': 'Download',
        '上传': 'Upload',
        '延迟': 'Latency',
        '抖动': 'Jitter',
        '丢包': 'Loss',
        '实时吞吐': 'Live throughput',
        '峰值 --': 'Peak --',
        '纵轴 Mbps，横轴秒。下载段为蓝，上传段为绿。': 'Y axis is Mbps, X axis is seconds. Download draws blue, upload draws green.',
        '请求明细': 'Requests',
        '0 个请求': '0 requests',
        '请求': 'Request',
        '状态': 'Status',
        '大小': 'Size',
        '耗时': 'Time',
        '速率': 'Rate',
        '耗时分布': 'Timing',
        '历史记录': 'History',
        '导出 JSON': 'Export JSON',
        '清空': 'Clear',
        '时间': 'Time',
        '节点': 'Node',
        '自定义下载地址（可选）': 'Custom download URL (optional)',
        '留空则使用默认测速端点；填一个大文件直链可测你自己的服务器': 'Leave empty for the default endpoint, or paste a direct link to a large file to test your own server',
        '默认端点由 Cloudflare 提供（speed.cloudflare.com），只测你到最近边缘节点的速率，不代表任何单一网站的速度。 自定义地址需要允许跨域（CORS），否则浏览器会拦掉，这是浏览器安全策略，不是页面问题。': 'The default endpoint is Cloudflare (speed.cloudflare.com): it measures your rate to the nearest edge node, not to any particular website. Custom URLs must allow CORS, otherwise the browser blocks them — that is a security policy, not a page bug.',
        '还没有记录': 'No records yet'
    };

    var SONGID = {
        '识歌 · LOOPZLX': 'Song ID · LOOPZLX',
        '识歌': 'Song ID',
        '录一段或扔个文件进来，交给云端指纹库去认。默认走 AudD，密钥只留在这台机器上。': 'Record a clip or drop a file and let a cloud fingerprint database name it. AudD by default; your key stays on this machine.',
        '① 平台': '① Provider',
        'AudD（默认）': 'AudD (default)',
        '未配置': 'Not configured',
        '已配置': 'Configured',
        '保存': 'Save',
        '现在填的是官方': "This is AudD's official",
        'token，每天只有 10 次，够试。长久用去': 'token — 10 calls a day, enough to try. For regular use, register free at',
        '免费注册，送 300 次（不要卡），之后 $5 / 1000 次。': 'and get 300 calls (no card), then $5 per 1000.',
        'ACRCloud 试用只有 14 天，但它是唯一对「哼唱」还比较宽容的。想用哼唱识别就留着这套配置。': 'ACRCloud trials last 14 days, but it is the only one that is tolerant of humming. Keep this config if you want humming recognition.',
        '② 录一段': '② Record a clip',
        '录音时长': 'Clip length',
        '6 秒': '6 seconds',
        '10 秒': '10 seconds',
        '15 秒': '15 seconds',
        '开始录音': 'Start recording',
        '试听': 'Preview',
        '识别这段': 'Identify',
        '待命': 'Standby',
        '最好直接录「正在播放的原曲」——音箱外放、手机放歌都行。人自己哼的调子，AudD 基本认不出（它就是干录音匹配的）。': 'Best results come from recording the actual track playing — a speaker or another phone is fine. AudD barely recognises humming; it matches recordings.',
        '③ 或者扔个文件': '③ Or drop a file',
        '选择音频 / 视频文件': 'Choose audio / video file',
        '支持 mp3 / wav / m4a / mp4，只分析前 12 秒': 'mp3 / wav / m4a / mp4 supported, only the first 12 seconds are analysed',
        '④ 结果': '④ Result',
        '还没识别过。': 'Nothing identified yet.',
        '原始返回': 'Raw response',
        '录好了': 'Recorded',
        '麦克风不可用': 'Microphone unavailable',
        '录音中…': 'Recording…',
        '转成 16kHz 单声道…': 'Converting to 16kHz mono…',
        '解析中…': 'Parsing…',
        '上传': 'Uploading',
        '等云端比对…': 'waiting for the cloud match…',
        '出错了': 'Something went wrong',
        '没识别成功': 'Identification failed',
        '没认出这首歌': 'No match found',
        '还没配 ACRCloud': 'ACRCloud is not configured yet',
        '补上 host / access key / access secret 再点保存。': 'Fill in host / access key / access secret, then hit save.',
        '认出来了但没曲目信息': 'Matched, but no track metadata',
        '返回里没有 music 字段': 'The response has no music field',
        '无封面': 'No cover',
        '未知曲名': 'Unknown title',
        '未知艺人': 'Unknown artist',
        '网易云': 'NetEase',
        'QQ 音乐': 'QQ Music',
        '拿不到麦克风': 'Cannot access the microphone'
    };

    var ASCII = {
        "ASCII 工具箱 · LOOPZLX": "ASCII Toolkit · LOOPZLX",
        "ASCII 工具箱": "ASCII toolkit",
        "图片转字符画 · GIF 动图 · 编码查询 · 文字字符画": "Image to ASCII · animated GIF · code lookup · text banners",
        "🖼 图片 → 字符画": "🖼 Image → ASCII",
        "🎞 GIF 动画": "🎞 GIF",
        "🔢 编码查询": "🔢 Code lookup",
        "🔤 文字 → 字符画": "🔤 Text → ASCII",
        "📦 图片批次": "📦 Batch",
        "点击 / 拖拽 / Ctrl+V 粘贴图片": "Click, drop, or paste an image with Ctrl+V",
        "支持 PNG、JPG、WebP…": "PNG, JPG, WebP…",
        "宽度（字符列数）": "Width (characters)",
        "字符集": "Character set",
        "经典　@#*+=-:.": "Classic　@#*+=-:.",
        "详细（70 级）": "Detailed (70 levels)",
        "方块　█▓▒░": "Blocks　█▓▒░",
        "灰度　@%#*+=-:.": "Grayscale　@%#*+=-:.",
        "二进制　01": "Binary　01",
        "二值　#": "Threshold　#",
        "圆点　●◉○◌·": "Dots　●◉○◌·",
        "极简　@.": "Minimal　@.",
        "亮度": "Brightness",
        "对比度": "Contrast",
        "反色（明暗互换）": "Invert (swap light and dark)",
        "彩色输出": "Color output",
        "示例图片": "Sample image",
        "复制文本": "Copy text",
        "下载 .txt": "Download .txt",
        "导出 PNG": "Export PNG",
        "← 先选择一张图片，或点击「示例图片」": "← Pick an image first, or click “Sample image”",
        "点击 / 拖拽 GIF 文件": "Click or drop a GIF",
        "支持 .gif 动图": "Animated .gif",
        "反色": "Invert",
        "彩色输出（较耗性能）": "Color output (heavier)",
        "播放速度": "Playback speed",
        "▶ 播放": "▶ Play",
        "⏸ 暂停": "⏸ Pause",
        "⏮ 重置": "⏮ Reset",
        "← 先选择一个 GIF 动图": "← Pick a GIF first",
        "帧 0 / 0": "Frame 0 / 0",
        "导出当前帧 PNG": "Export current frame as PNG",
        "导出全部帧文本": "Export every frame as text",
        "字符 → 编码": "Character → code",
        "编码 → 字符": "Code → character",
        "可打印 ASCII 表（32–126）": "Printable ASCII table (32–126)",
        "点击复制": "Click to copy",
        "控制字符（0–31 · 127）": "Control characters (0–31 · 127)",
        "点击复制转义形式": "Click to copy the escape form",
        "输入文字": "Text",
        "字体": "Font",
        "粗黑 Arial Black": "Heavy Arial Black",
        "衬线 Georgia": "Serif Georgia",
        "等宽 Courier New": "Mono Courier New",
        "中文黑体": "CJK Gothic",
        "加粗": "Bold",
        "建议使用较粗的字体 / 短单词，效果更好。": "Bolder fonts and short words render best.",
        "点击 / 拖拽 / Ctrl+V 添加图片（可多张）": "Click, drop, or paste images (multiple allowed)",
        "支持 JPG、PNG、WebP、AVIF": "JPG, PNG, WebP, AVIF",
        "输出格式": "Output format",
        "WebP（体积最小）": "WebP (smallest)",
        "JPG（兼容最好）": "JPG (most compatible)",
        "PNG（无损）": "PNG (lossless)",
        "质量": "Quality",
        "最大边长（0 = 保持原尺寸）": "Max edge (0 = original)",
        "开始处理": "Process",
        "清空": "Clear",
        "重新编码会丢弃相机元数据；JPG 还能选「只清元数据」不重编码。": "Re-encoding drops camera metadata; for JPG you can also strip metadata without re-encoding.",
        "九宫格切图": "Grid split",
        "3 列 × 3 行（九宫格）": "3 × 3",
        "2 列 × 3 行": "2 × 3",
        "3 列 × 2 行": "3 × 2",
        "2 列 × 2 行": "2 × 2",
        "切图并打包 ZIP": "Split and zip",
        "按原图均分，输出 PNG，文件名带行列号。": "Splits evenly, outputs PNG with row and column in the name.",
        "还没有图片。拖进来或按 Ctrl+V 粘贴。": "No images yet. Drop them here or press Ctrl+V.",
        "输入任意字符，例如：A 或者 你好": "Any character, e.g. A or 你",
        "支持 65、0x41、0b1000001、0o101": "Accepts 65, 0x41, 0b1000001, 0o101",
        "输入英文效果最佳": "English text renders best",
        "输入字符后显示十进制 / 十六进制 / 八进制 / 二进制 / UTF-8 字节。": "Type a character to see decimal / hex / octal / binary and UTF-8 bytes.",
        "处理中…": "Working…",
        "解析中…": "Parsing…",
        "解析失败": "Parse failed",
        "无效的编码值": "Invalid code value",
    };

    var UNI = {
        "点左边的字查看详情": "Pick a character on the left to see its details",
        "字符 / 名称 / 码位，例如 笑、arrow、U+1F600、128512、&#x2192;": "Character, name or code point — e.g. 笑, arrow, U+1F600, 128512, &#x2192;",
        "字符查询 · LOOPZLX": "Character Lookup · LOOPZLX",
        "字符查询": "Character lookup",
        "搜 Unicode 字符、查码位与字节、批量做文字样式转换、检查看不见的字符。全部本地运行。": "Search Unicode characters, inspect code points and bytes, batch-convert text styles, and hunt for invisible characters. All local.",
        "查询": "Lookup",
        "转换": "Convert",
        "检查": "Inspect",
        "搜索": "Search",
        "常用符号": "Common",
        "箭头": "Arrows",
        "数学": "Math",
        "几何": "Shapes",
        "制表": "Box drawing",
        "带圈": "Enclosed",
        "装饰": "Dingbats",
        "表情": "Emoji",
        "货币": "Currency",
        "标点": "Punctuation",
        "数学字母": "Math letters",
        "盲文": "Braille",
        "Sm 数学符号": "Sm Math symbol",
        "字符详情": "Character details",
        "名称": "Name",
        "复制": "Copy",
        "码位": "Code point",
        "十进制": "Decimal",
        "类别": "Category",
        "区块": "Block",
        "宽度": "Width",
        "窄": "Narrow",
        "无变化": "Unchanged",
        "不可见": "Invisible",
        "否": "No",
        "☆ 收藏": "☆ Favorite",
        "★ 取消收藏": "★ Unfavorite",
        "复制字符": "Copy character",
        "复制码位": "Copy code point",
        "收藏与最近": "Favorites & recent",
        "收藏": "Favorites",
        "还没有收藏": "No favorites yet",
        "最近查看": "Recently viewed",
        "点详情里的「收藏」把常用字符存下来，会记住在本机。": "Star a character in its details to keep it here; it stays on this device.",
        "输入文字": "Input text",
        "清空": "Clear",
        "点右上角「复制」取结果": "Use Copy at the top right to grab the result",
        "大写": "UPPER CASE",
        "小写": "lower case",
        "首字母大写": "Title Case",
        "反转大小写": "tOGGLE cASE",
        "全角化": "Full-width",
        "半角化": "Half-width",
        "上标": "Superscript",
        "下标": "Subscript",
        "小型大写": "Small caps",
        "粗体": "Bold",
        "斜体": "Italic",
        "花体": "Script",
        "哥特体": "Fraktur",
        "双线体": "Double-struck",
        "等宽体": "Monospace",
        "圈字": "Circled",
        "方框字": "Squared",
        "倒置翻转": "Upside down",
        "反序": "Reversed",
        "去零宽": "Strip zero-width",
        "粘贴要检查的文本": "Paste text to inspect",
        "清理不可见字符": "Remove invisible characters",
        "字符数": "Characters",
        "不重复": "Unique",
        "首尾空白": "Leading/trailing space",
        "双向控制符": "Bidi controls",
        "控制字符": "Control chars",
        "不可见字符": "Invisible chars",
        "字符": "Char",
        "备注": "Note",
        "字符 / 名称 / 码位，例如 笑、arrow、U+1F600、128512、→": "Character / name / code point, e.g. 笑, arrow, U+1F600, 128512, →",
        "随便打点字，下面二十种样式实时跟随": "Type anything and the twenty styles below follow live",
        "从网页复制的文本可以粘在这里，看看有没有零宽字符、双向控制符、不间断空格……": "Paste text copied from the web to look for zero-width characters, bidi controls, non-breaking spaces…",
    };

    var MEDIA = {
        "音视频处理 · LOOPZLX": "Media Toolkit · LOOPZLX",
        "音视频处理": "Audio & video",
        "音频裁剪变速、导出 WAV/MP3；视频压缩、裁剪、转码。文件不出本机，全程本地计算。": "Trim and retime audio, export WAV/MP3; compress, crop and transcode video. Files never leave this machine.",
        "音频": "Audio",
        "视频": "Video",
        "批量": "Batch",
        "拖入音频文件（mp3 / wav / m4a / ogg / flac），也可以从视频里抽音轨": "Drop an audio file (mp3 / wav / m4a / ogg / flac), or pull the track out of a video",
        "在波形上拖动可以选一段，只有选区内会被导出。": "Drag on the waveform to select a range; only the selection is exported.",
        "开始（秒）": "Start (s)",
        "结束（秒）": "End (s)",
        "增益（dB）": "Gain (dB)",
        "淡入（秒）": "Fade in (s)",
        "淡出（秒）": "Fade out (s)",
        "变速": "Speed",
        "声道": "Channels",
        "保持": "Keep",
        "单声道": "Mono",
        "立体声": "Stereo",
        "采样率": "Sample rate",
        "原始": "Original",
        "格式": "Format",
        "WAV（无损）": "WAV (lossless)",
        "MP3（有损）": "MP3 (lossy)",
        "压缩预设": "Preset",
        "自定义": "Custom",
        "高音质 320k": "High 320k",
        "标准 192k": "Standard 192k",
        "省空间 96k 单声道": "Compact 96k mono",
        "极限 64k / 22kHz 单声道": "Extreme 64k / 22kHz mono",
        "MP3 码率": "MP3 bitrate",
        "试听": "Preview",
        "导出": "Export",
        "峰值归一化（−1 dB）": "Peak normalize (−1 dB)",
        "自动裁掉首尾静音": "Auto-trim silence",
        "反向播放": "Reverse",
        "去人声（中置消除）": "Remove vocals (center cancel)",
        "静音阈值": "Silence threshold",
        "拖入视频文件（mp4 / webm / mov / mkv）": "Drop a video (mp4 / webm / mov / mkv)",
        "高度": "Height",
        "帧率": "Frame rate",
        "码率（kbps）": "Bitrate (kbps)",
        "处理速度": "Speed",
        "1×（实时）": "1× (realtime)",
        "音轨": "Audio track",
        "保留": "Keep",
        "静音": "Mute",
        "画面裁切": "Crop",
        "不裁": "No crop",
        "输出格式": "Output format",
        "开始压缩": "Start compressing",
        "截当前帧 PNG": "Grab frame as PNG",
        "导出 GIF": "Export GIF",
        "取消": "Cancel",
        "GIF：宽": "GIF: width",
        "· 帧率": "· fps",
        "· 最长 8 秒": "· max 8s",
        "就绪": "Ready",
        "说明": "Notes",
        "压缩用的是浏览器自带编码器：把画面重绘到画布再录制成目标码率，属于有损重编码，画质取决于码率，不是无损剪裁。": "Compression uses the browser's own encoder: frames are redrawn to a canvas and re-recorded at the target bitrate. It is a lossy re-encode — quality follows the bitrate, it is not a lossless trim.",
        "处理时间约等于片段时长 ÷ 处理速度，录屏式实时编码，慢是正常的。": "Processing time is roughly clip length ÷ speed; this is screen-recording style realtime encoding, so slow is normal.",
        "输出格式取决于浏览器支持，Chrome / Edge 新版同时支持 MP4 与 WebM；Safari 可能只能出 MP4。": "The container depends on the browser: recent Chrome / Edge do both MP4 and WebM, Safari may only produce MP4.",
        "音轨来自原视频，处理速度大于 1× 时声音会加速（保持音调），需要原速音频就把速度设成 1×。": "The audio track comes from the source video; above 1× it speeds up (pitch preserved). Set 1× if you need original-speed audio.",
        "把多个音频文件一起拖进来（也可以点开多选），用同一套参数批量处理": "Drop several audio files (or multi-select) and batch them with one set of settings",
        "还没有文件": "No files yet",
        "峰值归一化": "Peak normalize",
        "裁掉首尾静音": "Trim silence",
        "去人声": "Remove vocals",
        "清空": "Clear",
        "打包导出 ZIP": "Export ZIP",
        "按顺序合并成一条": "Merge in order",
        "批量不裁剪时间段，只统一套用上面的增益、静音裁剪、变速、声道和采样率。合并时按列表顺序接起来，采样率取最高的那个。": "Batch mode does not trim time ranges; it applies the gain, silence trim, speed, channel and sample-rate settings above. Merging concatenates in list order and keeps the highest sample rate.",
        "完成": "Done",
        "已取消": "Cancelled",
        "录制中…": "Recording…",
        "编码 GIF…": "Encoding GIF…",
        "采集帧…": "Capturing frames…",
        "这个文件解不出音轨": "Cannot extract an audio track from this file",
        "浏览器不支持该编码，试试 mp3 / wav / m4a": "the browser does not decode this codec, try mp3 / wav / m4a",
    };

    var LAN = {
        "无需上传服务器，浏览器设备之间直接发送文件。": "No server upload — files go straight between browsers.",
        "尚未连接 · 等待配对": "Not connected · waiting to pair",
        "连接设备": "Connect devices",
        "一台设备创建 Offer，另一台粘贴后生成 Answer。再把 Answer 回传即可连接。": "One device creates an offer, the other pastes it and generates an answer; send the answer back to connect.",
        "创建连接码（发送端）": "Create code (sender)",
        "接收连接码并回应": "Receive code and reply",
        "应用对方回应": "Apply the reply",
        "复制文本": "Copy text",
        "清空": "Clear",
        "生成连接码后显示二维码": "Shows a QR code once a code is generated",
        "连接码二维码": "Connection code QR",
        "对方可用手机相机扫描后读取连接码。": "The other side can scan it with a phone camera.",
        "保存二维码 SVG": "Save QR as SVG",
        "通过聊天、二维码工具或其他方式交换连接码。连接码仅用于建立连接，不包含文件。": "Exchange the code over chat, a QR tool, or anything else. The code only establishes the connection; it carries no files.",
        "发送文件": "Send files",
        "连接建立后选择文件或拖放到下方。支持多个文件，接收端会逐个保存。": "Once connected, pick files or drop them below. Multiple files are saved one by one on the receiver.",
        "拖放文件到这里": "Drop files here",
        "或者点击选择文件": "or click to choose",
        "选择文件": "Choose files",
        "发送所选文件": "Send selected",
        "接收文件": "Receive files",
        "收到文件后会显示下载链接。文件只保存在你的设备，关闭页面后接收记录会清除。": "Received files appear as download links. They stay on your device only; the list clears when the page closes.",
        "清除接收记录": "Clear received list",
        "隐私与限制": "Privacy & limits",
        "文件通过 WebRTC DataChannel 传输，不上传 LOOPZLX 服务器。静态网站需在 HTTPS 或 localhost 环境运行。配对采用手动交换连接码；网络环境可能限制直连，且双方浏览器需保持页面打开。": "Files travel over a WebRTC data channel and never touch a LOOPZLX server. The site must run on HTTPS or localhost. Pairing is manual; some networks block direct connections, and both browsers must keep the page open.",
        "大文件会占用接收端内存（当前接收端按文件缓冲后下载），建议一次传输不要过大。请只接受可信设备的文件。": "Large files occupy receiver memory (each file is buffered before download), so keep transfers modest. Only accept files from devices you trust.",
    };

    var VPN = {
        "提示：订阅地址请先在浏览器或其他客户端获取文本后粘贴；直接抓取订阅会受到 CORS 限制。": "Tip: fetch the subscription text in a browser or another client first, then paste it here — direct fetches hit CORS limits.",
        "真实测速需要本机 Mihomo 已运行、开启 REST API（默认 9090）并允许此页面跨域访问。浏览器无法直接测试 VPN 节点，若 API/CORS 不通会标为“无法测试”，不会冒充可用。": "Real speed tests need a local Mihomo with the REST API enabled (default 9090) and CORS open to this page. A browser cannot test VPN nodes directly; if the API or CORS is unreachable the node is marked “cannot test” rather than faked as working.",
        "导出 CSV": "Export CSV",
        "格式": "Format",
        "测速": "Speed test",
        "YAML 预览与校验": "YAML preview & validation",
        "手机浏览器可能阻止自动下载。可复制下方 YAML，粘贴到文本编辑器并保存为 .yaml 文件。": "Mobile browsers may block the download. Copy the YAML below into a text editor and save it as a .yaml file.",
        "再次下载": "Download again",
        "粘贴节点链接 / 订阅文本，一行一个 支持 ss://、vmess://、vless://、trojan://、hysteria2://、hy2://、tuic://": "Paste node links or subscription text, one per line. Supports ss://, vmess://, vless://, trojan://, hysteria2://, hy2://, tuic://",
    };

    var TYPE = {
        '字体展示 + CSS 渐变 · LOOPZLX': 'Type & CSS · LOOPZLX',
        '字体展示 + CSS 渐变': 'Type specimens + CSS gradients',
        '字体展示': 'Type',
        'CSS 渐变': 'Gradients',
        '预览文本': 'Preview text',
        '字号': 'Size',
        '字符集': 'Glyph set',
        '字号阶梯': 'Type scale',
        '引入方式': 'How to load it',
        '复制 CSS': 'Copy CSS',
        '随机配色': 'Randomize',
        '类型': 'Type',
        '线性': 'Linear',
        '径向': 'Radial',
        '锥形': 'Conic',
        '角度': 'Angle',
        '色标数': 'Stops',
        '加载本地字体': 'Load a local font',
        '.woff2 / .woff / .ttf / .otf · 只在浏览器内存里预览，不上传': '.woff2 / .woff / .ttf / .otf · previewed in memory, never uploaded'
    };

    var CONVERT = {
        "格式转换 · LOOPZLX": "Convert · LOOPZLX",
        "格式转换": "Convert",
        "图片转 ICO、图片转 SVG、视频转 GIF。全部在浏览器里算，文件不会离开这台机器。": "Images to ICO, images to SVG, video to GIF — all computed in the browser, nothing leaves this machine.",
        "图片 → ICO": "Image → ICO",
        "图片 → SVG": "Image → SVG",
        "视频 → GIF": "Video → GIF",
        "拖入一张图片，或点击选择（png / jpg / webp / avif / gif 首帧）": "Drop an image, or click to pick one (png / jpg / webp / avif / first frame of gif)",
        "输出尺寸": "Output sizes",
        "圆角（%）": "Rounding (%)",
        "留白（%）": "Padding (%)",
        "画布": "Fit",
        "保持比例 · 透明补边": "Contain · transparent frame",
        "铺满裁切": "Cover · crop",
        "拉伸": "Stretch",
        "底色": "Background",
        "透明": "Transparent",
        "白": "White",
        "黑": "Black",
        "生成 ICO": "Build ICO",
        "图标直接写在 ICO 容器里，一张图能带多档尺寸，Windows 资源管理器和网站 favicon 都认。": "All sizes live inside one ICO container, which Windows Explorer and site favicons both read.",
        "网站 favicon 至少带 16 / 32 / 48；要当桌面快捷方式图标，再加 256。": "A favicon needs at least 16 / 32 / 48; add 256 if it should work as a desktop shortcut icon.",
        "拖入图片（png / jpg / webp / gif）或现成的 .svg": "Drop an image (png / jpg / webp / gif) or an existing .svg",
        "转换方式": "Method",
        "矢量色块": "Vector blocks",
        "原图嵌入": "Embed bitmap",
        "SVG 直通": "SVG pass-through",
        "色块：把图压成有限种颜色，用矩形拼出来，是真正可缩放的矢量图形。": "Blocks: reduce the image to a few colours and rebuild it from rectangles — genuinely scalable vector output.",
        "色数": "Colours",
        "2 色": "2 colours",
        "4 色": "4 colours",
        "6 色": "6 colours",
        "8 色": "8 colours",
        "12 色": "12 colours",
        "16 色": "16 colours",
        "块大小（px）": "Block size (px)",
        "描边合并": "Merge runs",
        "开（体积更小）": "On (smaller)",
        "关（逐块输出）": "Off (one rect per block)",
        "保留透明": "Keep transparency",
        "最大边长（px，0 = 原始）": "Max side (px, 0 = original)",
        "位图格式": "Bitmap format",
        "PNG（无损，可透明）": "PNG (lossless, keeps alpha)",
        "JPEG（更小，无透明）": "JPEG (smaller, no alpha)",
        "WebP（更小）": "WebP (smaller)",
        "生成 SVG": "Build SVG",
        "未处理": "Idle",
        "浏览器里没有描摹引擎：位图转矢量只能按颜色分块，适合图标、logo、扁平插画；照片转出来会很大，不如直接嵌入。": "No tracing engine here: bitmap to vector can only work by colour blocks, which suits icons, logos and flat art. Photos turn out huge — embedding is better for those.",
        "要真正的曲线描边（potrace 那种），得用 Inkscape 或命令行工具，网页里做不到还不失真。": "Real curve tracing (potrace style) needs Inkscape or a command-line tool; it cannot be done losslessly in a web page.",
        "拖入视频文件（mp4 / webm / mov / mkv）": "Drop a video file (mp4 / webm / mov / mkv)",
        "开始（秒）": "Start (s)",
        "结束（秒）": "End (s)",
        "宽度": "Width",
        "帧率": "Frame rate",
        "颜色": "Colours",
        "调色板": "Palette",
        "每帧自适应（画质好）": "Per frame (better quality)",
        "全局（体积小）": "Global (smaller file)",
        "抖动": "Dither",
        "关": "Off",
        "有序抖动": "Ordered",
        "开始转换": "Convert",
        "取消": "Cancel",
        "按时间轴逐帧截取再编码，所以是精确取帧，不跟播放速度走。单次最多 30 秒、900 帧，超了会自动截断。": "Frames are grabbed off the timeline and encoded, so it is exact — not tied to playback speed. One run is capped at 30 seconds and 900 frames.",
        "体积主要看宽度、帧率和颜色数：宽度砍一半体积降到四分之一，颜色从 256 降到 64 大概再省三成。": "Size mostly follows width, frame rate and colours: halving the width cuts size to a quarter; 256 to 64 colours saves roughly another third.",
        "照片、渐变多的画面开抖动更顺眼，纯色或文字界面关抖动更干净、体积也更小。": "Dither looks better on photos and gradients; flat UI or text stays cleaner and smaller without it.",
    };

    var KEYMON = {
        "按键监测 · LOOPZLX": "Key Monitor · LOOPZLX",
        "按键监测": "Key monitor",
        "实时检测按键与触屏的按住时长（毫秒）。电脑端显示完整键盘，手机与平板自动切换为触屏计时。全部在本地运行。": "Measure how long keys and touches are held, in milliseconds. Desktop shows a full keyboard; phones and tablets switch to touch timing automatically. Everything runs locally.",
        "监测模式": "Monitor mode",
        "键盘": "Keyboard",
        "触屏": "Touch",
        "按住任意键开始计时": "Hold any key to start timing",
        "松开后记录时长": "Release to record the duration",
        "等待按键…": "Waiting for input…",
        "触发次数": "Presses",
        "最长时长": "Longest",
        "最近一次": "Last",
        "键盘按键监测": "Keyboard key monitor",
        "触屏计时区": "Touch timing area",
        "在这个区域按住，也可以多指同时触摸；每根手指抬起后单独记录时长。": "Hold inside this area, or touch with several fingers at once; each finger records its own duration when lifted.",
        "最近记录": "Recent records",
        "清空记录": "Clear records",
        "暂无记录 — 按一下键盘或触摸屏幕试试": "No records yet — press a key or touch the screen",
    };

    var DICTS = {
        desk: DESK, type: TYPE, speed: SPEED, songid: SONGID,
        ascii: ASCII, unicode: UNI, media: MEDIA, 'lan-share': LAN, 'vpn-node-manager': VPN, convert: CONVERT, keymon: KEYMON
    };
    /* 页面自带语言开关（如 LAN Share / VPN 节点管理器）就交给它自己管，别抢 */
    if (document.querySelector('.lang-switch, #langZh, #lang-en, #lang-zh, .lang-btn')) return;

    var raw = DICTS[page];
    if (!raw) return;
    function normKey(s) { return s.replace(/\s+/g, ' ').trim(); }
    /* 键统一按「空白合并 + 去首尾」存一份，页面里的换行 / 全角空格都能对上 */
    var dict = {};
    Object.keys(raw).forEach(function (k) { dict[normKey(k)] = raw[k]; });

    var lang = readLang();
    var origText = new WeakMap();   // textNode -> 原文
    var origAttr = new WeakMap();   // el -> {attr: 原文}
    var pairs = new Map();          // el -> [zh, en]

    function readLang() {
        try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; }
    }
    function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

    function walk(root) {
        if (!root) return;
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var n;
        while ((n = tw.nextNode())) nodeText(n);
        if (root.querySelectorAll) {
            var list = root.querySelectorAll('[placeholder],[title],[aria-label]');
            for (var i = 0; i < list.length; i++) elAttrs(list[i]);
        }
        if (root.nodeType === 1) elAttrs(root);
    }

    function skipNode(n) {
        var p = n.parentNode;
        if (!p) return true;
        var tag = p.nodeName;
        return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || p.isContentEditable;
    }

    function nodeText(n) {
        if (skipNode(n)) return;
        var raw = n.nodeValue;
        if (!raw || !/\S/.test(raw)) return;
        if (lang === 'zh') {
            var saved = origText.get(n);
            if (saved != null && saved !== raw) { n.nodeValue = saved; origText.delete(n); }
            return;
        }
        var key = norm(raw);
        var en = dict[key];
        if (!en) return;
        var lead = /^\s/.test(raw) ? ' ' : '';
        var tail = /\s$/.test(raw) ? ' ' : '';
        var out = lead + en + tail;
        if (raw !== out) {
            if (!origText.has(n)) origText.set(n, raw);
            n.nodeValue = out;
        }
    }

    function elAttrs(el) {
        if (!el || !el.getAttribute) return;
        var store = origAttr.get(el) || {};
        ['placeholder', 'title', 'aria-label'].forEach(function (a) {
            if (!el.hasAttribute(a)) return;
            var cur = el.getAttribute(a);
            if (lang === 'zh') {
                if (store[a] != null) { el.setAttribute(a, store[a]); delete store[a]; }
                return;
            }
            var en = dict[norm(cur)];
            if (!en || cur === en) return;
            store[a] = cur;
            el.setAttribute(a, en);
        });
        origAttr.set(el, store);
    }

    function applyPairs() {
        pairs.forEach(function (v, el) {
            var t = lang === 'zh' ? v[0] : v[1];
            if (el.textContent !== t) el.textContent = t;
        });
    }

    function apply() {
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
        walk(document.body);
        applyPairs();
        var t = document.querySelector('title');
        if (t) nodeText(t.firstChild);
    }

    function setLang(next, notifyParent) {
        lang = next === 'zh' ? 'zh' : 'en';
        try { if (window.parent === window) localStorage.setItem(KEY, lang); } catch (e) {}
        apply();
        syncButtons();
        window.dispatchEvent(new CustomEvent('tp-lang', { detail: lang }));
        if (notifyParent && window.parent !== window) {
            try { parent.postMessage({ type: 'lzx-tools-request-lang', lang: lang }, '*'); } catch (e) {}
        }
    }

    /* ---------- 切换按钮 ---------- */
    var btn = null;
    function buildUI() {
        var css = document.createElement('style');
        css.textContent = '#tp-lang{position:fixed;top:10px;right:10px;z-index:60;display:flex;gap:2px;padding:3px;' +
            'background:color-mix(in srgb,var(--text-main, #fff) 8%,var(--bg-base, #111));border:1px solid var(--glass-border, rgba(255,255,255,.16));' +
            'border-radius:999px;font:600 11px/1 Inter,sans-serif;letter-spacing:.04em;backdrop-filter:blur(8px)}' +
            '#tp-lang button{cursor:pointer;border:0;background:none;color:var(--text-muted,#9aa3b2);padding:5px 9px;border-radius:999px;font:inherit;transition:color .15s,background .15s}' +
            '#tp-lang button.on{background:var(--primary, #7c5cff);color:#fff}' +
            'body.tp header{padding-right:86px}' +
            '@media (max-width:640px){body.tp header{padding-right:78px}#tp-lang{top:8px;right:8px}}';
        document.head.appendChild(css);

        btn = document.createElement('div');
        btn.id = 'tp-lang';
        btn.setAttribute('role', 'group');
        btn.setAttribute('aria-label', 'Language');
        btn.innerHTML = '<button data-l="zh" type="button">中</button><button data-l="en" type="button">EN</button>';
        document.body.appendChild(btn);
        btn.addEventListener('click', function (e) {
            var b = e.target.closest('button[data-l]');
            if (!b) return;
            if (b.dataset.l === lang) return;
            setLang(b.dataset.l, true);
        });
        syncButtons();
    }
    function syncButtons() {
        if (!btn) return;
        Array.prototype.forEach.call(btn.children, function (b) {
            b.classList.toggle('on', b.dataset.l === lang);
        });
    }

    /* 页面 JS 里的动态文案 */
    window.TP = function (zh, en) { return lang === 'zh' ? zh : en; };
    window.TP.set = function (el, zh, en) {
        if (!el) return;
        pairs.set(el, [zh, en]);
        var t = lang === 'zh' ? zh : en;
        if (el.textContent !== t) el.textContent = t;
    };
    window.TP.lang = function () { return lang; };
    window.TP.setLang = function (l) { setLang(l, true); };
    window.TP.onChange = function (fn) {
        window.addEventListener('tp-lang', function (e) { fn(e.detail); });
    };

    /* 父页面（Tools 覆盖层）传语言 */
    window.addEventListener('message', function (e) {
        var d = e.data || {};
        if (d.type === 'lzx-vpn-lang') setLang(d.lang === 'zh' ? 'zh' : 'en', false);
    });

    /* 先按当前语言刷一遍，再监听后续 DOM 变化（工具页大量内容由 JS 渲染） */
    function boot() {
        buildUI();
        apply();
        var pending = 0;
        var mo = new MutationObserver(function () {
            if (lang !== 'en' || pending) return;
            pending = requestAnimationFrame(function () { pending = 0; walk(document.body); applyPairs(); });
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();