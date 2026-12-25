#!/usr/bin/env python3
"""Rebuild repaired 8.1H booth_blocks.json and 45°-rectilinear primary_zones.json.

Stage 1 (idempotent, 8.1H only):
  - Extend truncated 8.1H doujin block ends in-place without bridging across pillars
    or narrowing adjacent aisles.
  - Add missing single-lane 8.1H doujin strips (捌EE67-83, 捌VV83-99, 捌N67-85,
    捌戊83-100, 捌壬51-53).
  - Non-8.1H blocks and 8.1H's special block (CPG01) remain untouched.

Stage 2 (all 5 doujin halls: 1.1H, 2.1H, 3H, 4.1H, 8.1H):
  - Partition each physical booth island in the 45°-rotated orthonormal booth-grid
    frame: a = (x + y) / sqrt(2), b = (y - x) / sqrt(2).
  - Expand multi-slot booth codes (e.g. 壹A70-A72, 捌X39捌X40, 捌壬51-53).
  - Keep unzoned booths as first-class separators and omit their cells from output.
  - Split any interior holes along hairline 45° orthogonal strips so exterior-only
    SVG paths never re-cover unzoned booths.
  - Emit exact public/data/primary_zones.json schema with deterministic 8-coloring.

Usage:
  python scripts/rebuild_zones.py
  python scripts/rebuild_zones.py --qa
"""

from __future__ import annotations

import argparse
import json
import math
import re
from collections import defaultdict
from pathlib import Path

from shapely.geometry import GeometryCollection, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CIRCLES_PATH = ROOT / "public" / "data" / "circles.json"
BLOCKS_PATH = ROOT / "public" / "data" / "booth_blocks.json"
ZONES_PATH = ROOT / "public" / "data" / "primary_zones.json"
MAP_TS_PATH = ROOT / "src" / "data" / "map.ts"
QA_DIR = ROOT / "research" / "logo" / "booth_qa"

HALLS = ["1.1H", "2.1H", "3H", "4.1H", "8.1H"]
FLAG_ALIPAY = 1
FLAG_STAMP = 2
ZONE_TONE_COUNT = 8

SQRT2 = math.sqrt(2.0)
PITCH = 1.273
END_CAP = 0.71
SINGLE_HALF_W = 1.90
SPINE_HALF = 1.90
GAP_BREAK = 3.2
MIN_PIECE_AREA = 0.5
FALLBACK_DIST = 2.5

# Verbatim copy of PRIMARY_ZONE_ALIASES from src/lib/boothData.ts
PRIMARY_ZONE_ALIASES: dict[str, str] = {
    # 1.1H Fig-10 synthetic labels & variants
    "创作者特别展区": "创摊",
    "开发者创摊": "独立游戏",
    "独立游戏展位": "独立游戏",
    "独立游戏特别展区": "独立游戏",
    "国漫二创专区": "国漫二创",
    "女神异闻录5【秀尽学園高校】": "女神异闻录5",
    # 2.1H variants
    "Re:0从零开始的异世界生活": "Re:0",
    "灌篮": "灌篮高手",
    "金牌得主medalist": "金牌得主",
    "海外乙女向作品": "海外乙女",
    # 3H variants
    "三国专区": "三国",
    "盗墓笔记专区": "盗墓笔记",
    "剑网3 大唐街区": "剑网3",
    "乐元素ES": "ES",
    "DRB中王区韻踏闘技賽": "DRB",
    # 4.1H variants
    "王者荣耀(游戏角色二创专区)": "王者荣耀",
    "英雄联盟(游戏角色二创专区)": "英雄联盟",
    "DMC鬼泣": "DMC",
    "transformers变形金刚": "TF",
    "lukejamie星酒街道": "CAPCOM CARNIVAL卡普空综合专区",
    "欧美联盟": "欧美",
    "三角洲行动": "电子游戏衍生",
    # 8.1H variants
    "变身！特摄专区": "特摄",
    "世界计划【啤酒烧烤一条街】": "世界计划",
    "泛VOCALOID合成音声专区": "泛Vocaloid",
}


def normalize_primary_zone(zone: str | None) -> str:
    raw = (zone or "").strip()
    if not raw:
        return ""
    stripped = re.sub(r"^CP33[-－—]\s*", "", raw, flags=re.I)
    primary = stripped.split("-")[0].strip()
    if raw != stripped:
        primary = re.sub(r"特别企划$", "", primary).strip()
    primary = PRIMARY_ZONE_ALIASES.get(primary, primary)
    if not primary or primary == "未分区":
        return ""
    return primary


def hash_zone_name(name: str) -> int:
    h = 2166136261
    for ch in name:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h % ZONE_TONE_COUNT


def to_rot(x: float, y: float) -> tuple[float, float]:
    return (x + y) / SQRT2, (y - x) / SQRT2


def from_rot(a: float, b: float) -> tuple[float, float]:
    return (a - b) / SQRT2, (a + b) / SQRT2


def rot_rect(a0: float, a1: float, b0: float, b1: float) -> Polygon:
    return Polygon([from_rot(a0, b0), from_rot(a1, b0), from_rot(a1, b1), from_rot(a0, b1)])


