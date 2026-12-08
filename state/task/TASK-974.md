---
id: TASK-974
kind: task
title: "Перепривязать кейс R-1 к задаче исправления и перемерить"
status: review
revision: 5
createdAt: 2026-12-08T14:32:36.769Z
updatedAt: 2026-12-08T14:40:17.353Z
acceptance:
  - text: "Кейс перепривязан к task-mxes8t0p-26j3x4 (BACKEND); красный — на копии сборки до правки с redSource wrong-product (драйвер падает на state 1), зелёный — на текущей сборке."
    done: false
  - text: "Кейс verified; возвращены runId красного и зелёного; case_gate для backend независим."
    done: false
  - text: "Продукт не менялся."
    done: false
boardId: task-mxest4fd-54gtko
nonScope: ["Не менять продукт, state/ и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Перепривязать кейс tri-sostoyaniya к задаче исправления task-mxes8t0p-26j3x4 и перемерить: красный на копии прежней сборки (0c11a1a) с redSource wrong-product, зелёный на текущей сборке, кейс verified. Вернуть оба runId.
