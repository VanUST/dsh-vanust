---
name: "verify-tool-candidates-without-web-search"
description: "Building a verified tool/package shortlist when web_search errors and DuckDuckGo/Bing scraping is blocked: get licence, last-release date and the exact install/CLI command from GitHub API, releases.atom, raw README and npm/PyPI/MCP JSON."
metadata:
  evolvedFrom: "DSH task task-mwan6yq0-b408mh \"Research: existing tools/plugins that fit each DSH role\" (2026-11-10): ~20 candidates verified with these endpoints; report at /home/iustimov/dsh-kit/.dsh/research/role-tooling.md. Atlas/vale/@lhci invocation could not be verified because atlasgo.io and docs.vale.sh never answered, which is exactly the failure this skill prevents."
  evolvedAt: "2026-11-10T12:12:44.627Z"
---

# Verify tool candidates when web search is unavailable

Use when a research brief says "every candidate must have a fetched URL and a maintenance
signal", and the `web_search` tool errors (`TypeError: fetch failed` against the DeepSeek
search endpoint) or returns nothing usable. Do not invent a package name or a CLI flag: the
whole value of the report is that each row can be re-checked.

## 1. Do not burn calls on search engines

Measured 2026-11-10 from this sandbox:

- `https://lite.duckduckgo.com/lite/?q=...` → HTTP 202 with an `anomaly-modal` bot challenge.
- `https://html.duckduckgo.com/html/?q=...` → same challenge.
- `https://www.bing.com/search?q=...&format=rss` → HTTP 200, valid RSS, but the items are
  regional advertising/irrelevant results; the query terms are effectively ignored.
- `https://search.brave.com` → HTTP 000; `mojeek` → JS shell.
- `web_search` itself: retry once — it is intermittent (one call succeeded, two failed with
  the same endpoint error, which is a deployment config issue, not the query).

## 2. Verification endpoints that actually answer (no key)

One repo, one call, all the maintenance signal:

```bash
curl -s "https://api.github.com/repos/OWNER/REPO" | python3 -c "
import json,sys; d=json.load(sys.stdin)
print(d['full_name'], d['stargazers_count'], (d.get('license') or {}).get('spdx_id'), d['pushed_at'][:10], d.get('archived'))"
```

Last release without spending API quota — the atom feed is not rate-limited like the API:

```bash
curl -s "https://github.com/OWNER/REPO/releases.atom" | python3 -c "
import sys,re; t=sys.stdin.read()
e=re.search(r'<entry>.*?<updated>([^<]+)</updated>.*?<title>([^<]+)</title>',t,re.S)
print(e.group(2), e.group(1)[:10]) if e else print('none')"
```

- `releases.atom` gives the *latest published release* (watch for `nightly` tags, e.g. lychee —
  the versioned release is further down the feed).
- `/releases/latest` (API) 404s when a project only tags; `Not Found` there is not a dead project.
- API budget is 60 req/h unauthenticated; `raw.githubusercontent.com`, `github.com/*.atom`,
  `registry.npmjs.org`, `pypi.org/pypi/<pkg>/json` are effectively free. Prefer those.
- A repo that 301s (`Moved Permanently`) has been renamed — follow `-L` and use the new
  `full_name` in the report (vale: `errata-ai/vale` → `vale-cli/vale`).

Package facts (version + declared licence) without cloning anything:

```bash
curl -s "https://registry.npmjs.org/PKG/latest" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['version'],d.get('license'))"
curl -s "https://pypi.org/pypi/PKG/json"        | python3 -c "import json,sys;d=json.load(sys.stdin)['info'];print(d['version'],d.get('license'))"
```

MCP servers: `https://registry.modelcontextprotocol.io/v0/servers?search=<term>` returns
name, version, repository and transport straight from the official registry.

Discovery when there is no search engine: `https://api.github.com/search/repositories?q=<terms>&sort=stars`
(10 req/min unauth) and `https://registry.npmjs.org/-/v1/search?text=<term>` — both are real
search over the target corpus and beat a web engine for "does an MCP server for X exist".

## 3. Get the exact command from the repo, never from the marketing site

`https://raw.githubusercontent.com/OWNER/REPO/<main|master>/README.md` and grep for the
install/usage lines:

```bash
curl -s "https://raw.githubusercontent.com/Wilfred/difftastic/master/README.md" | grep -oE 'difft [^`]{0,40}' | head
```

Trap that cost a retry: many project doc sites are JS-rendered or unreachable from a sandbox
(`atlasgo.io`, `docs.vale.sh`, `docs.excalidraw.com` → 301 to a marketing host). A page that
returns 000/empty is **not** evidence. If the command cannot be confirmed from README/docs
in-repo, write "invocation unverified" in the report and keep it out of the ranked picks —
that is a better result than a guessed flag. Prefer a verified alternative integration when
one exists (semgrep: its README documents `semgrep mcp`, so cite the MCP path and skip the
CLI flag you cannot prove).

## 4. Report shape that survives review

Per row: `**name** — ADOPT|MAYBE|REJECT` then the fetched URL, then version/licence/stars/
`pushed` date, then the integration line (`(MCP)` full JSON row, or `(CLI)` exact command
string), then one sentence of verdict. Keep a table of rejects with a one-line reason each
(dead, archived, licence key, paid key, duplicate) so "why not" is as checkable as "why".
