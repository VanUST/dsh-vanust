---
id: TASK-690
kind: task
title: "Проверить, что карта находит перекрытие заметок"
status: done
revision: 6
createdAt: 2026-12-04T09:57:24.936Z
updatedAt: 2026-12-04T10:03:50.158Z
acceptance:
  - text: "Старая проверка пропускает перекрытую заметку; новая на той же странице называет перекрытие. Показать команды, выход и отпечатки входов."
    done: false
boardId: task-mx8t84jp-sjazn9
chore: true
choreReason: "Оркестратор не может выполнять команды; нужна проверка исходного кода до правки страницы."
nonScope: ["Не редактировать дерево, не менять установку, не запускать сервер."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node /tmp/dm-proof/map-lint.mjs /tmp/dm-proof/old/src/page-tools.mjs /tmp/dm-proof/old-pages workflow → 100/100, 0 замечаний, код 0", "node /tmp/dm-proof/map-lint.mjs /tmp/dm-proof/new/src/page-tools.mjs /tmp/dm-proof/new-pages workflow → 82/100, t2 перекрывает n2 на 162×56, код 0", "/tmp/dm-proof/input/workflow.excalidraw: b194fa4fd270458a200551ddd77a8a03bd17f62b696811d928f334728fa9aaf6"]
resultSummary: "Исходная страница сохранена. Старая проверка пропускает перекрытие; проверка из рабочего дерева называет его."
role: BACKEND
scope: ["Чтение исходников plugins/designmap и страницы workflow; временная копия вне дерева."]
---

Подтвердить дефект на исходной странице и исправление в исходном коде. Перед изменением страницы сохранить её копию вне дерева для заключительного сравнения.
