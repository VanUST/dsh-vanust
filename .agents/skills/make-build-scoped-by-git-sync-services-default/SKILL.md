---
name: "make-build-scoped-by-git-sync-services-default"
description: "Use before running `make build` / `make up` on the autolabel stand: a git-sync `SERVICES ?=` default silently scopes the whole deploy to 7 services and exits 0, leaving db-ui and the model services on old images."
metadata:
  evolvedFrom: "task-mwkorur6-v84i53 (2026-11-17): `make build` on the stand built 7 of 16 services, exit 0; `make build SERVICES=` built 16; `make up SERVICES=` was needed to recreate db-ui."
  evolvedAt: "2026-11-17T13:10:31.193Z"
---

# `make build` / `make up` deploy only 7 services and exit 0

## Symptom
`make build` prints `BUILD LOOP: 7 service(s) ... filter parser detector segmenter tagger stitcher vllm`
then `BUILD SUMMARY services=7 ok=7 failed=0`, exit 0. `make up` likewise starts/rebuilds only those
seven. The services that carry the change (here db-ui, orchestrator, debug-ui) keep their old images,
and `make verify-deployed` can still be green for the ones it checks because the tree is mirrored but
the image is not rebuilt.

## Cause
The Makefile has TWO consumers of one variable:
- `SERVICES ?= filter parser detector segmenter tagger stitcher vllm` — a default that belongs to the
  git-sync workflow (`make git-sync SERVICES="detector parser"`), line ~115.
- the 2026-11-17 scoping change: `BUILD_SERVICES ?= $(SERVICES)` and
  `ifdef SERVICES -> UP_REMAINING_BUILD_SERVICES := $(SERVICES); UP_COMPOSE_SERVICES := $(SERVICES)`.

Because `?=` always defines `SERVICES`, `ifdef SERVICES` is always true, so an "unscoped" deploy is
scoped to those seven.

## Procedure
1. Read the scope before deploying:
   `make -p 2>/dev/null | grep -E '^SERVICES |^BUILD_SERVICES '` and `make -n build | tail -2`.
2. Run the canonical flow with the stray default neutralised (empty SERVICES makes `ifdef` false and
   `BUILD_SERVICES` empty, which makes `scripts/build_services.sh` fall back to every buildable
   service):
   `make build SERVICES=` then `make up SERVICES=`.
3. Check the loop line, not the exit code: `BUILD LOOP: 16 service(s)` is the unscoped run.
4. After `make up`, prove the running images are the rebuilt ones, per container (a tag can drift):
   `docker inspect -f '{{.Config.Image}} {{.Image}}' <c>` vs
   `docker image inspect -f '{{.Id}}' <Config.Image>`; they must match, and match the `BUILD service=… image=` line.
5. If you must edit the Makefile, the one-line fix is to test emptiness
   (`ifneq ($(strip $(SERVICES)),)`) or to move the git-sync default to its own variable.

## What it prevents
A "deploy succeeded, six changes live" report in which a service with a change was never rebuilt,
while every exit code was 0 and the mirror hash matched the tree.
