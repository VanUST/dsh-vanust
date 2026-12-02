---
id: TASK-596
kind: task
title: "Плагин read-once: повторное чтение отдаёт ссылку"
status: done
revision: 4
createdAt: 2026-11-30T08:34:45.845Z
updatedAt: 2026-12-02T12:59:07.229Z
acceptance:
  - text: "AC-1: второе чтение того же пути с тем же содержимым возвращает строку со ссылкой, а не тело"
    done: false
  - text: "AC-2: полный текст доступен по пути из строки (пролит на диск до возврата строки)"
    done: false
  - text: "AC-3: первое чтение в сессии не меняется; ошибочный результат и файл из каталога пролива не трогаются"
    done: false
  - text: "AC-4: proof/ показывает красный прогон без правила и зелёный с ним"
    done: false
  - text: "AC-5: make verify зелёный"
    done: false
boardId: task-mx30ieot-9llsv4
nonScope: [plugins/tail-pruner/, plugins/tool-families/, scripts/, state/, docs/analysis/]
owner:
  kind: agent
  label: BACKEND
  sessionId: 82e8910e-e157-4768-acd4-a603a17438d7
preset: backend
reqIds: [REQ-320]
role: BACKEND
scope: [plugins/read-once/, profile/cordis.patch.yml]
---

Сделать в ките C:\dsh-kit плагин @cc/dsh-read-once: второе чтение того же пути с тем же содержимым в той же сессии возвращает строку-ссылку на ранее выданный текст, а не тело файла. Первое чтение не меняется, ошибочный результат не трогается, полный текст доступен по пути из строки.
