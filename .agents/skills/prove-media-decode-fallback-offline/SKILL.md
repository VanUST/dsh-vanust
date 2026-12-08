---
name: "prove-media-decode-fallback-offline"
description: "Prove an ffmpeg decode-fallback fix locally against real server media files (read-only copy), including verifying the frame-time mapping and bounded retries."
whenToUse: "A remote server has a specific undecodable media file (ffmpeg/ffprobe failure) and you must implement a proxy/manifest fallback and prove it without deploying."
metadata:
  evolvedFrom: "task-mw4tii6k-pjke7p (media_119a87c4be scene.mov mpeg2video 'Invalid frame dimensions 0x0', review proxy fallback in db-ui/core/frames.py + final_tier.py)"
  evolvedAt: "2026-11-06T10:29:07.714Z"
---

# Prove a media-decode fallback locally against real server files

Use when a production bug involves ffmpeg/ffprobe failing on a specific media file on a
remote box, and you must implement + prove a fallback without deploying.

## 1. Fetch the real files read-only (small ones only)

```bash
# The user's ~/.ssh/config may force LocalForward rules that collide and kill the session:
# "bind [127.0.0.1]:8080: Address already in use / Could not request local forwarding".
ssh -o BatchMode=yes -o ClearAllForwardings=yes cnn '<read-only command>'
```

Copy the scene clip + manifest + review proxy into a local data root (a 5-12 MB fixture is
enough; it is a COPY, never a server write):

```bash
mkdir -p /tmp/al_fix/data/pending/<media>/<scene> /tmp/al_fix/data/cache/ui/proxy
scp -o BatchMode=yes -o ClearAllForwardings=yes \
  'cnn:/data/pending/<media>/<scene>/{scene.mov,manifest.json}' /tmp/al_fix/data/pending/<media>/<scene>/
scp -o BatchMode=yes -o ClearAllForwardings=yes \
  'cnn:/data/cache/ui/proxy/<media>.mp4' /tmp/al_fix/data/cache/ui/proxy/
```

Traps:
- Double-quote the remote command and the LOCAL shell expands `$?`/`$(...)` before ssh:
  `echo EXIT=$?` prints the local status. Use single quotes, or pipe the script over
  `ssh ... bash -s < script.sh`.
- Do not assume the standard data root: `find / -maxdepth 6 -name '<media>*'` located the
  live corpus at `/SSD/<user>/autolabel/data`.

## 2. Run the real module against the fixture

Set `DATA_DIR` BEFORE importing the app module; some helpers read the env at import and
some read a module attribute, so patch both:

```python
import os; os.environ['DATA_DIR'] = root       # before import
from core import frames
# in pytest, also: monkeypatch.setattr(corrections, "DATA_DIR", root)
```

## 3. Prove the mapping, not just "a frame appeared"

For a proxy whose rate differs from the scene's, a sequential `select` drifts (measured:
one frame per ~88). The correct mapping is `-ss start_s` + `fps=<scene rate>` + ordinal
select. Prove it by comparing your frame with an exact per-time single-frame seek
(`-ss (start_s + n/fps) -frames:v 1`) via PSNR, not by eye:

```bash
ffmpeg -nostdin -i ref_$n.jpg -i mine_$n.jpg -lavfi psnr -f null - 2>&1 | grep 'PSNR'
```
Byte-identical (PSNR inf, same md5) at n=0/100/200 proved it; the naive path differed.

## 4. Versions

`-fps_mode` exists only in ffmpeg >= 5.1. On 4.4/5.0 it prints "Unrecognized option
'fps_mode'" and aborts, so pass `-vsync 0` (or let the code learn the capability).
Check the box's version before trusting local behaviour: `ssh ... 'ffmpeg -version | head -1'`.

## 5. Synthesising an "probes but does not decode" clip

- MP4/MOV (moov at the END): corrupting or truncating the tail breaks ffprobe too
  ("moov atom not found") — useless for a decode-only failure.
- AVI (header at the FRONT) with mpeg2video, payload zeroed after the first quarter:
  ffprobe still reports width/height/fps/duration, ffmpeg reports damaged slices. This is
  the fixture that exercises a decode-failure path for real.

## 6. Bounded fallback

A fallback that retries the broken file per request becomes a probe storm (a `fast=1`
frame request is a ONE-frame window, so a frame walk pays one doomed ffmpeg per frame).
Remember the observed failure per SOURCE identity (path+size+mtime+range+rate+count), with
a TTL and an entry ceiling, and count the attempts in the proof (4 frame requests -> 1
failed clip decode).
