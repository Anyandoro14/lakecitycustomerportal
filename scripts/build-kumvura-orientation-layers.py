#!/usr/bin/env python3
"""Regenerate kumvura-orientation-layers.json from UTM Warwick GE Layout.kmz.

Layout (west → east): Lake Chivero | National park | Kumvura stands.
Oatlands Road follows northern exterior linework along the top of the map.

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

    roads = _oatlands_segments(exterior, minx, maxx, miny, maxy, x0)
    lake_shore = _boundary_shore(exterior, lake_right, park_right, miny, maxy)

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
        "oatlands_road": roads,
        "lake_shore": lake_shore,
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
                "y": maxy + 58,
                "anchor": "middle",
            },
            {
                "id": "lake-label",
                "text": "Lake Chivero",
                "x": x0 + 85,
                "y": (miny + maxy) / 2,
                "anchor": "start",
            },
            {
                "id": "park-label",
                "text": "National park",
                "x": lake_right + 35,
                "y": (miny + maxy) / 2,
                "anchor": "start",
            },
        ],
    }
    OUT.write_text(json.dumps(out, indent=2) + "\n")
    print(f"Wrote {OUT}")


def _point_in_poly(x: float, y: float, poly: list[list[float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-18) + x1):
            inside = not inside
    return inside


def _oatlands_segments(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    minx: float,
    maxx: float,
    miny: float,
    maxy: float,
    x0: float,
) -> list[list[list[float]]]:
    segments: list[list[list[float]]] = []
    for a, b in exterior:
        y1, y2 = a[1], b[1]
        if max(y1, y2) < maxy + 8:
            continue
        if min(y1, y2) > maxy + 95:
            continue
        if max(a[0], b[0]) < x0 or min(a[0], b[0]) > maxx + 20:
            continue
        hi, lo = max(y1, y2), min(y1, y2)
        if hi < maxy + 22 or lo < maxy - 8:
            continue
        dx, dy = abs(b[0] - a[0]), abs(b[1] - a[1])
        if dy > dx * 3 and lo < maxy + 5:
            continue
        segments.append([[round(a[0], 1), round(a[1], 1)], [round(b[0], 1), round(b[1], 1)]])
    return segments


def _boundary_shore(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    lake_right: float,
    park_right: float,
    miny: float,
    maxy: float,
) -> list[list[list[float]]]:
    shore: list[list[list[float]]] = []
    for a, b in exterior:
        if math.hypot(b[0] - a[0], b[1] - a[1]) < 22:
            continue
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if not (miny - 35 < my < maxy + 30):
            continue
        if abs(mx - lake_right) < 40 or abs(mx - park_right) < 30:
            shore.append([[round(a[0], 1), round(a[1], 1)], [round(b[0], 1), round(b[1], 1)]])
        if len(shore) >= 8:
            break
    return shore


if __name__ == "__main__":
    main()