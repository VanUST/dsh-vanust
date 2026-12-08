---
name: "fix-interval-tracker-clip-edge-and-reacquire"
description: "Fix a 3-frame interval tracker that stops one frame before the clip end or never resumes after an occlusion, by closing the interval on the target and re-acquiring with the same method and gate."
whenToUse: "A frame-to-frame tracker reports 'no decodable frame' one frame early, or stops at a confidence gate on an occlusion and is expected to resume."
metadata:
  evolvedFrom: "task-mw9d81e1-1lz63p (db-ui/api/track_api.py, synthetic trk_* fixtures)"
  evolvedAt: "2026-11-09T14:43:03.462Z"
---

# Fix an interval tracker's clip edge and occlusion re-acquire

Use when a frame-to-frame tracker that runs on a 3-frame interval (previous, target, next) stops one frame before the clip end with "no decodable frame", or stops at an occlusion and never resumes.

## Diagnose the last-frame miss before blaming fps
1. Decode every frame with the same reader the tracker uses and print the count and the last frame's shape. If frame N-1 decodes, the miss is NOT a start_s/fps mapping bug.
2. Read the chain: a 3-frame interval asks for frame `here+2`. At `here = N-2` it needs frame N, which does not exist, so the loop stops BEFORE measuring N-1. The target frame was decodable all along.

## Fix the edge without copying
When the closing frame is missing but the target frame is readable, close the interval on the TARGET itself:
```
window = [(prev, gray_prev), (target, gray_target), (target, gray_target)]
context["next_frame"] = target   # not a frame beyond the clip
```
The method's template is still the previous frame, the prior stays the last measured box, and the returned box is a real measurement. Do the same when stepping backward and the "next" frame is -1: the target is frame 0. Never emit a copy as if it were measured.

## Re-acquire after a gate miss without weakening the gate
1. On a confidence stop, keep the last measured frame and box as template/prior.
2. For each candidate frame ahead, one at a time, up to a bounded budget (e.g. 30 frames), run the SAME method with the candidate closing its own interval:
   ```
   frames = [(last_good, gray_last_good), (candidate, gray_candidate), (candidate, gray_candidate)]
   prev_box = last_box; next_box = last_box; prev_frame = last_good; next_frame = candidate
   ```
   This measures the candidate directly; the gap frames are never part of the interval.
3. Accept only when the measured confidence is >= the SAME gate the chain uses. Do not lower the gate, do not accept a weaker method, and do not emit boxes inside the gap.
4. On acceptance, record `{after_frame, at_frame, skipped}`, resume normal chaining from the candidate, and cap the number of searches per run (e.g. 3).
5. If no candidate clears the gate, stop with a named reason: "...; no re-acquire within 30 frames". Never invent a gap or a box.

## Prove it locally before deploying
- Call the production chain function with the production clip reader on the exact fixture clips, seed box from GT.
- Score: tracked boxes + the stored seed = record boxes; per-present-frame IoU; boxes on GT-absent frames; gaps.
- Negative control: an object present only at the start must produce a named stop and ZERO boxes after it disappears.
- Backward control: seed at the last frame must measure down to frame 0.
- Check `node --check` for the client change and `py_compile` for the server change.

## Failures this prevents
- "No decodable frame" at N read as a start_s/fps bug: the last frame decodes; the interval's closing anchor is the bug.
- Copying the last box into the missing frame: a fake measurement.
- Weakening the confidence gate to bridge an occlusion: fabricated evidence.
- Silently skipping a gap: the reviewer cannot tell a hole from a continuous track.
- Re-acquire that emits gap boxes: false boxes on absent frames.

## Evidence
Task task-mw9d81e1-1lz63p: trk_static/trk_moving 40/40 record boxes at coverage 1.0 (was 39/40); trk_occluded re-acquired 19→30 with 0 boxes on absent 20–29 (was 20/30, no re-acquire); negative control no false boxes; backward seed reached frame 0.