def extract_polygons(geom) -> list[Polygon]:
    if geom is None or geom.is_empty:
        return []
    if isinstance(geom, Polygon):
        return [geom] if geom.area > 0 else []
    if isinstance(geom, (MultiPolygon, GeometryCollection)):
        out: list[Polygon] = []
        for g in geom.geoms:
            out.extend(extract_polygons(g))
        return out
    return []


def parse_slot_count(pos: str) -> int:
    m = re.search(r"(\d+)\s*[-–—~]\s*[A-Za-z\u4e00-\u9fff]*(\d+)", pos)
    if m:
        n1, n2 = int(m.group(1)), int(m.group(2))
        if 1 <= (n2 - n1 + 1) <= 8:
            return n2 - n1 + 1
    nums = [int(x) for x in re.findall(r"\d+", pos)]
    if len(nums) >= 2 and (max(nums) - min(nums) + 1) <= 6 and len(nums) <= 6:
        return max(nums) - min(nums) + 1
    return 1


def cluster_1d(vals: list[float], tol: float = 1.1) -> list[list[float]]:
    if not vals:
        return []
    s = sorted(vals)
    cls = [[s[0]]]
    for v in s[1:]:
        if v - cls[-1][-1] > tol:
            cls.append([v])
        else:
            cls[-1].append(v)
    return cls


def load_floor_outline(hall: str) -> Polygon:
    text = MAP_TS_PATH.read_text(encoding="utf-8")
    pat = re.compile(rf'"{re.escape(hall)}"\s*:\s*xy\(([^)]+)\)')
    m = pat.search(text)
    if not m:
        raise ValueError(f"Could not find FLOOR_OUTLINES[{hall!r}] in {MAP_TS_PATH}")
    nums = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", m.group(1))]
    return Polygon([(nums[i], nums[i + 1]) for i in range(0, len(nums), 2)]).buffer(0)


def ring_from_coords(coords, decimals: int) -> list[list[float]]:
    pts: list[list[float]] = []
    for x, y in coords:
        rx = round(float(x), decimals)
        ry = round(float(y), decimals)
        if rx == 0.0:
            rx = 0.0
        if ry == 0.0:
            ry = 0.0
        if not pts or pts[-1] != [rx, ry]:
            pts.append([rx, ry])
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts.pop()
    return pts


