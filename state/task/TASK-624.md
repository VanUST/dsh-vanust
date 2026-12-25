---
id: TASK-624
kind: task
title: "H05 — измерить независимость исполнителя (R-H12 AC-2)"
status: done
revision: 7
createdAt: 2026-12-22T11:08:14.937Z
updatedAt: 2026-12-22T11:16:29.178Z
acceptance:
  - text: "Названы runId красного и зелёного, команды/вывод/коды, статусы кейсов, case_gate и что не проверено."
    done: false
boardId: task-mxyloekw-txpgz9
chore: true
choreReason: "Дополнение кейса H05 проверкой независимости исполнителя для R-H12 AC-2; исправление пробела доказательства."
nonScope: ["Не менять продукт, profile, production state/docs, :3080; временные файлы только в /tmp; не выводить секреты", "Не создавать искусственную поломку и не использовать CASE_NEGATIVE_CONTROL как красный"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green scenario.mjs -> mxylv42h-s4zr0-1 exit 0; independence: selfAuthoredReasons [SELF_AUTHORED], selfRunReasons [SELF_RUN], selfBothReasons [SELF_AUTHORED, SELF_RUN], independentReasons [], gateIndependent true, risk local L0 contract L2", "case_run green acceptance.mjs -> mxylvcj6-1l22l-1 exit 0", "verdict R-H12 на mxylv42h-s4zr0-1; analysis_intake prove -> rev 131, R-H12 proven", "case_gate task-mxt5k62c-di7hbl -> ok true, blockers []"]
resultSummary: "В scenario.mjs H05 добавлена проверка независимости R-H12 AC-2: кейс с автором/прогоном backend отклоняется case_gate/acceptanceOf с SELF_AUTHORED/SELF_RUN, независимый tester при implementerPreset backend проходит, локальная правка L0 не требует L2; green mxylv42h-s4zr0-1 exit 0, acceptance.mjs green mxylvcj6-1l22l-1 exit 0, verdict R-H12 записан, case_gate H05 ok true."
role: TESTER
scope: [docs/cases/h05-verification/, docs/cases/stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi.json, docs/cases/h05-polnaya-priemka-podgotovki-povtora-po-causeid-i-stsenari.json]
---

Закрыть пробел R-H12 AC-2 в H05. В docs/cases/h05-verification/scenario.mjs добавить проверку независимости исполнителя на одноразовой библиотеке кейсов: исполнитель (preset backend) создаёт и измеряет собственный кейс (или его кейс привязан к задаче с implementerPreset backend), и case_gate/acceptanceOf отказывает с причиной SELF_AUTHORED/SELF_RUN; при независимом тестировщике (tester) и implementerPreset backend отказ этого вида отсутствует; локальная правка без риска не требует лишнего тестера (класс L0 не равен L2). Сделать проверку через штатные tools/acceptanceOf, не подменяя продукт. Обновить запись кейса stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi через case_update с testPath и актуальной revision (перепривязка testHash, старый красный сбросится); заново измерить wrong-product red на изолированной Git-копии (worktree/clone с .git) того же прошлого коммита, что в прежнем redFirst (проверить head в case_get; взять дерево с .git, положить в него изменённый scenario.mjs и текущий code? Нет: дерево прошлой версии и его продукт; в него кладётся только текущий тест, продукт остаётся старым), cwd этой копии, ожидать exit 1 по реальному отсутствию/нарушению H05, не CASE_NEGATIVE_CONTROL; затем green на текущем workspace. Также переизмерить green h05-polnaya-priemka... (acceptance.mjs) после изменения scenario.mjs, чтобы её evidence соответствовало текущему драйверу. Записать case_verify verdicts R-H12 на зелёный run scenario (checked: AC-1 класс риска и AC-2 отказ исполнителю/независимый тестер), проверить case_gate по task-mxt5k62c-di7hbl. Вернуть runId красного/зелёного, команды/вывод/коды, статус кейсов, case_gate и что не проверено; временные файлы удалить. Не менять продукт, profile, state, :3080; не выводить секреты.
