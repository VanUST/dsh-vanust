---
id: TASK-003
kind: task
title: "Коммит и пуш процедуры выдачи прав на пуш"
status: active
revision: 2
createdAt: 2026-12-02T14:12:29.847Z
updatedAt: 2026-12-02T14:12:30.240Z
boardId: task-mx67ggq5-upp8nx
chore: true
choreReason: "Процедура выдачи прав на пуш только что настроена впервые и стоила двух отказов; её надо зафиксировать в документе развёртывания, иначе следующий человек пройдёт те же грабли."
nonScope: ["код плагинов", "state/ и docs/analysis/", "перезапуск"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
preset: backend
role: BACKEND
scope: [rules/]
sessions:
  - sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
    label: BACKEND
    role: BACKEND
    status: active
---

Закоммитить и запушить документ с процедурой выдачи прав на пуш, доказав, что remote совпал с локальной вершиной и make verify зелёный.
