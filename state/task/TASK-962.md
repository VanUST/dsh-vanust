---
id: TASK-962
kind: task
title: "Сверить объявленные и доставленные пресеты"
status: done
revision: 5
createdAt: 2026-12-08T13:19:04.504Z
updatedAt: 2026-12-08T13:32:15.323Z
acceptance:
  - text: "Таблица «пресет: объявлено / доставлено / расхождение» для ARCHITECT, UX, PRESENTER, DEVOPS, RESEARCH, CONTEXT, REVIEWER, CRITIC, DOCS, с file:line."
    done: false
  - text: "Названы только реальные расхождения; отсутствие расхождения — тоже с цитатой."
    done: false
  - text: "Ничего не изменено."
    done: false
boardId: task-mxeq6s4p-poehf0
chore: true
choreReason: "Сверка объявленных и доставленных наборов инструментов остальных пресетов — пункт плана §6; требования не реализует."
nonScope: ["Не менять файлы, state/ и :3080; не запускать серверы; не читать секреты."]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 4ee9ca59-437a-4914-a2bc-7b535fef0d50
preset: gatherer
resultEvidence: ["Установленный профиль ~/.npm/dsh/profiles/web/cordis.patch.yml: families.<preset>.allow совпадает с profile/cordis.patch.yml для всех 12 пресетов", "DEVOPS: 22 в заголовке против 21 в allow — лишний read_image; ARCHITECT (корень): 25 против 22 — delegate_review, read_image, task_wait", "PTC-пресеты несут только run_code (README tool-executor-ptc:12); RESEARCH-сессия не наблюдена"]
resultSummary: "Объявленное и установленное совпадают для всех 12 пресетов. Реальные расхождения — между allow и заголовком: DEVOPS получает read_image сверх allow, корневой ARCHITECT — delegate_review, read_image, task_wait; у PTC-пресетов в заголовке только run_code (по устройству), RESEARCH не наблюдён."
role: CONTEXT
sessions:
  - sessionId: 4ee9ca59-437a-4914-a2bc-7b535fef0d50
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Сверить объявленные и доставленные наборы инструментов остальных пресетов: ARCHITECT, UX, PRESENTER, DEVOPS, RESEARCH, CONTEXT, REVIEWER, CRITIC, DOCS. Для каждого назвать объявленное (profile/cordis.patch.yml) и доставленное (установленный профиль/регистрация инструментов), расхождение или его отсутствие, с file:line. Ответ — таблица, не правка.
