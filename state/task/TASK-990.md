---
id: TASK-990
kind: task
title: "A/B: статичное окно и скорость смены статусов"
status: review
revision: 4
createdAt: 2026-12-08T16:48:28.489Z
updatedAt: 2026-12-08T16:59:23.113Z
acceptance:
  - text: "Статичное поведение проверено независимо: драйвер в docs/cases/drivers/, красный на прежнем client.js (e10c8e45…) и зелёный на новом (2ccf77e4…); кейс verified, привязан к задаче."
    done: false
  - text: "A/B на скорость с идентичной задачей: одна и та же последовательность смен статуса (одинаковый набор строк) на прежнем и новом client.js; измерены общее время, время на смену, число прерываний (переезд строки, ожидание, уведомление)."
    done: false
  - text: "Числа и условия приведены; продукт не менялся."
    done: false
boardId: task-mxexo1wa-erdg9r
nonScope: ["Не менять продукт, state/ и :3080; не переписывать кейс под результат."]
owner:
  kind: agent
  label: TESTER
  sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
sessions:
  - sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
    label: TESTER
    role: TESTER
    status: sleeping
---

Независимо проверить статичное окно состояний и снять A/B на скорость с идентичной задачей: перенести драйвер в docs/cases/drivers/, снять красный на прежнем client.js и зелёный на новом, перевести кейс в automated verified; затем на одном стенде прогнать одну и ту же последовательность смен статуса на прежнем и новом клиенте и сравнить время и прерывания.
