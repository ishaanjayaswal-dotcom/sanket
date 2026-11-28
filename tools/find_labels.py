#!/usr/bin/env python3
"""Find the word label that ISLRTC burns into each clip, so the quick check can cover it.

Every ISLRTC clip shows the word ("hello", "7 seven") in a dark grey box to the left of the signer for the whole clip.
On the quick check that box would give the answer away. This reads the first frame of each clip in clips/ (the
signer stands at rest, hands down), finds the dark grey box left of the signer, and writes clips/labels.json:
  {"<sign id>": [x, y, w, h, "#rrggbb"]}  box as fractions of the frame (0 to 1), padded a little, then the
  background colour just outside it, so the cover blends in.
Run: python3 -I tools/find_labels.py   (needs ffmpeg; standard library only)
     python3 -I tools/find_labels.py --check   (every sign has a box; exit 1 if not)
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
W, H = 854, 480
SEARCH_X, SEARCH_Y = 300, 280      # the label always sits left of and above this point (looked at all 30 clips)
DARK = (55, 130)                    # grey value of the label box (75 to 126 seen); background is 140 to 145, the shirt about 25
MIN_HITS = 4                        # a row or column needs this many label pixels to count
PAD = 6                             # pixels added on every side


def first_frame(clip: Path) -> bytes:
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(clip), "-frames:v", "1", "-vf", f"scale={W}:{H}",
         "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        check=True, capture_output=True,
    ).stdout
    if len(out) != W * H:
        raise ValueError(f"{clip.name}: got {len(out)} bytes, expected {W * H}")
    return out


def background_hex(clip: Path, box) -> str:
    """Median colour of a ring just outside the box, read as RGB the way a browser shows it."""
    rgb = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(clip), "-frames:v", "1", "-vf", f"scale={W}:{H}",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        check=True, capture_output=True,
    ).stdout
    x0, y0 = round(box[0] * W), round(box[1] * H)
    x1, y1 = x0 + round(box[2] * W), y0 + round(box[3] * H)
    pts = [(x, max(0, y0 - 4)) for x in range(x0, x1)] + [(x, min(H - 1, y1 + 4)) for x in range(x0, x1)]
    pts += [(max(0, x0 - 4), y) for y in range(y0, y1)]
    chans = [sorted(rgb[(y * W + x) * 3 + c] for x, y in pts)[len(pts) // 2] for c in range(3)]
    return "#" + "".join(f"{v:02x}" for v in chans)


def label_box(frame: bytes):
    """Box around solid label-grey areas. A pixel counts only when its whole 5x5 neighbourhood is label grey,
    so the 1 to 3 px soft edge of the signer's hair, skin and shirt never counts."""
    dark = [[DARK[0] <= frame[y * W + x] <= DARK[1] for x in range(SEARCH_X + 2)] for y in range(SEARCH_Y + 2)]
    rows = [0] * SEARCH_Y
    cols = [0] * SEARCH_X
    for y in range(2, SEARCH_Y):
        for x in range(2, SEARCH_X):
            if all(dark[yy][xx] for yy in range(y - 2, y + 3) for xx in range(x - 2, x + 3)):
                rows[y] += 1
                cols[x] += 1
    # The label is one run of columns; a signer's shoulder near the search edge is a separate run. Keep the run
    # with the most hits, then measure rows inside that run only.
    # Gaps under 12 px join (a thin label's letters can split its own run); the shoulder is 40+ px away.
    runs, cur = [], []
    for x, n in enumerate(cols):
        if n >= MIN_HITS:
            if cur and x - cur[-1] > 12:
                runs.append(cur)
                cur = []
            cur.append(x)
    if cur:
        runs.append(cur)
    if not runs:
        return None
    xs = max(runs, key=lambda r: sum(cols[x] for x in r))
    ys = [y for y in range(2, SEARCH_Y)
          if sum(all(dark[yy][xx] for yy in range(y - 2, y + 3) for xx in range(x - 2, x + 3)) for x in xs) >= MIN_HITS]
    if not ys:
        return None
    x0, x1 = max(0, xs[0] - PAD), min(W, xs[-1] + 1 + PAD)
    y0, y1 = max(0, ys[0] - PAD), min(H, ys[-1] + 1 + PAD)
    return [round(x0 / W, 4), round(y0 / H, 4), round((x1 - x0) / W, 4), round((y1 - y0) / H, 4)]


def main() -> int:
    signs = json.loads((ROOT / "js/data/signs.json").read_text(encoding="utf-8"))
    out_path = ROOT / "clips/labels.json"
    if "--check" in sys.argv:
        labels = json.loads(out_path.read_text(encoding="utf-8")) if out_path.exists() else {}
        missing = [s["id"] for s in signs if s["id"] not in labels]
        print(f"{len(signs) - len(missing)} of {len(signs)} clips have a label box" + (f"; missing: {', '.join(missing)}" if missing else ""))
        return 1 if missing else 0
    labels, missing = {}, []
    for s in signs:
        box = label_box(first_frame(ROOT / s["clip"]))
        if box:
            bg = background_hex(ROOT / s["clip"], box)
            labels[s["id"]] = box + [bg]
            print(f"{s['id']:<10} x {box[0] * W:5.0f}  y {box[1] * H:5.0f}  w {box[2] * W:4.0f}  h {box[3] * H:4.0f}  bg {bg}")
        else:
            missing.append(s["id"])
    out_path.write_text(json.dumps(labels, indent=1) + "\n", encoding="utf-8")
    print(f"{len(labels)} of {len(signs)} clips have a label box" + (f"; missing: {', '.join(missing)}" if missing else ""))
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
