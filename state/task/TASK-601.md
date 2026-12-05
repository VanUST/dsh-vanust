---
id: TASK-601
kind: task
title: "Чекпойнт и чистка состояния: новый state с нуля"
status: done
revision: 3
createdAt: 2026-12-02T13:51:18.904Z
updatedAt: 2026-12-02T13:55:12.934Z
boardId: task-mx66iy90-96pk7d
chore: true
choreReason: "Владелец разрешил полную чистку состояния: старые требования, инициативы и план проще удалить, чем поддерживать, и начать новый state с нуля. История сохраняется коммитом-чекпойнтом."
nonScope: ["код плагинов и документы архитектуры — не трогать", "case_record и новые кейсы — не создавать", "перезапуск сервера — полоса DEVOPS", "tarballs и профиль"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["чекпойнт 768fc6a: 234 файла, вся история дерева до сброса", "удалены state/ (1131 файл), docs/analysis/ (65), docs/cases/ (157); код и документы не тронуты", "пустые проекции созданы штатным regenerateViews: board.md «No tasks.», plan.md «Записей анализа нет.», snapshot REQ 0 TASK 0 TEST 0 DEBT 0", "state/views/index.json: req 0 task 0 test 0 decision 0, lastSeq 0; debt count 0", "102 прогона: 95 зелёных, 7 красных — два из-за пустого ledger (тесты читают живые строки), пять чужих, проверено на worktree 768fc6a"]
resultSummary: "Старый ledger удалён полностью (state/, docs/analysis/, docs/cases/) после чекпойнта 768fc6a; пустые проекции созданы штатным кодом, проект стартует с нулевого состояния. Классификация красных тестов сделана прогоном на чекпойнте."
role: BACKEND
scope: [state/, docs/analysis/, docs/cases/]
---

Сделать чекпойнт текущего дерева коммитом, затем удалить старый ledger целиком (state/, docs/analysis/, docs/cases/), создать пустые проекции штатным путём и доказать, что проект стартует с чистого состояния: 0 требований, 0 задач, 0 тестов, пустой план.
