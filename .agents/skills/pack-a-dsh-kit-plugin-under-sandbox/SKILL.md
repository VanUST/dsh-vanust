---
name: "pack-a-dsh-kit-plugin-under-sandbox"
description: "Editing a dsh-kit plugin: repack under the file sandbox without EROFS, then prove the change red-first from a git-HEAD copy."
metadata:
  evolvedFrom: "Session 2026-11-20, tasks task-mwox48ef-jxrknk (projection 0.1.3) and task-mwox49d1-p0sybd (taskboard 0.1.70): npm pack EROFS on ~/.npm/_cacache, pre-fix module in /tmp failing to resolve @deepseek-ai/dsh-output-retention, and case_run refusing a red measured via TASKBOARD_MODULE instead of CASE_NEGATIVE_CONTROL."
  evolvedAt: "2026-11-20T12:27:47.612Z"
---

# Repack a dsh-kit plugin and prove its pre-fix behaviour

Applies when you change a plugin under `plugins/<name>/` in a dsh-kit workspace and must (a) ship the
packed tarball and (b) show the change red-first.

## 1. Edit, then pack with the npm cache INSIDE the workspace

`node scripts/pack-plugin.mjs --dir plugins/<name>` fails under the file sandbox with
`npm error code EROFS` on `~/.npm/_cacache` (the cache lives outside the writable workspace). Point
npm's cache at the workspace:

```
npm_config_cache=$PWD/.dsh/npm-cache node scripts/pack-plugin.mjs --dir plugins/<name>
```

`pack-plugin` bumps the patch version, writes `plugins/<tarballPrefix>-<new>.tgz` and deletes the old
one. The version bump is mandatory: `check-portability` fails `tarball:version-bumped` otherwise.

## 2. Prove the tarball matches the tree

```
tar -xOzf plugins/<tarballPrefix>-<version>.tgz package/<file>.mjs | diff - plugins/<name>/<file>.mjs
node scripts/check-portability.mjs          # 19/19 after a clean repack
```

## 3. Red-first against the previous code without reverting the file

```
git show HEAD:plugins/<name>/<file>.mjs > .dsh/red-first/<file>.mjs
```

- The copy must live **inside the kit**: a module in `/tmp` cannot resolve peer imports such as
  `@deepseek-ai/dsh-output-retention`, so it dies with a resolution error instead of producing red
  assertions.
- Make the test pick the module by environment (`MODULE=${TASKBOARD_MODULE:-…}` or
  `CASE_NEGATIVE_CONTROL=expect-pre-fix`), and **do not import new exports by name** from that module
  — a missing export throws a link error before any assertion runs. Read optional values through the
  module object instead.
- Print a loud error naming the restore command when the pre-fix copy is absent; otherwise a missing
  fixture looks like a passing negative control.
- A copy under `.dsh/` is gitignored, so a fresh clone has no fixture: either gitignore-guard the test
  or put `git show HEAD:… > .dsh/red-first/…` in the case's `runCommand`.

## 4. Run the pair

```
node --test plugins/<name>/test/<file>.test.mjs                                  # green
CASE_NEGATIVE_CONTROL=expect-pre-fix node --test plugins/<name>/test/<file>.test.mjs   # red
```

Then record the measured pair with `case_run` `mode:"red" control:"expect-pre-fix"` followed by
`mode:"green"` — a case whose red never went through `CASE_NEGATIVE_CONTROL` stays `unverified` and
the taskboard refuses to close the task that cites it.
