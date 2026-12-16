---
id: TASK-225
kind: task
title: "ADDITION 7 Y6: ponytail provenance in NOTICE and DEPLOYMENT"
status: cancelled
revision: 6
createdAt: 2026-12-14T13:36:06.275Z
updatedAt: 2026-12-14T14:24:36.350Z
acceptance:
  - text: "`NOTICE` and `rules/DEPLOYMENT.md` state the provenance of the ponytail text: upstream repository `DietrichGebert/ponytail`, tag v5.4.0, commit `5cc61361772831d090f2f4c37129580d3be692ff`, canonical body 3 496 B sha256 `9badd22a32e19cb884e46dfa8d3aae82bb81dfa5484105b8b4f0262df823a509`, the always-on form (2 623 B) as the derivation base, the compressed block size actually used (build 1 433 B, core 657 B) and the licence"
    done: false
  - text: "the three substitutions are declared: 'test' → 'proof' (the kit has no autotests), the frontmatter description is not adopted (MAX_DESCRIPTION 250), and the local `## Review mode` stays and is a local addition (Y-C3)"
    done: false
  - text: "`node scripts/check-documentation.mjs` exits 0; no other statement changed; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxnbfnka-hjf9xz
nonScope: ["no code, no skill text, no profile edit", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-PROSE]
role: DOCS
scope: [NOTICE, rules/DEPLOYMENT.md]
---

ADDITION 7 Y6: record the provenance of the ponytail text in `NOTICE` and `rules/DEPLOYMENT.md` — upstream `DietrichGebert/ponytail` v5.4.0 at commit `5cc61361772831d090f2f4c37129580d3be692ff`, canonical body 3 496 B with sha256 `9badd22a32e19cb884e46dfa8d3aae82bb81dfa5484105b8b4f0262df823a509`, the always-on form (2 623 B) as the derivation base, the compressed block sizes actually placed (build 1 433 B, core 657 B), the licence, and the three substitutions with reasons: 'test' → 'proof', the frontmatter description not adopted (MAX_DESCRIPTION 250), and the local `## Review mode` section kept and declared a local addition (Y-C3). Quote `node scripts/check-documentation.mjs` with its exit code. Short report.
