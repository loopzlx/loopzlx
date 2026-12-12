#!/usr/bin/env python3
"""把 B 站 Toy 版蔚蓝的原始房间（content/original-maps/*.json，raw deflate 压缩）
转换成本站的关卡数据（JS），输出 js/celeste/celeste-level-1a.js。

用法：
  python3 tools/gen-1a.py <原图 .dat> <房间名,逗号分隔> <输出 .js>

原始文件是 Celeste 的 BinaryPacker JSON：levels -> 每个房间 -> solids（字符网格）。
字符 '0' 是空，其它字符都是实心瓦片（不同贴图变体）。8px 一格，房间坐标是像素坐标。
多个房间会按原始坐标拼成一张图（房间之间的接缝在原始数据里本来就是开口的）。
"""
import sys, zlib, json

SRC = "/home/user/Doubao/chats/38459939397843970/蔚蓝镜像/toy/celeste-bilibili/assets/1-ForsakenCity-JZF7iSSz.dat"


def load(path):
    return json.loads(zlib.decompress(open(path, 'rb').read(), -15).decode('utf-8'))


def rooms_of(pkg):
    out = {}
    for part in pkg['root']['children']:
        if part['name'] != 'levels':
            continue
        for lv in part['children']:
            a = lv['attrs']
            L = {c['name']: c for c in lv.get('children', [])}
            rows = [r for r in L['solids']['attrs']['innerText'].split('\n') if r.strip()]
            ent = L.get('entities', {}).get('children', [])
            out[a['name']] = dict(x=a['x'], y=a['y'], w=a['width'], h=a['height'], rows=rows, ents=ent)
    return out


def merge(grid, W, H):
    used = [[False] * W for _ in range(H)]
    rects = []
    for y in range(H):
        for x in range(W):
            if not grid[y][x] or used[y][x]:
                continue
            w = 0
            while x + w < W and grid[y][x + w] and not used[y][x + w]:
                w += 1
            h = 1
            while y + h < H and all(grid[y + h][x + i] and not used[y + h][x + i] for i in range(w)):
                h += 1
            for yy in range(y, y + h):
                for xx in range(x, x + w):
                    used[yy][xx] = True
            rects.append([x, y, w, h])
    return rects


def convert(rooms, names, title):
    picked = [rooms[n] for n in names]
    minx = min(r['x'] for r in picked)
    miny = min(r['y'] for r in picked)
    W = (max(r['x'] + r['w'] for r in picked) - minx) // 8
    H = (max(r['y'] + r['h'] for r in picked) - miny) // 8
    grid = [[False] * W for _ in range(H)]
    for r in picked:
        ox, oy = (r['x'] - minx) // 8, (r['y'] - miny) // 8
        for j, row in enumerate(r['rows']):
            for i, ch in enumerate(row):
                if i + ox < W and j + oy < H and ch != '0':
                    grid[j + oy][i + ox] = True

    rects = merge(grid, W, H)
    spikes, springs, crystals, berries, oneway = [], [], [], [], []
    spawn = None
    for r in picked:
        dx = (r['x'] - minx) // 8
        dy = (r['y'] - miny) // 8
        for e in r['ents']:
            a, n = e['attrs'], e['name']
            tx = a.get('x', 0) // 8 + dx
            ty = a.get('y', 0) // 8 + dy
            if n == 'player' and spawn is None:
                spawn = [a['x'] + dx * 8, a['y'] + dy * 8 - 11]   # 左边缘 + 脚底 → 左上角
            elif n == 'spikesUp':
                spikes.append([tx, ty - 1, max(1, a.get('width', 8) // 8), 'up'])
            elif n == 'spikesDown':
                spikes.append([tx, ty - 1, max(1, a.get('width', 8) // 8), 'down'])
            elif n == 'spikesLeft':
                spikes.append([tx, ty, max(1, a.get('height', 8) // 8), 'left'])
            elif n == 'spikesRight':
                spikes.append([tx - 1, ty, max(1, a.get('height', 8) // 8), 'right'])
            elif n == 'spring':
                springs.append([tx, ty - 1])
            elif n == 'refill':
                crystals.append([tx, ty])
            elif n in ('strawberry', 'goldenBerry'):
                berries.append([tx, ty])
            elif n == 'jumpThru':
                oneway.append([tx, ty, max(1, a.get('width', 8) // 8)])
    return dict(title=title, w=W, h=H, spawn=spawn or [16, (H - 3) * 8], rects=rects,
                spikes=spikes, springs=springs, crystals=crystals, berries=berries,
                oneway=oneway, grid=grid)


def pick_goal(d, prefer_row=None):
    """终点：找一块右侧的平地放门（要求上方 4 格空、左右各有地面、附近没尖刺）。"""
    g, W, H = d['grid'], d['w'], d['h']
    spike = {(x + i, y) for x, y, w, _ in d['spikes'] for i in range(w)}
    rows = [prefer_row] if prefer_row is not None else range(3, H - 2)
    for y in rows:
        for x in range(W - 3, 1, -1):
            if not g[y][x] or not (g[y][x - 1] and g[y][x + 1]):
                continue
            if any(g[k][x] for k in range(max(0, y - 4), y)) or g[y - 1][x]:
                continue
            if any((x + dx, y - 1) in spike for dx in range(-2, 3)):
                continue
            return [x - 1, y - 4]
    return [W - 4, H - 6]


JS = """/* celeste-level-1a.js —— 1A 原版地图（自动生成，勿手改；要改地图请改 tools/gen-1a.py）
   数据来源：Celeste 原版第一章 Forsaken City（B 站 Toy 版内置的 content/original-maps/1-ForsakenCity）
   逐格 1:1 还原：solids 网格里非 '0' 的格子都是实心，坐标就是原版像素坐标。
   本次拼入房间：%s */
(function () {
    'use strict';
    var Celeste = window.Celeste;

    var LEVEL = %s;

    (Celeste.ORIGINAL_ROOMS = Celeste.ORIGINAL_ROOMS || []).push({ id: '1a-orig', name: LEVEL.name, data: LEVEL });
    if (Celeste.LEVELS) {
        Celeste.LEVELS.push({ id: '1a-orig', name: LEVEL.name, data: LEVEL });
    }
})();
"""


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else SRC
    names = (sys.argv[2] if len(sys.argv) > 2 else 'lvl_1,lvl_2,lvl_3').split(',')
    out = sys.argv[3] if len(sys.argv) > 3 else 'js/celeste/celeste-level-1a.js'
    rooms = rooms_of(load(src))
    d = convert(rooms, names, '1A 原版（真实地图）')
    d['id'] = '1a-orig'
    d['name'] = d['title']
    d['img'] = 'img/celeste/terrain-1a-orig.png'
    d['imgBg'] = 'img/celeste/terrain-1a-orig-bg.png'
    d['goal'] = pick_goal(d, 20)
    d.pop('grid', None)
    print(f"{'+'.join(names)}: {d['w']}×{d['h']} 格 = {d['w']*8}×{d['h']*8}px  "
          f"矩形{len(d['rects'])} 尖刺{len(d['spikes'])} 弹簧{len(d['springs'])} "
          f"草莓{len(d['berries'])} 单向板{len(d['oneway'])}  出生{d['spawn']}  终点{d['goal']}")
    open(out, 'w').write(JS % (', '.join(names), json.dumps(d, ensure_ascii=False, separators=(',', ':'))))
    print('已写', out)


if __name__ == '__main__':
    main()