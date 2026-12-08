---
id: TASK-960
kind: task
title: "Сверить панель и чтение без клиента на трёх состояниях"
status: done
revision: 8
createdAt: 2026-12-08T13:14:24.712Z
updatedAt: 2026-12-08T13:32:28.382Z
acceptance:
  - text: "Для каждого из трёх состояний приведено, что видит панель и что говорит coverage.json/запись, с цитатой."
    done: false
  - text: "Кейс записан через case_record: три состояния, ожидаемое и фактическое."
    done: false
  - text: "Продукт и state/ рабочего пространства не изменены; расхождение оформлено дефектом с шагами."
    done: false
boardId: task-mxeq0sjs-z2dmpk
nonScope: ["Не менять продукт, state/ рабочего пространства и :3080; не переписывать client.js и кейсы под результат."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-1, R-2]
resultEvidence: ["Драйвер docs/cases/drivers/pv-three-states-coverage.mjs: exit 1, 3/4, прогон mxeq5i2y-n04tr-1", "Кейс tri-sostoyaniya-panel-protiv-coverage-i-zapisi: failing rev 2, linked task-mxeq0sjs-z2dmpk, testHash c7ef194…", "Таблица: состояние 1 (run.json удалён) — панель proven, coverage verified, запись proven; библиотека кейсов RUN_ARTIFACT_MISSING; состояния 2 и 3 совпадают"]
resultSummary: "Три состояния сверены на копии: состояния 2 (критерий изменён — unverified и not covered) и 3 (сборка неизвестна) совпадают; состояние 1 — расхождение: у принятого прогона удалён файл вывода, но панель, coverage.json и запись говорят «доказано», а RUN_ARTIFACT_MISSING знает только библиотека кейсов. Кейс failing 3/4; дефект не исправлен — это пример ожидания, которого нет в критериях R-1."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

На копии рабочего пространства проверить три состояния на двух возможностях: недоступный материал прогона, изменённый критерий (потеря действующего покрытия), отсутствие сведений о сборке. Для каждого: что видит панель (текущий client.js) и что говорит чтение без клиента (coverage.json и запись). Выход — таблица «состояние: панель / запись / совпадает ли», кейс через case_record, при расхождении — дефект с шагами. Продукт не менять.
