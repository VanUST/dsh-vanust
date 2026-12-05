---
id: TASK-726
kind: task
title: "B13: подключить analysis_intake к allow-list и проверить монтаж"
status: done
revision: 6
createdAt: 2026-12-04T17:54:36.377Z
updatedAt: 2026-12-04T17:57:43.925Z
boardId: task-mx9a9r44-avvrqw
nonScope: ["Не менять код плагинов и архивы", "Не менять записи анализа и задачи", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-340]
resultEvidence: ["profile/cordis.patch.yml:516 — analysis_intake в families.orchestrator.allow; node scripts/audit-preset-composition.mjs: orchestrator granted 51 (было 50), покрытие 100%, gaps none; архитектор 22 без изменений", "tests/b13/intake.test.mjs — 5/5 exit 0; на копии профиля без строки (`sed` удаление) — 4/5, exit 1 с сообщением analysis_intake is missing from the root allow-list", "make verify — 22/22, documentation ok, exit 0; surface lint ok — 12 пресетов, 19 глобальных инструментов, 4 старых имени", "Зелёный прогон кейса mx9acmyj-ynooc-1: node docs/cases/drivers/t-live-intake.mjs — exit 0, 2/2, coveredCriterionIds I-1-C01…I-2-C03; красный mx9aclc3-k2ezn-1 на копии HEAD — exit 1"]
resultSummary: "Инструмент приёма подключён к allow-list корня (50 → 51, покрытие 100%) и защищён тестом, который падает при удалении строки. Кейс I-1/I-2 измерен: красный mx9aclc3 на копии HEAD (2/2 падают — нет draft/confirm/archive и нет строки в профиле), зелёный mx9acmyj (2/2, все шесть критериев). make verify 22/22."
role: BACKEND
scope: [profile/cordis.patch.yml, tests/b13/, Makefile]
---

Закрыть дефект «инструмент есть, а позвать его некому»: `analysis_intake` реализован, но не входит ни в один allow-list профиля, поэтому роль его не монтирует.

1. Добавить `analysis_intake` в allow-list корня (там, где `analysis_upsert`) и в allow-list оркестратора; решить, нужен ли он архитектору — и обосновать, если нет.
2. Прогнать `scripts/audit-preset-composition.mjs` и `make verify`: бюджет семейств/пресетов должен остаться в норме; если превышен — назвать число и что убрать.
3. Добавить в `tests/b13/intake.test.mjs` проверку, что у корневого пресета `analysis_intake` есть и что он отсутствует при удалении строки (тест, который умеет падать).
4. Вернуть: строки профиля, вывод аудита и `make verify` с кодами, число инструментов корня до/после, что не проверено.
