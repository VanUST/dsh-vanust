---
id: TASK-121
kind: task
title: "Prompt layer: the four personas, the critic alias, the backend surface, the retired documentation rule"
status: done
revision: 5
createdAt: 2026-12-14T08:46:57.359Z
updatedAt: 2026-12-14T08:57:35.484Z
acceptance:
  - text: "check-prompt-playbooks exits 0 with all eleven presets and the role resolution named"
    done: false
  - text: "check-prompt-budget exits 0, prints every prefix, and reports no retired documentation rule in the profile or in the root/child policy"
    done: false
  - text: "check-role-table exits 0 after the backend surface change"
    done: false
  - text: "the orchestrator persona states the case-plus-critic rule, the plan batching rule and the product-versus-architecture rule, and no longer says two runs"
    done: false
boardId: task-mxn1408y-snjvd2
inline: true
nonScope: ["no restart of the live :3080 — the running build keeps the old prompt until a convergence", "no new requirement, no requirement text change (owner fields)", "no preset-critic row: R-SEAT's owner quote unifies critic into TESTER", "no shared documentation block rewrite: the architect prefix has 220 B left, so P2.3 waits for a budget decision"]
reqIds: [R-CLOSE, R-SEAT, R-DOC]
resultEvidence: ["`node scripts/check-prompt-playbooks.mjs` exit 0: 11 персон + `8 presets with case tools have a persona row`; до правки в дереве — exit 1 (`no persona row for critic`)", "`node scripts/check-prompt-budget.mjs` exit 0: `max 4755 B, budget 4800 B, 11 prefixes`, строки называют пресеты; строки про отменённое правило нет", "`node scripts/check-role-table.mjs` exit 0; `node scripts/audit-preset-composition.mjs --surface-lint` exit 0 (`11 presets`)", "`node scripts/check-documentation.mjs` exit 0 после строки реестра от роли docs", "`node scripts/check-portability.mjs` exit 0, 25/25 после перепаковки orchestrator 0.1.128 и test-cases 0.1.74", "кейс `one-acceptance-seat-no-critic-preset-critic-lands-on-tester`: красный `mxn1gxlf-tvnou-1` в /tmp/seat-head exit 1, зелёный `mxn1gzeb-cwrdu-1` в дереве exit 0; case_gate по TASK-121 — blockers []", "`make verify` остаётся красным на четырёх старых находках: check-boundaries I-ONE-WRITER (scripts/owner-basis.mjs), schema-lint (analysis_upsert), context-budget (orchestrator 55/42, architect schema 33411/20000); ни одна не называет файл этой правки"]
resultSummary: "Промпт-слой PLAN-EXTRA внесён в исходники и проверен: гейт персон из красного стал зелёным, гейт бюджета читает и политики оркестратора, права бэкенда на кейсы приведены к новому правилу, четыре персоны правлены, PLAN-EXTRA.md слит в PLAN.md и удалён."
scope: [profile/cordis.patch.yml, plugins/orchestrator/orchestrator.mjs, scripts/check-prompt-playbooks.mjs, scripts/check-prompt-budget.mjs, scripts/audit-preset-composition.mjs, plugins/test-cases/test-cases.mjs, plugins/test-cases/README.md]
steps: ["Fix check-prompt-playbooks: critic is a role alias, resolve role keys through presetForRole", "Replace the retired three-files paragraph and the architect-writes-architecture clause in ROOT_POLICY", "Extend check-prompt-budget to scan ROOT_POLICY and CHILD_POLICY for the retired rule", "Rewrite the orchestrator persona: case plus critic, batching, product versus architecture, map opening clause", "Backend: persona sentence, profile allow row, DEFAULT_ROLE_TOOLS, README row", "Architect: delegated record write as a draft, execution-plan sentence", "Tester: four things declared before the implementation, oracle integrity", "Reviewer: the four bounded subjects", "Amend the persona-promise table in audit-preset-composition"]
stepsDone: 9
---

Implement PLAN-EXTRA's prompt-layer edits that do not depend on a mechanism the tree does not have yet, and repair the three gate/policy defects P1.1 measured: the playbooks gate demands a `critic` preset that R-SEAT merged into TESTER (make verify red today), the retired "three files" rule still rules the root policy, and the backend seat still authors acceptance cases. Then prove it with the tree gates.
