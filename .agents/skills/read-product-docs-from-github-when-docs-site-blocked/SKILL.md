---
name: "read-product-docs-from-github-when-docs-site-blocked"
description: "When a product's docs site times out or 403s but you must quote its documentation, read the docs prose from the source repo (GitHub API to find the file, then the raw blob) or from a standards body's own GitHub Pages mirror."
metadata:
  evolvedFrom: "task-mwc4h93k-2v3s0c (CVAT/Label Studio/FiftyOne docs after docs sites failed) and task-mwdeoiec-bnolk4 (VS Code docs + WCAG 2.2 via w3c.github.io mirror after w3.org was unreachable from both web_fetch and Chromium)."
  evolvedAt: "2026-11-12T10:34:49.971Z"
---

# Read product docs from the source repo when the docs site is blocked

Use this when a research task needs *quoted documentation prose* (not just metadata) and the normal
channels fail: docs subdomains time out, `en.wikipedia.org` refuses, `/tags/foo` pages return only
navigation chrome.

## Why it works

Most annotation/dev products build their docs site from markdown or reST that lives in the product
repo and is served raw. `raw.githubusercontent.com` and `api.github.com` were reachable while
`docs.encord.com`, `labelstud.io`, `docs.supervisely.com` and `en.wikipedia.org` were not. The rendered
site's HTML also gets truncated by navigation chrome; the source file does not.

## Steps

1. **Stop retrying the docs site after two failures.** Note the failure per domain - it is evidence
   for the report's "could not verify" section, not a dead end to hide.
2. **List the docs directory through the API** (a directory listing costs one request and tells you
   the exact filenames, so you never guess a slug):
   `https://api.github.com/repos/<owner>/<repo>/contents/<docs-path>?ref=<branch>`
   The JSON carries `download_url` per file - use it verbatim.
3. **Fetch the raw file** from `download_url` (raw.githubusercontent.com). This returns the whole
   document with no chrome.

## Verified path conventions

| Product | Docs live at | File that answered the question |
|---|---|---|
| CVAT | `site/content/en/docs/**.md` (Hugo) | `annotation/manual-annotation/modes/track-mode-basics.md` |
| Label Studio | `docs/source/tags/*.md` | `tags/videorectangle.md` |
| FiftyOne | `docs/source/**/*.rst` (Sphinx) | `user_guide/using_datasets.rst` |
| VS Code | `docs/**/*.md` | `docs/configure/accessibility/accessibility.md` |

Do not guess a URL like `docs/<product>/tracks.md`: CVAT's `/docs/annotation/manual-annotation/tracks/`
returned **404**; the real page was `modes/track-mode-basics.md`. Always list first.

## Standards bodies: use their own GitHub Pages mirror

`w3.org` can be unreachable (DNS/TLS/timeout) while the W3C's GitHub Pages mirror is fine:

- WCAG 2.2 normative text: `https://w3c.github.io/wcag/guidelines/22/`
- One criterion's explanation: `https://w3c.github.io/wcag/understanding/<slug>` -
  e.g. `reflow`, `non-text-contrast`, `target-size-minimum`, `contrast-minimum`
- Techniques: `https://w3c.github.io/wcag/techniques/<type>/<id>` (e.g. `css/C37`)

Two traps: (a) the **whole spec page is huge and gets truncated** before §1.4 - fetch the per-criterion
`understanding/<slug>` pages instead, they carry the normative wording under "Success Criterion (SC)";
(b) the mirror labels itself an editor's draft - quote the threshold values, then state in the report
that they should be re-checked against `w3.org/TR/WCAG22/` before external citation.
Dropping the `.html` suffix works on both hosts (`.../understanding/reflow` and `.../reflow.html`).

## Traps

- **GitHub API returns 60 requests/hour unauthenticated.** Prefer one listing plus one raw fetch per
  product over trial-and-error slug guessing.
- **A raw fetch that returns `404: Not Found`** means the branch or path is wrong (VoTT is `master`,
  not `main`; check the listing's `download_url` rather than editing the path by hand).
- **Truncated HTML is not a failed fetch.** `docs.blender.org` and `docs.voxel51.com` return HTTP 200
  with the content hidden behind navigation; the raw source is the only readable copy.
- **web.dev needs a locale parameter** when the default locale redirects; `?hl=es` returned the article
  (translated, still quotable with the URL).
- **JS-rendered docs cannot be rescued this way.** `m3.material.io` returned HTTP 200 with only its
  title, and headless Chromium on the same host did not help for a network-blocked host. Mark those
  sources unverified rather than paraphrasing memory.
- **Record which channel produced each quote.** A report that says "docs.example.com/x" when the text
  came from `raw.githubusercontent.com/...` is misattributing its evidence.

## Failure it prevents

Research sessions burning their time budget on timeouts and, worse, carrying uncited or
vaguely-remembered product behaviour into a design document. In two sessions this technique turned
five dead docs sites into quotable primary sources (CVAT, Label Studio, FiftyOne, VS Code, WCAG).
