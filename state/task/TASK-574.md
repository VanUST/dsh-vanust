---
id: TASK-574
kind: task
title: "Собрать role-model 0.1.23 с переключением Qwen-архитектора при пробуждении"
status: review
revision: 6
createdAt: 2026-12-21T12:13:00.381Z
updatedAt: 2026-12-21T13:46:37.721Z
acceptance:
  - text: "role-model 0.1.23 упакован, sha256 назван; тесты проходят; :3080 не перезапускался; названы drift и шаг владельца."
    done: false
boardId: task-mxx8jwm4-nqbdoc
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

Собрать plugins/role-model 0.1.23 с исправлением initialRoute для пробуждённой/дочерней сессии архитектора (переключение на qwen-plus/qwen4-max high, id сессии сохраняется) и подготовить к следующему перезапуску DSH без остановки :3080: тесты role-model/orchestrator/taskboard, pack-plugin, вернуть версию/sha256/kit-update --check и шаг владельца. Не запускать --apply, не останавливать :3080, не менять исходники/профиль/state/docs.
