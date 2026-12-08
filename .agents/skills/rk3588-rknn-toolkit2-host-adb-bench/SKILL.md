---
name: "rk3588-rknn-toolkit2-host-adb-bench"
description: "Run a version-matched rknn-toolkit2 on the host to execute one .rknn model on a real RK3588 NPU over ADB, reporting eval_perf NPU time and not the transport-bound round-trip."
metadata:
  evolvedFrom: "task-mw93m3ga-yqtgkg (WP7, session 389d77cf): xfeat_640x480 on Firefly ROC-RK3588S-PC, toolkit 2.3.2 vs librknnrt 2.3.2, round-trip 261 ms vs eval_perf 28.4 ms."
  evolvedAt: "2026-11-09T13:37:44.674Z"
---

# Run one RKNN model on a real RK3588 NPU from the host (toolkit2 over ADB)

## When to use
The board is reachable over ADB, you need a Python-driven NPU execution proof and
`eval_perf` numbers, and the board image may have no Python (so `rknn-toolkit-lite2`
cannot run on it).

## Steps
1. Read the board's runtime version; the host toolkit MUST match it:
   `strings /usr/lib/librknnrt.so | grep 'librknnrt version'` and
   `cat /sys/kernel/debug/rknpu/version`. Also record the `rknn_server` build.
2. Check for on-board Python: `adb shell 'command -v python3 pip3'`. If absent, lite2 is
   impossible without cross-building Python; use host `rknn-toolkit2==<librknnrt version>`.
3. Start the server persistently from the host (a detached `nohup` inside `adb shell`
   dies with the session):
   `adb shell /usr/bin/rknn_server` as a managed background job.
4. Create the venv and install WITHOUT resolving the heavy default deps:
   `python3 -m venv .venv` ; `pip install --no-deps 'rknn-toolkit2==2.3.2' numpy`
   then `pip install torch==2.4.0 --index-url https://download.pytorch.org/whl/cpu`
   (import-only dep; CPU wheel), and `numpy==1.26.4 onnx onnxruntime opencv-python
   'protobuf<=4.25.4,>=4.21.6' psutil ruamel.yaml scipy tqdm flatbuffers`.
   Plain `pip install rknn-toolkit2` pulls torch+CUDA wheels (~2 GB) of which only the
   import is needed.
5. In the bench script: guard the version
   (`importlib.metadata.version("rknn-toolkit2")` vs board `librknnrt` prefix, exit 2 on
   mismatch), then `rknn.load_rknn(model)` and
   `rknn.init_runtime(target="rk3588", device_id=<adb serial>)`.
6. Measure per-call wall with `time.perf_counter()` around `rknn.inference(inputs=[img],
   data_format=["nhwc"])` for p50/p95/p99, and run `rknn.eval_perf()` for the NPU-side
   total. Sample thermals/frequencies concurrently via adb.
7. Report the runtime triple from the verbose connection log
   (`API:`, `DRV: rknn_server:`, `DRV: rknnrt:`), not from guesses.

## Traps
- A per-call round-trip over ADB is transport-bound (e.g. ~260 ms for ~3 MB in/out on a
  640x480 feature model). NEVER publish it as embedded latency: use `eval_perf`
  Total Time for NPU compute and an on-board binary (C++/lite2) for true latency.
- `torch.cuda.is_available()` must be False in the venv; this proves the desktop GPU is
  not doing the work.
- Watch the toolkit import chain: `rknn_utils` imports torch at import time, so
  `--no-deps` alone is not enough — the CPU torch wheel is required.
- A thermal sampler may show 41.6 <-> 47 C cycles at fixed frequency (fan cycling);
  describe the steady state as a limit cycle, not a plateau.

## Failure this prevents
Reporting a host<->board ADB round-trip as RK3588 inference latency, or installing a
toolkit whose version does not match the board's librknnrt.
