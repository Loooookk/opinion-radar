#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成「舆情雷达」App 图标 (1024x1024 RGBA PNG)，纯标准库无依赖。
用法: python3 gen_icon.py [输出路径]"""
import math
import struct
import sys
import zlib

W = H = 1024
img = bytearray(W * H * 4)  # RGBA


def blend(x, y, r, g, b, a):
    """带 alpha 的 src-over 混合"""
    if a <= 0 or x < 0 or y < 0 or x >= W or y >= H:
        return
    i = (y * W + x) * 4
    dr, dg, db, da = img[i], img[i + 1], img[i + 2], img[i + 3]
    na = a + da * (255 - a) // 255
    if na == 0:
        img[i] = img[i + 1] = img[i + 2] = img[i + 3] = 0
        return
    img[i] = (r * a + dr * da * (255 - a) // 255) // na
    img[i + 1] = (g * a + dg * da * (255 - a) // 255) // na
    img[i + 2] = (b * a + db * da * (255 - a) // 255) // na
    img[i + 3] = na


def lerp(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


# ---------- 1. 深色渐变圆角底 ----------
R = 185  # 圆角半径（macOS 风格约 18%）
TOP, BOT = (22, 34, 60), (8, 13, 26)


def in_rrect(x, y):
    if R <= x <= W - R:
        return 0 <= y <= H
    if R <= y <= H - R:
        return 0 <= x <= W
    cx = R if x < R else W - R
    cy = R if y < R else H - R
    return (x - cx) ** 2 + (y - cy) ** 2 <= R * R


for y in range(H):
    row_color = lerp(TOP, BOT, y / H)
    for x in range(W):
        if in_rrect(x, y):
            i = (y * W + x) * 4
            img[i], img[i + 1], img[i + 2], img[i + 3] = row_color[0], row_color[1], row_color[2], 255

# ---------- 2. 雷达盘面 ----------
CX, CY = 512, 545
RING_COLOR = (59, 130, 246)
LINE_ALPHA = 120


def draw_ring(radius, width, color, alpha):
    r2 = radius
    x0, x1 = max(0, CX - r2 - width), min(W, CX + r2 + width + 1)
    y0, y1 = max(0, CY - r2 - width), min(H, CY + r2 + width + 1)
    for y in range(y0, y1):
        for x in range(x0, x1):
            d = math.hypot(x - CX, y - CY)
            cov = min(1.0, max(0.0, (width / 2 + 1.0 - abs(d - r2))))
            if cov > 0:
                blend(x, y, color[0], color[1], color[2], int(alpha * cov))


def draw_thick_line(ax, ay, bx, by, width, color, alpha):
    x0, x1 = int(max(0, min(ax, bx) - width)), int(min(W, max(ax, bx) + width + 1))
    y0, y1 = int(max(0, min(ay, by) - width)), int(min(H, max(ay, by) + width + 1))
    vx, vy = bx - ax, by - ay
    seg_len2 = vx * vx + vy * vy or 1.0
    for y in range(y0, y1):
        for x in range(x0, x1):
            t = ((x - ax) * vx + (y - ay) * vy) / seg_len2
            t = max(0.0, min(1.0, t))
            dx, dy = x - (ax + vx * t), y - (ay + vy * t)
            d = math.hypot(dx, dy)
            cov = min(1.0, max(0.0, width / 2 + 1.0 - d))
            if cov > 0:
                blend(x, y, color[0], color[1], color[2], int(alpha * cov))


for r in (135, 260, 385):
    draw_ring(r, 16, RING_COLOR, LINE_ALPHA)
draw_thick_line(CX - 385, CY, CX + 385, CY, 14, RING_COLOR, LINE_ALPHA)
draw_thick_line(CX, CY - 385, CX, CY + 385, 14, RING_COLOR, LINE_ALPHA)

# ---------- 3. 绿色扫描扇区 ----------
def draw_sector(r_max, a1_deg, a2_deg, color, alpha):
    a1, a2 = math.radians(a1_deg), math.radians(a2_deg)
    x0, x1 = max(0, CX - r_max - 1), min(W, CX + r_max + 2)
    y0, y1 = max(0, CY - r_max - 1), min(H, CY + r_max + 2)
    for y in range(y0, y1):
        for x in range(x0, x1):
            d = math.hypot(x - CX, y - CY)
            if d > r_max:
                continue
            ang = math.atan2(y - CY, x - CX)
            # 角度归一化到 [a1, a1+2pi)
            while ang < a1:
                ang += 2 * math.pi
            if ang <= a2:
                blend(x, y, color[0], color[1], color[2], alpha)


draw_sector(385, 215, 285, (34, 197, 94), 66)
# 扫线（前缘）
edge_ang = math.radians(285)
draw_thick_line(CX, CY, CX + 385 * math.cos(edge_ang), CY + 385 * math.sin(edge_ang), 12, (74, 222, 128), 200)

# ---------- 4. 目标亮点 ----------
def draw_blip(ang_deg, dist, color):
    px, py = CX + dist * math.cos(math.radians(ang_deg)), CY + dist * math.sin(math.radians(ang_deg))
    x0, x1 = int(px - 66), int(px + 66)
    y0, y1 = int(py - 66), int(py + 66)
    for y in range(y0, y1):
        for x in range(x0, x1):
            d = math.hypot(x - px, y - py)
            if d <= 60:
                blend(x, y, color[0], color[1], color[2], int(90 * max(0.0, 1 - d / 60)))
            if d <= 26:
                blend(x, y, color[0], color[1], color[2], 255)


draw_blip(38, 262, (245, 34, 45))    # 红
draw_blip(165, 292, (245, 158, 11))  # 琥珀
draw_blip(258, 210, (74, 222, 128))  # 绿

# ---------- 5. 股价折线（琥珀色，右侧上行） ----------
SPARK = [(250, 800), (395, 742), (540, 782), (680, 700), (845, 640)]
for (ax, ay), (bx, by) in zip(SPARK, SPARK[1:]):
    draw_thick_line(ax, ay, bx, by, 22, (245, 158, 11), 255)
ex, ey = SPARK[-1]
for y in range(int(ey - 44), int(ey + 45)):
    for x in range(int(ex - 44), int(ex + 45)):
        d = math.hypot(x - ex, y - ey)
        if d <= 40:
            blend(x, y, 245, 158, 11, int(120 * max(0.0, 1 - d / 40)))
        if d <= 24:
            blend(x, y, 245, 158, 11, 255)

# ---------- 6. 写出 PNG ----------
def png_chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)


raw = bytearray()
for y in range(H):
    raw.append(0)
    raw += img[y * W * 4:(y + 1) * W * 4]

out = b'\x89PNG\r\n\x1a\n'
out += png_chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 6, 0, 0, 0))
out += png_chunk(b'IDAT', zlib.compress(bytes(raw), 9))
out += png_chunk(b'IEND', b'')

dest = sys.argv[1] if len(sys.argv) > 1 else 'icon.png'
with open(dest, 'wb') as f:
    f.write(out)
print('icon written:', dest)