def repair_8h_blocks(
    blocks_raw: list[dict], circles: list[list]
) -> tuple[list[dict], dict]:
    """Surgically repair 8.1H doujin blocks in booth_blocks.json (idempotent)."""
    f8 = load_floor_outline("8.1H")
    other_blocks = [b for b in blocks_raw if b["hall"] != "8.1H"]
    b8_entries = [dict(b) for b in blocks_raw if b["hall"] == "8.1H"]
    doujin_idxs = [i for i, b in enumerate(b8_entries) if b["kind"] == "doujin"]
    special_idxs = [i for i, b in enumerate(b8_entries) if b["kind"] != "doujin"]
    c8 = [r for r in circles if r[3] == "8.1H" and len(r) >= 10 and r[8] is not None and r[9] is not None]

    # Store rotated bbox for each 8.1H doujin block + original pairwise distances
    rects: dict[int, list[float]] = {}
    orig_polys: dict[int, Polygon] = {}
    for idx in doujin_idxs:
        p = Polygon(b8_entries[idx]["polygon"]).buffer(0)
        orig_polys[idx] = p
        pts = [to_rot(x, y) for x, y in b8_entries[idx]["polygon"]]
        rects[idx] = [
            min(q[0] for q in pts),
            max(q[0] for q in pts),
            min(q[1] for q in pts),
            max(q[1] for q in pts),
        ]
    for idx in special_idxs:
        orig_polys[idx] = Polygon(b8_entries[idx]["polygon"]).buffer(0)

    all_idxs = list(orig_polys.keys())
    orig_dist: dict[tuple[int, int], float] = {}
    for i in all_idxs:
        for j in all_idxs:
            if i != j:
                orig_dist[(i, j)] = orig_polys[i].distance(orig_polys[j])

    def current_poly(idx: int) -> Polygon:
        if idx in rects:
            return rot_rect(*rects[idx])
        return orig_polys[idx]

    # 1a. Extend truncated block ends iteratively, closest first
    extended_booths: list[str] = []
    extended_blocks: set[int] = set()
    while True:
        u_cur = unary_union([current_poly(i) for i in all_idxs]).buffer(0)
        candidates = []
        for r in c8:
            pt = Point(r[8], r[9])
            if u_cur.covers(pt):
                continue
            a, b = to_rot(r[8], r[9])
            for idx in doujin_idxs:
                a0, a1, b0, b1 = rects[idx]
                if a0 + 0.3 <= a <= a1 - 0.3:
                    db = (b0 - b) if b < b0 else ((b - b1) if b > b1 else 0.0)
                    if 0.0 < db <= 5.0:
                        candidates.append((db, r, idx, a, b))
        if not candidates:
            break
        candidates.sort(key=lambda t: (t[0], t[1][0]))

        progressed = False
        for _db, r, idx, _a, b in candidates:
            pt = Point(r[8], r[9])
            if current_poly(idx).covers(pt):
                continue
            a0, a1, b0, b1 = rects[idx]
            k = parse_slot_count(r[0])
            raw_half = (k - 1) * 0.5 * PITCH + END_CAP
            # If the booth straddles a narrow (~1.1u) split seam between two sub-blocks
            # in the same column, try capping the overhang slightly so the booth is covered
            # without touching the adjacent sub-block; keep >= 3.0u gap for pillar gaps (db > 1.5).
            half_candidates = [raw_half]
            if k == 1 and db <= 0.9:
                half_candidates.append(0.45)
                half_candidates.append(0.15)
                half_candidates.append(0.05)

            applied = False
            for half_span in half_candidates:
                nb0 = min(b0, b - half_span)
                nb1 = max(b1, b + half_span)
                cand_poly = rot_rect(a0, a1, nb0, nb1)
                if not f8.contains(cand_poly):
                    continue

                ok = True
                for j in all_idxs:
                    if j == idx:
                        continue
                    pj = current_poly(j)
                    if cand_poly.intersects(pj):
                        ok = False
                        break
                    d = cand_poly.distance(pj)
                    if j in rects:
                        ja0, ja1, _jb0, _jb1 = rects[j]
                        same_col = min(a1, ja1) > max(a0, ja0)
                    else:
                        same_col = False
                    if same_col:
                        if orig_dist[(idx, j)] >= 4.0:
                            # Protect vertical pillar gaps (e.g. 捌壬22 / 捌壬51-53 / 捌壬23)
                            if d < 3.0:
                                ok = False
                                break
                        else:
                            # Narrow sub-block seam: preserve small clearance, no overlap
                            if d < 0.08:
                                ok = False
                                break
                    else:
                        # Tolerate 0.1-unit rounding variance on existing block polygons
                        min_req = min(0.95, orig_dist[(idx, j)] - 0.12)
                        if d < min_req:
                            ok = False
                            break
                if ok:
                    rects[idx] = [a0, a1, nb0, nb1]
                    extended_booths.append(r[0])
                    extended_blocks.add(idx)
                    progressed = True
                    applied = True
                    break
            if applied:
                break
        if not progressed:
            break

    # Only rewrite polygons of blocks that were actually extended (preserves untouched blocks)
    for idx in extended_blocks:
        p = rot_rect(*rects[idx])
        b8_entries[idx]["polygon"] = ring_from_coords(list(p.exterior.coords)[:-1], 2)

    # 1b. Add missing single-lane strips (grouped by a tol=1.0, split on b gap > 6.0)
    u_after_ext = unary_union([Polygon(e["polygon"]).buffer(0) for e in b8_entries]).buffer(0)
    rem = [r for r in c8 if u_after_ext.distance(Point(r[8], r[9])) > 0.05]

    by_a: list[tuple[float, list[tuple[float, float, list]]]] = []
    for r in rem:
        a, b = to_rot(r[8], r[9])
        placed = False
        for idx_g, (ak, items) in enumerate(by_a):
            if abs(a - ak) <= 1.0:
                items.append((a, b, r))
                by_a[idx_g] = (sum(t[0] for t in items) / len(items), items)
                placed = True
                break
        if not placed:
            by_a.append((a, [(a, b, r)]))

    added_strips_info = []
    for _ak, items in sorted(by_a, key=lambda t: t[0]):
        items.sort(key=lambda t: t[1])
        groups = [[items[0]]]
        for it in items[1:]:
            if it[1] - groups[-1][-1][1] > 6.0:
                groups.append([it])
            else:
                groups[-1].append(it)
        for grp in groups:
            ma = sum(t[0] for t in grp) / len(grp)
            b_lo = min(t[1] - (parse_slot_count(t[2][0]) - 1) * 0.5 * PITCH - END_CAP for t in grp)
            b_hi = max(t[1] + (parse_slot_count(t[2][0]) - 1) * 0.5 * PITCH + END_CAP for t in grp)
            half_w = SINGLE_HALF_W
            cand = rot_rect(ma - half_w, ma + half_w, b_lo, b_hi)
            min_d = u_after_ext.distance(cand)
            if min_d < 1.25:
                half_w = 1.75
                cand = rot_rect(ma - half_w, ma + half_w, b_lo, b_hi)
                min_d = u_after_ext.distance(cand)
            if min_d < 1.0:
                raise RuntimeError(
                    f"New 8.1H strip {[t[2][0] for t in grp]} too close to existing block: min_d={min_d:.3f}"
                )
            if not f8.contains(cand):
                raise RuntimeError(
                    f"New 8.1H strip {[t[2][0] for t in grp]} escapes FLOOR_OUTLINES['8.1H']"
                )
            b8_entries.append({
                "hall": "8.1H",
                "kind": "doujin",
                "polygon": ring_from_coords(list(cand.exterior.coords)[:-1], 2),
            })
            u_after_ext = unary_union([u_after_ext, cand]).buffer(0)
            added_strips_info.append({
                "count": len(grp),
                "first": grp[0][2][0],
                "last": grp[-1][2][0],
                "halfW": half_w,
                "minDist": round(min_d, 2),
                "insideFloor": True,
            })

    # Verify zero 8.1H booths left outside
    still_out = [
        (r[0], round(u_after_ext.distance(Point(r[8], r[9])), 3))
        for r in c8
        if u_after_ext.distance(Point(r[8], r[9])) > 0.05
    ]

    # Verify zero pairwise overlaps among 8.1H blocks
    b8_polys = [Polygon(e["polygon"]).buffer(0) for e in b8_entries]
    max_blk_ov = 0.0
    for i in range(len(b8_polys)):
        for j in range(i + 1, len(b8_polys)):
            if b8_polys[i].intersects(b8_polys[j]):
                ov = b8_polys[i].intersection(b8_polys[j]).area
                if ov > max_blk_ov:
                    max_blk_ov = ov

    report = {
        "extendedBooths": len(extended_booths),
        "extendedBlocks": len(extended_blocks),
        "addedStrips": added_strips_info,
        "total8hBlocks": len(b8_entries),
        "stillOutside": still_out,
        "maxBlockOverlap": round(max_blk_ov, 6),
    }
    return other_blocks + b8_entries, report


