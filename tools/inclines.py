"""Recompute grouped inclination responses for 蟻の庭 (Python 3.10+, numpy).
Khuong et al., PLOS ONE (2013), doi:10.1371/journal.pone.0076531,
supplements S1–S5. CC BY. Numerical summaries, not raw tracks.
"""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import json
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".work"
CACHE.mkdir(exist_ok=True)
HASHES = (
    "9990d73ea6c08ffeedfef7e332b8f1623ab71936afc62e25d5cf9f4df3520b49",
    "5a60840cc4c10ccfa5cf29bb2a2a1fa2f1810ebac1566f7bc4b13274d403db03",
    "d1955a679a4c62ce9af4945f0e397485ca6f7fa012c8a3947e2a4ef6900414ab",
    "ba32aab7dab2dc4193a561eb19e595b0293df97182ba7d9e49b0dfe14335e894",
    "7ffaa8220c467f4a7861ca16e9de67df368fa844dbcca22ead31065477ad150d"
)
ANGLES = (0, 20, 30, 45, 60)  # Data availability, formulas e151–e155

def source(index):
    path = CACHE / ("trajectory" + (str(index) if index > 1 else "") + ".zip")
    if not path.exists():
        url = "https://journals.plos.org/plosone/article/file?type=supplementary&id=10.1371/journal.pone.0076531.s%03d" % (4 + index)
        path.write_bytes(urlopen(url, timeout=120).read())
    if sha256(path.read_bytes()).hexdigest() != HASHES[index-1]:
        raise RuntimeError("Source changed: " + path.name)
    return ZipFile(path)

def continuous(track):
    good = track[np.isfinite(track).all(axis=1)]
    frames = np.rint(25 * good[:, 0]).astype(int)
    assert np.all(np.diff(frames) > 0)
    for loc in np.split(np.arange(len(good)), np.flatnonzero(np.diff(frames) > 6) + 1):
        if len(loc):
            t = np.arange(frames[loc[0]], frames[loc[-1]] + 1)
            xy = np.stack([np.interp(t, frames[loc], good[loc, axis]) for axis in (1, 2)], axis=1)
            yield xy, len(t) - len(loc)

def estimate(index):
    profiles = []
    rows, fills, splits, chords = 0, 0, 0, 0
    with source(index) as z:
        for name in sorted(z.namelist()):
            if not name.endswith(".txt"):
                continue
            raw = np.loadtxt(BytesIO(z.read(name)), skiprows=1, usecols=(7, 8, 9))
            rows += len(raw)
            v, turns, alignment = [], [], []
            for n, (xy, imputed) in enumerate(continuous(raw)):
                fills += imputed
                splits += int(n > 0)
                # Respect the original 1 to 20 cm arena. Slice only after
                # gap handling; never join observations across a long gap.
                r = np.linalg.norm(xy, axis=1)
                start, end = np.flatnonzero(r >= .01), np.flatnonzero(r > .2)
                if not len(start):
                    continue
                delta = np.diff(xy[start[0]:end[0] if len(end) else None:10], axis=0)
                speed = np.linalg.norm(delta, axis=1) * 1000 / .4
                angle = np.arctan2(delta[:, 1], delta[:, 0])
                turning = np.arccos(np.clip(np.cos(np.diff(angle)), -1, 1))
                v.extend(speed)
                turns.extend(turning[(speed[1:] > 5) & (speed[:-1] > 5)])
                # A second angular moment on the plane of the support:
                # alignment is +1 in either vertical direction, -1 across.
                alignment.extend(-np.cos(2 * angle[speed > 5]))
                chords += len(speed)
            assert v and turns and alignment, name
            profiles.append([np.median(v), np.median(turns), np.mean(alignment)])
    assert len(profiles) == 69 and np.isfinite(profiles).all()
    v, t, a = np.array(profiles).T
    return dict(degrees=ANGLES[index-1], n=len(profiles), rows=rows, filled=fills,
                breaks=splits, chords=chords, speed=round(float(np.median(v)), 2),
                turn=round(float(np.median(t)), 3), alignment=round(float(np.mean(a)), 4))

if __name__ == "__main__":
    result = [estimate(i) for i in range(1, 6)]
    assert sum(r["rows"]-r["n"] for r in result) == 845263
    assert sum(r["filled"] for r in result) == 1 and sum(r["breaks"] for r in result) == 1
    print(*result, sep="\n")
    out = "// Khuong et al. 2013 (CC BY). Derived by tools/inclines.py, 0.4 s chords.\n"
    (ROOT / "src" / "inclines.js").write_text(out + "globalThis.Inclines = " + json.dumps(
        result, allow_nan=False, indent=2) + ";\n", encoding="utf-8", newline="\n")
