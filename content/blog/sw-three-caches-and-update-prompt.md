---
title: "Service Worker 的三个缓存和一个「有新版本」按钮"
description: "代码缓存随版本换、图片和音频跨版本保留；更新不自动刷新而是给一个按钮；离线时整页导航落到一个能用的离线页。"
date: "2026-12-26"
slug: "sw-three-caches-and-update-prompt"
series: "buildlog"
series_order: 13
category: "前端"
tags: [Service Worker, 离线, 缓存]
published: true
lang: "zh-CN"
---

## 一个缓存桶装不下所有东西

第一版 SW 只有一个缓存名。结果每次发版（一天能发三五次），`activate` 里清掉旧缓存，用户的图片和音频全部跟着重下——一次几十 MB，而且是在后台偷偷下。

现在按"生命周期"分三个桶：

```js
var CACHE  = 'lzx-v7.93.93';   // HTML / JS / CSS / JSON —— 版本化，发版即换
var ASSET  = 'lzx-assets';     // 图片、字体、图标 —— 跨版本保留
var MEDIA  = 'lzx-media';      // 音频、WASM、大件 —— 跨版本保留，按条数封顶
var WIKI   = 'lzx-wiki';       // 用户主动「离线保存百科」才写，也跨版本
```

`activate` 只清旧版本的代码缓存：

```js
keys.filter(k => k !== CACHE && k.indexOf('lzx-v') === 0).map(k => caches.delete(k));
```

前缀 `lzx-v` 是关键——它让"版本化缓存"和"长期缓存"在同一套命名下共存，清理规则不会误伤图片和音频。

`lzx-media` 要封顶，否则听几首歌就几百 MB：

```js
var MEDIA_MAX = 60;
function trim(name, max) {
  return caches.open(name).then(c =>
    c.keys().then(keys => keys.length <= max ? undefined
      : Promise.all(keys.slice(0, keys.length - max).map(k => c.delete(k)))));
}
```

`caches.keys()` 的顺序就是插入顺序（规范如此），所以"删最早的"不需要自己维护时间戳——省掉一整个元数据结构。

## 预缓存不能用 addAll

`install` 里要拉 77 个文件。最直觉的写法是：

```js
return caches.open(CACHE).then(c => c.addAll(CORE));
```

`addAll` 是**全有或全无**：77 个里有一个 404，整个 Promise reject，SW 安装失败，用户永远没有离线能力——而且他完全不知道发生了什么。

改成逐个添加并吞掉单个失败：

```js
return Promise.all(CORE.map(u => c.add(u).catch(() => {})));
```

代价是"预缓存静默变少"（少的那几个断网时拿不到），收益是"永远能装上"。对个人站来说这个交换明显划算，而且构建期的一致性检查会保证清单与实际文件对齐，缺文件的概率本来就很低。

## 更新：不要自动刷新

默认的 SW 流程是 `install → skipWaiting() → activate → clients.claim()`，新版本立刻接管。听着很美好，实际体验是：**用户正在填一个表单、看一篇文章滚到一半，页面突然自己刷新了**。

现在的做法分两步：

**一、仍是尽快接管，但只在"用户点了按钮"之后。**

`install` 里确实调了 `self.skipWaiting()`，但浏览器仍会让新 SW 停在 `waiting`，直到所有旧页面的连接释放——除非发消息让它跳：

```js
if (d.type === 'skip-waiting') { self.skipWaiting(); }
```

**二、页面负责判断"该不该提示"，并给一个按钮。**

```js
function promptUpdate() {
  if (shown || document.getElementById('lzx-update')) return;
  if (!navigator.serviceWorker.controller) return;   // 首次安装不提示
  const b = document.createElement('button');
  b.id = 'lzx-update';
  b.textContent = zh ? '有新版本 · 点击刷新' : 'New version · tap to reload';
  b.onclick = () => {
    if (reg && reg.waiting) reg.waiting.postMessage({ type: 'skip-waiting' });
    location.reload();
  };
  document.body.appendChild(b);
}
navigator.serviceWorker.addEventListener('controllerchange', promptUpdate);
navigator.serviceWorker.register('./sw.js').then(r => {
  reg = r;
  if (r.waiting && navigator.serviceWorker.controller) promptUpdate();
  r.addEventListener('updatefound', () => {
    const w = r.installing;
    w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) promptUpdate();
    });
  });
});
```

