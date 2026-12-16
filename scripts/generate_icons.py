"""Generate crisp public/icon.png (256x256) and Windows public/icon.ico using pure Python stdlib."""
import math
import os
import struct
import zlib


def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(round(v))))


def blend(dst, src, a):
    if a <= 0:
        return dst
    if a >= 1:
        return src
    return (
        dst[0] * (1 - a) + src[0] * a,
        dst[1] * (1 - a) + src[1] * a,
        dst[2] * (1 - a) + src[2] * a,
        min(255.0, dst[3] + src[3] * a * (1 - dst[3] / 255.0)),
    )


def render_icon(size=256):
    buf = [[(0.0, 0.0, 0.0, 0.0) for _ in range(size)] for _ in range(size)]
    cx = size * 0.5
    cy = size * 0.455
    globe_r = size * 0.35

    # Helper for rounded square badge
    corner = size * 0.21

    for y in range(size):
        for x in range(size):
            px, py = x + 0.5, y + 0.5
            # Rounded rect signed distance
            dx = max(abs(px - size * 0.5) - (size * 0.5 - corner), 0.0)
            dy = max(abs(py - size * 0.5) - (size * 0.5 - corner), 0.0)
            d_box = math.hypot(dx, dy) - corner
            if d_box > 1.0:
                continue
            box_alpha = max(0.0, min(1.0, 1.0 - d_box))
            # Midnight background gradient
            t_bg = py / size
            col = (
                11 + 10 * t_bg,
                19 + 15 * t_bg,
                32 + 22 * t_bg,
                255.0 * box_alpha,
            )

            # Globe distance
            dg = math.hypot(px - cx, py - cy)
            if dg <= globe_r + 3.5:
                # Inside sky
                if dg <= globe_r:
                    t_r = dg / globe_r
                    sky = (
                        36 * (1 - t_r) + 12 * t_r,
                        60 * (1 - t_r) + 24 * t_r,
                        98 * (1 - t_r) + 46 * t_r,
                        255.0,
                    )
                    # Warm golden top star glow
                    ds = math.hypot(px - cx, py - (cy - globe_r * 0.48))
                    glow = math.exp(-(ds / (globe_r * 0.48)) ** 2) * 0.65
                    sky = blend(sky, (255, 226, 148, 255), glow)

                    # Snow floor inside globe
                    snow_y = cy + globe_r * 0.42 - math.cos((px - cx) / globe_r * 1.4) * (globe_r * 0.08)
                    if py >= snow_y:
                        sky = blend(sky, (244, 239, 230, 255), min(1.0, (py - snow_y) * 0.9))

                    # 3-tier Pine Tree
                    tree_hit = False
                    for tier_top, tier_h, half_w, shade in [
                        (cy - globe_r * 0.50, globe_r * 0.44, globe_r * 0.31, (48, 122, 92)),
                        (cy - globe_r * 0.28, globe_r * 0.48, globe_r * 0.40, (36, 98, 74)),
                        (cy - globe_r * 0.04, globe_r * 0.50, globe_r * 0.48, (26, 76, 58)),
                    ]:
                        if tier_top <= py <= tier_top + tier_h:
                            frac = (py - tier_top) / tier_h
                            if abs(px - cx) <= half_w * frac:
                                sky = (shade[0], shade[1], shade[2], 255.0)
                                tree_hit = True

                    # Top golden star
                    star_d = math.hypot(px - cx, py - (cy - globe_r * 0.56))
                    if star_d < globe_r * 0.12:
                        sky = blend(sky, (255, 230, 146, 255), max(0.0, 1.0 - star_d / (globe_r * 0.12)))

                    # Ornament lights on tree
                    for lx, ly, lcol in [
                        (cx - globe_r * 0.12, cy - globe_r * 0.14, (255, 217, 130)),
                        (cx + globe_r * 0.15, cy - globe_r * 0.04, (232, 111, 129)),
                        (cx - globe_r * 0.19, cy + globe_r * 0.16, (130, 232, 198)),
                        (cx + globe_r * 0.08, cy + globe_r * 0.20, (255, 217, 130)),
                        (cx + globe_r * 0.24, cy + globe_r * 0.32, (232, 111, 129)),
                        (cx - globe_r * 0.12, cy + globe_r * 0.34, (255, 217, 130)),
                    ]:
                        dl = math.hypot(px - lx, py - ly)
                        if dl < globe_r * 0.065:
                            sky = blend(sky, (*lcol, 255.0), max(0.0, 1.0 - dl / (globe_r * 0.065)))

                    # Falling snow dots
                    for sx, sy, sr in [
                        (cx - globe_r * 0.56, cy - globe_r * 0.28, 3.2),
                        (cx + globe_r * 0.52, cy - globe_r * 0.34, 2.8),
                        (cx + globe_r * 0.44, cy + globe_r * 0.06, 2.6),
                        (cx - globe_r * 0.46, cy + globe_r * 0.12, 2.8),
                    ]:
                        ds2 = math.hypot(px - sx, py - sy)
                        if ds2 < sr * (size / 256.0):
                            sky = blend(sky, (255, 255, 255, 255), 0.9)

                    col = blend(col, sky, min(1.0, globe_r - dg + 0.8))

                # Gold globe rim
                rim_dist = abs(dg - globe_r)
                if rim_dist < 3.0 * (size / 256.0):
                    rim_a = max(0.0, 1.0 - rim_dist / (3.0 * (size / 256.0)))
                    col = blend(col, (244, 195, 102, 255), rim_a)

            # Wooden snowglobe base
            base_top = cy + globe_r * 0.82
            base_bot = size * 0.89
            if base_top <= py <= base_bot:
                frac = (py - base_top) / max(1.0, base_bot - base_top)
                hw = globe_r * (0.64 + 0.16 * frac)
                if abs(px - cx) <= hw:
                    shade = 0.72 + 0.28 * (1.0 - abs(px - cx) / hw)
                    base_col = (128 * shade, 64 * shade, 50 * shade, 255.0)
                    # Gold trim stripe
                    if abs(py - base_top) < 2.4 * (size / 256.0) or abs(py - base_bot) < 2.2 * (size / 256.0):
                        base_col = (244, 195, 102, 255.0)
                    col = base_col

            buf[y][x] = col

    # Encode RGBA PNG
    raw = bytearray()
    for row in buf:
        raw.append(0)  # filter type 0
        for r, g, b, a in row:
            raw.extend((clamp(r), clamp(g), clamp(b), clamp(a)))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    return png


def write_ico(path, png_frames):
    # ICONDIR header: reserved=0, type=1 (ICO), count=len
    out = bytearray(struct.pack("<HHH", 0, 1, len(png_frames)))
    offset = 6 + 16 * len(png_frames)
    for size, png_data in png_frames:
        w = 0 if size >= 256 else size
        h = 0 if size >= 256 else size
        out.extend(struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, len(png_data), offset))
        offset += len(png_data)
    for _, png_data in png_frames:
        out.extend(png_data)
    with open(path, "wb") as f:
        f.write(out)


if __name__ == "__main__":
    os.makedirs("public", exist_ok=True)
    png256 = render_icon(256)
    png64 = render_icon(64)
    png32 = render_icon(32)

    with open("public/icon.png", "wb") as f:
        f.write(png256)
    write_ico("public/icon.ico", [(256, png256), (64, png64), (32, png32)])
    print("Generated public/icon.png and public/icon.ico successfully!")
