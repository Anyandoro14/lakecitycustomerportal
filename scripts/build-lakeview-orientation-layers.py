#!/usr/bin/env python3
"""Generate lakeview-orientation-layers.json from public/data/master-map/*.geojson.

Uses pure-Python WGS84 -> UTM Zone 36S (EPSG:32736) Transverse Mercator math
anchored at the exact Lovable land-for-sale metre origin:
  OX = 267637.878610107, OY = 8020104.317084447

Outputs geo-aligned orientation context around LakeView Park (Sections A & B):
  - Neighboring Section A & B context parcels (excluding the 35 release stands)
  - 6-Hole Golf Course valley fairway zone + real streams + POI anchor
  - Lake Chivero & ~400 m wooded green belt NW context band + pointer
  - Estate roads (lakecity_roads.geojson + roads_survey.geojson)
  - 1 m elevation contours (every 2 m, simplified)
"""
from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "public/data/master-map"
MAP_JSON = ROOT / "src/lib/stand-sales/lakeview-promotion-map.json"
OUT = ROOT / "src/lib/stand-sales/lakeview-orientation-layers.json"

OX, OY = 267637.878610107, 8020104.317084447

# Tight framing around all 33 plotted LakeView stands + Golf Course valley + NW Lake Chivero green belt
WINDOW = {
    "minX": 540.0,
    "maxX": 2140.0,
    "minY": 1620.0,
    "maxY": 2440.0,
}

# Margin for clipping geometries cleanly past edges
CLIP = {
    "minX": WINDOW["minX"] - 40.0,
    "maxX": WINDOW["maxX"] + 40.0,
    "minY": WINDOW["minY"] - 40.0,
    "maxY": WINDOW["maxY"] + 40.0,
}


def wgs84_to_local(lon_deg: float, lat_deg: float) -> tuple[float, float]:
    a = 6378137.0
    f = 1.0 / 298.257223563
    e2 = 2.0 * f - f * f
    ep2 = e2 / (1.0 - e2)
    k0 = 0.9996
    lon0 = math.radians(33.0)

    lat = math.radians(lat_deg)
    lon = math.radians(lon_deg)
    sin_lat = math.sin(lat)
    cos_lat = math.cos(lat)
    tan_lat = math.tan(lat)

    N = a / math.sqrt(1.0 - e2 * sin_lat * sin_lat)
    T = tan_lat * tan_lat
    C = ep2 * cos_lat * cos_lat
    A = cos_lat * (lon - lon0)

    M = a * (
        (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0) * lat
        - (3.0 * e2 / 8.0 + 3.0 * e2**2 / 32.0 + 45.0 * e2**3 / 1024.0) * math.sin(2.0 * lat)
        + (15.0 * e2**2 / 256.0 + 45.0 * e2**3 / 1024.0) * math.sin(4.0 * lat)
        - (35.0 * e2**3 / 3072.0) * math.sin(6.0 * lat)
    )

    easting = 500000.0 + k0 * N * (
        A
        + (1.0 - T + C) * A**3 / 6.0
        + (5.0 - 18.0 * T + T**2 + 72.0 * C - 58.0 * ep2) * A**5 / 120.0
    )
    northing = 10000000.0 + k0 * (
        M
        + N * tan_lat * (
            A**2 / 2.0
            + (5.0 - T + 9.0 * C + 4.0 * C**2) * A**4 / 24.0
            + (61.0 - 58.0 * T + T**2 + 600.0 * C - 330.0 * ep2) * A**6 / 720.0
        )
    )
    return (round(easting - OX, 1), round(northing - OY, 1))


def in_clip(x: float, y: float) -> bool:
    return CLIP["minX"] <= x <= CLIP["maxX"] and CLIP["minY"] <= y <= CLIP["maxY"]


def extract_lines(geom: dict) -> list[list[tuple[float, float]]]:
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    lines: list[list[tuple[float, float]]] = []
    if gtype == "LineString":
        lines.append([wgs84_to_local(c[0], c[1]) for c in coords])
    elif gtype == "MultiLineString":
        for part in coords:
            lines.append([wgs84_to_local(c[0], c[1]) for c in part])
    elif gtype == "Polygon":
        if coords:
            lines.append([wgs84_to_local(c[0], c[1]) for c in coords[0]])
    elif gtype == "MultiPolygon":
        for poly in coords:
            if poly:
                lines.append([wgs84_to_local(c[0], c[1]) for c in poly[0]])
    return lines


