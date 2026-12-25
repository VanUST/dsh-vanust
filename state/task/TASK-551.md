---
id: TASK-551
kind: task
title: "H08 — служба документов: копирование и безопасный Overview"
status: done
revision: 7
createdAt: 2026-12-21T10:40:37.468Z
updatedAt: 2026-12-24T10:23:51.551Z
acceptance:
  - text: "clipboard собирает разрешённые документы с объёмом и пропусками, исключает analysis/cases/бинарные/секреты/внешние symlink, не пишет текст на диск; пустой выбор не означает все."
    done: false
  - text: "overview возвращает html|null и text/sources/missing из разрешённых материалов; данные экранированы; старые карты не изменены; общие правила имеют одного владельца."
    done: false
  - text: "Тесты project-state/designmap проходят; названо что не проверено; panel/profile/docs/state/:3080 не затронуты."
    done: false
boardId: task-mxx5936n-p4nckm
nonScope: ["Не менять plugins/project-state-panel/ (интеграция панели отдельно), plugins/analysis/, plugins/taskboard/, profile/, docs/, state/", "Не перезапускать :3080; не удалять старые карты; не писать подготовленный текст на диск; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H39, R-H40]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/project-state/lib/, plugins/project-state/index.mjs, plugins/designmap/src/pages.mjs, plugins/designmap/src/command.mjs]
---

По ARCH-H-21 и проекту Astra реализовать серверную часть H08 (R-H39, R-H40): вынести общие правила подготовки документов из plugins/designmap/src/pages.mjs в plugins/project-state/lib/docs-handoff.mjs рядом с реестром и предоставить публичный серверный экспорт; добавить операции /docs clipboard и overview на стороне службы (без панели): clipboard {scope:'all'|'selected', selected?:string[]} → {ok,text,copied:[{path,bytes}],skipped:[{path,reason}],totalBytes,redactedLines}; overview → {ok,html:string|null,text,sources,missing}. Правила: корень проекта берётся из вызова, не из запроса; разрешённый перечень документов — из реестра/серверных правил; исключить docs/analysis, docs/cases, двоичные, секретные файлы и запрещённые пути; проверять фактический путь с учётом символических ссылок (не только строковый префикс); строки с распознанными секретами скрывать целиком, при сомнении исключать документ с причиной; текст с названиями документов и разделителями, ничего не писать в журнал/чат/каталог; пустой выбор не превращать в «все документы»; overview строить из разрешённых проектных материалов, данные экранировать, безопасная генерация как в designmap/pages.mjs; старые карты не удалять и не менять; файловый экспорт designmap оставить отдельным потребителем общих правил. Тесты project-state/designmap; вернуть команды/вывод/коды и что не проверено. Не менять panel (там UX), profile, docs, state/, :3080.
