"""Recompute observations used by the colony. Python 3.10+, numpy, openpyxl."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
from io import BytesIO
from urllib.request import urlopen
import json
import numpy as np
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".work"
CACHE.mkdir(exist_ok=True)

def obtain(name, url, digest):
    f = CACHE / name
    if not f.exists():
        with urlopen(url, timeout=120) as response:
            f.write_bytes(response.read())
    if sha256(f.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Check source version for {name}")
    return f

tracks = obtain("trajectory.zip",
    "https://journals.plos.org/plosone/article/file?type=supplementary&id=10.1371/journal.pone.0076531.s005",
    "9990d73ea6c08ffeedfef7e332b8f1623ab71936afc62e25d5cf9f4df3520b49")
maze = obtain("S1 Table.xlsx", "https://ndownloader.figshare.com/files/4828852",
    "7afa7c1bbbf3dba3106b2ff310536748f10387be6a63cd74b4d6060348dad42f")
fork = obtain("choice.xlsx", "https://ndownloader.figshare.com/files/24101363",
    "6cfe31e56145088f556b237b68824ae8fd1a6c584cca246fff77de0c17e34889")
distance = obtain("distance.xlsx",
    "https://static-content.springer.com/esm/art%3A10.1007%2Fs00040-024-00995-y/MediaObjects/40_2024_995_MOESM3_ESM.xlsx",
    "cc02852d5de2235163574999744ac4424284c0fbe1f16dde13677492a2bfba3f")

def sections(track):
    # 25 Hz. Fill only short, bounded gaps on an individual ant's time axis.
    good = track[np.isfinite(track).all(axis=1)]
    if not len(good):
        return
    frames = np.rint(25 * good[:, 0]).astype(int)
    if not np.all(np.diff(frames) > 0):
        raise ValueError("Check frame order")
    for part in np.split(np.arange(len(good)), np.where(np.diff(frames) > 6)[0] + 1):
        continuous = np.arange(frames[part[0]], frames[part[-1]] + 1)
        xy = np.stack([np.interp(continuous, frames[part], good[part, dim]) for dim in (1, 2)], axis=1)
        yield xy, len(continuous) - len(part)

def check_gaps():
    # At 25 Hz a gap of 5 missing frames is allowed, 6 starts a new segment.
    t = np.array([0, 1, 2, 3, 9, 16, 17], dtype=float)
    test = np.column_stack((t/25, t/1000, -t/500))
    test[2, 2] = np.nan
    parts = list(sections(test))
    assert [n for xy, n in parts] == [6, 0]
    np.testing.assert_allclose(parts[0][0], np.outer(np.arange(10), [.001, -.002]))
    np.testing.assert_allclose(parts[1][0], test[-2:, 1:])
    assert not list(sections(np.full((2, 3), np.nan)))

def windows(track):
    for xy, filled in sections(track):
        info["filled"] += filled
        # Replicate the paper's 1–20 cm arena, use 0.4 s chords to suppress positional noise.
        radius = np.linalg.norm(xy, axis=1)
        start = np.flatnonzero(radius >= .01)
        if not len(start):
            continue
        end = np.flatnonzero(radius > .2)
        yield np.diff(xy[start[0]:end[0] if len(end) else None:10], axis=0) * 1000

def motion():
    profiles = []
    with ZipFile(tracks) as z:
        for name in sorted(z.namelist()):
            if not name.endswith('.txt') or not name.startswith("Incline1/"):
                continue
            track = np.loadtxt(BytesIO(z.read(name)), skiprows=1, usecols=(7, 8, 9))
            info["points"] += len(track)
            velocities, turns = [], []
            for steps in windows(track):
                v = np.linalg.norm(steps, axis=1) / .4
                velocities.extend(v)
                a = np.arctan2(steps[:, 1], steps[:, 0])
                turning = np.arccos(np.clip(np.cos(np.diff(a)), -1, 1))
                turns.extend(turning[(v[1:] > 5) & (v[:-1] > 5)])
            # One matched profile per track. Include slow segments in the speed median.
            profiles.append([round(float(np.median(velocities)), 2), round(float(np.median(turns)), 3)])
    assert len(profiles) == 69 and np.isfinite(profiles).all()
    info["medianSpeed"], info["medianTurn"] = np.median(profiles, axis=0).tolist()
    return profiles

def counts(rows, index):
    # Do not treat an unobserved event as zero, or impute individual choices.
    valid = [r[index] for r in rows if isinstance(r[index], (int, float))]
    return [sum(x > 0 for x in valid), len(valid)]

def maze_data():
    wb = load_workbook(maze, data_only=True, read_only=True)
    raw = list(wb["raw data"].values)[1:]
    wb.close()
    assert len(raw) == 2465
    results = {}
    for treatment in ["allowed", "removed"]:
        rows = [r for r in raw if r[3] == "open" and r[4] == treatment]
        # Two observation sites, reported separately. Trial 7 is always a probe.
        results[treatment] = [[counts([r for r in rows if r[9] == trip], i)
                              for i in [12, 13, 15, 16, 18, 19]] for trip in range(1, 8)]
    return results

def fork_data():
    wb = load_workbook(fork, data_only=True, read_only=True)
    raw = list(wb["data"].values)[1:]
    wb.close()
    assert len(raw) == 3785
    return [counts([r for r in raw if r[2] == first], 3) for first in (1, 0)]

def gradient():
    # Czaczkes, Olivera-Rodriguez & Poissonnier (2024), Supplementary file 3,
    # experiment 2. Segment 1 is adjacent to the sugar. Do not use the total
    # sheet to infer the first segment of ant 188: that cell is unobserved.
    wb = load_workbook(distance, data_only=True, read_only=True)
    raw = list(wb["for_analysis"].values)[1:]
    totals = list(wb["total_phero_data"].values)[1:]
    wb.close()
    assert len(raw) == 1248 and len(totals) == 206
    result = {}
    missing = 0
    for name, segments in (("short", 2), ("long", 10)):
        sample = [r for r in totals if r[4] == name]
        by_segment = []
        for j in range(1, segments + 1):
            subset = [r[7] for r in raw if r[4] == name and r[5] == j]
            values = [n for n in subset if isinstance(n, (int, float))]
            missing += len(subset) - len(values)
            by_segment.append([sum(values), len(values)])
        assert sum(x[0] for x in by_segment) == sum(r[6] for r in sample)
        result[name] = {"ants": counts(sample, 6), "segments": by_segment}
    assert missing == 5
    info["runwayMissing"] = missing
    return result

check_gaps()
info = {"points": 0, "filled": 0}
data = {"walk": motion(), "info": info, "maze": maze_data(), "fork": fork_data(),
        "runway": gradient()}
print(info)
print(data["maze"])
def js(obj):
    return json.dumps(obj, allow_nan=False, ensure_ascii=False, separators=(",", ":"))

(ROOT / "src" / "measurements.js").write_text(
    "// Generated by tools/measure.py. For data and credits see research/README.md.\n"
    "// fork = [chose marked arm, valid observations], first/second assay\n"
    "// walk = [median speed in mm/s, median unsigned change of heading in radians] per ant\n"
    "// maze = [correct1, correct2, out1, out2, home1, home2], each [positive, observed] by trip\n"
    "// runway = deposition counts per 10 cm, food to nest. ants: any / N. segments: sum / N.\n"
    "globalThis.Measured = {\n" + "".join("  " + k + ": " + js(v) + ",\n" for k, v in data.items()) + "};\n",
    encoding="utf8")
