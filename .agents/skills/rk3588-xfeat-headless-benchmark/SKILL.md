---
name: "rk3588-xfeat-headless-benchmark"
description: "Measure the vendor XFeat RKNN demo end-to-end on RK3588 when the display/HDMI path or 640x640 model crashes; select a working model and count real match FPS."
whenToUse: "Use on the RK3588 board when XFeat RKNN needs a runtime number and the vendor demo segfaults or has no headless output."
metadata:
  evolvedFrom: "UAVBench round 23 session; reports/RK3588_STATUS.md; reports/uavbench/xfeat_board_640x480_2026-11-06.log"
  evolvedAt: "2026-11-06T10:47:25.637Z"
---

# RK3588 XFeat headless benchmark

## When to use
You need real XFeat feature+match FPS on the RK3588 board, and the vendor demo crashes in display/HDMI or in `compute_kpts_heatmap`.

## Steps
1. Confirm the board and runtime: `adb devices`, `adb shell 'ps | grep rknn_server'`, `adb shell 'cat /usr/lib/librknnrt.so >/dev/null'`. Prefer USB ADB when the SSH alias is stale.
2. Baseline the model: `adb shell 'rknn_benchmark /path/xfeat_640x640.rknn'`. Treat this as backbone-only, not a gate pass.
3. Pull the vendor demo and its `libai_xfeat.so`; inspect with `readelf -sW` for `HdmiOutput` and `XfeatExtractor` symbols.
4. Patch only a COPY of the demo: at `HdmiOutput` destructor/`drawFrame`/constructor virtual addresses (for this build `0x407a00`, `0x407a40`, `0x407b20`) write AArch64 `ret` = `c0 03 5f d6`. File offset = virtual address - `0x400000` when `.text` starts at `0x403500`.
5. Select a model whose spatial output matches the demo: the tested stable choice is `xfeat_640x480.rknn`. `640x640` crashes in `AI::XfeatExtractorImpl::compute_kpts_heatmap`; `320x240` works.
6. Push the patched copy, then run under ADB with `LD_LIBRARY_PATH=/data/local/tmp/xflib7:/usr/lib`, e.g. `--video /data/local/tmp/seq.mp4 --model .../xfeat_640x480.rknn --top_k 1024 --gap 1`.
7. Measure wall time with `date +%s%N` around the ADB command; count `[XFeat] Matches found:` lines. FPS = match_events / elapsed_seconds. Capture `Total Process`, `Standard Matcher`, `Inference (NPU)` lines.
8. Label the result correctly: this is consecutive-frame feature matching, not map-descriptor matching or PnP. Do not claim full localization runtime.

## Evidence from the run that produced this
- 60 UZH frames, 59 match events, 4.582 s -> **12.88 FPS wall**.
- Per-frame: 41-44 ms process + 10.7 ms matcher; 637 matches on the last frame.
- 640x640 crashed in `compute_kpts_heatmap`; 640x480 and 320x240 worked.
- Patching HdmiOutput alone did not prevent the 640x640 crash; model resolution was decisive.

## Failure this prevents
A backbone benchmark (15.3 FPS) or a crash-prone demo is not a runtime gate pass. This procedure yields a real measured front-end FPS and names what is still missing.
