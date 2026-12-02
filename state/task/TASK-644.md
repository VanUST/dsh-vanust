---
id: TASK-644
kind: task
title: "Фикс схемы: task_update объявляет scope дважды"
status: done
revision: 8
createdAt: 2026-12-02T12:57:21.107Z
updatedAt: 2026-12-02T13:05:09.527Z
boardId: task-mx64rt5i-145plh
chore: true
choreReason: "Дефект схемы инструмента task_update: ключ scope объявлен дважды (массив и строка), строка затеняет массив — обновить список scope через инструмент нельзя."
nonScope: ["task_close/task_cancel scope", "профиль и промпт", "развёртывание"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["taskboard.mjs: scope объявлен один раз как oneOf([array, string 'workspace']); страховка в сборке patch не даёт строке уехать в колонку; taskboard 0.1.108", "пруф /tmp/schema-scope-proof.mjs: 9 PASS, EXIT 0 — список обновляется, межчатовая правка от корня проходит, ребёнок workspace_scope_child, строка маршрута не в колонке", "красный на копии без объединения: 2 падения (root widening, workspace_scope_child), EXIT 1", "тесты taskboard пофайлово: 13/14 файлов зелёные, красный только чужой panel-navigation", "tarball 0.1.108 несёт union-объявление"]
resultSummary: "Схема task_update исправлена: scope объявлен один раз и принимает массив либо строку 'workspace' (oneOf), маршрут корня к чужой задаче восстановлен, строка маршрута не попадает в колонку. Пруф 9 PASS, красный на копии без объединения, taskboard 0.1.108."
role: BACKEND
scope: [plugins/taskboard/]
---

Убрать двойное объявление ключа scope в схеме task_update (остаётся массив), доказать, что обновление scope проходит, и что close/cancel с scope workspace не сломаны. Перепаковать taskboard.
