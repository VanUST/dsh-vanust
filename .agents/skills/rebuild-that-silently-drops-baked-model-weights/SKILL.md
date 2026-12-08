---
name: "rebuild-that-silently-drops-baked-model-weights"
description: "Rebuilding a service whose model weights are baked in: the fetch only warns, so the image ships healthy with no model and the feature goes silently off."
whenToUse: "Any rebuild of a service image that bakes model weights or large model assets, especially on a stand without a registry or with restricted network."
metadata:
  evolvedFrom: "Session: autolabel stand watermark/OCR detector rebuild — prefetch warned, image carried a 20 KB .paddlex instead of the model, text branch would have been off; fixed by an overlay copying the model tree from the previous image, on a daemon with bridge=none needing --network=host."
  evolvedAt: "2026-11-17T11:15:36.597Z"
---

# A rebuild that silently drops model weights

Use when a service image carries large model assets (OCR, detector, tracker weights) baked at build time, and you rebuild it on a stand with no registry.

## The trap

The Dockerfile fetches the model with a **prefetch step that only warns on failure**. On a host whose network cannot reach the model source, the build *succeeds*, the container *starts*, `/healthz` is *green* — and the model directory is a few kilobytes of placeholder instead of gigabytes of weights. The feature that needs it is off, and nothing says so.

Symptom that gives it away: a rebuilt image is **much smaller** than the previous one, or the model directory inside the container is near-empty.

```bash
# after every rebuild of a model-bearing service
docker exec <container> du -sh /path/to/model      # compare with the previous container
docker logs <container> 2>&1 | grep -i "initialized"   # the model must announce itself
```
A working OCR/detector says something like `PaddleOCR TextDetection initialized (oneDNN=True)`.

## Procedure

1. **Capture the model before rebuilding**: `docker cp <old-container>:/path/to/model /tmp/model-backup` (or note the host cache path it mounts).
2. Rebuild, then **verify the size and the startup line** before trusting the service.
3. If the model is missing, **copy it back from the previous container or the backup into the new image** — either bake it into an overlay Dockerfile stage (`COPY model /path/to/model`) or mount it read-only from the host, whichever the deployment already does elsewhere.
4. **Prove the feature, not the container**: run one task that needs the model and quote its completion, not just `healthy`.

## Related host constraints

- A Docker daemon running with `bridge=none` needs `--network=host` for any build step that must reach the network; without it the fetch fails and — see above — fails quietly.
- A build that pulls a base image can abort the whole build batch on the first unreachable base; build the affected service alone.

## The failure this prevents

A detector that ships without its weights, reports healthy, and turns a working pipeline stage into a silent no-op — discovered days later as "the pipeline stopped producing text" rather than as a rebuild defect.
