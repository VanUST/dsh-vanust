---
id: TASK-572
kind: task
title: "Собрать role-model 0.1.22 с исправлением маршрута Qwen-архитектора"
status: review
revision: 6
createdAt: 2026-12-21T12:04:27.903Z
updatedAt: 2026-12-21T12:13:25.540Z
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
role: DEVOPS
scope: [plugins/role-model/package.json, "plugins/cc-dsh-role-model-*.tgz"]
---

Собрать plugins/role-model 0.1.22 с исправлением credential-проверки (qwen-plus остаётся primary без credential record) и подготовить к перезапуску DSH без остановки :3080: тесты role-model 27/27, orchestrator 130/130, pack-plugin, вернуть sha256/версию/kit-update --check и шаг владельца. Не запускать --apply, не останавливать :3080, не менять исходники/профиль/state/docs.