def partition_island_rectilinear(bpoly: Polygon, booths: list[dict]) -> dict[str, list[Polygon]]:
    """Partition an island in the 45°-rotated (a, b) frame with zero diagonal wedges."""
    zset = {x["pz"] for x in booths}
    if not zset or zset == {""}:
        return {}
    if "" not in zset and len(zset) == 1:
        return {next(iter(zset)): [bpoly]}

    pts_b = [to_rot(x, y) for x, y in bpoly.exterior.coords]
    a_min, a_max = min(q[0] for q in pts_b), max(q[0] for q in pts_b)
    b_min, b_max = min(q[1] for q in pts_b), max(q[1] for q in pts_b)

    a_cls = cluster_1d([x["a"] for x in booths], tol=1.1)
    b_cls = cluster_1d([x["b"] for x in booths], tol=1.1)
    if len(a_cls) < len(b_cls):
        cross_is_a = True
    elif len(b_cls) < len(a_cls):
        cross_is_a = False
    else:
        cross_is_a = (a_max - a_min) <= (b_max - b_min)

    if cross_is_a:
        s_min, s_max, l_min, l_max = a_min, a_max, b_min, b_max
        lanes = a_cls
    else:
        s_min, s_max, l_min, l_max = b_min, b_max, a_min, a_max
        lanes = b_cls

    lane_centers = [sum(c) / len(c) for c in lanes]
    m = len(lane_centers)

    lane_intervals: list[tuple[float, float]] = []
    if m == 1:
        c0 = lane_centers[0]
        if (s_max - s_min) >= 6.5:
            slo = s_min if (c0 - s_min) <= 3.5 else max(s_min, c0 - SPINE_HALF)
            shi = s_max if (s_max - c0) <= 3.5 else min(s_max, c0 + SPINE_HALF)
        else:
            slo, shi = s_min, s_max
        lane_intervals.append((slo, shi))
    else:
        for k in range(m):
            slo = s_min if k == 0 else 0.5 * (lane_centers[k - 1] + lane_centers[k])
            shi = s_max if k == m - 1 else 0.5 * (lane_centers[k] + lane_centers[k + 1])
            lane_intervals.append((slo, shi))

    lane_slots: list[list[tuple[float, str]]] = [[] for _ in range(m)]
    for x in booths:
        sv = x["a"] if cross_is_a else x["b"]
        lv = x["b"] if cross_is_a else x["a"]
        best_k = min(range(m), key=lambda k: abs(sv - lane_centers[k]))
        kslots = x["slots"]
        for s_idx in range(kslots):
            l_pos = lv + (s_idx - (kslots - 1) * 0.5) * PITCH
            lane_slots[best_k].append((l_pos, x["pz"]))

    zone_parts: dict[str, list[Polygon]] = defaultdict(list)
    for k in range(m):
        slots = sorted(lane_slots[k], key=lambda t: t[0])
        if not slots:
            continue
        slo, shi = lane_intervals[k]
        runs: list[list] = []
        cur_z, cur_l0, cur_l1 = slots[0][1], slots[0][0], slots[0][0]
        for l_pos, z in slots[1:]:
            if z == cur_z and (l_pos - cur_l1) <= GAP_BREAK:
                cur_l1 = l_pos
            else:
                runs.append([cur_z, cur_l0, cur_l1])
                cur_z, cur_l0, cur_l1 = z, l_pos, l_pos
        runs.append([cur_z, cur_l0, cur_l1])

        for ri, (rz, rl0, rl1) in enumerate(runs):
            if not rz:
                continue  # drop unzoned runs cleanly
            if ri == 0:
                lo = l_min if (rl0 - l_min) <= 1.6 else max(l_min, rl0 - 0.64)
            else:
                prev_hi = runs[ri - 1][2]
                gap = rl0 - prev_hi
                lo = 0.5 * (prev_hi + rl0) if gap <= 2.4 else max(l_min, rl0 - 0.64)

            if ri == len(runs) - 1:
                hi = l_max if (l_max - rl1) <= 1.6 else min(l_max, rl1 + 0.64)
            else:
                next_lo = runs[ri + 1][1]
                gap = next_lo - rl1
                hi = 0.5 * (rl1 + next_lo) if gap <= 2.4 else min(l_max, rl1 + 0.64)

            if hi - lo < 0.2:
                continue
            rect = rot_rect(slo, shi, lo, hi) if cross_is_a else rot_rect(lo, hi, slo, shi)
            clipped = bpoly.intersection(rect)
            for g in extract_polygons(clipped):
                if g.area >= MIN_PIECE_AREA:
                    zone_parts[rz].append(g)

    out: dict[str, list[Polygon]] = {}
    for rz, parts in zone_parts.items():
        u = unary_union(parts).buffer(0)
        geoms = [g for g in extract_polygons(u) if g.area >= MIN_PIECE_AREA]
        if geoms:
            out[rz] = geoms
    return out


