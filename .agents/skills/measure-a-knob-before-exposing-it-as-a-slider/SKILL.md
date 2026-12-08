---
name: "measure-a-knob-before-exposing-it-as-a-slider"
description: "Before exposing a render/fill/denoise \"strength\" parameter as a UI slider: sweep it on the product path, separate the visible effect from the operation's own counter, and check saturation, monotonicity and reach."
whenToUse: "Use when a task asks to expose a numeric image/geometry parameter in a UI (slider, preset), or when a parameter's effect is being argued from its name rather than from a measured curve."
metadata:
  evolvedFrom: "Session 2026-11-13, task task-mweyfaib-99ht0y (BAND-SWEEP): the postfill boundary band was measured over 480 camera-cells; the result refused a slider (saturates at 2 px, non-monotone at >= 4 px because the ribbon merges into one component the area cap refuses, filled_px overstates visible change by up to 5x). Report: reports/wp6/rendering/SWEEP_postfill_band.md."
  evolvedAt: "2026-11-13T12:42:09.913Z"
---

# Measuring a knob before it becomes a slider

A parameter that reads like a "strength" or a "width" is usually an argument to a specific
operator, and its effect on the picture is not the effect its name promises. Exposing it as a
slider before measuring it hands the user a control that can move the wrong way. This is the
procedure that produced a refused slider in the 3d workspace (postfill `boundary_band_px`,
2026-11-13).

## 1. Name the operator behind the knob, not the knob

Write down the actual call. `boundary_band_px` sounded like the width of a band; it was the radius
of a `cv2.morphologyEx(M, MORPH_CLOSE, np.ones((2*b+1, 2*b+1)))` followed by `dist <= b`. A closing
does not paint a band of width b — it bridges notches up to the kernel size. Any consumer who reads
the name and not the call will design a UI for something that does not exist.

## 2. Sweep on the product path, not in a scratch driver

Add the sweep as a CLI mode of the tool that owns the measurement, reusing its loaders and camera
sets, and write both JSON (every row) and Markdown (the analysis). A `/tmp` driver is not
reproducible and will be lost; the workspace found an earlier band sweep had evaporated that way.

Grid: the parameter × the parameters it competes with (here: cap × band), on at least two scenes
and two camera sets, with the parameter-off row as the baseline so every marginal cost is readable.

## 3. Separate the counter from the picture

Every fill/repair/render operation has a counter (pixels written) and a visible effect (pixels whose
value actually changed). Measure both:

- `changed_px` = count of pixels whose output differs from the input;
- `painted_px` = what the operation's own report says it wrote;
- `painted_but_unchanged = painted_px - changed_px`.

They diverge badly whenever the colour rule can write a pixel's existing value (a median over an
image with black unknown regions repaints deep pixels black). Measured example: 1 517 "filled" px
against 350 visibly changed at radius 8 — a 4.3× overstatement. Any UI or manifest quoting the
counter as "the picture changed" is lying by that factor, so the split has to exist in the report
schema before a readout can exist.

## 4. Check three properties, in this order

1. **Saturation.** Sweep out to a value much larger than the expected useful range. If the visible
   effect is flat past some radius (here: flat past 2 px), everything above it is risk without
   benefit.
2. **Monotonicity.** Does a bigger value ever do less? Here a larger closing radius merged the
   perimeter ribbon into ONE connected component, and the area cap then refused it wholesale:
   uzh orbit at cap 0.5 % filled 2.342 % at band 2 and 2.057 % at band 4, and the largest candidate
   component went 535 px → 5 288 px → 9 173 px. A control whose value is not monotone in its effect
   is a lie in the user's hand, no matter how the range is chosen.
3. **Reach.** Measure the distance of every visibly painted pixel from known/covered data
   (a distance transform on the pre-operation mask). Here the maximum was 1.0 px in all 480 cells,
   which is the honest statement of what the band does: it repairs a ragged rim. Prove the clip is
   load-bearing by loosening it by one pixel in a scratch copy and quoting the red test.

## 5. Decide exposure from the three properties

- flat past X → do not offer above X;
- non-monotone anywhere in the sweep → do not offer a continuous control at all;
- counter ≠ picture → the readout must use the visible number before any control ships.

If a control is still wanted, state the exact range, step, default and what the readout must show,
and record the refusal reason in the design document so the next session does not re-open it.

## Failure this prevents

Shipping a 0–8 "boundary band" slider whose right half paints less than its left half and whose
readout overstates the change by up to 5× — a control that looks broken to the user and a
measurement that cannot be defended.
