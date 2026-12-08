---
name: "route-fulfill-cache-busted-static"
description: "Proving an undeployed UI fix via Playwright route.fulfill when a cache-busted static file (?v=6) makes the glob matcher miss and the \"fixed\" run silently measures the deployed bytes."
metadata:
  evolvedFrom: "Session 2026-11-27: gallery fix measured on the stand with measure-cards.mjs --mode fixed; first run returned numbers identical to --mode deployed (9/3/2/10) because the page requests chrome.css?v=6 and the route glob did not match. A regex on the path fixed it, and the committed bytes then measured 0/0/0/0."
  evolvedAt: "2026-11-27T19:16:17.344Z"
---

## When this fails

You prove a CSS/JS fix against a LIVE deployed page by intercepting one static file with Playwright `route.fulfill`, and the "fixed" run reports EXACTLY the same numbers as the "deployed" run. You conclude the fix does nothing — but the fix was never delivered: the intercept never fired.

## Why

The page loads the file with a **cache-buster query**: `chrome.css?v=6`. The route matcher was a glob (`**/static/next/chrome.css`), which does not match `chrome.css?v=6`, so Playwright let the request through to the stand. The browser ran the OLD bytes and reported the old (red) numbers under the "fixed" label.

## Procedure

1. **Treat identical red/green numbers as a delivery failure first, not as "the fix does nothing".** Before believing a null result, prove the substituted bytes were used.
2. Match by path, not by glob: register the route with a **regex** on the path and ignore the query:
   ```js
   await page.route(/\/static\/next\/chrome\.css(\?.*)?$/, async route => {
     route.fulfill({ status: 200, contentType: 'text/css', body: fixedBytes });
   });
   ```
   A bare predicate also works: `route => new URL(route.request().url()).pathname.endsWith('/static/next/chrome.css')`.
3. **Verify delivery independently**: after `route.fulfill`, assert the byte size/hash the browser actually received, e.g.
   ```js
   const got = await page.evaluate(async u => (await (await fetch(u)).text()).length,
                                     '/static/next/chrome.css?v=6');
   ```
   and compare with the local file's length or sha256. Only then read the measurement numbers.
4. Print the URL the page really requested (`page.on('request')`) once — it shows the `?v=` suffix that broke the glob.
5. Only after delivery is proven does an unchanged number mean "the fix is wrong".

## Failure this prevents

A false negative that gets reported as "the fix does not work" and sends the next agent to rewrite correct CSS; and, worse, the opposite case where the "fixed" run is green because the intercept silently replaced the file with a version that never runs in production.
