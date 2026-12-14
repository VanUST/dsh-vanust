---
id: TASK-003
kind: task
title: "W1-T1 owner basis in the analysis record"
status: done
revision: 8
createdAt: 2026-12-10T14:48:31.856Z
updatedAt: 2026-12-10T16:50:07.672Z
boardId: task-mxho9k2w-9ppp4o
nonScope: ["No other plugin, no scripts/, no docs/", "tests/w1/ is tester-owned and docs/cases/ is written by the case library only", "Do not add the agent field mask — that is W1-T2"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-001
reqIds: [REQ-001]
resultEvidence: ["node tests/w1/authority-basis.mjs -> ok AC-1, AC-2, AC-3, failedProbes 0, probes 3, exit 0 (case agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b, run mxhqtd9a-k6nyr-1, surface plugins/analysis 49fed942…)", "node --test plugins/analysis/test/*.test.mjs -> 71 pass, 0 fail, exit 0"]
resultSummary: "Основание требования: вид owner чеканит только подача владельца, агентская подача того же payload становится предложением и черновиком, хеш цитаты пересчитывается при чтении. Принят измеренный прогон кейса agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b / mxhqtd9a-k6nyr-1."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/analysis.mjs, plugins/analysis/test/authority-schema.test.mjs]
steps: ["Read the current authority path (authorityOf, basisShapeOf, normalizeSource, validateStrict) and the confirm/archive actions", "Add the owner kind to the schema and the normalizer; unknown keys stay refused", "Mint the owner kind only on human-origin submission; an agent submission becomes a proposal plus draft", "Verify on read by recomputing the quote hash; a mismatch is a named refusal", "Deny confirm/archive to agent origin and write nothing on refusal", "Run the analysis plugin tests and quote exit codes"]
stepsDone: 0
---

W1-T1 (R-AUTH): make the owner's own words a verifiable basis. Add the `owner` source kind to the analysis record: `{kind:'owner', by:'owner', quote, quoteHash, capturedAt}` where quoteHash is sha256 over the stored quote bytes; it is minted only by a human-origin submission, and the read path verifies it by recomputing the hash. An agent submission of the same payload becomes a proposal plus a draft. No path, span, document id or external read may be part of the basis. `confirm` and `archive` stay human-origin only.