def clip_polyline(pts: list[tuple[float, float]], min_step: float = 4.0) -> list[list[list[float]]]:
    """Keep contiguous runs inside CLIP and simplify points closer than min_step m."""
    runs: list[list[list[float]]] = []
    cur: list[list[float]] = []
    for x, y in pts:
        if in_clip(x, y):
            if not cur or math.hypot(x - cur[-1][0], y - cur[-1][1]) >= min_step:
                cur.append([x, y])
        else:
            if len(cur) >= 2:
                runs.append(cur)
            cur = []
    if len(cur) >= 2:
        runs.append(cur)
    return runs


def main() -> None:
    map_data = json.loads(MAP_JSON.read_text(encoding="utf-8"))
    release_ids = {int(s["stand"]) for s in map_data["stands"] if s.get("selectable")}

    # 1. POIs (find Golf Course exact anchor)
    pois_gj = json.loads((DATA_DIR / "lakecity_pois.geojson").read_text(encoding="utf-8"))
    golf_anchor = [861.8, 1755.2]
    for feat in pois_gj.get("features", []):
        props = feat.get("properties") or {}
        if props.get("NAME") == "LakeCity Golf Course" and feat.get("geometry", {}).get("type") == "Point":
            c = feat["geometry"]["coordinates"]
            golf_anchor = list(wgs84_to_local(c[0], c[1]))

    # 2. Neighboring context parcels inside CLIP (excluding release stands)
    parcels_gj = json.loads((DATA_DIR / "parcels.geojson").read_text(encoding="utf-8"))
    context_parcels: list[list[list[float]]] = []
    for feat in parcels_gj.get("features", []):
        props = feat.get("properties") or {}
        raw_sn = props.get("stand_number") or props.get("STAND_NO") or props.get("stand") or props.get("Stand")
        try:
            sn = int(str(raw_sn).strip()) if raw_sn is not None else None
        except ValueError:
            sn = None
        if sn is not None and sn in release_ids:
            continue
        for ring in extract_lines(feat.get("geometry") or {}):
            if len(ring) < 3:
                continue
            cx = sum(p[0] for p in ring) / len(ring)
            cy = sum(p[1] for p in ring) / len(ring)
            if in_clip(cx, cy):
                # Drop closing duplicate vertex for compact SVG polygon points
                pts = ring[:-1] if len(ring) > 3 and ring[0] == ring[-1] else ring
                # Skip golf-course / open-space polygons so landmark zones stay visible.
                area = 0.0
                for i in range(len(pts)):
                    x1, y1 = pts[i]
                    x2, y2 = pts[(i + 1) % len(pts)]
                    area += x1 * y2 - x2 * y1
                if abs(area) / 2.0 > 5000:
                    continue
                context_parcels.append([[p[0], p[1]] for p in pts])

    # 3. Estate roads (lakecity_roads + roads_survey)
    roads: list[list[list[float]]] = []
    for fname in ("lakecity_roads.geojson", "roads_survey.geojson"):
        gj = json.loads((DATA_DIR / fname).read_text(encoding="utf-8"))
        for feat in gj.get("features", []):
            for line in extract_lines(feat.get("geometry") or {}):
                roads.extend(clip_polyline(line, min_step=6.0))

    # 4. Streams (creek running through the golf valley)
    streams: list[list[list[float]]] = []
    streams_gj = json.loads((DATA_DIR / "streams.geojson").read_text(encoding="utf-8"))
    for feat in streams_gj.get("features", []):
        for line in extract_lines(feat.get("geometry") or {}):
            streams.extend(clip_polyline(line, min_step=5.0))

    # 5. 1 m Elevation Contours (keep every 2 m elevation for clean readability & small JSON)
    contours: list[list[list[float]]] = []
    contours_gj = json.loads((DATA_DIR / "contours_1m.geojson").read_text(encoding="utf-8"))
    for idx, feat in enumerate(contours_gj.get("features", [])):
        props = feat.get("properties") or {}
        elev = props.get("ELEV") or props.get("elevation") or props.get("Contour") or props.get("Z")
        if elev is not None:
            try:
                if int(round(float(elev))) % 2 != 0:
                    continue
            except (ValueError, TypeError):
                pass
        elif idx % 2 != 0:
            continue
        for line in extract_lines(feat.get("geometry") or {}):
            contours.extend(clip_polyline(line, min_step=14.0))

    # 6. Styled NW Lake Chivero & ~400 m Wooded Green Belt context polygons
    # Real Lake Chivero shoreline sits ~400 m NW (y ~ 2580..2915, x ~ -200..1076);
    # we frame a geo-directional NW shoreline & wooded park buffer band in the upper-left corner
    # matching KuMvura's exact map language.
    lake_fill = [
        [500.0, 2480.0],
        [1020.0, 2480.0],
        [930.0, 2415.0],
        [810.0, 2365.0],
        [690.0, 2320.0],
        [585.0, 2265.0],
        [500.0, 2210.0],
    ]
    lake_shore = [
        [[500.0, 2210.0], [585.0, 2265.0]],
        [[585.0, 2265.0], [690.0, 2320.0]],
        [[690.0, 2320.0], [810.0, 2365.0]],
        [[810.0, 2365.0], [930.0, 2415.0]],
        [[930.0, 2415.0], [1020.0, 2480.0]],
    ]
    park_fill = [
        [500.0, 2210.0],
        [585.0, 2265.0],
        [690.0, 2320.0],
        [810.0, 2365.0],
        [930.0, 2415.0],
        [1020.0, 2480.0],
        [1360.0, 2480.0],
        [1230.0, 2385.0],
        [1060.0, 2310.0],
        [890.0, 2235.0],
        [720.0, 2150.0],
        [500.0, 2040.0],
    ]

    # 7. 6-Hole Golf Course valley fairway zone anchored on real POI (861.8, 1755.2)
    gx, gy = golf_anchor
    golf_fairway_fill = [
        [round(gx - 280, 1), round(gy - 110, 1)],
        [round(gx - 240, 1), round(gy + 85, 1)],
        [round(gx - 95, 1), round(gy + 190, 1)],
        [round(gx + 85, 1), round(gy + 215, 1)],
        [round(gx + 210, 1), round(gy + 115, 1)],
        [round(gx + 250, 1), round(gy - 40, 1)],
        [round(gx + 165, 1), round(gy - 145, 1)],
        [round(gx - 40, 1), round(gy - 155, 1)],
    ]
    golf_ponds = [
        [
            [round(gx - 70, 1), round(gy + 20, 1)],
            [round(gx - 25, 1), round(gy + 42, 1)],
            [round(gx + 15, 1), round(gy + 25, 1)],
            [round(gx - 5, 1), round(gy - 8, 1)],
            [round(gx - 55, 1), round(gy - 10, 1)],
        ],
        [
            [round(gx + 75, 1), round(gy - 45, 1)],
            [round(gx + 115, 1), round(gy - 25, 1)],
            [round(gx + 132, 1), round(gy - 55, 1)],
            [round(gx + 95, 1), round(gy - 78, 1)],
            [round(gx + 68, 1), round(gy - 65, 1)],
        ],
    ]
    golf_routing = [
        [round(gx - 180, 1), round(gy - 45, 1)],
        [round(gx - 110, 1), round(gy + 80, 1)],
        [round(gx + 25, 1), round(gy + 135, 1)],
        [round(gx + 155, 1), round(gy + 50, 1)],
        [round(gx + 115, 1), round(gy - 90, 1)],
        [round(gx - 55, 1), round(gy - 95, 1)],
    ]

    payload = {
        "source": "public/data/master-map/*.geojson (UTM 36S local metres)",
        "window": WINDOW,
        "textures": {
            "lake": "/media/kumvura-map/lake-context.webp",
            "park": "/media/kumvura-map/park-context.webp",
        },
        "lake_fill": lake_fill,
        "lake_shore": lake_shore,
        "park_fill": park_fill,
        "golf_anchor": [round(gx, 1), round(gy, 1)],
        "golf_fairway_fill": golf_fairway_fill,
        "golf_ponds": golf_ponds,
        "golf_routing": golf_routing,
        "context_parcels": context_parcels,
        "roads": roads,
        "streams": streams,
        "contours": contours,
        "labels": [
            {"id": "lake", "text": "LAKE CHIVERO", "subtext": "~400 m NW", "at": [690.0, 2385.0]},
            {"id": "park", "text": "~400 m WOODED GREEN BELT", "subtext": "Recreational Park Buffer", "at": [870.0, 2275.0]},
            {"id": "golf", "text": "6-HOLE GOLF COURSE", "subtext": "Par 22 Valley Vision", "at": [round(gx, 1), round(gy - 35, 1)]},
            {"id": "section-a", "text": "SECTION A · GOLF ESTATE", "at": [1160.0, 1985.0]},
            {"id": "section-b", "text": "SECTION B · LAKEVIEW RIDGE", "at": [1680.0, 2295.0]},
        ],
    }

    OUT.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    size_kb = OUT.stat().st_size / 1024.0
    print(
        f"Wrote {OUT} ({size_kb:.1f} KB): "
        f"{len(context_parcels)} context parcels, {len(roads)} road segments, "
        f"{len(streams)} streams, {len(contours)} contours, golf_anchor={golf_anchor}"
    )


if __name__ == "__main__":
    main()
