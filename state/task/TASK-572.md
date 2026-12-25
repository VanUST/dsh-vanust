---
id: TASK-572
kind: task
title: "Собрать role-model 0.1.22 с исправлением маршрута Qwen-архитектора"
status: done
revision: 7
createdAt: 2026-12-21T12:04:27.903Z
updatedAt: 2026-12-24T10:30:25.907Z
acceptance:
  - text: "role-model 0.1.22 упакован, sha256 назван; тесты проходят; :3080 не перезапускался; названы drift и шаг владельца."
    done: false
boardId: task-mxx88voc-f3cs6p
chore: true
choreReason: "Упаковка исправленной role-model для включения Qwen-архитектора."
nonScope: ["Не останавливать/перезапускать :3080; не запускать kit-update --apply; не менять исходники, профиль, state, docs, panel; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [plugins/role-model/package.json, "plugins/cc-dsh-role-model-*.tgz"]
---

Собрать plugins/role-model 0.1.22 с исправлением credential-проверки (qwen-plus остаётся primary без credential record) и подготовить к перезапуску DSH без остановки :3080: тесты role-model 27/27, orchestrator 130/130, pack-plugin, вернуть sha256/версию/kit-update --check и шаг владельца. Не запускать --apply, не останавливать :3080, не менять исходники/профиль/state/docs.
