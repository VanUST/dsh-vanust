---
name: "cite-a-blocked-paper-via-its-reference-implementation"
description: "A design claim needs a classic paper you cannot fetch (ACM 403, university hosts down): verify the claim from the open reference implementation that cites it, and record the primary as unverified rather than dropping it."
whenToUse: "Use when a research/design doc must carry a citation and web_search errors or the publisher page 403s/unreachable, but a modern open-source implementation of the same method exists."
metadata:
  evolvedFrom: "task-mwf0kiud-malq02 (RENDER-API-RESEARCH): docs/design/render_api.md §2 cites Surface Splatting/EWA while verifying the f/z Jacobian, the one-pixel low-pass floor and the 3-sigma extent from diff-gaussian-rasterization forward.cu."
  evolvedAt: "2026-11-13T13:35:46.642Z"
---

# Cite a blocked paper via its reference implementation

Use when a design claim needs a classic paper and the publisher blocks you. The rule: **the claim
must be verified from a source you actually read**, and the unreadable citation is kept and marked,
never silently dropped.

## Steps

1. **Record what failed, with the status.** Try the canonical URL once or twice, then move on:
   - `https://dl.acm.org/doi/<doi>` → `HTTP 403` + "Just a moment..." (Cloudflare). Retrying does not help.
   - `https://graphics.stanford.edu/...` → `fetch failed` (TypeError). Try one alias path only.
   - `https://api.semanticscholar.org/graph/v1/paper/DOI:<doi>?fields=...` → `403 Forbidden` without a key.
   - `web_search` can fail outright with `DeepSeek web request failed: TypeError: fetch failed`
     (search endpoint misconfigured) — that is the tool, not the network.
2. **Find the modern open implementation that cites the paper.** It is usually more useful than the
   paper for an engineering decision, because it states the exact constants.
   ```
   web_fetch https://raw.githubusercontent.com/<org>/<repo>/main/<path>/<kernel>.cu
   ```
   `raw.githubusercontent.com` and `arxiv.org/abs/<id>` were reachable in this environment when the
   above hosts were not. `papers_download` also fails on PDFs over 30 MB (`3DGS` is 35 MB) — use the
   arXiv abs page or the code instead.
3. **Extract the literal evidence**, quoting the line: the equation implemented, the constant, the
   comment. Example: `computeCov2D` in diff-gaussian-rasterization contains
   `// Apply low-pass filter: every Gaussian should be at least one pixel wide/high.`
   and `cov[0][0] += 0.3f;` — that is the verified fact; the SIGGRAPH paper is only the attribution.
4. **In the citation table, split the two columns**: `source` and `verified how`, and write
   `Not read directly (HTTP 403, retried)` for the primary. Say explicitly which decisions rest on it
   (`no decision rests on it` when the proxy carried the claim).
5. **Say what the literature does *not* establish** in its own paragraph. A rendering paper proves
   appearance; it says nothing about allowing the same dilation for supervision labels. Do not let a
   proxy source smuggle in a decision it never made.
6. Prefer two independent verified proxies (paper abstract + implementation source) over one deep
   unverifiable claim. arXiv abstracts are enough for direction claims ("fixed dilation causes
   artifacts when the sampling rate changes"); the code is needed for constants.

## Failure this prevents

Writing a design doc that cites a paper nobody could open (unfalsifiable), or dropping the citation
and presenting the derived formula as the author's own result. Both are dishonest in opposite
directions; the proxy + explicit `unverified` flag is the only checkable middle.
