---
name: "cache-retention-bound-must-not-be-the-fetch-policy"
description: "A viewer prefetches far more than asked: its cache-retention constant was doing double duty as the fetch policy, and unregistered in-flight requests duplicate every frame."
whenToUse: "Any canvas/media/document viewer that makes a burst of requests per navigation step while its caller passed a prefetch setting, especially when the same file also has a memory-window constant."
metadata:
  evolvedFrom: "Session: autolabel workbench H18 — media_player.js used Math.max(AHEAD, WIN_AHEAD), so ahead:0 could not shrink the fetch window, and requestFrame()'s source path never set inflight. After the two-line fix: load 30 requests → 1, early step 10 → 1, cached step → 0."
  evolvedAt: "2026-11-17T11:29:09.576Z"
---

# A cache's retention bound must not double as the fetch policy

Use when a media/frame/document viewer makes far more requests than its caller asked for, and the player has both a "memory window" and a "prefetch" setting.

## The symptom

The caller passes `ahead: 0` (do not prefetch) and the viewer still fires 7–10 requests per step, and 30 on load with duplicates. Profiles as "the caller's option is ignored", but the option is not the bug — it is being overridden by a neighbouring constant.

## The mechanism

```js
// the retention window and the prefetch policy were the same number
var aheadN = Math.max(AHEAD, WIN_AHEAD);
```

`WIN_AHEAD` is how many frames the cache keeps; `AHEAD` is how many to *fetch ahead*. `Math.max` made the cache bound raise the fetch policy, so no caller could ask for zero. Two different questions, one variable.

The duplicate half is separate and multiplies the traffic:

```js
// requestFrame(): the source path never registered its promise
if (promise) { inflight.set(key, promise); }        // but not for the direct/source fetch
```

so the same frame was requested twice before the first response landed.

## Fix

1. **Separate the two choices**: `aheadN = AHEAD` (caller's policy wins), `behindN = BEHIND`; keep the window constants only as the **eviction** bound (`Math.max` belongs in the eviction test, not in the fetch count).
2. **Register every in-flight request under its key**, whichever path issues it, and delete on settle — one promise per key, shared by concurrent callers.
3. **Key the cache on everything the payload depends on** (revision, range, scene), or a stale bundle will be served as fresh after the fix.

## Proof to demand

Quote request counts in three states, before and after: an immediate step after load (the burst), a settled step over a cached frame (must be 0), a settled step over a new frame (must be 1 for the missing window), and a direction change (must reuse). A load should be one bundle, not N. Then re-prove the pairing the viewer exists for — the painted frame and the painted boxes must still agree (select an object and quote its region on a known frame).

## The failure this prevents

A viewer that looks responsive while re-downloading what it already holds; the cost lands on the server and the user's bandwidth, and it reads as "the player is slow", not as "the player is fetching 30 times".
