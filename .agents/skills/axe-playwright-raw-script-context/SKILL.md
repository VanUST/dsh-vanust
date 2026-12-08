---
name: "axe-playwright-raw-script-context"
description: "Drive @axe-core/playwright 4.14 from a raw Node script: create browser.newContext() first, or analyze() throws 'Please use browser.newContext()'."
whenToUse: "When writing a standalone Node/Playwright probe (not a Playwright Test file) that runs an axe-core scan on a page you opened yourself."
metadata:
  evolvedFrom: "task-mw95rb6f-nrx2dg: probe-a11y.mjs first run failed with 'Please use browser.newContext()' at @axe-core/playwright/dist/index.mjs:219; switching to context.newPage() produced the clean/broken scan results."
  evolvedAt: "2026-11-09T11:14:54.706Z"
---

# Axe from a raw Playwright script

@axe-core/playwright 4.14 requires the page to belong to an explicit BrowserContext.
The error is:

```
Error: Please use browser.newContext()
```

thrown from `AxeBuilder.analyze()`.

## Wrong

```js
const browser = await chromium.launch()
const page = await browser.newPage()          // breaks axe
const results = await new AxeBuilder({ page }).analyze()
// Error: Please use browser.newContext()
```

## Right

```js
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
```

This only bites raw scripts. Inside a Playwright Test file the `page` fixture already
comes from a context, so the skill's `new AxeBuilder({ page })` snippet is correct there.

## Why it matters

A one-line switch from `browser.newPage()` to `browser.newContext()` is the whole fix;
without it the scan fails before any rule runs, so a "0 violations" result is impossible
to obtain. Keep the same viewport/DPR on the context as on the test fixture so the scan
sees the same layout.
