---
name: "service-mounts-the-wrong-docker-socket"
description: "A container's docker controls see 0 containers: the compose mount resolved the default socket while the stack runs on a dedicated daemon, so the project label looks missing."
whenToUse: "Any container that lists or controls other containers, on a host with a dedicated or second docker daemon."
metadata:
  evolvedFrom: "Session: autolabel stand — debug-ui rendered «Container controls unavailable — the compose project could not be determined»; /var/run/docker.sock had 0 containers, /SSD/pkrv/autolabel/run/docker.sock had 13. Fixed by DOCKER_SOCKET_PATH + carrier regeneration; then project=autolabel rows=20 inside the container."
  evolvedAt: "2026-11-17T12:09:36.960Z"
---

# A container mounting the wrong docker socket sees zero containers

Use when a service that should control or list other containers reports "cannot determine the compose project", "no containers", or an empty project — and the stack itself is visibly up.

## The trap

A compose file usually mounts the socket by a default that assumes the root daemon:

```yaml
- ${DOCKER_SOCKET_PATH:-/var/run/docker.sock}:/var/run/docker.sock:rw
```

On a host that runs a **dedicated docker daemon** for the stack (common on a shared or research machine — `--host unix:///path/to/docker.sock`), `/var/run/docker.sock` belongs to a *different* daemon that knows none of your containers. The mount succeeds, the socket is live, and the service answers about the wrong estate:

```
/var/run/docker.sock                      → 0 containers
/SSD/.../run/docker.sock  (the stack's)   → 13 containers
inside the container: "the compose project of `X` could not be determined
                       from its com.docker.compose.project label"
```

The failure looks like a missing label or a broken feature, not like a mounting mistake.

## Procedure

1. **Count containers on both daemons before reading any error message**:
   ```bash
   docker -H unix:///var/run/docker.sock ps --format '{{.Names}}' | wc -l
   DOCKER_HOST=unix:///path/to/dedicated.sock docker ps --format '{{.Names}}' | wc -l
   ```
   If the first is 0 and the second is not, it is the mount.
2. **Confirm what the container actually sees**, from inside it, rather than inferring:
   ```bash
   docker exec <cid> python3 -c "import docker,os; c=docker.from_env(); \
     print([x.labels.get('com.docker.compose.project') for x in c.containers.list()])"
   ```
3. **Fix by configuration, not by editing the image**: set `DOCKER_SOCKET_PATH` in the host `.env`, regenerate the carrier, recreate that one service. Keep the compose default so a host with a plain daemon still works untouched.
4. **Rehearse on a spare port first** when the live instance must not blink: run a second container with the correct socket and a different published port, prove it lists the project, then flip.
5. **Prove the mechanism, not the page**: after the flip, `project=<name> rows=<n>` from inside the container is the evidence. The page rendering the controls is a separate fact — do not conflate them.

## Adjacent trap worth knowing

`make up-rest SERVICES="a b"` narrows the services you *name*, not the dependency closure: compose will recreate the services those depend on. If a task needs a true no-touch guarantee for others, use `--no-deps` and say so.
