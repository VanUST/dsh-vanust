---
id: TASK-090
kind: task
title: "§7 and the architecture budget, written by docs"
status: done
revision: 6
createdAt: 2026-12-11T12:33:12.092Z
updatedAt: 2026-12-11T12:38:51.479Z
boardId: task-mxiyvdp6-wsz141
chore: true
choreReason: "The architect designed the §7 table but cannot write the file while the guard fix is not live; the docs role owns registered documents, so it writes what the architect produced."
nonScope: ["No code, no other document", "No contract dropped or weakened"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["wc -c docs/ARCHITECTURE.md → 24,427 bytes against the 24,576 B budget; the feed excerpt is 24,426 with cut false", "node --test plugins/state-feed/test/feed.test.mjs → 26 pass, exit 0; check-documentation --documents-only → exit 0; check-glossary → exit 0; lychee --offline → 6 links, 0 errors", "§7 carries eight rule rows in 2,422 B and names host-kit, REASONS, the write mask, the shipping rule and childRouteFor, with the remaining copies named as debt", "two stale sentences corrected: drafts are excluded from the debt, and the pre-close check reads each task's runs"]
resultSummary: "The architecture page now fits its own budget at 24,427 of 24,576 bytes with every contract stated in one sentence and its detail named, and §7 carries the architect's eight implementation rules with the remaining copies recorded as debt."
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Write the architect's design into the architecture file: compress each contract to one sentence with its conditions and its detail named, correct the two stale sentences, and add the §7 rule table, so the document fits its budget and carries the convention.
