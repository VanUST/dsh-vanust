---
name: "prove-retrying-edge-proxy"
description: "Prototype and measure a host-network retrying reverse proxy, separating downstream loss (fixable) from ingress loss (not fixable)."
whenToUse: "When intermittent host->container HTTP failures are blamed on the port mapping and a retrying proxy is proposed; also when an opt-in Compose proxy must not change the base stack."
metadata:
  evolvedFrom: "task-mw4tsozb-brzwxy / autolabel_pipeline deploy/edge prototype, 2026-11-06"
  evolvedAt: "2026-11-06T10:37:06.841Z"
---

# Prove a retrying edge proxy before trusting it

Use when a host->container port is intermittent and someone proposes a retrying
reverse proxy. The proxy can only retry loss that happens **downstream** of it.
Build the measurement so ingress and downstream loss are separate modes.

## 1. Pin the topology and the flaky leg

- Find the app's internal container port and its host-published port.
- Put the proxy on the host with `network_mode: host`, listening on the page's
  existing host port. Browser -> proxy is then host loopback, not the bridge.
- Move the app's published port to a loopback-only upstream (e.g. 14085) so the
  proxy still crosses the same host->published-container path the browser did.
- Keep the application's internal port unchanged.

## 2. Override the published port without editing the base compose file

Compose merge appends `ports`; it does not replace them. Use the `!override`
tag in an opt-in override file (Compose 2.24+):

```yaml
services:
  db-ui:
    ports: !override
      - "127.0.0.1:14085:14001"
  edge-proxy:
    profiles: ["edge"]
    network_mode: host
    build:
      context: ./deploy/edge
      dockerfile: Dockerfile
```

Prove the merge before starting anything:

```console
docker compose -f docker-compose.yaml -f deploy/docker-compose.edge.yml \
  --profile edge config --format json > /tmp/c.json
python3 - <<'PY'
import json
s = json.load(open("/tmp/c.json"))["services"]
print(s["db-ui"]["ports"], s["edge-proxy"]["network_mode"])
PY
```

Expected: db-ui has **only** 127.0.0.1:14085 (not 14080), proxy is host.
Without the profile, `config --services` must NOT list the proxy.

## 3. The image permission trap

The workspace writes files mode 0600. `COPY` preserves that mode, so a
`USER 65534:65534` container fails at startup with:

    python3: can't open file '/edge/proxy.py': [Errno 13] Permission denied

Fix in the Dockerfile before `USER`:

```dockerfile
COPY proxy.py /edge/proxy.py
RUN chmod 644 /edge/proxy.py
USER 65534:65534
```

Base the image on an already-cached base (`python:3.11-slim`) and set
`build.pull: false`; do not pull a new dependency for a stdlib proxy.

Smoke it for real:

```console
docker run -d --rm --name proxy-smoke --network host --read-only \
  autolabel/edge-proxy:prototype --listen-host 127.0.0.1 --listen-port 14080 \
  --upstream-host 127.0.0.1 --upstream-port 15001
curl -sS -D - http://127.0.0.1:14080/
```

A pass shows the app headers plus `X-Edge-Attempts: 1`. Verify two GETs on one
keep-alive connection too; it catches missing Content-Length/chunk framing.

## 4. Retry policy that is safe to defend

- Retry `GET`/`HEAD` with no body, and exactly `POST /login` (owner-declared
  safe, body buffered <=64 KiB and replayed).
- Everything else: one attempt, streamed. Do not infer idempotency from an
  `Idempotency-Key` header the edge cannot verify.
- Retry only connection reset/empty reply/timeout and upstream 502/503/504;
  do not retry 500.
- Stop retrying once response headers reach the client; a mid-stream failure
  closes the connection because a replay would corrupt video.
- Stream in 64 KiB blocks; pass `Range` through; re-chunk chunked responses.
- Cap total attempts 2-3 and add 50-150 ms jitter.

## 5. Measure with three modes, not one

Run a real HTTP backend plus a TCP forwarder that accepts and immediately
closes a fraction of connections (the "empty reply" symptom). Then:

| Mode | Path | Meaning |
|---|---|---|
| direct | client -> lossy hop -> backend | baseline |
| proxied | client -> proxy -> lossy hop -> backend | loss is downstream: proxy can help |
| ingress | client -> lossy hop -> proxy -> backend | loss is upstream: proxy cannot help |

Count success over >=100 requests per mode, read `X-Edge-Attempts` from every
response, and query a local `/__edge/stats` endpoint for `received`, `retries`,
`requests_retried`, `upstream_failures`.

The proof that the proxy cannot fix ingress is numbers, not prose: in ingress
mode the proxy's `received` counter equals the client successes (e.g. 72 of
100) and `retries=0`.

Do the loss math up front: 3 total attempts at 30% loss cap success at
`1 - 0.3^3 = 97.3%`. If the acceptance needs 99%, say so before building;
4 attempts give 99.19%, but that exceeds a 2-3 bound.

## 6. Prove the two failure modes that matter

- **No duplicate writes:** send N POSTs with a unique request header to a
  backend that increments a counter and closes without a reply. Assert the
  backend's max count per id is 1 and every response says `X-Edge-Attempts: 1`.
- **Large body is not buffered:** GET 64 MiB through the proxy and read the
  proxy process's `/proc/<pid>/status` VmRSS before/after. A streaming proxy
  grows by ~100 KiB, not 64 MiB. Also check `206` + `Content-Range` for Range
  and empty body + correct `Content-Length` for HEAD.

## 7. Report the limits

State that failures before the proxy are unretryable, page-level success
compounds per-request residual (0.973^10 = 76%), mid-stream failures cannot be
retried, the proxy adds ~1.4x upstream attempts at 30% loss, and live checks are
still needed for cookies/CSRF, login, real Range playback, and the actual
location of the loss.
