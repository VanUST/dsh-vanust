---
id: TASK-649
kind: task
title: "Чекпойнт и чистка состояния: новый state с нуля"
status: active
revision: 2
createdAt: 2026-12-02T13:46:27.393Z
updatedAt: 2026-12-02T13:46:27.750Z
boardId: task-mx66iy90-96pk7d
chore: true
choreReason: "Владелец разрешил полную чистку состояния: старые требования, инициативы и план проще удалить, чем поддерживать, и начать новый state с нуля. История сохраняется коммитом-чекпойнтом."
nonScope: ["код плагинов и документы архитектуры — не трогать", "case_record и новые кейсы — не создавать", "перезапуск сервера — полоса DEVOPS", "tarballs и профиль"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
preset: backend
role: BACKEND
scope: [state/, docs/analysis/, docs/cases/]
sessions:
  - sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
    label: BACKEND
    role: BACKEND
    status: active
---

Сделать чекпойнт текущего дерева коммитом, затем удалить старый ledger целиком (state/, docs/analysis/, docs/cases/), создать пустые проекции штатным путём и доказать, что проект стартует с чистого состояния: 0 требований, 0 задач, 0 тестов, пустой план.
