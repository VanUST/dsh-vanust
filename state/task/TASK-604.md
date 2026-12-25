---
id: TASK-604
kind: task
title: "TESTER — проверить исправление зависания taskboard тестами"
status: cancelled
revision: 7
createdAt: 2026-12-21T16:50:29.785Z
updatedAt: 2026-12-21T17:01:34.359Z
acceptance:
  - text: "Названы команды, вывод и exit code тестов taskboard и проверки повторного чтения без записи; исчезнувший ребёнок по-прежнему даёт blocked."
    done: false
boardId: task-mxxig9ag-9yz5gr
chore: true
choreReason: "Проверка исправления зависания taskboard после жалобы владельца; только запуск тестов."
nonScope: ["Не менять код, профиль, state, docs; не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
---

Проверить исправление регрессии производительности taskboard (plugins/taskboard/lib/service-restore.mjs, service-storage.mjs): 1) запустить `node --test plugins/taskboard/test/child-end-rule.test.mjs`; 2) запустить весь набор тестов taskboard `node --test plugins/taskboard/test/*.test.mjs` (если оболочка не раскрывает glob — перечислить файлы через find/glob); 3) дополнительно коротким node-скриптом во временном каталоге проверить, что повторные чтения service.get/list/agents без исчезнувших детей не создают запись/блокировку доски и не сбрасывают кэш (например, измерить, что файл taskboard.events.ndjson не меняется и второй get быстрый), а при childLiveness 'gone' задача всё ещё переходит в blocked. Не менять продуктовый код, docs, state, профиль; не перезапускать :3080. Верни команды, вывод, exit code и что не проверено.
