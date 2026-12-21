---
id: TASK-550
kind: task
title: "Астра — источник changed для ревью в reply: архитектурное решение"
status: done
revision: 7
createdAt: 2026-12-21T10:35:28.943Z
updatedAt: 2026-12-21T11:01:12.227Z
acceptance:
  - text: "Архитектор вернул решение по источнику changed в reply с контрактом, полями, точками изменения и проверками; назвал, нужна ли запись нового/изменённого ARCH-решения."
    done: false
boardId: task-mxx52hg7-ycj0uz
chore: true
choreReason: "Архитектурный разбор пробела, найденного исполнителем при реализации R-H11/R-H23."
nonScope: ["Не менять файлы, план, анализа, state", "Не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["Ответ ARCHITECT (сессия 288ab808-b2bb-4e0d-9ffb-37abf4adf210): DECISION (а), WHY, PARTS THAT CHANGE (1–4), WHAT WOULD BREAK, MISSING FACTS", "Код подтверждён: service-writes.mjs:126–137 хранит baseCommit/baseline; workspace.mjs:32–87 уже имеет функции изменений/области/SHA-256; apply-command.mjs:84–91 сохраняет поля основания; apply-tools.mjs:520–533 читает pending.changed; views-render.mjs:429–451 ошибки пересечения и complete; state-service-views.mjs:26–32 читает UTF-8", "Решение ARCH-H-21 не меняется; контракт ask {messageId,text,brief,taskId?,snapshot} и reply reviewed/remarks; измерение measureReviewChanges; доля = R/D по текущим версиям; удалённые файлы отдельно"]
resultSummary: "Архитектор Astra выбрал вариант (а): ask/вопрос о ревью получает taskId, таскборд измеряет фактические изменения от baseCommit по области задачи; переданный список файлов не считается измерением; reply принимает reviewed/remarks; проекция считает долю только по пересечению с измеренными текущими файлами; ARCH-H-21 сохраняется, новый ARCH не нужен."
role: ARCHITECT
scope: ["plugins/taskboard/ — только чтение", "plugins/project-state/ — только чтение", "docs/analysis/harness-evolution.json — только чтение", "docs/ARCHITECTURE.md — только чтение"]
---

Разбери архитектурный пробел, найденный BACKEND при реализации R-H11/R-H23 по ARCH-H-21: фактическая разница от baseCommit по области работы в пути reply не вычисляется, потому что вопрос архитектору не содержит ссылки на задачу; `changed` принимается из переданного снимка. Реши, как правильно: (a) добавить штатный идентификатор задачи/работы в вопрос и вычислять changed по baseCommit; (b) другой существующий владелец/источник; (c) принять снимок с явной пометкой, что это не измерение. Сравни с требованием: версия файла SHA-256, expectedFiles не доказательство, доля просмотра по уникальным файлам текущей версии; не создавать второй журнал. Верни решение с контрактом, полями, точками изменения и проверками; укажи, нужно ли изменить ARCH-H-21 или достаточно уточнения. Только чтение, ничего не меняй.
