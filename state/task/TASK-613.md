---
id: TASK-613
kind: task
title: "H07 — повторный контрольный отказ и успешный прогон после правки драйвера"
status: cancelled
revision: 6
createdAt: 2026-12-21T17:47:52.502Z
updatedAt: 2026-12-21T17:49:36.119Z
acceptance:
  - text: "Названы runId красного и зелёного, команды/вывод/коды, статус кейса, case_gate и что не проверено."
    done: false
boardId: task-mxxkijfu-73g55x
chore: true
choreReason: "Повторное измерение контрольного отказа и успешного прогона H07 после устранения тайминговой нестабильности драйвера."
nonScope: ["Не менять продукт, профиль, :3080 и production state/analysis/plan; не выводить секреты", "Временный сервер только на отдельном порту 3199 в /tmp; остановить и удалить временные файлы после"]
owner:
  kind: agent
  label: TESTER_H07
  sessionId: 7bfecc59-a909-44a1-a57d-efcdb4f9a670
preset: tester
role: TESTER_H07
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
sessions:
  - sessionId: 7bfecc59-a909-44a1-a57d-efcdb4f9a670
    label: TESTER_H07
    role: TESTER_H07
    status: sleeping
    createdAt: 2026-12-21T17:40:48.016Z
---

Кейс H07 сейчас stale (rev 13): драйвер docs/cases/h07-panel/live.mjs уже ожидает загрузку Documents и называет фактический шаг отказа; testHash перепривязан, красный сброшен. Нужно: 1) заново измерить wrong-product красный на настоящей прошлой версии: создать изолированную Git-копию коммита 24b1d0046486ac22f9b5d8bf8cf5986412bac70b в /tmp/h07-old-tree с .git (git worktree/clone, не git archive), положить туда текущий docs/cases/h07-panel/live.mjs и target-url.txt, поднять временный сервер этой копии на отдельном порту 3199 с временным DSH_HOME в /tmp, прогреть, затем case_run({id:"h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne", expectedRevision:13, mode:"red", redSource:"wrong-product", cwd:"/tmp/h07-old-tree", timeoutMs:300000}); ожидается exit 1 по реальному дефекту, не CASE_NEGATIVE_CONTROL; остановить временный сервер и удалить временные файлы. 2) На :3080 выполнить case_run green expectedRevision актуальной ревизии (после красного); ожидается exit 0 и статус verified. 3) Прочитать case_get (status, lastVerified, redFirst) и case_gate по task-mxq9u54e-8ycncz; вернуть runId красного и зелёного, команды/вывод/коды, статус кейса, case_gate и что не проверено. Не менять продукт, профиль, :3080 и production state/analysis/plan; не выводить секреты; временные файлы только в /tmp и удалить после.