def split_holes_45(poly: Polygon) -> list[Polygon]:
    """Split a polygon with interior rings along hairline 45°-aligned orthogonal slits."""
    if not poly.interiors:
        return [poly]
    hole = Polygon(poly.interiors[0])
    pts = [to_rot(x, y) for x, y in poly.exterior.coords]
    a0, a1 = min(q[0] for q in pts), max(q[0] for q in pts)
    b0, b1 = min(q[1] for q in pts), max(q[1] for q in pts)
    hc = hole.centroid
    ha, hb = to_rot(hc.x, hc.y)
    eps = 0.01
    cuts = [
        rot_rect(ha - eps, ha + eps, b0 - 5.0, b1 + 5.0),
        rot_rect(a0 - 5.0, a1 + 5.0, hb - eps, hb + eps),
    ]
    candidates = []
    for slit in cuts:
        res = [g for g in extract_polygons(poly.difference(slit)) if g.area >= 0.05]
        if res:
            rem_holes = sum(len(g.interiors) for g in res)
            candidates.append((rem_holes, len(res), res))
    if not candidates:
        return [Polygon(poly.exterior)]
    candidates.sort(key=lambda t: (t[0], t[1]))
    chosen = candidates[0][2]
    out: list[Polygon] = []
    for p in chosen:
        out.extend(split_holes_45(p))
    return out


def build_zones_for_decimals(
    raw_zone_polys: dict[tuple[str, str], list[Polygon]],
    meta: dict[tuple[str, str], dict],
    repaired_blocks: list[dict],
    circles: list[list],
    decimals: int,
) -> tuple[list[dict], dict]:
    merged_zones: list[dict] = []
    by_hall: dict[str, list[tuple[str, Polygon]]] = defaultdict(list)

    for hall in HALLS:
        hall_records: list[dict] = []
        hall_geoms: dict[str, Polygon | MultiPolygon] = {}

        for (h, pz), geoms in raw_zone_polys.items():
            if h != hall:
                continue
            clean_rings: list[list[list[float]]] = []
            shapely_polys: list[Polygon] = []
            for g in extract_polygons(unary_union(geoms).buffer(0)):
                for nh in split_holes_45(g):
                    if nh.area < MIN_PIECE_AREA:
                        continue
                    gs = nh.simplify(0.005, preserve_topology=True)
                    for sub in extract_polygons(gs):
                        if sub.area < MIN_PIECE_AREA:
                            continue
                        ring = ring_from_coords(list(sub.exterior.coords)[:-1], decimals)
                        if len(ring) < 3:
                            continue
                        rp = Polygon(ring).buffer(0)
                        for rp2 in extract_polygons(rp):
                            if rp2.area < MIN_PIECE_AREA:
                                continue
                            for rp3 in split_holes_45(rp2):
                                if rp3.area < MIN_PIECE_AREA:
                                    continue
                                r3 = ring_from_coords(list(rp3.exterior.coords)[:-1], decimals)
                                if len(r3) >= 3:
                                    clean_rings.append(r3)
                                    shapely_polys.append(Polygon(r3).buffer(0))
                                    by_hall[hall].append((pz, Polygon(r3).buffer(0)))
            if not shapely_polys:
                continue
            geom = unary_union(shapely_polys).buffer(0)
            hall_geoms[pz] = geom
            pieces = sorted(extract_polygons(geom), key=lambda p: -p.area)
            largest = pieces[0]
            c = largest.centroid
            if not largest.contains(c):
                c = largest.representative_point()
            l_minx, l_miny, l_maxx, l_maxy = largest.bounds
            f_minx, f_miny, f_maxx, f_maxy = geom.bounds
            m = meta[(hall, pz)]
            pos_sorted = sorted(m["pos"])
            span = (
                f"{pos_sorted[0]}–{pos_sorted[-1]}"
                if len(pos_sorted) > 1
                else (pos_sorted[0] if pos_sorted else "")
            )
            cnt = m["count"]
            hall_records.append({
                "id": f"{hall}::{pz}",
                "name": pz,
                "hall": hall,
                "boothCount": cnt,
                "stampCount": m["stamp"],
                "alipayCount": m["alipay"],
                "cx": round(float(c.x), 1),
                "cy": round(float(c.y), 1),
                "u": round(m["u"] / cnt, 3),
                "v": round(m["v"] / cnt, 3),
                "span": span,
                "toneIndex": hash_zone_name(pz),
                "bounds": {
                    "minX": round(float(l_minx), 1),
                    "minY": round(float(l_miny), 1),
                    "maxX": round(float(l_maxx), 1),
                    "maxY": round(float(l_maxy), 1),
                },
                "fullBounds": {
                    "minX": round(float(f_minx), 1),
                    "minY": round(float(f_miny), 1),
                    "maxX": round(float(f_maxx), 1),
                    "maxY": round(float(f_maxy), 1),
                },
                "polygons": clean_rings,
            })

        # Deterministic greedy 8-color graph coloring per hall
        hall_records.sort(key=lambda z: (-z["boothCount"], z["name"]))
        placed: list[dict] = []
        for z in hall_records:
            gz = hall_geoms[z["name"]]
            used = set()
            for other in placed:
                if gz.distance(hall_geoms[other["name"]]) < 1.8:
                    used.add(other["toneIndex"])
            if z["toneIndex"] in used:
                for off in range(1, ZONE_TONE_COUNT):
                    cand = (z["toneIndex"] + off) % ZONE_TONE_COUNT
                    if cand not in used:
                        z["toneIndex"] = cand
                        break
            placed.append(z)
        merged_zones.extend(hall_records)

    # Full post-rounding QA
    swallowed = []
    missing_zoned = []
    wrong_zone = []
    tot_u = tot_z = 0
    for r in circles:
        pos, _name, zone, hall = r[:4]
        if hall == "TBD" or len(r) < 10 or r[8] is None or r[9] is None:
            continue
        pz = normalize_primary_zone(zone or "")
        pt = Point(r[8], r[9])
        if not pz:
            tot_u += 1
            for zn, poly in by_hall[hall]:
                if poly.covers(pt):
                    swallowed.append((hall, pos, zn))
                    break
        else:
            tot_z += 1
            own_ok = any(poly.buffer(0.05).contains(pt) for zn, poly in by_hall[hall] if zn == pz)
            if not own_ok:
                d_own = min((poly.distance(pt) for zn, poly in by_hall[hall] if zn == pz), default=999.0)
                missing_zoned.append((hall, pos, pz, round(d_own, 3)))
            for zn, poly in by_hall[hall]:
                if zn != pz and poly.contains(pt):
                    wrong_zone.append((hall, pos, pz, zn))
                    break

    max_ov = 0.0
    max_bleed = 0.0
    for hall in HALLS:
        u_h = unary_union([
            Polygon(b["polygon"]).buffer(0)
            for b in repaired_blocks
            if b["hall"] == hall and b["kind"] in ("doujin", "creator", "indie")
        ]).buffer(0)
        zmap: dict[str, list[Polygon]] = defaultdict(list)
        for zn, poly in by_hall[hall]:
            zmap[zn].append(poly)
        zgeoms = {zn: unary_union(ps).buffer(0) for zn, ps in zmap.items()}
        for g in zgeoms.values():
            bl = g.difference(u_h).area
            if bl > max_bleed:
                max_bleed = bl
        ns = list(zgeoms.keys())
        for i in range(len(ns)):
            gi = zgeoms[ns[i]]
            bi = gi.bounds
            for j in range(i + 1, len(ns)):
                gj = zgeoms[ns[j]]
                bj = gj.bounds
                if bi[2] < bj[0] or bj[2] < bi[0] or bi[3] < bj[1] or bj[3] < bi[1]:
                    continue
                ov = gi.intersection(gj).area
                if ov > max_ov:
                    max_ov = ov

    total_holes = sum(
        len(Polygon(ring).interiors) for z in merged_zones for ring in z["polygons"]
    )
    qa = {
        "decimals": decimals,
        "zones": len(merged_zones),
        "pieces": sum(len(z["polygons"]) for z in merged_zones),
        "verts": sum(len(r) for z in merged_zones for r in z["polygons"]),
        "holes": total_holes,
        "unzonedSwallowed": swallowed,
        "totalUnzoned": tot_u,
        "missingZoned": missing_zoned,
        "totalZoned": tot_z,
        "wrongZone": wrong_zone,
        "maxOverlap": round(max_ov, 6),
        "maxBleed": round(max_bleed, 6),
    }
    return merged_zones, qa


