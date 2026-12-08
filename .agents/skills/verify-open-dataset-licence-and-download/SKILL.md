---
name: "verify-open-dataset-licence-and-download"
description: "Check an open dataset's licence, real file sizes and scriptable download path (range request, API metadata, resume+retry) before spending bandwidth."
metadata:
  evolvedFrom: "task-mw93l1d2-ojadq3, task-mw93sc34-7rn2vy, task-mw93sc4t-nty2rf, task-mw93sc6h-dycx3y, task-mw93sc84-6wgqzg, task-mw93sc9r-pteawm (2026-11-09)"
  evolvedAt: "2026-11-09T10:22:58.784Z"
---

# Verify an open dataset's licence and real download path before spending bandwidth

## When to use
Before any bulk download of a research dataset, or when a task says "download dataset X" and you
must report licence, size, formats and a download plan. Prevents: trusting an HTTP 200, downloading
200 GB you cannot use, and repeating a licence claim you never read.

## Steps

1. **Find the official page, not a mirror.** Probe candidates with curl and keep only 200s:
   `for u in ...; do echo "$(curl -sS -o /dev/null -w '%{http_code}' --max-time 25 -L "$u") $u"; done`
   Guessed GitHub org/repo URLs are usually 404 (here: AI4REALNET/VPAIR, QUT-AIML/ALTO both 404).
   Take the repo/project page from the paper or the task's own reference list instead.

2. **Read the licence from the page text, not from memory.** Strip tags and grep:
   `python3 -c "import re;h=open(p).read();t=re.sub(r'<[^>]+>',' ',h);print([t[m.start()-250:m.start()+250] for m in re.finditer(r'licen[cs]|CC BY|Creative Commons',t,re.I)])"`
   No match on any official page = licence UNCHECKED. Say so; do not guess. Treat unknown as
   non-commercial for planning.

3. **Cross-check metadata APIs — they disagree with READMEs.** A real conflict found this way:
   Zenodo record API says `cc-by-4.0` while the repo README says "academic use only, commercial use
   is prohibited". DataCite exposes Mendeley/Zenodo rights:
   `curl -sS https://api.datacite.org/dois/<doi> | jq '.data.attributes.rightsList'`.
   Rule: the stricter statement wins; record both and the effective licence.

4. **Get exact file sizes from an API/HEAD before downloading.** Zenodo gives bytes+links:
   `curl -sS https://zenodo.org/api/records/<id> | jq '.files[] | {key,size,links}'\`.
   `curl -sSI <url> | grep -i content-length`. A project page's "(5.5 GB)" is a rounded hint.

5. **Prove the transfer path with a range request, not a HEAD.**
   `curl -sS -k -L --http1.1 -r 0-65535 -o /dev/null -w '%{http_code} %{size_download}' <url>`
   206 = scriptable. 200 text/html = JS app (Box shared folders do this even with `?download=1`:
   you need azcopy + a SAS, or a human). `github.com` raw README fetch is a cheap way to learn the
   real hosting (Drive/Dropbox/Zenodo/direct) without downloading data.

6. **Resumable download with retries and per-file evidence.**
   `curl -sS -k -L --http1.1 -C - --retry 5 --retry-all-errors --connect-timeout 60 -o "$f" "$url"`,
   log `file= http= curl_rc= bytes= secs=` per file, then `7z t`/`unzip -t`/sha256.
   rc=56 mid-transfer is common on academic hosts (eth3d.net, cvg-data.inf.ethz.ch, Cornell): the
   archive is truncated and `zipfile` raises BadZipFile — retry in a loop, and never mark complete
   on HTTP 200 alone.

## Traps
- `pkill -f script.sh` matches your own outer `bash -c` whose command line contains that path and
  kills your shell mid-run. Kill by exact PID instead (`pgrep -af pattern` first).
- Large hosts are flaky on TLS: `--http1.1 -k --retry-all-errors` turns a hard failure into a retry.
- LaMAR-style project hosts expose a plain Apache index (`https://cvg-data.inf.ethz.ch/lamar/`) with
  LICENSE and per-scene zips — always try the directory root as well as the repo.

## Evidence
task-mw93l1d2-ojadq3 (WP1 dataset selection) + task-mw93sc34/4t/6h/84/9r download tasks, 2026-11-09.
