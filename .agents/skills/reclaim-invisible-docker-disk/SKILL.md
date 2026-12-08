---
name: "reclaim-invisible-docker-disk"
description: "Find and free disk space that du and file managers cannot see under /var/lib/docker, and pick the prune flags that actually free bytes."
whenToUse: "A Linux PC shows less free space than the sum of visible files, df and du disagree by tens of GB, or the user says Docker \"eats disk\" and pruning \"frees nothing\"."
metadata:
  evolvedFrom: "Session 2026-11-09, /home/iustimov: du reported 545G while df showed 767G used; /var/lib/docker measured 200G via container mount; docker system df offered 62G images + 26G cache + 14G volumes. Prune results: build cache 72.13GB, named volumes 13.97GB, dangling images 0B. df went 767G->685G used, 103G->185G free."
  evolvedAt: "2026-11-09T09:32:45.939Z"
---

# Reclaim docker disk that `du` cannot see

## 1. Confirm the gap is Docker

```bash
du -xhd1 / 2>/dev/null | sort -rh | head -20   # what the user can see
df -h /                                         # what the kernel sees
ls -ld /var/lib/docker                          # usually drwx--x--- nobody:nogroup
```

If `du` never reports `/var/lib/docker` and the totals differ by tens of GB, the gap is Docker. The directory is mode 710 owned by `nobody:nogroup`, and a normal user is not in a group with read access, so `du` silently skips it. This is why the file manager "does not see" the space.

Also expect a second gap that is NOT reclaimable: ext4 reserves 5% for root. `df` Size minus Used is bigger than Avail by roughly 5% of the filesystem (46 GB on a 916 GB disk). State that explicitly so the user stops hunting for it.

## 2. Measure the real size without root

The CLI talks to the daemon even when the directory is unreadable. Mount it read-only into a throwaway container:

```bash
docker run --rm -v /var/lib/docker:/v:ro --entrypoint du python:3.12-slim -sh /v
docker run --rm -v /var/lib/docker:/v:ro --entrypoint sh python:3.12-slim -c \
  'du -sh /v/overlay2 /v/volumes'
```

`/v/overlay2` = image layers + build cache. `/v/volumes` = volume payloads. The `du` errors about `merged/proc/...` are noise, ignore them.

Cross-check with the daemon's own accounting:

```bash
docker system df
docker system df -v      # per-image shared vs unique, per-volume links
```

These numbers overlap (build cache layers live in overlay2 and are counted as "shared" with images), so the sum can exceed the physical size. Trust the container measurement for "how many bytes exist".

## 3. Prune with the flags that actually free bytes

Order matters and the obvious commands are traps:

**`docker image prune -f` often reclaims 0 B.** Dangling (untagged) images are usually *duplicates* of tagged images: they share every layer, so deleting them removes metadata only. `docker system df` calling those images "reclaimable" means "no container uses them", not "no other image uses their layers". Freeing image bytes needs `docker image prune -a`, which deletes tagged images too - confirm with the human first, it means rebuilding.

**`docker volume prune -f` without `-a` only deletes anonymous volumes.** Named unused volumes survive and keep their bytes. Use `docker volume prune -a -f`; it prints the volume names, so capture them, and warn that any model/cache named volume loses its contents.

**Build cache is where the bytes usually are:**

```bash
docker buildx prune -f                          # all unused cache
docker buildx prune -f --filter until=336h      # only older than 14 days
docker buildx prune --help                      # --max-used-space, --min-free-space
```

**Two passes, images first, then cache.** A layer stays on disk while *either* an image or a build-cache record references it. So `docker image prune -a` can delete every image and still print `Total reclaimed space: 0B`: the bytes are pinned by cache records, not by the images. After the images are gone the daemon flips the cache from "shared" to "reclaimable" (`docker system df` then shows, e.g., `Build Cache 75.2GB / 73.88GB RECLAIMABLE`), and the next `docker buildx prune -f` releases it. The reverse order has the same trap: a cache prune that runs while images still exist frees only the cache nothing else pins. Always run both, then verify `RECLAIMABLE` is `0B` for Build Cache and re-measure with the container mount from step 2.

Do not read `Total reclaimed space: 0B` as "nothing to gain" - re-check `docker system df` after each pass; the reclaimable column moves between images and cache as references drop.

## 4. Prove the result

```bash
df -h /
docker system df
docker ps --format '{{.Names}} {{.Status}}'     # running containers survived
docker images --format '{{.Repository}}:{{.Tag}}' | grep -v '<none>' | wc -l
```

Re-run the container measurement from step 2 and report before/after. A 200 GB docker directory dropping to 118 GB must show up as ~82 GB more in `df`; if it does not, a prune did nothing and the reported "Total reclaimed space" is the only honest number.

## 5. Prevent the next leak

- Cap build cache growth in `/etc/docker/daemon.json` (this key passes `dockerd --validate --config-file=...`):
  ```json
  { "builder": { "gc": { "enabled": true, "defaultKeepStorage": "20GB" } } }
  ```
  then `sudo systemctl restart docker` (restarts containers - schedule it).
- Weekly systemd timer running `docker buildx prune -f --filter until=336h` and `docker image prune -f`.
- One shared HF/model cache instead of per-project named volumes: point `HF_HOME` at a bind mount on the big data disk. Two 10 GB `hf_data` volumes is the usual symptom of duplicating it per compose project.
- Report the residue as its own finding: a volume still referenced by a stopped container is not prunable. `docker rm` that stale container, then prune again.
