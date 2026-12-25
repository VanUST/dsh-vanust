---
id: TASK-570
kind: task
title: "Собрать orchestrator 0.1.157 с Qwen-probe 60 секунд"
status: done
revision: 7
createdAt: 2026-12-21T11:54:02.684Z
updatedAt: 2026-12-24T10:30:24.789Z
acceptance:
  - text: "orchestrator 0.1.157 упакован, sha256 назван; тесты orchestrator проходят."
    done: false
  - text: ":3080 не перезапускался; названы drift и шаг владельца для остановки и применения."
    done: false
boardId: task-mxx7vhon-eym2nq
chore: true
choreReason: "Упаковка исправленной сборки orchestrator для включения Qwen-архитектора."
nonScope: ["Не останавливать/перезапускать :3080; не запускать kit-update --apply; не менять исходники, профиль, state, docs, panel; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [plugins/orchestrator/package.json, "plugins/cc-dsh-orchestrator-*.tgz"]
---

Собрать plugins/orchestrator версии 0.1.157 с исправлением probe timeout (QWEN_PROBE_TIMEOUT_MS=60000) и подготовить к следующему перезапуску DSH без остановки :3080: прогнать тесты orchestrator, упаковать штатным pack-plugin в plugins/cc-dsh-orchestrator-0.1.157.tgz, вернуть версию/sha256/тесты/kit-update --check и точный шаг владельца. Не запускать --apply, не останавливать :3080, не менять исходники/профиль/state/docs.
