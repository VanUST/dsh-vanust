---
name: "iframe-canvas-drag-needs-focus"
description: "A canvas editor inside an iframe (Excalidraw and similar) selects an element on pointerdown but never moves it and emits no change event: the iframe's document was never focused — click once inside to confirm, then focus the frame on load."
metadata:
  evolvedFrom: "session 0d0084d4-84fd-49b3-adc2-027b764caf26, design-map v2 P2: three rounds of browser proofs on build 0.1.35 then 0.1.36; tasks task-mwuilecz-gd1wly, task-mwulhg75-w3vwcv, task-mwum4ynf-b8kx6z"
  evolvedAt: "2026-11-24T11:38:19.506Z"
---

# An iframe-hosted canvas selects but does not drag

## Symptom

A canvas/editor app (measured on Excalidraw embedded as an `iframe srcdoc`) is fed elements
from the parent page over `postMessage`. In edit mode:

- pointerdown on an element **selects** it (selection handles appear),
- pointermove/pointerup **do not move** it, and the app emits **no change event** for the gesture,
- the same element **does** move with a keyboard nudge (`ArrowRight`), and the change fires,
- a **newly drawn** element drags fine.

The gesture looks broken; the data does not. Do not start by suspecting the element payload.

## What it actually is

The iframe's document has never received focus. Excalidraw's pointer state machine inside an
unfocused document selects on pointerdown and then ignores the move, so the panel saves an
unchanged scene ("Saved 46 element(s)" with the old coordinates).

## Confirm it in one experiment

1. Reproduce the failed drag and quote the element's coordinates before and after.
2. **Click once inside the frame** at an empty spot, then repeat the *same* drag at the *same* offset.
3. If the second drag moves the element (and a `change` message appears), it is focus — stop looking
   at the payload.

Measured: `x 90 -> 90` without the click, `x 90 -> 190` with it, same build, same probe.

## Rule out the neighbours first, cheaply

Each of these was eliminated with one variant, and each is a real cause in other projects:

- **element data**: `locked`, ids, `version`/`versionNonce` — dump the posted element; `locked: false`
  and a plain payload still fail, so data is not it.
- **injection API**: the glue calling `updateScene({elements, appState})` — the same elements drag in
  the frame alone (mount it directly, drive a real drag), so injection is not it.
- **sandbox**: `sandbox="allow-scripts allow-same-origin"` gives the identical failure, so the opaque
  origin is not it.
- **geometry**: compare `getBoundingClientRect()` with `offsetWidth/offsetHeight` and read the
  computed `transform`/`scale`/`zoom` of every ancestor. A scaled or transformed ancestor breaks the
  pointer→scene mapping and is a genuine cause — here the whole chain was `none`/`1`, so not it.

## Fix

Focus the frame as soon as the document is ready in edit mode:

```js
if (data.type === 'loaded') {
  loadedRef.current = true
  if (modeRef.current === 'edit') iframeRef.current?.focus()
}
```

Alternative if the parent's own controls must keep focus: move the call to the first pointerdown
inside the frame. Focus-on-load is the version proven here.

## Proof discipline — this is where the bug hid for three rounds

- A probe that clicks the canvas **before** dragging passes on the broken build. The acceptance must
  be **the first pointer interaction**, with no prior click inside the frame.
- Quote the message channel: the `change` payload must carry the moved coordinates. Its absence on
  a drag is the signature of this defect.
- A 40-second harness beats a browser round trip: mount the real panel component with a stub host,
  serve the real client bundle and the real frame bundle, drag, and print the saves. `VAR=bare`,
  `VAR=draw`, `VAR=focus` each change one thing.

## Failure it prevents

Weeks of "the drag doesn't work" blamed on element payload, sandboxing or bundle patching, when the
fix is one `focus()` call in code the project already owns.
