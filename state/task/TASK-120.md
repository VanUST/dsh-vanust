---
id: TASK-120
kind: task
title: "Prompt layer facts before any prompt edit (PLAN-EXTRA P1.1)"
status: done
revision: 5
createdAt: 2026-12-14T08:43:16.586Z
updatedAt: 2026-12-14T08:53:59.518Z
acceptance:
  - text: "Q1 answered with the grep result for preset-critic and for critic in the role registry (PRESET_IDS/ROLE_PRESETS), quoted with lines"
    done: false
  - text: "Q2 answered: which tool-budget row is live for the orchestrator and the exact numbers in it"
    done: false
  - text: "Q3 answered: current line anchors (ROOT_POLICY, its registration, freezePerTurn, file length) and the byte length of each preset prefix"
    done: false
  - text: "Q4 answered: every profile location that grants or withholds case_record/case_update per preset, quoted"
    done: false
  - text: "Q5 answered: PROMPT_BUDGET_BYTES and what check-prompt-budget.mjs enforces, quoted"
    done: false
  - text: "Q6 answered: how many presets carry the documentation block and whether check-prompt-playbooks.mjs parses it"
    done: false
  - text: "Q7 answered: current research-first prompt text and its gate, quoted"
    done: false
  - text: "Q8 answered: where ponytail text reaches a session today (persona? skill only?), quoted"
    done: false
boardId: task-mxn0z6du-ypjlkp
chore: true
choreReason: "Read-only verification that gates every persona edit in this session; it changes no behaviour and implements no requirement."
nonScope: ["no edit, no write, no git checkout/stash/clean", "do not draw conclusions about what should change — only what is"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 479841ca-f309-4e75-ae22-d6feddfaff9c
preset: gatherer
resultEvidence: ["read-only report 2026-12-14: `check-prompt-playbooks` exit 1 with `[FAIL] preset critic — the profile has no preset row with a persona prefix`, `[FAIL] preset coverage — no persona row for critic`, `[FAIL] a persona for every role with case tools`", "`grep preset-critic` in the profile: no row; `plugins/orchestrator/orchestrator.mjs:226` `critic: 'tester'`", "live budget row quoted: `profile/cordis.patch.yml:402-417` `tools: 51`, `recommended: 42`; prefix bytes architect 4580, tester 4366, orchestrator 2896", "anchors re-derived: `ROOT_POLICY` `orchestrator.mjs:588`, registered `:2368`, `freezePerTurn` `:459`, file 2476 lines"]
resultSummary: "The prompt layer was measured before any edit: no `preset-critic` row exists and `critic` is a role spelling for the tester seat, the playbooks gate was exit 1 for exactly that reason, one live tool-budget row reads `tools: 51 / recommended: 42`, the architect prefix had 220 B spare, and the documentation block is in 10 personas rather than 11."
role: CONTEXT
scope: [profile/cordis.patch.yml, plugins/orchestrator/orchestrator.mjs, plugins/research-first/research-first.mjs, plugins/skills/skills/, scripts/check-prompt-budget.mjs, scripts/check-prompt-playbooks.mjs, scripts/check-role-table.mjs, plugins/tool-families/, PRESET-PROMPTS.md]
sessions:
  - sessionId: 479841ca-f309-4e75-ae22-d6feddfaff9c
    label: CONTEXT
    role: CONTEXT
    status: sleeping
    createdAt: 2026-12-14T08:43:12.964Z
---

Replace guesses with readings about the prompt layer of this kit, so the persona edits that follow cite file:line instead of a plan's remembered numbers. Answer the eight questions below, each claim with `file:line` and a quoted line, and keep what you SAW apart from what you INFER. Report only; edit nothing.
