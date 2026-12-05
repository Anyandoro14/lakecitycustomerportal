#!/usr/bin/env python3
"""Regenerate kumvura-orientation-layers.json from UTM Warwick GE Layout.kmz.

Requires: python3 -m venv .venv && .venv/bin/pip install pyproj
Input KMZ: pass path as argv[1] or set KUMVURA_KMZ.
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/lib/stand-sales/kumvura-orientation-layers.json"
STANDS_JSON = ROOT / "src/lib/stand-sales/kumvura-promotion-map.json"

OX, OY = 267637.878610107, 8020104.317084447
PIN = (345.92, 1413.19)
CHURCH = (66.74, 1360.08)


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
    pad = 380
    x0, x1 = minx - pad, maxx + pad
    y0, y1 = miny - pad, maxy + pad

    blocks = re.findall(r"<coordinates>\s*([^<]+)</coordinates>", text)
    exterior: list[tuple[tuple[float, float], tuple[float, float]]] = []
    for block in blocks:
        pts = []
        for tok in block.split():
            lon, lat = float(tok.split(",")[0]), float(tok.split(",")[1])
            pts.append(trans.transform(lon, lat))
        if len(pts) != 2:
            continue
        a = (pts[0][0] - OX, pts[0][1] - OY)
        b = (pts[1][0] - OX, pts[1][1] - OY)
        if math.hypot(b[0] - a[0], b[1] - a[1]) < 15:
            continue
        if min(a[0], b[0]) < x0 or max(a[0], b[0]) > x1 or min(a[1], b[1]) < y0 or max(a[1], b[1]) > y1:
            continue
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if any(_point_in_poly(mx, my, p) for p in polys):
            continue
        exterior.append((a, b))

    roads = _oatlands_chains(exterior, minx, maxx, miny, maxy)
    lake_shore = _lake_shore(exterior, miny, maxx)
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
            [maxx + 35, miny - 65],
            [maxx + 10, miny - 240],
            [minx - 35, miny - 200],
            [minx - 85, miny - 40],
        ],
        "park_fill": [
            [x0, miny - 5],
            [minx + 22, miny - 5],
            [minx + 8, maxy + 12],
            [x0, maxy + 12],
        ],
        "labels": [
            {"id": "oatlands-label", "text": "Oatlands Road", "x": 210, "y": 1478, "anchor": "start"},
            {"id": "lake-label", "text": "Lake Chivero", "x": maxx - 40, "y": miny - 110, "anchor": "end"},
            {"id": "park-label", "text": "National park", "x": -180.0, "y": miny + 180, "anchor": "start"},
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


def _near_oatlands(mx: float, my: float, maxy: float, maxx: float) -> bool:
    if math.hypot(mx - PIN[0], my - PIN[1]) < 260:
        return True
    if math.hypot(mx - CHURCH[0], my - CHURCH[1]) < 260:
        return True
    return my > maxy - 70 and mx < maxx * 0.45


def _oatlands_chains(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    minx: float,
    maxx: float,
    miny: float,
    maxy: float,
) -> list[list[list[float]]]:
    edges = [(a, b) for a, b in exterior if _near_oatlands((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, maxy, maxx)]
    adj: dict[tuple[float, float], set[tuple[float, float]]] = defaultdict(set)
    for a, b in edges:
        ka, kb = (round(a[0]), round(a[1])), (round(b[0]), round(b[1]))
        adj[ka].add(kb)
        adj[kb].add(ka)

    visited: set[tuple[tuple[float, float], tuple[float, float]]] = set()

    def walk_chain(start: tuple[float, float], prev: tuple[float, float] | None = None) -> list[tuple[float, float]]:
        chain = [start]
        cur = start
        while True:
            nbrs = [n for n in adj[cur] if n != prev]
            if len(nbrs) != 1:
                break
            nxt = nbrs[0]
            edge = tuple(sorted((cur, nxt)))
            if edge in visited:
                break
            visited.add(edge)
            chain.append(nxt)
            prev, cur = cur, nxt
        return chain

    chains: list[list[tuple[float, float]]] = []
    for a, b in edges:
        for ka, kb in ((round(a[0]), round(a[1])), (round(b[0]), round(b[1]))):
            edge = tuple(sorted((ka, kb)))
            if edge in visited:
                continue
            visited.add(edge)
            chain = walk_chain(ka, kb) + walk_chain(kb, ka)[1:]
            if len(chain) >= 2:
                chains.append(chain)

    roads: list[list[list[float]]] = []
    for c in chains:
        near = min(math.hypot(x - PIN[0], y - PIN[1]) for x, y in c)
        church = min(math.hypot(x - CHURCH[0], y - CHURCH[1]) for x, y in c)
        if min(near, church) > 240:
            continue
        mx = sum(p[0] for p in c) / len(c)
        my = sum(p[1] for p in c) / len(c)
        if minx + 120 < mx < maxx - 120 and miny + 80 < my < maxy - 40:
            continue
        roads.append([[float(x), float(y)] for x, y in c])
    return roads


def _lake_shore(
    exterior: list[tuple[tuple[float, float], tuple[float, float]]],
    miny: float,
    maxx: float,
) -> list[list[list[float]]]:
    shore: list[list[list[float]]] = []
    for a, b in sorted(exterior, key=lambda ab: math.hypot(ab[1][0] - ab[0][0], ab[1][1] - ab[0][1]), reverse=True):
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        if length < 45:
            break
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if my > miny + 30 or mx > maxx + 30:
            continue
        shore.append([[round(a[0], 1), round(a[1], 1)], [round(b[0], 1), round(b[1], 1)]])
        if len(shore) >= 7:
            break
    return shore


if __name__ == "__main__":
    main()