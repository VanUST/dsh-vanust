---
id: TASK-527
kind: task
title: "H08 — Передача документов и обзор проекта"
status: done
revision: 8
createdAt: 2026-12-19T10:47:56.258Z
updatedAt: 2026-12-19T11:01:43.728Z
acceptance:
  - text: "Копирование документов показывает объём и пропуски, защищает секреты; слепая передача понятна внешнему агенту; Overview изолирован, без скриптов/сети/хранилища/команд, имеет текстовую замену; старые карты сохранены как данные; обязательные связи сняты только с заменой; проверки названы."
    done: false
boardId: task-mxuamsln-nkowqq
nonScope: ["Не менять plugins/project-state-panel/, plugins/project-state/ (область H07)", "Не менять DSH, профиль, :3080, state/, docs/analysis/harness-evolution.json, docs/cases/, HARNESS-PLAN.md", "Не менять требования R-H01–R-H32 и решения ARCH-H-1–16; ничего не удалять"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H17, R-H18, R-H20]
resultEvidence: ["node --test plugins/designmap/test/*.test.mjs → 53/53 pass, exit 0", "Кейс h08-staticheskiy-overview-i-slepaya-peredacha-dokumentov-che: red /tmp/h08-red-docs mxub0uum-lx3h7-1 exit 1; green mxub0xvv-t91a3-1 exit 0; case_gate ok true blockers [] checked 73", "docs/cases/h08-docs/overview-copy.mjs; plugins/designmap/src/pages.mjs, command.mjs, index.js"]
resultSummary: "H08 реализован: designmap overview строит статическую страницу Overview и текстовую замену из существующих документов; copy-docs копирует разрешённые документы с объёмом, пропусками, маскировкой секретов и запретом выхода из проекта; старые карты сохранены; независимый кейс зелёный, case_gate без блокеров."
role: BACKEND
scope: [plugins/designmap/, plugins/skills/, docs/]
---

Выполни H08 по HARNESS-PLAN.md: зависимость H03; общую панель согласовать с H07, но не менять plugins/project-state-panel/ в этой задаче. Сначала осмотри текущие механизмы передачи документов, designmap и страницу обзора. Реализуй: (1) копирование всех разрешённых и выбранных документов с объёмом, пропусками и защитой секретов; проверь слепую передачу внешнему агенту — он называет владельца правила, связи и способ проверки; (2) проектную HTML-страницу Overview вместо обязательной designmap: изолированное статическое содержимое, без скриптов, сети, хранилища и команд; читаемая текстовая замена при ошибке; страница не второй источник; старые карты доступны как данные и не удаляются; (3) снимай обязательные связи и проверки только вместе с рабочей заменой; ничего не удаляй; (4) тесты/проверки на объём/пропуски/секреты, изоляцию страницы, текстовую замену, сохранность старых карт. Не меняй DSH, профиль, :3080, state/, docs/analysis, docs/cases, HARNESS-PLAN, требования и решения. Верни изменения, команды/вывод/коды и что не проверено.
