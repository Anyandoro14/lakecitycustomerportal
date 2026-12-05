#!/usr/bin/env python3
"""Regenerate kumvura-orientation-layers.json from UTM Warwick GE Layout.kmz.

Layout (west → east): Lake Chivero | National park | Kumvura stands (K, M, Q).
Oatlands Road sits in the corridor north of the stands (between section O and Q on the GP).
No section K/M/Q labels are emitted — only contextual place names.

Requires: python3 -m venv .venv && .venv/bin/pip install pyproj
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
import zipfile
from pathlib import Path

from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/lib/stand-sales/kumvura-orientation-layers.json"
STANDS_JSON = ROOT / "src/lib/stand-sales/kumvura-promotion-map.json"

OX, OY = 267637.878610107, 8020104.317084447
PIN = (345.92, 1413.19)


def main() -> None:
    kmz = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("KUMVURA_KMZ", ""))
    if not kmz.is_file():
        raise SystemExit("Usage: build-kumvura-orientation-layers.py /path/to/layout.kmz")

    with zipfile.ZipFile(kmz) as zf:
        kml_name = next(n for n in zf.namelist() if n.lower().endswith(".kml"))
        text = zf.read(kml_name).decode("utf-8", errors="ignore")

    trans = Transformer.from_crs("EPSG:4326", "EPSG:32736", always_xy=True)
    stands = json.loads(STANDS_JSON.read_text())["stands"]
    polys = [s["polygon"] for s in stands]
    xs, ys = [], []
    for s in stands:
        for x, y in s["polygon"]:
            xs.append(x)
            ys.append(y)
    minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
    x0 = minx - 320
    lake_right = minx - 120
    park_right = minx - 8

    exterior: list[tuple[tuple[float, float], tuple[float, float]]] = []
    for block in re.findall(r"<coordinates>\s*([^<]+)</coordinates>", text):
        pts = []
        for tok in block.split():
            lon, lat = float(tok.split(",")[0]), float(tok.split(",")[1])
            pts.append(trans.transform(lon, lat))
        if len(pts) != 2:
            continue
        a = (pts[0][0] - OX, pts[0][1] - OY)
        b = (pts[1][0] - OX, pts[1][1] - OY)
        if math.hypot(b[0] - a[0], b[1] - a[1]) < 12:
            continue
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if any(_point_in_poly(mx, my, p) for p in polys):
            continue
        exterior.append((a, b))

    road_centerline = _oatlands_centerline(exterior, minx, maxx, maxy, x0)
    contours = _terrain_contours(exterior, x0, park_right, miny, maxy)

    reserve_top = maxy + 2
    reserve_bot = maxy + 22

    out = {
        "source": "UTM Warwick GE Layout.kmz (LakeCity layout)",
        "transform": {
            "utm_origin_easting": OX,
            "utm_origin_northing": OY,
            "google_maps_pin": {
                "lon": 30.810216266582064,
                "lat": -17.88191021409483,
                "poster": [PIN[0], PIN[1]],
            },
        },
        "textures": {
            "lake": "/media/kumvura-map/lake-context.png",
            "park": "/media/kumvura-map/park-context.png",
        },
        "road_centerline": road_centerline,
        "oatlands_road": [road_centerline] if len(road_centerline) >= 2 else [],
        "road_reserve_fill": [
            [x0, reserve_bot],
            [maxx + 10, reserve_bot],
            [maxx + 10, reserve_top],
            [x0, reserve_top],
        ],
        "terrain_contours": contours,
        "lake_shore": [],
        "lake_fill": [
            [x0, miny - 20],
            [lake_right, miny - 20],
            [lake_right, maxy + 50],
            [x0, maxy + 50],
        ],
        "park_fill": [
            [lake_right, miny - 20],
            [park_right, miny - 20],
            [park_right, maxy + 50],
            [lake_right, maxy + 50],
        ],
        "labels": [
            {
                "id": "oatlands-label",
                "text": "Oatlands Road",
                "x": (minx + maxx) / 2,
                "y": maxy + 48,
                "anchor": "middle",
                "muted": True,
            },
            {
                "id": "lake-label",
                "text": "Lake Chivero",
                "x": x0 + 75,
                "y": maxy - 120,
                "anchor": "start",
                "muted": True,
            },
            {
                "id": "south-cove-label",
                "text": "South Cove",
                "x": x0 + 55,
                "y": miny + 30,
                "anchor": "start",
                "muted": True,
            },
            {
                "id": "tea-gardens-label",
                "text": "Tea Gardens & Boat Station",
                "x": x0 + 45,
                "y": (miny + maxy) / 2 - 40,
                "anchor": "start",
                "muted": True,
            },
            {
                "id": "jetty-label",
                "text": "Jetty",
                "x": lake_right - 25,
                "y": miny + 140,
                "anchor": "end",
                "muted": True,
            },
            {
                "id": "park-label",
                "text": "National park",
                "x": lake_right + 28,
                "y": (miny + maxy) / 2,
                "anchor": "start",
                "muted": True,
            },
        ],
    }
    OUT.write_text(json.dumps(out, indent=2) + "\n")
    print(f"Wrote {OUT} ({len(road_centerline)} road points, {len(contours)} contours)")


def _point_in_poly(x: float, y: float, poly: list[list[float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-18) + x1):
            inside = not inside
    return inside


def _oatlands_centerline(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    minx: float,
    maxx: float,
    maxy: float,
    x0: float,
) -> list[list[float]]:
    y_road_lo, y_road_hi = maxy + 24, maxy + 62
    horiz: list[tuple[tuple[float, float], tuple[float, float]]] = []
    for a, b in exterior:
        my = (a[1] + b[1]) / 2
        if not (y_road_lo <= my <= y_road_hi):
            continue
        if min(a[0], b[0]) < x0 - 20 or max(a[0], b[0]) > maxx + 12:
            continue
        dx, dy = abs(b[0] - a[0]), abs(b[1] - a[1])
        if dy > dx * 1.2:
            continue
        horiz.append((a, b))

    pts: list[tuple[float, float]] = []
    for a, b in horiz:
        pts.extend([a, b])

    seen: dict[tuple[int, int], tuple[float, float]] = {}
    uniq: list[tuple[float, float]] = []
    for p in pts:
        k = (round(p[0] / 8) * 8, round(p[1] / 4) * 4)
        if k in seen:
            continue
        seen[k] = p
        uniq.append(p)
    uniq.sort(key=lambda p: p[0])

    bins: dict[int, list[tuple[float, float]]] = {}
    for p in uniq:
        bx = int(p[0] // 12)
        bins.setdefault(bx, []).append(p)

    centerline = [max(chunk, key=lambda p: p[1]) for bx, chunk in sorted(bins.items())]
    centerline = [p for p in centerline if p[1] <= maxy + 65 and p[0] <= maxx + 5]

    if len(centerline) >= 2:
        avg_y = sum(p[1] for p in centerline) / len(centerline)
        if centerline[0][0] > x0 + 40:
            centerline.insert(0, (x0 + 30, avg_y))
        last_x = centerline[-1][0]
        if last_x < maxx - 40:
            centerline.append((maxx - 15, avg_y))
        elif centerline[-1][1] > avg_y + 12:
            centerline[-1] = (last_x, avg_y)

    return [[round(x, 1), round(y, 1)] for x, y in centerline]


def _terrain_contours(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    x0: float,
    park_right: float,
    miny: float,
    maxy: float,
) -> list[list[list[float]]]:
    contours: list[list[list[float]]] = []
    for a, b in exterior:
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        if length < 80 or length > 400:
            continue
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if mx > park_right + 40 or mx < x0 - 80:
            continue
        if my < miny - 50 or my > maxy + 30:
            continue
        dx, dy = abs(b[0] - a[0]), abs(b[1] - a[1])
        if dy < dx * 0.6:
            continue
        contours.append([[round(a[0], 1), round(a[1], 1)], [round(b[0], 1), round(b[1], 1)]])
        if len(contours) >= 6:
            break
    return contours


if __name__ == "__main__":
    main()