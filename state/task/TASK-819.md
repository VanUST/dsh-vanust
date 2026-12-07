---
id: TASK-819
kind: task
title: "Карта: CT-AUTHORITY, CT-INDEPENDENCE и CT-BRIEF по фактической реализации"
status: done
revision: 5
createdAt: 2026-12-06T10:43:54.810Z
updatedAt: 2026-12-06T14:55:55.358Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-AUTHORITY описывает фактическую композицию: message-основание хранится, но без адаптера истории сообщений не разрешается и читается как предложение; document-основание (sha256 + раздел) — рабочий положительный путь; одобрение привязано к specHash текста и критериев"
    done: false
  - text: "CT-AUTHORITY прямо говорит, что analysis_intake confirm без разрешимого основания возвращает authority_required и ничего не пишет"
    done: false
  - text: "CT-INDEPENDENCE называет второй факт реализации: proofRuns требует существующей связи задачи в трассировке требования, а уже закрытая задача переоткрытию не подлежит"
    done: false
  - text: "CT-BRIEF называет отказ brief_too_long вместо молчаливого среза контракта"
    done: false
  - text: "Никакой код и тесты не изменены; git status показывает только docs/ARCHITECTURE.md"
    done: false
boardId: task-mxbpqupl-21yrdq
nonScope: ["Код плагинов и тесты", docs/analysis/harness-review.json, "docs/INDEX.md, docs/GUIDE.md, PLAN.md", "Развёртывание"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [REQ-346, REQ-348]
resultEvidence: ["docs/ARCHITECTURE.md CT-AUTHORITY: «нет адаптера к истории харнесса... ссылка message считается предложением... Рабочее основание — document: SHA-256 и строка раздела... Без проверяемого основания analysis_intake confirm отказывает (authority_required)» (прочитано в проекции состояния)", "docs/ARCHITECTURE.md CT-INDEPENDENCE: «Задача должна быть связана с требованием в трассировке на момент проверки... Закрытая задача не переоткрывается» и названное ограничение пакетной предварительной проверки", "docs/ARCHITECTURE.md CT-BRIEF: «делегирование отказывает (briefLimitRefusal, brief_too_long), не обрезая контракт»; связь ARCH-решения с requirementIds"]
resultSummary: "Три контракта в docs/ARCHITECTURE.md приведены в соответствие с фактической реализацией ARCH-HARNESS-1: message-основание без адаптера истории читается как предложение, document-основание с SHA-256 и разделом — рабочий положительный путь, confirm без основания отказывает authority_required; proofRuns требует существующей связи задачи в трассировке и закрытая задача не переоткрывается; сокращение брифа отказывает brief_too_long. Код и запись анализа не менялись."
role: ARCHITECT
scope: [docs/ARCHITECTURE.md]
---

Привести CT-AUTHORITY, CT-INDEPENDENCE и CT-BRIEF в docs/ARCHITECTURE.md в соответствие с реализацией ARCH-HARNESS-1, чтобы карта не обещала больше, чем код делает. Установлено: адаптера истории сообщений харнесса в этой композиции нет, поэтому message-основание и одобрение предложения не разрешаются и читаются как предложение, а document-основание проверяется по байтам; proofRuns требует существующей связи задачи в трассировке; сокращение брифа отказывает кодом brief_too_long. Зафиксировать это как границу и назвать, что нужно для положительного пути, не изобретая второй журнал.
