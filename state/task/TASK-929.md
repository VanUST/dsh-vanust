---
id: TASK-929
kind: task
title: "Make plain `dsh web` install the pinned harness and boot"
status: done
revision: 3
createdAt: 2026-12-07T09:31:48.740Z
updatedAt: 2026-12-07T09:41:11.079Z
acceptance:
  - text: "the launcher's converge path runs the full apply when the check plan names install-harness, and keeps --no-harness otherwise"
    done: false
  - text: "a clean-drift boot with a harness pin mismatch still converges the pin before exec"
    done: false
  - text: "proved end to end: the installed launcher on an isolated home/prefix installs rc.5 and serves the Web UI"
    done: false
  - text: "the installed launcher in ~/.npm/dsh/bin/dsh is updated to the fixed copy"
    done: false
boardId: task-mxd2mr01-ztpjae
chore: true
choreReason: "Operational defect in the installed launcher: the documented harness-pin convergence exists only in the Windows wrapper, so the owner's `dsh web` cannot complete this kit update."
inline: true
nonScope: ["~/.npm/dsh/profiles/ (the live profile is converged only by a stopped server)", "~/.npm/dsh/sessions/"]
resultEvidence: ["commit 51a9f5e: scripts/dsh-wrapper.sh, scripts/kit-update.mjs, tests/b2/launcher-harness-pin.test.mjs (215 insertions, 45 deletions)", "node --test tests/b2/launcher.test.mjs tests/b2/launcher-harness-pin.test.mjs: 6 pass, 0 fail", "end-to-end on an isolated home+prefix: prefix harness 0.2.2-rc.3 -> plain `dsh web` -> kit-boot.log 'harness.installing want=0.2.2-rc.5 have=0.2.2-rc.3', 'harness.state action=installed', prefix harness now 0.2.2-rc.5", "same run: 'harness.web-token-patched' on the rc.5 file after the install (grep web-url.txt marker = 1), $HOME/web-url.txt written with the token URL", "same run: server answers HTTP 401 on :3999, the token URL loads the Web UI with 0 console errors/warnings", "installed launcher: ~/.npm/dsh/bin/dsh sha256 ca6ed8d2… equals the kit wrapper with @KIT_DIR@ substituted", "live server untouched: :3080 HTTP 401 before and after; drift still kit-changed with plan install-harness 0.2.2-rc.5"]
resultSummary: "Plain `dsh web` now installs the pinned harness before it boots. The POSIX launcher learns from kit-update's plan that a harness install is pending and runs the full convergence (no --no-harness) when the port is free; a clean kit with a pin mismatch converges too, before exec. Three defects were found and fixed along the way: the launcher skipped the pin entirely; kit-update patched the harness BEFORE installing it (the upgrade wiped the web-token and identity patches); and the launcher was rewritten in place under the running shell, killing the boot with 'unexpected EOF' (now temp file + rename)."
scope: [/home/iustimov/dsh-kit/scripts/dsh-wrapper.sh, /home/iustimov/dsh-kit/tests/b2/, "~/.npm/dsh/bin/dsh"]
steps: ["Patch scripts/dsh-wrapper.sh and syntax-check it", "End-to-end: launcher with rc.3 installed -> installs rc.5 -> serves", "Install the fixed launcher into ~/.npm/dsh/bin", "Prove the focus test and report"]
stepsDone: 4
---

The kit bumped the harness pin rc.3 -> rc.5, but the POSIX launcher converges with --no-harness, so a plain `dsh web` would boot the new profile on the old harness and leave permanent drift. Make the installed launcher run the full convergence when kit-update's plan names install-harness, install it, and prove `dsh web` works end to end.