顺带解决一个经典坑：`controllerchange` 也会在**首次安装**时触发（`clients.claim()` 之后），如果只监听它就会对着新访客喊"有新版本"。所以判断条件必须是 `navigator.serviceWorker.controller` 在提示**之前**就已经存在。

按钮是手写 `style` 而不是加一条 CSS：它要出现在任何主题、任何页面、任何层级之上，`position: fixed; z-index: 99999` 加 `--primary` / `--bg-base` 变量就够了，塞进主样式表反而要担心被某个页面的重置误伤。

## 长驻页面：不刷新也得知道有新版

一个标签页开三天的情况真实存在（音乐播放器页面尤其）。所以除了 `updatefound`，还有三条触发：

```js
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(false); });
window.addEventListener('online', () => checkUpdate(true));
setInterval(() => checkUpdate(false), 30 * 60 * 1000);
```

`checkUpdate` 自身有 5 分钟节流、`visibilityState === 'hidden'` 时直接返回——切标签页不白白发请求，切回来必查一次。`online` 事件强制查（`force = true`），因为"刚恢复网络"是最可能拿到新版本的时机。

## 离线页：断网时最该回答的三个问题

整页导航（`req.mode === 'navigate'`）失败时，不能回 `load.html` 骨架——那是一个给 SPA 注入用的空壳，断网打开会一片空白。所以专门做了 `offline.html`：

```js
if (req.mode === 'navigate')
  return caches.match('./offline.html', MATCH).then(o => o || caches.match('./load.html', MATCH));
```

这一页只回答三件事：

1. **发生了什么**："网络断了。已经打开过的页面仍可从缓存读取。"
2. **还能去哪**：主页 / GameHub / Tools / Celeste Wiki / Blog / 照片墙，六个入口，全部指向访问过的缓存副本。
3. **为什么有些地方点不开**："没打开过的页面需要联网后才能看。"

第三句是最重要的。没有它，用户点一个链接跳到空白页，会以为站坏了；有了它，同样的结果叫"符合预期"。

页脚还有一个 `Retry` 按钮（`location.reload()`）和一个语言开关（读 `localStorage.lzx.lang`，缺省看 `navigator.language`）。

## 一个部署位置的坑

这个站同时挂在两处：Vercel 根域（`/`）和 GitHub Pages 子路径（`/loopzlx.github.io/`）。离线页里的链接如果写死 `/load.html`，在子路径下会跳到根域空白。

所以离线页自己推断基准：

```js
var BASE = (function () {
  if (/\.github\.io$/i.test(location.hostname)) {
    var seg = location.pathname.split('/').filter(Boolean)[0];
    if (seg && seg !== 'offline.html') return '/' + seg + '/';
    return '/';
  }
  return '/';
})();
```

丑陋但必要：**离线页是被缓存的、可能在任何路径下被打开的、没有构建期注入的**——它是全站唯一一个必须自己做路径推断的页面。其余页面都有 `<base>` 或构建期写入的绝对路径。

## 断网小标

最后一个细节：`navigator.onLine` 变 false 时，右下角挂一枚 `OFFLINE · serving from cache` 的胶囊，`pointer-events: none` 所以不挡点击；恢复在线就移除。语言切换时重建（因为文案要跟着变）。

它不解决任何技术问题，只解决一件事：**让"我点不动"有一个可见的解释。**

## 现在的状态

- 预缓存 77 个文件 / 1.06MB（从 199 / 3.54MB 砍下来的，过程写在《预缓存瘦身：199 个文件到 77 个》里）；
- 代码缓存随版本换，图片与音频跨版本保留；
- 音频缓存封顶 60 条；
- 更新提示只在"旧版正在控制页面"时出现；
- 断网整页导航有专门的离线页，带六个缓存入口和语言开关。
