---
name: "click-blocked-by-floating-overlay"
description: "A click on a canvas seems not to reach its handler: check elementFromPoint AND every floating overlay's rect before concluding the listener is dead."
whenToUse: "Any UI where a canvas, stage or board has a dismiss-on-empty-click, hit-test or drag handler and a floating element (card, toast, popover) can cover the click point."
metadata:
  evolvedFrom: "Session: W13 floating inspector on db-ui workbench_v3.js:2307 — one round lost to \"the event never arrives\" because the probe clicked the floating card (a body child) that the deselect guard correctly ignored."
  evolvedAt: "2026-11-17T10:04:49.071Z"
---

# A click that "does nothing" on a canvas

Use when a click, drag or key on a canvas/editor page appears not to reach its handler — deselect, hit-test, drag start — and you are about to conclude "the event never arrives".

## Procedure

1. **Pick a coordinate you control and describe what is under it, before any theory.**
   ```js
   const p = {x, y};
   document.elementFromPoint(p.x, p.y)   // the node that WOULD receive it
   ```
   Quote the node's tag, id and the full path.

2. **Test the point against every floating overlay's own rect.** Fixed/absolute elements (toast layer, floating card, popover, tooltip) are usually children of `body`, NOT of the canvas, so a listener on the canvas never sees a click on them — correctly.
   ```js
   [...document.querySelectorAll('body > *')]
     .map(el => ({el: el.id || el.className, r: el.getBoundingClientRect()}))
     .filter(({r}) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
   ```
   If the point is inside an overlay, the handler is not broken: your probe clicked the overlay. This is the single check that saves the round.

3. **Register the probe on `document` in the capture phase, never on the container first.**
   ```js
   document.addEventListener('pointerdown', e => log({target: e.target.id, phase: 'doc-capture'}), true)
   ```
   A listener on `#stage` proves nothing about nodes that are not its descendants. If the document-capture probe fires and a stage probe does not, the target is outside the stage — go back to step 2.

4. **Check the node identity when the listener lives on a node the app may rebuild.** Compare the node captured at registration with `document.querySelector(sel)` after load; if the app replaces it, register on `document` with a `closest(sel)` guard, which survives replacement.

5. **Only when 1–4 agree, name the mechanism** and fix it there. Name it with `file:line`.

6. **Prove the fix with three states in one run:** target selected → action → state cleared, then again to show re-selection still works, plus the negative case (a click that must NOT clear, e.g. on the overlay itself).

## The failure this prevents

A round spent "fixing" a capture listener that was never broken, because the probe clicked through a floating card that its own guard correctly ignored. The report then reads "the event never arrives" — a claim about the product that is really a claim about the probe.

## Also

- Deleting a highlight and hiding a card are two consumers of one state: clear both in the same handler, or the card will deny a ring that is still painted.
- A structural fix (reparenting a card into the canvas) can silently break the dismiss path. Behaviour first: revert to the shape that worked, then improve.
