---
id: TASK-179
kind: task
title: "Fix the broken probe link in PRESET-PROMPTS.md and the registry"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:37:04.122Z
updatedAt: 2026-12-14T12:07:04.115Z
acceptance:
  - text: "`node scripts/check-documentation.mjs` exits 0 — no `document_link_broken` for `PRESET-PROMPTS.md`; the row of `docs/INDEX.md` and the body of `PRESET-PROMPTS.md` no longer link to `notes/prompts/probe.mjs`"
    done: false
  - text: "the probe is still named as text where the document explains how the table was produced, or the section says the script is not part of the tree — no fact is invented"
    done: false
  - text: "no other document is edited for style"
    done: false
boardId: task-mxn75lxe-zgt3wp
nonScope: ["no restore of notes/prompts/probe.mjs", "no product change"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOC]
role: DOCS
scope: [PRESET-PROMPTS.md, docs/INDEX.md]
---

Fix the red `check-documentation` after the extraction wave: `PRESET-PROMPTS.md` links to `notes/prompts/probe.mjs`, which is not in the tree (registering the document on 2026-12-14 introduced the link check). Remove the broken link from the document and from its row in `docs/INDEX.md`, keep the fact that the table was produced by that probe as plain text naming the command, and quote `node scripts/check-documentation.mjs` with its exit code.
