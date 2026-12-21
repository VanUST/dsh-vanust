---
id: TASK-518
kind: task
title: "H06 — инструкции, полномочия и навыки ролей"
status: done
revision: 8
createdAt: 2026-12-19T09:14:48.446Z
updatedAt: 2026-12-19T10:21:05.331Z
acceptance:
  - text: "Промпты, полномочия и навыки всех ролей сверены с реально загружаемыми; дублирования Ponytail full/ultra нет; web-quality-skills доступны UX/UI по запросу; CONTEXT читает, DOCS пишет; меры стоимости до/после записаны; инструкции проверяющего содержат мнение до объяснения, дублирование, стоимость следующего изменения и что удалить; названо непроверенное."
    done: false
boardId: task-mxu7b1ki-yu4ijz
nonScope: ["Не менять docs/, docs/cases/, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не перезапускать :3080; не менять требования R-H01–R-H32 и решения ARCH-H-1–16", "Не добавлять новых агентов и семейств моделей по умолчанию"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H15, R-H16, R-H28]
resultEvidence: ["check-prompt-budget: max 4410 B, 11 prefixes, exit 0; check-preset-configs 133 validated/1 unverifiable/0 refused; check-role-table ok; audit-preset-composition files 210 decoded 210 unreadable 0", "node --test plugins/role-model/test/*.test.mjs plugins/orchestrator/test/*.test.mjs → 154/154 pass, exit 0", "Кейс h06-realnye-roli-prava-navyki-ux-ui-r-h28-i-stoimost-instruk: red /tmp/h06-red-roles mxu86hw6-mw9z6-1 exit 1; green mxu87kno-qhwht-1 exit 0; case_gate ok true blockers []"]
resultSummary: "H06 выполнен: профиль почищен от дублей Ponytail, ревьюеру добавлены инструкции R-H28, UX/UI получил ссылки на UI-навыки по запросу, CONTEXT read-only, DOCS пишет; проверки профиля и тесты 154/154; независимый кейс H06 зелёный."
role: BACKEND
scope: [profile/cordis.patch.yml, plugins/skills/, plugins/role-model/, plugins/orchestrator/]
---

Выполни H06 по HARNESS-PLAN.md: сверь реально загружаемые промпты, полномочия и навыки всех ролей с работающими пресетами (не подменяй измерение статикой). Убери дублирование Ponytail full/ultra; web-quality-skills давать UX/UI по запросу; CONTEXT оставить на чтении, DOCS пишет; не давать всем право записи; сними меры стоимости инструкций до и после. По R-H28 добавь в инструкции проверяющего: сначала сформировать мнение по требованиям и результату, затем читать объяснение исполнителя; ревью называет дублирование правила, стоимость следующего похожего изменения, новые сущности и зависимости и что удалить; без новых агентов и семейств моделей по умолчанию. Если профиль/навыки меняются — правь profile/cordis.patch.yml и plugins/skills (и связанные файлы в области), сохрани безопасность и обязательные проверки; не меняй docs, docs/cases, state, запись анализа, HARNESS-PLAN; :3080 не перезапускай. Запусти доступные тесты/проверки профиля и верни команды/вывод/коды возврата и что не проверено.