def render_qa_plots(
    repaired_blocks: list[dict], circles: list[list], zones: list[dict]
) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.patches as mpatches
    import matplotlib.pyplot as plt

    plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "Noto Sans SC", "SimHei", "DejaVu Sans"]
    plt.rcParams["axes.unicode_minus"] = False

    QA_DIR.mkdir(parents=True, exist_ok=True)
    tone_colors = [
        "#0d74a8", "#cc520e", "#0d7356", "#a86500",
        "#4f46e5", "#e11d48", "#65a30d", "#9333ea",
    ]

    def draw_hall(ax, hall: str, xlim=None, ylim=None, title="", show_dots=True, show_labels=True):
        ax.set_facecolor("#eef2f6")
        ax.set_aspect("equal", adjustable="box")
        for b in repaired_blocks:
            if b["hall"] != hall:
                continue
            fc = "#d8dee9" if b["kind"] == "special" else "#ffffff"
            ec = "#7c3aed" if b["kind"] == "special" else "#64748b"
            ls = "--" if b["kind"] == "special" else "-"
            ax.add_patch(mpatches.Polygon(b["polygon"], closed=True, facecolor=fc, edgecolor=ec, linewidth=0.7, linestyle=ls, zorder=1))

        for z in zones:
            if z["hall"] != hall:
                continue
            col = tone_colors[z["toneIndex"] % len(tone_colors)]
            for ring in z["polygons"]:
                ax.add_patch(mpatches.Polygon(ring, closed=True, facecolor=col, edgecolor=col, alpha=0.32, linewidth=0.8, zorder=2))
            if show_labels and xlim and ylim:
                if xlim[0] <= z["cx"] <= xlim[1] and ylim[0] <= z["cy"] <= ylim[1]:
                    ax.text(z["cx"], z["cy"], z["name"], ha="center", va="center", fontsize=6.5, fontweight="bold", color="#0f172a", zorder=5,
                            bbox=dict(boxstyle="round,pad=0.14", fc="white", ec=col, lw=0.6, alpha=0.85))
            elif show_labels and not xlim and z["boothCount"] >= 20:
                ax.text(z["cx"], z["cy"], z["name"], ha="center", va="center", fontsize=5.8, fontweight="bold", color="#0f172a", zorder=5)

        if show_dots:
            zxs, zys, uxs, uys = [], [], [], []
            for r in circles:
                if r[3] != hall or len(r) < 10 or r[8] is None or r[9] is None:
                    continue
                if xlim and not (xlim[0] - 2 <= r[8] <= xlim[1] + 2 and ylim[0] - 2 <= r[9] <= ylim[1] + 2):
                    continue
                if normalize_primary_zone(r[2] or ""):
                    zxs.append(r[8]); zys.append(r[9])
                else:
                    uxs.append(r[8]); uys.append(r[9])
            if zxs:
                ax.scatter(zxs, zys, s=4.5 if xlim else 1.4, c="#0f172a", alpha=0.55, linewidths=0, zorder=3)
            if uxs:
                ax.scatter(uxs, uys, s=16 if xlim else 6, c="#ef4444", marker="o", edgecolors="#ffffff", linewidths=0.5, zorder=4, label="unzoned")

        if xlim:
            ax.set_xlim(*xlim)
        if ylim:
            ax.set_ylim(*ylim)
        ax.invert_yaxis()
        ax.set_title(title, fontsize=10, fontweight="bold")
        ax.tick_params(labelsize=7)

    # Plot 1: 8.1H full + zooms on repaired strips & ends
    fig = plt.figure(figsize=(18, 11), dpi=150, facecolor="#f8fafc")
    gs = fig.add_gridspec(2, 3, width_ratios=[1.5, 1.0, 1.0], wspace=0.14, hspace=0.22, left=0.04, right=0.98, top=0.92, bottom=0.05)
    draw_hall(fig.add_subplot(gs[:, 0]), "8.1H", title="8.1H Full (56 blocks: 55 doujin + CPG01, 0 outside)")
    draw_hall(fig.add_subplot(gs[0, 1]), "8.1H", (720, 775), (735, 790), "8.1H: 捌EE67-83 + 捌E/F ends (罗小黑)")
    draw_hall(fig.add_subplot(gs[0, 2]), "8.1H", (780, 835), (695, 748), "8.1H: 捌VV83-99 + 捌W/X ends (第五人格/刀剑)")
    draw_hall(fig.add_subplot(gs[1, 1]), "8.1H", (795, 860), (805, 865), "8.1H: 捌N67-85 + 捌O/P ends (miHoYo)")
    draw_hall(fig.add_subplot(gs[1, 2]), "8.1H", (860, 910), (755, 825), "8.1H: 捌戊83-100 + 捌壬51-53 (miHoYo/网易)")
    fig.suptitle("CP33 8.1H Repaired Booth Blocks & 45°-Rectilinear Primary Zones", fontsize=13, fontweight="bold")
    p1 = QA_DIR / "zones_v2_8h.png"
    fig.savefig(p1)
    plt.close(fig)

    # Plot 2: Zooms across 1.1H (壹B34), 3H, 4.1H
    fig2, axes = plt.subplots(1, 3, figsize=(18, 6.5), dpi=150, facecolor="#f8fafc")
    draw_hall(axes[0], "1.1H", (798, 845), (486, 535), "1.1H: 壹A/B/C (壹B32-38 unzoned blank)")
    draw_hall(axes[1], "3H", (412, 495), (342, 412), "3H: Dense mixed blocks (45°-orthogonal)")
    draw_hall(axes[2], "4.1H", (272, 360), (470, 540), "4.1H: Dense mixed blocks (45°-orthogonal)")
    fig2.suptitle("CP33 v2 45°-Rectilinear Zone Partitioning — Key Zooms (red dot = unzoned)", fontsize=13, fontweight="bold")
    fig2.tight_layout(rect=[0, 0, 1, 0.94])
    p2 = QA_DIR / "zones_v2_zooms.png"
    fig2.savefig(p2)
    plt.close(fig2)
    print(f"Saved QA plots: {p1} and {p2}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Rebuild 8.1H booth_blocks.json and primary_zones.json")
    parser.add_argument("--qa", action="store_true", help="Render QA PNGs to research/logo/booth_qa/")
    args = parser.parse_args()

    circles_doc = json.loads(CIRCLES_PATH.read_text(encoding="utf-8"))
    circles = circles_doc["items"]
    blocks_doc = json.loads(BLOCKS_PATH.read_text(encoding="utf-8"))
    blocks_raw = blocks_doc["blocks"]

    # Stage 1: Repair 8.1H in booth_blocks.json
    repaired_blocks, rep8 = repair_8h_blocks(blocks_raw, circles)
    print("Stage 1 (8.1H booth_blocks.json):", json.dumps(rep8, ensure_ascii=False))
    if rep8["stillOutside"]:
        raise RuntimeError(f"8.1H still has booths outside blocks: {rep8['stillOutside']}")
    if rep8["maxBlockOverlap"] > 0.0:
        raise RuntimeError(f"8.1H blocks overlap: {rep8['maxBlockOverlap']}")

    # Authoritative metadata from circles.json
    meta = defaultdict(lambda: {"u": 0.0, "v": 0.0, "pos": [], "count": 0, "stamp": 0, "alipay": 0})
    for row in circles:
        pos, _name, zone, hall, flags, u, v = row[:7]
        if hall == "TBD":
            continue
        pz = normalize_primary_zone(zone)
        if not pz:
            continue
        m = meta[(hall, pz)]
        m["u"] += u
        m["v"] += v
        m["pos"].append(pos)
        m["count"] += 1
        if flags & FLAG_STAMP:
            m["stamp"] += 1
        if flags & FLAG_ALIPAY:
            m["alipay"] += 1

    # Stage 2: 45°-rectilinear lane-grid partitioning across all 5 doujin halls
    raw_zone_polys: dict[tuple[str, str], list[Polygon]] = defaultdict(list)
    for hall in HALLS:
        h_blks = [
            Polygon(b["polygon"]).buffer(0)
            for b in repaired_blocks
            if b["hall"] == hall and b["kind"] in ("doujin", "creator", "indie")
        ]
        islands = extract_polygons(unary_union(h_blks).buffer(0))
        island_booths: list[list[dict]] = [[] for _ in islands]
        unassigned = []
        for r in circles:
            if r[3] != hall or len(r) < 10 or r[8] is None or r[9] is None:
                continue
            pt = Point(r[8], r[9])
            a, b = to_rot(r[8], r[9])
            rec = {
                "pos": r[0],
                "a": a,
                "b": b,
                "pz": normalize_primary_zone(r[2] or ""),
                "slots": parse_slot_count(r[0]),
                "pt": pt,
            }
            hits = [i for i, isl in enumerate(islands) if isl.covers(pt)]
            if hits:
                island_booths[hits[0]].append(rec)
            else:
                min_d, bi = min((isl.distance(pt), i) for i, isl in enumerate(islands))
                if min_d <= FALLBACK_DIST:
                    island_booths[bi].append(rec)
                else:
                    unassigned.append((r[0], round(min_d, 2)))
        if unassigned:
            raise RuntimeError(f"Unassigned booths in {hall}: {unassigned[:10]}")

        for bi, isl in enumerate(islands):
            part = partition_island_rectilinear(isl, island_booths[bi])
            for rz, gs in part.items():
                raw_zone_polys[(hall, rz)].extend(gs)

    # Compare 1-decimal vs 2-decimal rounding
    zones_1, qa_1 = build_zones_for_decimals(raw_zone_polys, meta, repaired_blocks, circles, 1)
    print(
        f"Rounding 1-dec: zones={qa_1['zones']} pieces={qa_1['pieces']} verts={qa_1['verts']} "
        f"holes={qa_1['holes']} unzoned_swallowed={len(qa_1['unzonedSwallowed'])}/{qa_1['totalUnzoned']} "
        f"missing_zoned={len(qa_1['missingZoned'])}/{qa_1['totalZoned']} "
        f"wrong_zone={len(qa_1['wrongZone'])}/{qa_1['totalZoned']} "
        f"max_ov={qa_1['maxOverlap']} max_bleed={qa_1['maxBleed']}"
    )

    if (
        qa_1["maxOverlap"] <= 0.10
        and len(qa_1["unzonedSwallowed"]) == 0
        and len(qa_1["missingZoned"]) == 0
        and len(qa_1["wrongZone"]) == 0
        and qa_1["holes"] == 0
    ):
        chosen_zones, chosen_qa = zones_1, qa_1
    else:
        zones_2, qa_2 = build_zones_for_decimals(raw_zone_polys, meta, repaired_blocks, circles, 2)
        print(
            f"Rounding 2-dec: zones={qa_2['zones']} pieces={qa_2['pieces']} verts={qa_2['verts']} "
            f"holes={qa_2['holes']} unzoned_swallowed={len(qa_2['unzonedSwallowed'])}/{qa_2['totalUnzoned']} "
            f"missing_zoned={len(qa_2['missingZoned'])}/{qa_2['totalZoned']} "
            f"wrong_zone={len(qa_2['wrongZone'])}/{qa_2['totalZoned']} "
            f"max_ov={qa_2['maxOverlap']} max_bleed={qa_2['maxBleed']}"
        )
        chosen_zones, chosen_qa = zones_2, qa_2

    # Write outputs (compact JSON matching existing convention)
    blocks_out = {"v": blocks_doc.get("v", 1), "blocks": repaired_blocks}
    BLOCKS_PATH.write_text(
        json.dumps(blocks_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    zones_out = {"v": 1, "zones": chosen_zones}
    ZONES_PATH.write_text(
        json.dumps(zones_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    print(
        f"CHOSEN {chosen_qa['decimals']}-dec | booth_blocks.json={BLOCKS_PATH.stat().st_size}B | "
        f"primary_zones.json={ZONES_PATH.stat().st_size}B"
    )
    if chosen_qa["missingZoned"]:
        print("  MISSING:", chosen_qa["missingZoned"][:15])
    if chosen_qa["unzonedSwallowed"]:
        print("  SWALLOWED:", chosen_qa["unzonedSwallowed"][:15])
    if chosen_qa["wrongZone"]:
        print("  WRONG:", chosen_qa["wrongZone"][:15])

    if args.qa:
        render_qa_plots(repaired_blocks, circles, chosen_zones)


if __name__ == "__main__":
    main()
