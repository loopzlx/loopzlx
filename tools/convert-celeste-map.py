#!/usr/bin/env python3
"""把 B 站 Toy 版蔚蓝的原始关卡文件（content/original-maps/*.json，raw deflate 压缩）
转换成本站的矩形关卡格式。

用法：
  python3 tools/convert-celeste-map.py <原图 .dat 路径> <房间名,逗号分隔> [输出.js]

原始文件是 Celeste 的 BinaryPacker JSON：levels -> level（每个房间）-> solids（字符网格）。
字符 '0' 是空，其它字符都是实心瓦片（不同贴图变体）。8px 一格，房间坐标是像素。
"""
import sys, zlib, json

SOLID_ANY = lambda c: c != '0'


def load(path):
    raw = open(path, 'rb').read()
    return json.loads(zlib.decompress(raw, -15).decode('utf-8'))


def rooms_of(pkg):
    out = {}
    for part in pkg['root']['children']:
        if part['name'] != 'levels':
            continue
        for lv in part['children']:
            a = lv['attrs']
            layers = {c['name']: c for c in lv.get('children', [])}
            solids = layers['solids']['attrs']['innerText'] if 'solids' in layers else ''
            rows = [r for r in solids.split('\n') if r.strip() != '']
            ents = layers.get('entities', {}).get('children', [])
            out[a['name']] = dict(name=a['name'], x=a['x'], y=a['y'],
                                  w=a['width'], h=a['height'], rows=rows, ents=ents)
    return out


def merge_rects(grid, W, H):
    """贪心合并：先向右拉，再整段向下拉。返回 [x,y,w,h] 瓦片单位。"""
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
            while y + h < H:
                ok = True
                for i in range(w):
                    if not grid[y + h][x + i] or used[y + h][x + i]:
                        ok = False
                        break
                if not ok:
                    break
                h += 1
            for yy in range(y, y + h):
                for xx in range(x, x + w):
                    used[yy][xx] = True
            rects.append([x, y, w, h])
    return rects


def convert(path, names):
    pkg = load(path)
    rooms = rooms_of(pkg)
    picked = [rooms[n] for n in names]
    minx = min(r['x'] for r in picked)
    miny = min(r['y'] for r in picked)
    maxx = max(r['x'] + r['w'] for r in picked)
    maxy = max(r['y'] + r['h'] for r in picked)
    W, H = (maxx - minx) // 8, (maxy - miny) // 8
    grid = [[False] * W for _ in range(H)]

    for r in picked:
        ox, oy = (r['x'] - minx) // 8, (r['y'] - miny) // 8
        for j, row in enumerate(r['rows']):
            for i, ch in enumerate(row):
                if SOLID_ANY(ch):
                    grid[oy + j][ox + i] = True

    rects = merge_rects(grid, W, H)

    spikes, springs, crystals, berries = [], [], [], []
    spawn = None
    goals = []
    for r in picked:
        dx, dy = r['x'] - minx, r['y'] - miny
        for e in r['ents']:
            a = e['attrs']
            n = e['name']
            x = a.get('x', 0) + dx
            y = a.get('y', 0) + dy
            if n == 'player' and spawn is None:
                # 原版坐标是「中心 + 脚底」，本站要左上角，人物 8×11
                spawn = [round(x - 4), round(y - 11)]
            elif n == 'spikesUp':
                spikes.append([x // 8, y // 8, max(1, a.get('width', 8) // 8), 'up'])
            elif n == 'spikesDown':
                spikes.append([x // 8, (y - 8) // 8, max(1, a.get('width', 8) // 8), 'down'])
            elif n == 'spikesLeft':
                spikes.append([x // 8, y // 8, max(1, a.get('height', 8) // 8), 'left'])
            elif n == 'spikesRight':
                spikes.append([(x - 8) // 8, y // 8, max(1, a.get('height', 8) // 8), 'right'])
            elif n == 'spring':
                springs.append([x // 8, (y - 4) // 8])
            elif n == 'refill':
                berries.append  # noop 防止误用
                crystals.append([x // 8, y // 8])
            elif n in ('strawberry', 'goldenBerry'):
                berries.append([x // 8, y // 8])
    return dict(w=W, h=H, rects=rects, spikes=spikes, springs=springs,
                crystals=crystals, berries=berries, spawn=spawn)


def ascii_preview(d, marks=None):
    g = [['.'] * d['w'] for _ in range(d['h'])]
    for x, y, w, h in d['rects']:
        for j in range(h):
            for i in range(w):
                if 0 <= y + j < d['h'] and 0 <= x + i < d['w']:
                    g[y + j][x + i] = '#'
    for x, y, w, dr in d['spikes']:
        for i in range(w):
            if 0 <= y < d['h'] and 0 <= x + i < d['w']:
                g[y][x + i] = '^'
    for x, y in d['berries']:
        if 0 <= y < d['h'] and 0 <= x < d['w']:
            g[y][x] = 'o'
    if d['spawn']:
        sx, sy = d['spawn'][0] // 8, d['spawn'][1] // 8
        if 0 <= sy < d['h'] and 0 <= sx < d['w']:
            g[sy][sx] = 'P'
    return '\n'.join(''.join(r) for r in g)


if __name__ == '__main__':
    src = sys.argv[1]
    names = sys.argv[2].split(',')
    d = convert(src, names)
    print(f"尺寸 {d['w']}×{d['h']} 格 = {d['w']*8}×{d['h']*8}px，矩形 {len(d['rects'])} 个，"
          f"尖刺 {len(d['spikes'])}，弹簧 {len(d['springs'])}，水晶 {len(d['crystals'])}，草莓 {len(d['berries'])}")
    print(ascii_preview(d))
    if len(sys.argv) > 3:
        json.dump(d, open(sys.argv[3], 'w'), ensure_ascii=False)
        print('已写', sys.argv[3])