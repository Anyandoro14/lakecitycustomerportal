#!/usr/bin/env python3
"""Build src/lib/stand-sales/lakeview-promotion-map.json for LakeView Park (Sections A & B).

Uses the exact same local-metre coordinate system as KuMvura (UTM Zone 36S / EPSG:32736
minus origin OX=267637.878610107, OY=8020104.317084447; Y increases north).

Usage:
  # Default: uses public/data/master-map/parcels.geojson (19 verified polygons + 16 pending)
  python3 scripts/build-lakeview-map.py

  # When the full 35-stand WGS84 GeoJSON is ready:
  python3 scripts/build-lakeview-map.py --geojson /path/to/lakeview-35-stands.geojson
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PARCELS = ROOT / "public/data/master-map/parcels.geojson"
OUT = ROOT / "src/lib/stand-sales/lakeview-promotion-map.json"

OX = 267637.878610107
OY = 8020104.317084447

# Canonical 35 LakeView Park stands (6 Premium @ $50/sqm, 29 Regular @ $45/sqm)
LAKEVIEW_SPECS = [
    # 6 Premium ($50/sqm)
    {"stand": 3349, "section": "B", "land_use": "Residential LakeView", "area_sqm": 1200, "tier": "premium", "price_per_sqm": 50},
    {"stand": 3359, "section": "B", "land_use": "Residential LakeView", "area_sqm": 1200, "tier": "premium", "price_per_sqm": 50},
    {"stand": 3347, "section": "B", "land_use": "Residential LakeView", "area_sqm": 1469, "tier": "premium", "price_per_sqm": 50},
    {"stand": 3124, "section": "A", "land_use": "Residential Golf Estate", "area_sqm": 1250, "tier": "premium", "price_per_sqm": 50},
    {"stand": 3125, "section": "A", "land_use": "Residential Golf Estate", "area_sqm": 1250, "tier": "premium", "price_per_sqm": 50},
    {"stand": 3130, "section": "A", "land_use": "Residential Golf Estate", "area_sqm": 1250, "tier": "premium", "price_per_sqm": 50},
    # 29 Regular ($45/sqm, Section B, 1,200 sqm)
    *[
        {"stand": n, "section": "B", "land_use": "Residential", "area_sqm": 1200, "tier": "regular", "price_per_sqm": 45}
        for n in [
            3449, 3450, 3451, 3452,
            3454, 3455, 3456, 3457, 3458, 3459, 3460, 3461, 3462, 3463, 3464,
            3479, 3480, 3481, 3482, 3483, 3484, 3485, 3486, 3487,
            3491, 3492, 3493, 3494, 3495,
        ]
    ],
]
SPEC_BY_STAND = {item["stand"]: item for item in LAKEVIEW_SPECS}


def _make_projector():
    try:
        from pyproj import Transformer  # type: ignore

        trans = Transformer.from_crs("EPSG:4326", "EPSG:32736", always_xy=True)

        def project(lon: float, lat: float) -> tuple[float, float]:
            e, n = trans.transform(lon, lat)
            return round(e - OX, 2), round(n - OY, 2)

        return project
    except Exception:
        # Closed-form WGS84 -> UTM Zone 36S (EPSG:32736), <1 mm error vs pyproj
        a = 6378137.0
        f = 1 / 298.257223563
        e2 = 2 * f - f * f
        e_prime2 = e2 / (1 - e2)
        k0 = 0.9996
        lon0 = math.radians(33.0)

        def project(lon_deg: float, lat_deg: float) -> tuple[float, float]:
            lat = math.radians(lat_deg)
            lon = math.radians(lon_deg)
            N = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
            T = math.tan(lat) ** 2
            C = e_prime2 * math.cos(lat) ** 2
            A = math.cos(lat) * (lon - lon0)
            M = a * (
                (1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * lat
                - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * lat)
                + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * lat)
                - (35 * e2**3 / 3072) * math.sin(6 * lat)
            )
            easting = 500000.0 + k0 * N * (
                A
                + (1 - T + C) * A**3 / 6
                + (5 - 18 * T + T**2 + 72 * C - 58 * e_prime2) * A**5 / 120
            )
            northing = 10000000.0 + k0 * (
                M
                + N * math.tan(lat) * (
                    A**2 / 2
                    + (5 - T + 9 * C + 4 * C**2) * A**4 / 24
                    + (61 - 58 * T + T**2 + 600 * C - 330 * e_prime2) * A**6 / 720
                )
            )
            return round(easting - OX, 2), round(northing - OY, 2)

        return project


def extract_ring(geom: dict, project) -> list[list[float]]:
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    if gtype == "Polygon":
        ring = coords[0] if coords else []
    elif gtype == "MultiPolygon":
        ring = coords[0][0] if coords and coords[0] else []
    else:
        return []
    pts = [[*project(float(pt[0]), float(pt[1]))] for pt in ring]
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def stand_number_from_props(props: dict) -> int | None:
    for key in ("stand_number", "stand", "standNumber", "ST_NUM", "name"):
        raw = props.get(key)
        if raw is None:
            continue
        try:
            return int(str(raw).strip())
        except ValueError:
            continue
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--geojson", type=Path, default=None, help="Optional WGS84 GeoJSON with all 35 LakeView stand polygons")
    parser.add_argument("--parcels", type=Path, default=DEFAULT_PARCELS, help="Base parcels.geojson for Section A & B context")
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()

    project = _make_projector()
    override_polys: dict[int, list[list[float]]] = {}
    if args.geojson and args.geojson.is_file():
        gj = json.loads(args.geojson.read_text(encoding="utf-8"))
        for feat in gj.get("features", []):
            sn = stand_number_from_props(feat.get("properties") or {})
            if sn in SPEC_BY_STAND:
                ring = extract_ring(feat.get("geometry") or {}, project)
                if len(ring) >= 3:
                    override_polys[sn] = ring

    parcels = json.loads(args.parcels.read_text(encoding="utf-8"))
    parcel_polys: dict[int, list[list[float]]] = {}
    context_stands: list[dict] = []

    for feat in parcels.get("features", []):
        props = feat.get("properties") or {}
        phase = str(props.get("phase") or "").strip().upper()
        sn = stand_number_from_props(props)
        ring = extract_ring(feat.get("geometry") or {}, project)
        if len(ring) < 3:
            continue
        if sn in SPEC_BY_STAND:
            parcel_polys[sn] = ring
        elif phase in ("A", "B"):
            context_stands.append({
                "stand": sn if sn is not None else -1 - len(context_stands),
                "section": phase,
                "display_section": phase,
                "status": "not_available",
                "selectable": False,
                "label": str(sn) if sn is not None else "",
                "polygon": ring,
                "polygon_pending": False,
            })

    release_stands: list[dict] = []
    verified_count = 0
    pending_stands: list[int] = []

    for spec in LAKEVIEW_SPECS:
        sn = spec["stand"]
        ring = override_polys.get(sn) or parcel_polys.get(sn)
        has_poly = bool(ring and len(ring) >= 3)
        if has_poly:
            verified_count += 1
        else:
            pending_stands.append(sn)
        release_stands.append({
            "stand": sn,
            "section": spec["section"],
            "display_section": spec["section"],
            "status": "available",
            "selectable": True,
            "label": str(sn),
            "tier": spec["tier"],
            "price_per_sqm": spec["price_per_sqm"],
            "area_sqm": spec["area_sqm"],
            "land_use": spec["land_use"],
            "polygon": ring if has_poly else [],
            "polygon_pending": not has_poly,
        })

    payload = {
        "title": "LakeView Park release",
        "estate": "lakeview",
        "coordinate_note": "Polygons are in the Lovable land-for-sale metre coordinates (EPSG:32736 minus OX=267637.878610107, OY=8020104.317084447). Do not invert y; y increases north.",
        "utm_origin": {"easting": OX, "northing": OY},
        "polygon_coverage": {
            "total": len(LAKEVIEW_SPECS),
            "verified": verified_count,
            "pending": pending_stands,
        },
        "legend": [
            {"status": "available", "label": "Available ($45/m²)", "fill": "#1f7a46", "edge": "#145c34"},
            {"status": "premium", "label": "Premium ($50/m²)", "fill": "#c98b2c", "edge": "#f3d08a"},
            {"status": "not_available", "label": "Not available", "fill": "#d4534c", "edge": "#9a332e"},
        ],
        "promotion_stands": [spec["stand"] for spec in LAKEVIEW_SPECS],
        "stands": release_stands + context_stands,
    }

    args.out.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {args.out}: {verified_count}/{len(LAKEVIEW_SPECS)} LakeView polygons verified, {len(pending_stands)} pending, {len(context_stands)} context parcels.")


if __name__ == "__main__":
    main()
