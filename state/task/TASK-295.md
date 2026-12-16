---
id: TASK-295
kind: task
title: "Проверить поправку тестера и сроки в отчётах"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:05.894Z
updatedAt: 2026-12-15T12:03:05.894Z
acceptance:
  - text: "В собранном профиле: абзац тестера говорит, что поведение кейса — реальное поведение продукта, и зелёный на фикстуре не равен зелёному на продукте; в персоне оркестратора есть строка про отчёт: возраст сессии и запуск на задаче называть раздельно."
    done: false
  - text: "check-prompt-budget успешен: бюджеты оркестратора и тестера в пределах, названы байты; audit-preset-composition и check-preset-configs успешны."
    done: false
  - text: "Профиль применён (kit-update --apply), --check — drift null; назван перезапуск :3080; репозиторий кроме profile/ не менялся."
    done: false
boardId: task-mxhjngek-6y0v1o
chore: true
choreReason: "Владелец просит закрепить в персоне оркестратора обязательный прогон критика и архитектора при решении о выполнении требования."
nonScope: ["Не менять код, данные, :3080, стенды."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 9e11122d-8e77-4a3a-be39-c465a3552409
preset: backend
role: BACKEND
scope: [profile/cordis.patch.yml]
sessions:
  - sessionId: 9dbf6004-7477-42ef-ac8f-c26de7f8a560
    label: BACKEND
    role: BACKEND
    status: sleeping
  - sessionId: 9e11122d-8e77-4a3a-be39-c465a3552409
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Доказать, что поправка тестера и строка про сроки в персоне оркестратора проходят бюджет и состав пресетов, применить профиль и назвать перезапуск.
