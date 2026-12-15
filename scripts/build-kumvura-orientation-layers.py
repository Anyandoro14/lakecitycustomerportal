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

# Metres north of the Kumvura stand edge (approved GP: ~35 m road reserve + 30 m road).
RESERVE_DEPTH_M = 18.0
ROAD_CENTER_ABOVE_RESERVE_M = 11.0
ENVELOPE_STEP_M = 10.0
ENVELOPE_SMOOTH_WINDOW = 9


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

    church_east = max(
        (max(x for x, _ in s["polygon"]) for s in stands if s.get("status") == "church"),
        default=minx,
    )
    road_west = max(park_right + 8, church_east + 4)
    envelope = _stand_north_envelope(stands, road_west, maxx + 8, ENVELOPE_STEP_M)
    envelope = _smooth_envelope(envelope, ENVELOPE_SMOOTH_WINDOW)
    road_centerline, road_reserve_fill = _road_corridor_from_envelope(
        envelope, RESERVE_DEPTH_M, ROAD_CENTER_ABOVE_RESERVE_M
    )
    contours = _terrain_contours(exterior, x0, park_right, miny, maxy)

    mid = road_centerline[len(road_centerline) // 2]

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
            "lake": "/media/kumvura-map/lake-context.webp",
            "park": "/media/kumvura-map/park-context.webp",
        },
        "road_west_clip": road_west,
        "road_centerline": road_centerline,
        "oatlands_road": [road_centerline] if len(road_centerline) >= 2 else [],
        "road_reserve_fill": road_reserve_fill,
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
                "x": mid[0],
                "y": mid[1] + 6,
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


def _stand_north_envelope(
    stands: list[dict],
    x_min: float,
    x_max: float,
    step: float,
) -> list[tuple[float, float]]:
    """Upper edge of Kumvura stands (church excluded), sampled along X."""
    polys = [s["polygon"] for s in stands if s.get("status") != "church"]
    half = step * 0.55
    envelope: list[tuple[float, float]] = []
    x = x_min
    while x <= x_max + 0.01:
        best = -1e9
        for poly in polys:
            n = len(poly)
            for i in range(n):
                x1, y1 = poly[i]
                x2, y2 = poly[(i + 1) % n]
                xmin_seg, xmax_seg = min(x1, x2), max(x1, x2)
                if xmin_seg - 0.05 <= x <= xmax_seg + 0.05:
                    if abs(x2 - x1) < 1e-9:
                        best = max(best, max(y1, y2))
                    else:
                        t = (x - x1) / (x2 - x1)
                        if -0.02 <= t <= 1.02:
                            y = y1 + t * (y2 - y1)
                            best = max(best, y)
            for px, py in poly:
                if abs(px - x) <= half:
                    best = max(best, py)
        if best > -1e8:
            envelope.append((x, best))
        x += step
    return envelope


def _smooth_envelope(points: list[tuple[float, float]], window: int) -> list[tuple[float, float]]:
    if len(points) < 3 or window < 3:
        return points
    w = max(3, window | 1)
    half = w // 2
    out: list[tuple[float, float]] = []
    for i, (x, _) in enumerate(points):
        lo = max(0, i - half)
        hi = min(len(points), i + half + 1)
        ys = [points[j][1] for j in range(lo, hi)]
        out.append((x, sum(ys) / len(ys)))
    return out


def _road_corridor_from_envelope(
    envelope: list[tuple[float, float]],
    reserve_depth: float,
    road_center_above_reserve: float,
) -> tuple[list[list[float]], list[list[float]]]:
    if len(envelope) < 2:
        return [], []

    bottom = [(round(x, 1), round(y, 1)) for x, y in envelope]
    top = [(x, y + reserve_depth) for x, y in envelope]
    center = [
        [round(x, 1), round(y + reserve_depth + road_center_above_reserve, 1)] for x, y in envelope
    ]
    reserve_ring = [[x, y] for x, y in bottom] + [[round(x, 1), round(y, 1)] for x, y in reversed(top)]
    return center, reserve_ring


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