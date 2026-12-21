---
id: TASK-519
kind: task
title: "H06 — независимая приёмка инструкций и полномочий ролей"
status: done
revision: 8
createdAt: 2026-12-19T09:19:22.738Z
updatedAt: 2026-12-19T10:57:24.975Z
acceptance:
  - text: "Кейс H06 независимо измерен: red exit 1 на копии до H06, green exit 0 на текущем; все пункты AC-1 проверены; вердикт записан, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxu7gxf8-763b5e
chore: true
choreReason: "Независимая приёмка H06; не реализация требования."
nonScope: ["Не менять продукт, profile/, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h06-red-roles runId mxu86hw6-mw9z6-1 exit 1; max prefix 4794 B", "green runId mxu87kno-qhwht-1 exit 0; bytes 150729, maxPrefix 4410, prefixes 11, presets 133/1/0, audit 209/209/0, rH28 true", "case_gate task-mxu7b1ki-yu4ijz → ok true, blockers [], checked 72"]
resultSummary: "H06 независимо проверен: кейс docs/cases/h06-roles/roles.mjs; red на копии до H06 exit 1, green на текущем exit 0; проверены реальные роли, права CONTEXT/DOCS, отсутствие дублей Ponytail, UI-навыки, R-H28 и стоимость инструкций; case_gate без блокеров."
role: TESTER
scope: [docs/cases/]
---

Независимо проверь H06 (task-mxu7b1ki-yu4ijz, AC-1) и запиши кейс(ы) в docs/cases/h06-roles/: (1) реально загружаемые промпты, полномочия и навыки ролей сверены с пресетами (не статикой); проверь instrument/role checks (check-preset-configs, check-role-table, audit-preset-composition, check-prompt-budget); (2) Ponytail full/ultra не дублируются в profile/cordis.patch.yml; (3) UX/UI имеет ссылку на доступные UI-навыки по запросу (ui-testing, ui-design-system, visual-golden-tests, a11y-keyboard-audit, canvas-test-bridge); (4) CONTEXT read-only (write:false/edit:false), DOCS пишет, не всем дано право записи; (5) инструкции ревьюера содержат R-H28: сначала мнение по требованиям и результату, затем объяснение исполнителя; назвать дублирование правила, стоимость следующего изменения, новые сущности/зависимости, что удалить; без новых агентов/семейств моделей по умолчанию; (6) меры стоимости инструкций до/после (max prefix 4794→4410 B, файл 155771→150729 B) воспроизведены; (7) red на копии с прежним профилем (HEAD/до H06) exit 1 и green на текущем exit 0; запиши кейс purpose acceptance, automated, linkedTaskId task-mxu7b1ki-yu4ijz, покрытие AC-1, case_verify, case_gate. Продукт и профиль не меняй; верни runId, вывод, коды, case_gate и что не проверено.
