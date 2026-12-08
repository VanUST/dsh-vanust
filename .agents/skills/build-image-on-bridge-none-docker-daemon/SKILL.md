---
name: "build-image-on-bridge-none-docker-daemon"
description: "Build a service image on a dedicated Docker daemon that runs with bridge=none, where plain docker build fails with 'network bridge not found'; use --network=host and verify the image/container hashes."
whenToUse: "A dedicated Docker daemon has bridge=none and a build RUN step errors with 'network bridge not found'."
metadata:
  evolvedFrom: "autolabel dedicated daemon /SSD/pkrv/autolabel/run/docker.sock, 2026-11-09"
  evolvedAt: "2026-11-09T13:05:58.491Z"
---

# Build an image when the Docker daemon has no bridge network

Use this when a dedicated dockerd is configured with `bridge=none` (or otherwise has no default bridge) and `docker build` fails inside a RUN step with `network bridge not found`.

1. Confirm the daemon/network shape read-only:
   - `DOCKER_HOST=unix:///path/to/dedicated.sock docker network ls`
   - The list has `host`, `none`, and project bridge networks but no default `bridge`.
2. Do NOT create/reconfigure the daemon network. Build with host networking:
   - `DOCKER_HOST=unix:///path/to/dedicated.sock docker build --network=host -f <Dockerfile> -t <image:tag> .`
3. If the Dockerfile has an assertion step that the base fork changed, keep it; host networking does not bypass it.
4. Tag the previous image for rollback before replacing:
   - `docker tag <image:tag> <image:predeploy-YYYYMMDD-HHMM>`
5. Verify the build result, not only the exit code:
   - `docker run --rm --network=host <image> sha256sum /path/to/changed/files`
   - Compare with local `sha256sum`; for a served static file, also hash the HTTP response.
6. Restart only the service whose image changed; do not restart the dedicated daemon.

Failure this prevents: retrying `docker build` without `--network=host` on a bridge-less daemon wastes cycles and looks like a Dockerfile failure.
