---
id: TASK-523
kind: task
title: "DEVOPS — упаковать исправление пробуждения архитектора (без перезапуска)"
status: done
revision: 7
createdAt: 2026-12-19T10:22:05.790Z
updatedAt: 2026-12-19T10:23:31.582Z
acceptance:
  - text: "role-model и orchestrator перепакованы с исправлением TASK-522; новые версии и sha256 названы; :3080 не тронут; названо непроверенное."
    done: false
boardId: task-mxu9pkuv-zoctta
chore: true
choreReason: "Упаковка исправления TASK-522; установка и перезапуск оставлены решению владельца."
nonScope: ["Не перезапускать :3080; не выполнять --apply; не менять код, docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin role-model 0.1.19→0.1.20, sha256 e2e42f97…, exit 0", "pack-plugin orchestrator 0.1.154→0.1.155, sha256 d0fcaeed…, exit 0", "tar grep: role-model initialRoute architect; orch-delegate-phase-c sleeping session comment; grep exit 0", "curl :3080 → HTTP 401, PID 3356645 не перезапускался"]
resultSummary: "Исправление TASK-522 упаковано: role-model 0.1.19→0.1.20, orchestrator 0.1.154→0.1.155; маркеры TASK-522 в tarballs есть; :3080 не тронут, установленные версии пока старые."
role: DEVOPS
scope: [plugins/role-model/, plugins/orchestrator/]
---

Упакуй исправление TASK-522 (architect при пробуждении выбирает Astra xhigh; architect_unavailable только при живом агенте без select): (1) node scripts/pack-plugin.mjs --dir plugins/role-model; (2) node scripts/pack-plugin.mjs --dir plugins/orchestrator; назови новые версии tarballs, sha256, маркеры изменений. НЕ останавливай :3080, НЕ выполняй kit-update --apply, НЕ перезапускай: владелец решит окно перезапуска. Верни команды/вывод/коды и что не проверено.
