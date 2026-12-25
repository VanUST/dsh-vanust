---
id: TASK-709
kind: task
title: "B1 — BACKEND: один реестр документов и валидная запись анализа"
status: done
revision: 22
createdAt: 2026-12-23T13:46:01.492Z
updatedAt: 2026-12-24T10:42:11.732Z
acceptance:
  - text: "Названы diff, проверки одним парсером реестра, доступность analysis_upsert, отказ записи docs/analysis/*.json, стабильность fingerprint, команды/вывод/коды и что не проверено."
    done: false
boardId: task-my06r7lf-gtmyec
nonScope: ["Не менять DSH, :3080, установленный профиль, state/analysis; не выводить секреты", "Не менять другие батчи"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-BUG-1, R-BUG-2]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [plugins/analysis/, plugins/taskboard/, plugins/test-cases/]
---

Реализовать батч B1 из harness-bugfix-design (ARCH-BUG-1/2): (1) proof-guard читает реестр документов через один парсер parseRegistry из plugins/project-state/lib/docs-registry.mjs, а не своим regex; docs/INDEX.md — единственный источник, docs/docs.json не читать (файла сейчас нет; удалить мёртвую ветку). (2) Разрешить `analysis_upsert` пишущей роли: добавить инструмент в allow-list роли orchestrator в profile/cordis.patch.yml (и проверить, что он реально доступен в сессии/эффективной композиции; роль architect уже имеет). (3) Запретить write/edit на docs/analysis/*.json через proof-guard (запись анализа принадлежит сервису; сообщение должно указывать на analysis_upsert), чтобы валидация срабатывала при записи. (4) Устранить расхождение fingerprint: сервисные записи должны запечатывать тем же normalizeRecord+fingerprintOf, что и чтение; prove/close не должны давать ложный analysis_stale. Сохранить один писатель документа и один источник правды. Не реализовывать B2–B5. Не менять DSH, :3080, state и analysis без необходимости; не выводить секреты. Профиль: рабочая копия и установленный профиль синхронизировать? Установленный профиль не менять, это отдельная DEVOPS-задача. Вернуть diff, команды/вывод/коды проверок (включая кейс/наблюдение), что не проверено.
