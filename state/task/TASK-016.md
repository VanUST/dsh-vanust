---
id: TASK-016
kind: task
title: "Rename the owner's addendum to a durable name and register it"
status: done
revision: 10
createdAt: 2026-12-10T16:06:12.170Z
updatedAt: 2026-12-10T17:32:25.807Z
boardId: task-mxhr1g2n-eyvbco
chore: true
choreReason: "PLAN_EXTRA.md is the owner's approved addendum and now a live document; check-documentation fails on its ephemeral name, and W1-T6's evidence cannot reproduce until it is registered."
nonScope: ["No content edit to the addendum; no rename of PLAN.md", "No gate code change, no legacy-audit waiver", "No product code"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["sha256sum OWNER-ADDENDUM.md -> 6309b56d670c37fba605… (PLAN_EXTRA.md отсутствует после переименования)", "grep -c OWNER-ADDENDUM docs/INDEX.md -> 1", "node scripts/check-documentation.mjs -> documentation ok, exit 0"]
resultSummary: "Дополнение владельца переименовано в долговечное имя OWNER-ADDENDUM.md (sha256 6309b56d…), строка добавлена в docs/INDEX.md, эфемерного PLAN_EXTRA.md в дереве больше нет; проверка документации зелёная."
role: DOCS
scope: [PLAN_EXTRA.md, "the renamed OWNER-ADDENDUM.md and its docs/INDEX.md row, written by the same rename"]
---

Give the owner's approved addendum a durable name and a registry row so it becomes a live document: rename PLAN_EXTRA.md to OWNER-ADDENDUM.md byte-for-byte, add its row to docs/INDEX.md with the owner as owner, and prove `node scripts/check-documentation.mjs` exits 0. Do not waive the finding and do not touch the name rule.
