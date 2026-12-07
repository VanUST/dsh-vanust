---
id: TASK-596
kind: task
title: "Плагин read-once: повторное чтение отдаёт ссылку"
status: done
revision: 5
createdAt: 2026-11-30T08:34:45.845Z
updatedAt: 2026-11-30T08:47:32.948Z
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
resultArtifacts: [plugins/read-once/, plugins/cc-dsh-read-once-0.1.1.tgz]
resultEvidence: ["node plugins/read-once/proof/proof.mjs → PASS (27 checks), exit 0", "node plugins/read-once/proof/negative-control.mjs → proof FAIL, 7 красных строк; контроль PASS, exit 0", "make verify → exit 0"]
resultSummary: "Плагин @cc/dsh-read-once смонтирован в профиль после run-code-projection: второе чтение того же пути с тем же телом отдаёт строку-ссылку, полный текст пролит в .dsh/spill до её возврата. Первое чтение, изменённый файл, ошибка, чтение пролива и сессия без рабочего каталога не тронуты. Упакован 0.1.1, строка в inventory.json, абзацы в DEPLOYMENT.md и README; make verify зелёный."
role: BACKEND
scope: [plugins/read-once/, profile/cordis.patch.yml]
sessions:
  - sessionId: 82e8910e-e157-4768-acd4-a603a17438d7
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Сделать в ките C:\dsh-kit плагин @cc/dsh-read-once: второе чтение того же пути с тем же содержимым в той же сессии возвращает строку-ссылку на ранее выданный текст, а не тело файла. Первое чтение не меняется, ошибочный результат не трогается, полный текст доступен по пути из строки.
