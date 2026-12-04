图标来源与再生成
================
站点不再加载 Font Awesome 的 CDN 样式表。用到的 29 个图标以 SVG 形式放在 tools/icons/src/，
由 `node tools/build-icons.mjs` 转成 css/icons.css（CSS mask + data URI，颜色跟随 currentColor）。
原有的 `<i class="fas fa-play">` 等写法和 JS 里切换 className 的代码完全不用改。

新增图标：把 SVG（单色、viewBox 任意）放进 tools/icons/src/<名字>.svg，需要别名就在 build-icons.mjs 的 ALIAS 里加一行，然后重新运行。

许可：这些图标来自 Font Awesome Free 7.1.0（https://fontawesome.com），
图标本体许可为 CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），版权 © Fonticons, Inc.。
SVG 文件里保留了原始的署名注释，请不要删除。

站点自绘 / 公共图标（非 Font Awesome，不受 CC BY 署名约束）
  toolbox / network / lan-share / sliders / arrow-left   Tools 工具箱用的单色线稿，站点自绘
  x-twitter                                             X 标志（简化单色版）
  bluesky                                               Bluesky 蝴蝶标志（Simple Icons 路径，CC0）
这些文件同样放在 tools/icons/src/，由 build-icons.mjs 一并编译成 css/icons.css（类名 fa-toolbox 等）。
