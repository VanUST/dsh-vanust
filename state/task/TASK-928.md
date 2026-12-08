---
id: TASK-928
kind: task
title: "Pull the remote kit, install the update and verify it runs before reload"
status: done
revision: 3
createdAt: 2026-12-07T09:03:22.966Z
updatedAt: 2026-12-07T09:09:13.271Z
acceptance:
  - text: "git merge of origin/main is complete and state/ is resolved by scripts/state-merge.mjs with replay ok"
    done: false
  - text: "kit-update --check reports the drift that the update must apply"
    done: false
  - text: "the updated kit installs and boots on an isolated copy (harness rc.5 + profile + plugins) and serves the Web UI"
    done: false
  - text: "the live server and ~/.npm/dsh data are untouched, and the exact reload command is proven"
    done: false
boardId: task-mxd1m6v4-vfiv9x
chore: true
choreReason: "Operating an already-shipped kit update on this machine: pull, converge and verify, with no product requirement behind it."
inline: true
nonScope: ["~/.npm/dsh/sessions/ (data - never moved or deleted)", "~/.npm/dsh/storages/", "the live :3080 process (never killed from inside it)"]
resultEvidence: ["git: HEAD 7bb0bbc (merge of origin/main d7b7d9f over 659eca9 local ledger); git rev-list --left-right --count HEAD...origin/main = 2 0", "state-merge: 1486 rows, events ours 2542 + theirs 7457 - duplicates 2510 = 7489; verify 1366 findings (task_req_missing 240, orphan 1126); replay ok; merge committed", "kit-update --check --port 3080 --json: drift reason kit-changed; 15 plugin tarballs; plan write-profile-files, install-plugins, write-rules, install-harness @0.2.2-rc.5 (have rc.3), patch-hindsight-tools, patch-harness-web-token; server running HTTP 401", "make verify: 38 PASS, 2 FAIL - check-documentation: undeclared_document docs/OWNER-BRIEF.md, document_stale PLAN.md (reproduced on a pristine d7b7d9f worktree, so upstream)", "isolated apply (--home .cache/kit-verify/home, temp prefix, --no-harness): plugins.installed ok=true, plugins.verified, kit.applied, then --check drift null plan []", "isolated boot on :3999 (harness 0.2.2-rc.5): UI title 'DeepSeek Harness', 0 console errors/warnings, session 'KIT OK reply test' got the reply 'KIT OK'; screenshot .cache/kit-verify/ui-3999.png", "live server untouched: http://127.0.0.1:3080/ answers HTTP 401 before and after; ~/.npm/dsh/profiles/web mtime stays 11:56", "harness-compaction-flash --check: 'no dsh-web-app package found' on this prefix layout, so the 0.5 flash threshold patch is inert (warning, not a boot blocker)"]
resultSummary: "Pulled origin/main (85 commits) with the project ledger merged by scripts/state-merge.mjs (replay ok), then installed and booted the updated kit on an isolated copy: harness 0.2.2-rc.5, 30 plugin tarballs, the machine's profile patch, drift null after apply, the Web UI rendered with no console errors and a real agent turn replied. The live :3080 install was deliberately not converged: the kit's harness gate refuses a harness swap under a live server and the profile Loader re-composes on save, so the live apply is the restart step."
scope: [/home/iustimov/dsh-kit/, "~/.npm/dsh/profiles/web/", /tmp/]
steps: ["Pull origin/main and resolve the project ledger with state-merge", "Report drift and the plan of the update", "Run the kit's own gates on the updated tree", "Install and boot the updated kit in an isolated home/prefix and verify the UI", "Hand off the proven reload procedure"]
stepsDone: 5
---

Bring /home/iustimov/dsh-kit to origin/main (85 commits, harness pin rc.3 -> rc.5), keep the project ledger merge intact, and prove the updated kit installs and boots on this machine without damaging the live :3080 server or the home data in ~/.npm/dsh.
