"""Download the 30 ISLRTC clips (20 words, numbers 1 to 10), turn each into H.264 in clips/, make a poster for each.

The source files are HEVC 1920x1080, which Firefox, many Android phones and headless Chrome cannot play. They are
downloaded to clips/.src/ (git-ignored) and transcoded to 480p H.264 with no sound, so all 30 clips total about 2 MB.
Source: a public Hugging Face copy of the ISLRTC dictionary released on data.gov.in (see CREDITS.md).

Run from anywhere:
    python3 -I tools/fetch_clips.py           # download + transcode what is missing, make posters, write clips/sizes.json
    python3 -I tools/fetch_clips.py --check   # only check: prints "N of 30 clips on disk" (H.264) and the total MB
The clip list comes from js/data/signs.json (field "source"), so adding a sign needs no change here.
"""
import json
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HF = "https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded"
LIMIT_MB = 30
UA = {"User-Agent": "sanket-fetch-clips"}


def signs():
    return json.loads((ROOT / "js/data/signs.json").read_text(encoding="utf-8"))


def url_for(source):
    return f"{HF}/resolve/main/{urllib.parse.quote(source)}"


def remote_size(url):
    req = urllib.request.Request(url, method="HEAD", headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return int(r.headers.get("x-linked-size") or r.headers.get("Content-Length") or 0)


def download(url, dest):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
        want = int(r.headers.get("Content-Length") or 0)
    if want and len(data) != want:
        raise IOError(f"{dest.name}: got {len(data)} bytes, expected {want}")
    dest.write_bytes(data)


def codec(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=False)
    return p.stdout.strip()


def transcode(src, out):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", "scale=-2:480", "-c:v", "libx264", "-crf", "26",
                    "-preset", "veryfast", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", str(out)], check=True)


def poster(clip, out):
    """One frame from the middle of the clip, cropped square around the signer, 240 px, as a JPEG."""
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(clip)],
                       capture_output=True, text=True, check=False)
    try:
        dur = float(p.stdout.strip())
    except ValueError:
        dur = 2.0
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{dur * 0.5:.2f}", "-i", str(clip), "-frames:v", "1",
                    "-vf", "crop=ih*0.8:ih*0.8:(iw-ih*0.8)/2:ih*0.1,scale=240:240", "-q:v", "5", str(out)], check=True)


def check(rows):
    on_disk = [r for r in rows if (ROOT / r["clip"]).is_file() and codec(ROOT / r["clip"]) == "h264"]
    total = sum((ROOT / r["clip"]).stat().st_size for r in on_disk)
    print(f"{len(on_disk)} of {len(rows)} clips on disk, total {total / 1e6:.1f} MB, codec h264")
    missing = [r["id"] for r in rows if r not in on_disk]
    if missing:
        print("missing or not h264:", ", ".join(missing))
    no_poster = [r["id"] for r in rows if not (ROOT / r["poster"]).is_file()]
    if no_poster:
        print("missing posters:", ", ".join(no_poster))
    if total / 1e6 >= LIMIT_MB:
        print(f"over the {LIMIT_MB} MB limit")
    return len(on_disk) == len(rows) and not no_poster and total / 1e6 < LIMIT_MB


def main():
    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        sys.exit("ffmpeg and ffprobe are needed (brew install ffmpeg)")
    rows = signs()
    if "--check" in sys.argv:
        sys.exit(0 if check(rows) else 1)
    (ROOT / "clips/posters").mkdir(parents=True, exist_ok=True)
    (ROOT / "clips/.src").mkdir(parents=True, exist_ok=True)
    sizes = {}
    for r in rows:
        url, dest, pdest = url_for(r["source"]), ROOT / r["clip"], ROOT / r["poster"]
        if not dest.is_file() or codec(dest) != "h264":
            src = ROOT / "clips/.src" / r["source"].replace("/", "__")
            if not src.is_file() or src.stat().st_size != remote_size(url):
                print("download", r["source"])
                download(url, src)
            print("transcode", r["id"])
            transcode(src, dest)
            poster(dest, pdest)
        elif not pdest.is_file():
            poster(dest, pdest)
        sizes[r["id"]] = {"bytes": dest.stat().st_size, "source": url}
    (ROOT / "clips/sizes.json").write_text(json.dumps(sizes, indent=1) + "\n", encoding="utf-8")
    sys.exit(0 if check(rows) else 1)


if __name__ == "__main__":
    main()
