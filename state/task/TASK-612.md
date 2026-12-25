---
id: TASK-612
kind: task
title: "H07 — устранить нестабильность живой проверки и подтвердить успешный статус"
status: done
revision: 8
createdAt: 2026-12-21T17:44:58.901Z
updatedAt: 2026-12-21T17:51:23.105Z
acceptance:
  - text: "Названы runId красного и зелёного, команды/вывод/коды, статус кейса, case_gate и что не проверено."
    done: false
boardId: task-mxxketpr-b1noaq
chore: true
choreReason: "Устранение тайминговой нестабильности драйвера живого кейса H07 и повторное доказательство кейса после исправления панели."
nonScope: ["Не менять продукт, профиль, :3080 и production state/analysis/plan; не выводить секреты", "Временный сервер только на отдельном порту 3199 в /tmp; остановить и удалить временные файлы после"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_update expectedRevision 12 testPath docs/cases/h07-panel/live.mjs -> revision 13 stale; старый красный сброшен", "case_run red wrong-product cwd /tmp/h07-old-tree -> runId mxxkiese-axrf8-1, exit 1, failedAt requirements-content, message 'the panel stays open after the Requirements quick action'", "case_run green -> runId mxxkjff6-7kxs1-1, exit 0, intermediate 9, axe violations 0 serious 0, narrow scroll 390 width 390", "case_gate task-mxq9u54e-8ycncz -> ok true, blockers [], case status verified, testHashOk true, redSource wrong-product", "Временный сервер 3199 остановлен, /tmp/h07-old-tree и /tmp/h07-old-home удалены"]
resultSummary: "Драйвер H07 стабилизирован: ожидает загрузку Documents (Live documents/Registry not measured, 15 с), ключевые разделы и загрузку сессии/State; failedAt называет фактический шаг. После перепривязки testPath и сброса старого красного заново измерены wrong-product red mxxkiese-axrf8-1 на изолированной Git-копии коммита 24b1d004 (exit 1, реальный дефект Requirements quick action, failedAt requirements-content) и green mxxkjff6-7kxs1-1 на :3080 (exit 0, 9 промежуточных состояний, axe 0, narrow 390=390). Кейс verified rev 15; case_gate по task-mxq9u54e-8ycncz ok true, blockers []."
role: TESTER
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
---

Устранить нестабильность живого кейса H07 (docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json, rev 11, status failing): в docs/cases/h07-panel/live.mjs после клика Documents заменить фиксированную паузу 800 мс ожиданием появления текста Live documents (waitFor с таймаутом ~15 с; допускается сначала Registry not measured, затем загрузка), аналогично проверить ожидания соседних шагов; failedAt должен называть фактически упавший шаг, а не последний intermediate (завести переменную шага). Изменить только драйвер и запись кейса; затем: 1) case_update с expectedRevision актуальной ревизии и testPath "docs/cases/h07-panel/live.mjs" перепривязать новый testHash (это законно сбросит красный и статус); 2) заново измерить wrong-product красный на настоящей прошлой версии: изолированная Git-копия коммита 24b1d0046486ac22f9b5d8bf8cf5986412bac70b в /tmp с .git (git worktree/clone, не git archive), в неё положить текущий live.mjs и target-url.txt, временный DSH_HOME и сервер на отдельном порту 3199; прогреть, затем case_run red wrong-product cwd этой копии и убедиться в exit 1 по реальному дефекту (не CASE_NEGATIVE_CONTROL); остановить временный сервер и удалить временные файлы после; 3) на :3080 выполнить case_run green; если exit 0 — кейс должен стать verified; 4) проверить case_get (status verified, lastVerified, redFirst) и case_gate по task-mxq9u54e-8ycncz; вернуть runId красного и зелёного, команды/вывод/коды, статус, case_gate и что не проверено. :3080 не перезапускать и production state/профиль/продукт не менять; храни временные файлы только в /tmp и удали их.
