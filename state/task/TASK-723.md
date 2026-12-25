---
id: TASK-723
kind: task
title: "B5 — политика timeoutMs для run_code и task_wait"
status: done
revision: 3
createdAt: 2026-12-23T15:03:27.300Z
updatedAt: 2026-12-24T10:30:34.864Z
acceptance:
  - text: "Политика и описание task_wait называют timeoutMs, покрывающий timeoutSeconds, и лимит 600000; diff показан."
    done: false
boardId: task-my09iqpd-0g8pkc
nonScope: ["Не менять DSH, :3080, установленный профиль, state/analysis", "Не менять логику кроме текста"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-BUG-5
reqIds: [R-BUG-5]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/orchestrator/lib/orch-policy.mjs, plugins/orchestrator/lib/orch-apply-handlers.mjs]
---

B5 из плана архитектора (ARCH-BUG-6): без изменения DSH сделать так, чтобы политика оркестратора и описание task_wait предписывали вызывающему задавать run_code timeoutMs, покрывающий timeoutSeconds (до 600000), а не оставлять таймаут run_code по умолчанию 120000. Изменить plugins/orchestrator/lib/orch-policy.mjs (абзац про task_wait) и описание task_wait в plugins/orchestrator/lib/orch-apply-handlers.mjs. Не менять поведение, кроме текста; не менять DSH, :3080, установленный профиль; не выводить секреты. Вернуть diff, проверку grep/чтения текста и что не проверено.
