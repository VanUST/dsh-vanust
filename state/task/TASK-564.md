---
id: TASK-564
kind: task
title: "Собрать role-model и orchestrator с новым Qwen-архитектором"
status: done
revision: 7
createdAt: 2026-12-21T11:16:19.143Z
updatedAt: 2026-12-24T10:30:21.105Z
acceptance:
  - text: "Новые tarball'ы role-model и orchestrator собраны, версии подняты, sha256 названы; тесты role-model/orchestrator/taskboard проходят."
    done: false
  - text: ":3080 не перезапускался; --apply не запускался; названы drift и шаг владельца для остановки и применения."
    done: false
boardId: task-mxx6izjy-ea8zmk
chore: true
choreReason: "Упаковка обновлённых role-model и orchestrator для следующего перезапуска DSH."
nonScope: ["Не останавливать/перезапускать :3080; не запускать kit-update --apply; не менять исходники, профиль, state, docs, panel; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [plugins/role-model/package.json, plugins/orchestrator/package.json, "plugins/cc-dsh-role-model-*.tgz", "plugins/cc-dsh-orchestrator-*.tgz"]
---

Собрать новые версии plugins/role-model и plugins/orchestrator (изменены роль архитектора на qwen-plus/qwen4-max high, fallback Astra xhigh, смена модели в той же сессии, probe/fallback) и подготовить их к следующему перезапуску DSH без остановки :3080: поднять версии package.json, прогнать тесты role-model/orchestrator/taskboard, упаковать штатным pack-plugin в plugins/cc-dsh-role-model-*.tgz и plugins/cc-dsh-orchestrator-*.tgz, вернуть версии/sha256/тесты/kit-update --check и точный шаг владельца для остановки и применения. Не запускать --apply, не останавливать :3080, не менять исходники/профиль/state/docs.
