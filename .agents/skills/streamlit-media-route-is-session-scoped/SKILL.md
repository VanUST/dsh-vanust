---
name: "streamlit-media-route-is-session-scoped"
description: "A Streamlit video/image URL 404s under curl while the page plays it fine: /media/<hash> is session-scoped, so validate in the browser's own network log."
whenToUse: "Any Streamlit app with st.video/st.image/st.audio, or any report that a media URL on such an app returns 404."
metadata:
  evolvedFrom: "Session: autolabel debug-ui — a 404 on /media/f85038….mp4 was reported as a defect (DU5); re-driven in the browser the clip played with readyState 4 and currentTime 0 -> 2.949364, error null. The earlier verdict was withdrawn."
  evolvedAt: "2026-11-17T11:45:36.862Z"
---

# Never validate Streamlit's `/media/<hash>` route with curl

Use when a Streamlit app shows a video, image or audio element and a plain HTTP request to its URL 404s — before you report "the page is broken".

## The trap

`st.video(path)` / `st.image(path)` serve the file through Streamlit's own **media manager** at `/media/<content-hash>.<ext>`. That route answers **only inside the session that registered the file**. A `curl` from a shell — or from any client without that session — gets `{"error": "File not found"}` with 404, while the page plays the file fine.

Measured on a real stand:

```
curl /media/f85038….mp4                → 404 {"error":"File not found"}     ← the artefact
browser, same page: <video>            → readyState 4, currentTime 0 → 2.949364,
                                          duration 36.010667, paused false, error null
```

## Procedure

1. **Never conclude a media defect from a bare request.** Open the page in a real browser and read the element's own state: `readyState`, `currentTime` after a play, `duration`, `paused`, `error`.
2. **Validate with the browser's network log**, not with curl: the request must be the page's own, with its session cookie, and must answer 200 with the right content type.
3. **A sibling resource is not a substitute proof** — a 200 for some other image on the page says nothing about the one you care about.
4. When you must reason outside the browser, name the limit: "the route is session-scoped; a shell request proves nothing".

## Why it matters

This is the same class as a click landing under a floating overlay: the instrument you measured with was not the instrument the user uses. It produces a confident, wrong defect report, and the "fix" then breaks working code.

## Also worth knowing

- The hash in the URL is content-addressed, so it is stable for identical bytes and changes when the file changes — do not treat the name as a stable id.
- Streamlit's `/media/` route answering for a session is why a video in a cached page can fail after a restart: the session that registered the file is gone.
