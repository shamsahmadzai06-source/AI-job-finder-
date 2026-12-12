#!/usr/bin/env python3
"""Generate deterministic PNG app icons using only the Python standard library."""
import math
import os
import struct
import zlib

BG = (7, 82, 63, 255)
WHITE = (255, 255, 255, 255)
ACCENT = (54, 196, 154, 255)

def polygon(pixels, size, points, color):
    points = [(round(x * size / 512), round(y * size / 512)) for x, y in points]
    ymin = max(0, min(y for _, y in points))
    ymax = min(size - 1, max(y for _, y in points))
    for y in range(ymin, ymax + 1):
        hits = []
        for i, (x1, y1) in enumerate(points):
            x2, y2 = points[(i + 1) % len(points)]
            if (y1 <= y < y2) or (y2 <= y < y1):
                hits.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        hits.sort()
        for i in range(0, len(hits) - 1, 2):
            left = max(0, math.ceil(hits[i]))
            right = min(size - 1, math.floor(hits[i + 1]))
            for x in range(left, right + 1):
                k = (y * size + x) * 4
                pixels[k:k + 4] = bytes(color)

def circle(pixels, size, cx, cy, radius, color):
    scale = size / 512
    cx, cy, radius = round(cx * scale), round(cy * scale), max(1, round(radius * scale))
    for y in range(max(0, cy - radius), min(size, cy + radius + 1)):
        dy = y - cy
        dx = math.isqrt(max(0, radius * radius - dy * dy))
        for x in range(max(0, cx - dx), min(size, cx + dx + 1)):
            k = (y * size + x) * 4
            pixels[k:k + 4] = bytes(color)

def png_chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)

def write_icon(size, path):
    pixels = bytearray(BG * (size * size))
    # A/F monogram, kept inside the maskable safe area.
    shapes = [
        [(132,350),(170,350),(220,170),(190,170)],
        [(220,170),(250,350),(288,350),(238,170)],
        [(165,275),(258,275),(258,310),(155,310)],
        [(300,170),(340,170),(340,350),(300,350)],
        [(300,170),(390,170),(390,210),(300,210)],
        [(300,245),(370,245),(370,285),(300,285)],
    ]
    for shape in shapes:
        polygon(pixels, size, shape, WHITE)
    circle(pixels, size, 330, 165, 16, ACCENT)

    rows = []
    stride = size * 4
    for y in range(size):
        rows.append(b"\x00" + pixels[y * stride:(y + 1) * stride])
    raw = b"".join(rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", zlib.compress(raw, 9)) + png_chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)

write_icon(192, "public/icon-192.png")
write_icon(512, "public/icon-512.png")
