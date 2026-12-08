---
name: "prove-service-fix-in-image-without-deploy"
description: "Reproduce and prove a fix against the real model inside a service's own image (GPU/weights) without rebuilding, restarting or deploying: run the image code next to a patched copy in /tmp and compare pre-fix vs fixed."
whenToUse: "A bug reproduces only with the production image's dependencies or model weights, deployment/restart is forbidden, and you need before/after evidence from the real product."
metadata:
  evolvedFrom: "task-mw97gblv-mdan00 / session 5e4114e6: mask_assistant late-frame prompt AttributeError reproduced on the real SAM-MT fork and proven fixed by comparing /app against /tmp/fixtest."
  evolvedAt: "2026-11-09T12:06:57.954Z"
---

# Prove a service fix against the real model inside its own image, without deploying

Use when a bug only reproduces with the production image's dependencies/weights (GPU model,
native libs) and you may NOT rebuild, restart or deploy. You run the image's own code next
to a PATCHED COPY in /tmp and compare pre-fix vs fixed behaviour on the same input.

## 1. Get a real input the service already has
- Prefer data already mounted in the container (e.g. `/data/cache/frames/<media_id>` for the
  mask service) instead of copying media. It is read-only use and needs no cleanup.
- Check free GPU first: `nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader`.

## 2. Stage the patched package under /tmp (NOT over the installed code)
```
scp -q -r mask_assistant cnn:/tmp/mask_assistant_patched
docker exec <ctr> sh -c 'rm -rf /tmp/fixtest; mkdir -p /tmp/fixtest'
docker cp /tmp/mask_assistant_patched <ctr>:/tmp/fixtest/mask_assistant
```
Run the pre-fix behaviour with the image's own path and the fixed behaviour with the copy:
```
docker exec -w /app       <ctr> env PYTHONPATH=/app                                 python3 /tmp/check.py <input>
docker exec -w /tmp/fixtest <ctr> env PYTHONPATH=/tmp/fixtest:/tmp/fixtest/mask_assistant python3 /tmp/check.py <input>
```
The second path entry is needed when the package imports a vendored sub-package by bare
name (here `mask_codec` imports `mask_format`), exactly as the image sets it up.

## 3. Capture the exit code WITHOUT a pipe
`cmd | tail -1; echo exit=$?` prints tail's status, not cmd's. Use:
`docker exec ... cmd >/tmp/out.json 2>/dev/null; echo exit=$?` and read the file after.
Report the pair (exit code + JSON verdict) — an exit code alone can lie.

## 4. Design the check so both failure modes are visible
Bugs of the form 'recovered but wrong' hide behind the same success path. Print, for each
attempt: ok/error type, the produced numbers, and whether they EQUAL a stale artifact
(here `same_as_propagated`). Reproduce the production shape by CLEARING the stale state in
memory before the call (the service's recovery otherwise silently returns it).

## 5. Clean up
`docker exec <ctr> rm -rf /tmp/fixtest /tmp/check.py`; `rm -rf /tmp/...` on the host.
Never touch the running container's installed code, never restart it.

## The SAM-MT fact this came from (reusable)
SAM-MT's `add_new_points_or_box` never passes `object_mem` into `_run_single_frame_inference`.
A prompt on a frame the object ALREADY TRACKED (any frame an earlier propagate wrote) reaches
`_prepare_memory_conditioned_features` with `object_mem=None` and dies in
`identity_transformer.create_target_attention_mask` with
"'NoneType' object has no attribute 'shape'". Only an INITIAL conditioning frame takes the
`directly_add_no_mem_embed: true` early return and works (the frame-0 path). Fix in the
service, not the vendored fork: present the clicked frame as an initial conditioning frame
(remove it from `frames_tracked_per_obj` on a COPY of the view, so session history survives).
