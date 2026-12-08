---
name: "prove-undeployed-ui-fix-on-live-page"
description: "Prove a local UI fix against the live deployed page when you may not deploy: serve the workspace JS via Playwright route.fulfill, stub and record every write, and run the same script in deployed vs fixed mode."
metadata:
  evolvedFrom: "task-mw9aydap-e3estc (watermark D1 create/delete/undo), task-mw9954il (region mask delete/reprompt), task-mw96xp9y (range/coverage HUD)"
  evolvedAt: "2026-11-09T13:48:59.681Z"
---

# Prove an undeployed UI fix against the live page

## When to use
You changed a frontend file (JS/CSS) but the live stack serves a deployed snapshot and you may not deploy (audit running, parent owns deploy). You still need a real-browser before/after proof of the exact code you wrote, without any write reaching the server.

## Procedure
1. Confirm the live page serves a stale bundle: curl the static file and grep its content for a marker from your change (0 = stale); sha256sum live vs local shows whether they are the same copy.
2. Open the real page with Playwright and intercept '**/*'. For GET/HEAD on the static file under test, fulfil with the local file content and the right content_type; all other GETs pass through (route.continue()). Allow the login POST (url ends with /login); fulfil or abort every other non-GET.
3. Run the SAME script twice: 'deployed' (pass the stale bundle through = bug reproduction) and 'fixed' (serve the local file = fix proof). Keep stubs and clicks identical so the only difference is the code under test.
4. Stub every server dependency of the flow with route.fulfill and record request bodies (seen['edit'] = json.loads(req.post_data)), including the read routes the UI needs and the write route the behaviour ends in. Make the read stubs REFLECT the write (creation adds a label, delete removes it, undo restores it); a static read stub makes a correct fix look broken.
5. Match request bodies with COMPACT JSON (e.g. a substring with no spaces) because JSON.stringify emits no spaces; a spaced matcher silently falls through to the wrong stub.
6. Invoke keyboard-only actions through the product handler (document.dispatchEvent(new KeyboardEvent('keydown', {key:'z', ctrlKey:true, bubbles:true}))) when focus is uncertain; it still exercises the app's own Ctrl+Z -> undoLast path.
7. Cleanup: every write is fulfilled or aborted in the browser, so nothing reached the server; say so and, if useful, read the scene state back read-only.

## Failure it prevents
A UI fix verified only by reasoning, or by a page that cannot run the real backend: without this you cannot prove the fix before a deploy, or you must deploy to prove it (forbidden mid-audit). It also catches the re-read-stub trap that makes a correct fix look broken.

## Evidence
task-mw9aydap-e3estc (watermark D1, 2026-11-09): deployed run -> HUD 'вотермарки: 0' and Delete disabled; local-JS-served run -> create 0->1, delete 1->0 ({op:delete,labels:[7]}), pushed-undo 0->1 ({undo_id:u-1}), zero server writes. Also used for task-mw9954il (region mask verbs) and task-mw96xp9y (range/coverage HUD).
