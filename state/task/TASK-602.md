---
id: TASK-602
kind: task
title: "Фаза 0 наряда: пробы F3–F6 (research-first, proof-guard, delegation-brief, prompt-секции)"
status: done
revision: 4
createdAt: 2026-12-01T19:35:58.950Z
updatedAt: 2026-12-01T19:41:38.114Z
acceptance:
  - text: "F3: назван точный ключ allowPaths, семантика сопоставления (префикс/glob), роль завершающего слэша, значение по умолчанию и строка, где читается"
    done: false
  - text: "F4: описано, что делает shell-аудит proof-guard (deny/warn/лог), какие паттерны ловит, как выбирает агентов через roles, и заблокирует ли он мутирующие команды, если добавить roles.gatherer/reviewer/critic"
    done: false
  - text: "F5: показано, как сейчас рендерится required output в брифе, есть ли по-ролевая развилка, и названа точка подключения карты preset→секции"
    done: false
  - text: "F6: сказано, регистрирует ли designmap prompt-секцию с рецептом map_edit/map_lint и регистрирует ли proof-guard секцию с именем WRITE_SCOPE; если нет — где это место"
    done: false
  - text: "Каждый ответ с file:line; отдельно — что определить не удалось"
    done: false
boardId: task-mx53klxk-19v14t
chore: true
choreReason: "Фаза 0 утверждённого наряда «Поверхность промпта и её честность»: read-only пробы F3–F6, без них правки P2/P4 и линт делать нельзя."
nonScope: ["не править ни один файл", "не пересобирать пакеты и не трогать профиль", "не запускать сервер и не менять рабочее развёртывание"]
owner:
  kind: agent
  label: GATHERER
  sessionId: 56be17cb-91e8-460a-83ff-a6779e18fbf8
preset: gatherer
resultEvidence: ["F3: research-first.mjs:84, :127-135, :185; profile/cordis.patch.yml:916-918", "F4: proof-guard.mjs:362-400, :375, :263, :176-177; taskboard.mjs:908-931", "F5: orchestrator.mjs:623-656, :638-643; delegation-brief/lib/brief.mjs:61-121", "F6: designmap inject ['tools','commands']; proof-guard inject ['tools'], WRITE_SCOPE — префикс отказа :435", "прогоны ls/wc/git log — код 0; файлы не менялись"]
resultSummary: "F3–F6 сняты по коду с file:line. allowPaths — префиксы, по умолчанию пуст, абсолютный путь со слэшем молча не работает; shell-аудит proof-guard пишет запись, а не блокирует, и отбирает по имени пресета; required output в брифе зашит в orchestrator.mjs:638 без развилки; ни designmap, ни proof-guard не регистрируют раздел промпта."
role: GATHERER
scope: ["read-only: plugins/research-first/, plugins/proof-guard/, plugins/delegation-brief/, plugins/designmap/, scripts/audit-preset-composition.mjs"]
sessions:
  - sessionId: 56be17cb-91e8-460a-83ff-a6779e18fbf8
    label: GATHERER
    role: GATHERER
    status: sleeping
---

Ответить на четыре вопроса наряда с file:line, чтобы по ним можно было писать конфиг и линт без догадок. Read-only: ничего не править, ничего не запускать, что меняет состояние.
