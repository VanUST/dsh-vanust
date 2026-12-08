---
name: "rebuild-images-on-a-stand-without-registry"
description: "Rebuild a compose stack's images on a stand whose Docker Hub/ghcr is unreachable: make up's batch build dies at the first missing base and cancels the rest, so rebuild per service with the classic builder and never leave a lying :latest."
whenToUse: "An ops brief says \"rebuild the whole pipeline on the stand from its own tree\" (autolabel stand: ssh cnn, /SSD/pkrv/autolabel, DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock) and the host may not reach registry-1.docker.io."
metadata:
  evolvedFrom: "task-mwj8y17j-gremae (CONFIG rebuild, 2026-11-16): make up exit 0 with compose build dead on nvidia/cuda metadata; orchestrator+debug-ui rebuilt via classic builder, parser rebuilt offline with DOCKER_BUILDKIT=0 (artifact kept as :built-20261116-1241, :latest restored to the running image), detector impossible (ghcr pixi base absent, EOF); verify-deployed green while parser/detector/segmenter/inpainter stayed stale."
  evolvedAt: "2026-11-16T12:44:04.341Z"
---

## Why `make up` is not the whole answer

`make up` (up-rest) runs ONE `docker compose build <all UP_BUILD_SERVICES>`. BuildKit resolves every base image's metadata first; when one base is unreachable, the whole call dies and **cancels the other services' builds**:

```
#28 ERROR: failed to do request: Head "https://registry-1.docker.io/v2/nvidia/cuda/manifests/12.4.1-runtime-ubuntu22.04": EOF
...
  WARNING: an image failed to build (registry outage?).
  USING EXISTING IMAGES for services that did not rebuild — they may be STALE.
```

`make up` still exits **0** (best-effort by design). So always grep the log, never trust the exit code alone.

## Procedure

1. Baseline per container before touching anything:
```bash
for c in $(docker ps --format '{{.Names}}'); do echo "$c $(docker inspect -f '{{.Config.Image}}' $c) $(docker inspect -f '{{.Image}}' $c) $(docker inspect -f '{{.State.StartedAt}}' $c)"; done > /tmp/before_images.txt
```
`StartedAt` is what proves a container was actually recreated; the image id alone does not.
2. Lay the rollback floor first (separate skill: relay-stale-rollback-floor-without-overwrite).
3. Run `make up` with the full log captured, then read it:
```bash
setsid nohup bash -c "cd /SSD/pkrv/autolabel; make up > /tmp/make_up.log 2>&1; echo \$? > /tmp/make_up.log.exit" </dev/null >/dev/null 2>&1 &
grep -nE "WARNING|USING EXISTING|ERROR|naming to|classic-build" /tmp/make_up.log
```
4. Check base availability before blaming the build. `docker image inspect` every `FROM` in the tree, then prove unreachability with a **2-line Dockerfile in /tmp** — never retry a full build to "see the error": `printf 'FROM ghcr.io/prefix-dev/pixi:latest\n' > /tmp/p/Dockerfile && DOCKER_BUILDKIT=0 docker build /tmp/p` returns `Head "https://ghcr.io/v2/...": EOF` in one second, while the real build first ships a 2.6 GB context.
5. Offline rebuild path: `DOCKER_BUILDKIT=0` (the classic builder) resolves `FROM` from the local store and never asks the registry for metadata. Use it **one service at a time** so a failure cannot cancel the others:
```bash
for svc in parser tagger inpainter; do DOCKER_BUILDKIT=0 docker compose --env-file data/config/compose.env build $svc > /tmp/b_$svc.log 2>&1; echo "$svc=$?"; done
```
`scripts/classic_build.sh` does the same but only has recipes for orchestrator, debug-ui, db-ui — for anything else compose + `DOCKER_BUILDKIT=0` is the way. Services whose Dockerfile `RUN apt-get`/`pip install` still need working package mirrors (Debian/PyPI often ARE reachable when Docker Hub is not) and a base image in the store; a missing `nvidia/cuda` base makes the GPU services impossible offline, full stop.
6. **Do not leave a lying `:latest`.** A probe build of a service you do not deploy moves `repo:latest` to a new image while the container keeps the old one. Keep the artifact under its own tag and re-point `:latest` at what actually runs:
```bash
RUN=$(docker inspect -f '{{.Image}}' autolabel-parser)
docker tag "$(docker image inspect -f '{{.Id}}' autolabel/parser)" autolabel/parser:built-$(date -u +%Y%m%d-%H%M)
docker tag "$RUN" autolabel/parser:latest
```
7. Prove the image really carries the tree, per service: hash the shipped files both sides and compare as a sorted set (not line order):
```bash
docker exec autolabel-orchestrator sh -c 'cd /app/orchestrator && find . -name "*.py" -not -path "*/__pycache__/*" | while read f; do sha256sum "$f"; done' | awk '{print $2" "$1}' | sort > /tmp/i.txt
(cd orchestrator && find . -name "*.py" -not -path "*/__pycache__/*" | while read f; do sha256sum "$f"; done) | awk '{print $2" "$1}' | sort > /tmp/t.txt
diff /tmp/i.txt /tmp/t.txt     # only tree-side extras (tests/, contracts/) are acceptable
```
8. `make verify-deployed` is necessary but blind: it covers only the services in its own list (here db-ui, debug-ui, orchestrator, filter, tagger, stitcher, local-ingest, vllm) — parser, detector, segmenter, inpainter are never checked, so it can be green while those run 10-day-old code. Recompute the image-vs-newest-source table yourself for the rest and name the gap.

## Traps that cost time

- `docker exec -i …` inside a script whose text is arriving on stdin (`ssh cnn 'bash -s' <<'EOF'`) **swallows the rest of the script**: the output stops mid-way and the ssh exit code is still 0. Add `< /dev/null` or drop `-i`.
- This daemon's docker has no `docker exec -T` (older CLI): use `-i` or nothing.
- `up-prepare` re-runs `deploy/seed_models.sh` whenever the HF volume lacks `.seeded`, and a 17 GB model makes that look alarming — check the volume size before calling it a download.

## Failure it prevents

Reporting "`make up` exit 0, stack healthy, rebuild complete" when only three services were rebuilt; and leaving `repo:latest` pointing at an image no container runs.
