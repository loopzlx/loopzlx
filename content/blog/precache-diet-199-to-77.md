---
title: "预缓存瘦身：199 个文件到 77 个"
description: "首次访问要下载 3.54MB 才能进离线模式，太贵了。这篇讲哪些文件可以移出预缓存、为什么移出去也不会丢离线能力，以及判据本身。"
date: "2026-12-26"
slug: "precache-diet-199-to-77"
series: "buildlog"
series_order: 9
category: "性能"
tags: [Service Worker, 离线, 缓存]
published: true
lang: "zh-CN"
---

## 3.54MB 的"离线税"

这个站装了 Service Worker。装它的理由很明确：断网时不该白屏，本地开发时刷新不受网络抖动影响，音乐和 m4a 也要能缓存。

但预缓存清单是一路"看见什么收什么"长出来的：站里的 html、js、css、json、字体，只要不是构建产物，全进 `core`。构建日志写着：

```text
precache 199 files / ~3546KB | lazy 12 files / ~280KB
```

也就是说，**任何人第一次打开首页，在后台拉完这 3.5MB 之前都不算真正进入离线可用状态**。手机上这是实打实的流量与耗电，而其中绝大部分文件，这一次访问根本用不到：21 个工具页的脚本、7 个游戏页的样式、照片墙的 60 张缩略图原图、每篇文章的分享图……

## 先分清三件事

改之前先把"预缓存"这个词拆开，否则很容易互相污染：

| 概念 | 含义 | 谁在用 |
| --- | --- | --- |
| 预缓存清单 | `install` 时一次性拉完的文件列表 | SW 安装 |
| 懒加载清单 | 记下来但不预先下载，用到了再缓存 | 控制台的「预加载」按钮 |
| 完整清单 | 站内所有文件，只用于展示"有多少可缓存" | 控制台的统计 |

这个仓库原来只有前两个数组，第三个是后来补的。补它的原因很实际：一旦开始"移出预缓存"，就得有人记住被移出去的文件依然存在——否则控制台那个"可缓存 N 个文件"的数字会莫名其妙变小。

```js
allRel.push(rel);                                   // 无论缓不缓存，都记进总清单
if (BUNDLED.test(rel) || SKIP_REL.test(rel)) continue;  // 打包进去的、明确跳过的
const big = fs.statSync(p).size > LAZY_MIN && !KEEP_BIG.some((rx) => rx.test(rel));
(big ? lazy : core).push(rel);
```

关键顺序：`allRel` 在跳过判断**之前**收集。这样"跳过"只影响预缓存行为，不影响清单的完整性。

## 谁被移出去了

`SKIP_REL` 现在是一条正则：

```js
const SKIP_REL = /^\.\/(assets\/og\/|assets\/uploads\/|img\/(photos|osu|projects)\/
  |js\/(vendor|osu|celeste|gamehub|blog|tools|pages)\/
  |css\/(osu\.css|tools\/|wiki|gamehub)
  |html\/(tools|gamehub|wiki)\/|data\/projects-pages\.json$)/;
```

按类别看，移出去的都是同一种东西：**入口不是首页、单个文件又不小**。

- `assets/og/`、`blog/og/`：分享图，只有爬虫和社交平台要，人看不到。
- `assets/uploads/`、`img/photos|osu|projects/`：照片墙、游戏图和作品图。照片墙一次显示十几张，但全部有六十多张，全预缓存等于替用户下载他这辈子都不会滚到的照片。
- `js/vendor|osu|celeste|gamehub|blog|tools|pages/`：这些是"进到某个子页才加载"的脚本。博客的 `marked` 128KB 代码高亮就是典型：首页一个代码块都没有。
- `css/osu.css`、`css/tools/`、`css/wiki`、`css/gamehub`：同上，子页专用样式。
- `html/tools|gamehub|wiki/`：工具页、游戏页、Wiki 的 HTML 骨架。
- `data/projects-pages.json`：八篇作品详情页的正文数据，只在点进作品时才读。

再叠一条体积规则：超过阈值（`LAZY_MIN`）且不在 `KEEP_BIG` 白名单里的，一律不预缓存；字体只预缓存核心那几套（界面用的 Inter / Orbitron / Space Grotesk / Share Tech Mono / JetBrains Mono），Type & CSS 工具专用的字体等打开工具再说。

## 为什么砍了还不丢离线

这才是能不能砍的前提。`sw.js` 的 `fetch` 分两支：

```js
var isCode = req.mode === 'navigate' || /\.(html|js|css|json|md)$/.test(path);
```

**代码类走网络优先**：先发请求，`res.ok` 就把副本写进缓存，断网时 `caches.match` 兜底。这意味着"没预缓存过"的 js/css/html，**只要访问过一次就会被缓存**——第二次断网打开照样能用。

**图片/字体/音频/WASM 走缓存优先**：命中就秒开，没命中就请求并写库（图片写 `ASSET`，音频写 `MEDIA` 并做容量裁剪）。

所以真实的离线能力不是"预缓存了什么"，而是"用户实际访问过什么"。预缓存只解决一件事：**在用户还没访问过的时候，替他提前备好最可能用到的部分**。备得太多，就是拿所有人的流量去填一个大多数人不会走的路径。

结论：核心壳（首页 HTML、打包好的 core/deferred 脚本、主样式、核心字体、离线页骨架）必须预缓存——那是断网时唯一还能显示的东西；子页资源交给"访问即缓存"。

## 结果与代价

| | 改前 | 改后 |
| --- | --- | --- |
| 预缓存文件 | 199 | **77** |
| 预缓存体积 | 3.54MB | **1.06MB** |
| 懒加载清单 | 12 | 100+ |

代价很具体：**第一次点进某个工具页/游戏页，在离线状态下会拿不到**（因为从没访问过，也就没缓存过）。在线时无感。真要"整站可离线"，控制台里那个「预加载」按钮还在——它读的是完整清单，用户想下就自己下，这比默认替所有人下要诚实。

## 顺带的收获

`check.mjs` 里有一条一致性检查会对比 `data/precache-wiki.json` 与实时目录：加了一个新模块却忘了重跑 `npm run build`，CI 会直接报出来。之前觉得这条检查啰嗦，现在它成了安全网——因为预缓存清单变成了"必须构建才能对齐"的产物，而不是"随手加进去就生效"的数组。

一句总结：**预缓存不是越多越安全，是越准越安全。**"准"的标准是首屏必需 + 断网兜底，不是"站里有什么就收什么"。
