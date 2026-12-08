---
id: TASK-957
kind: task
title: "Починить фикстуру драйвера R-5 и перемерить кейс"
status: review
revision: 6
createdAt: 2026-12-08T12:49:29.418Z
updatedAt: 2026-12-08T12:51:30.740Z
boardId: task-mxep4t81-ymwg2u
nonScope: ["Не менять продукт, scripts/check-documentation.mjs, правило устаревания, запись анализа, state/ и :3080; не ослаблять проверку пропавшей зависимости."]
owner:
  kind: agent
  label: TESTER
  sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
preset: tester
reqIds: [R-5]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
sessions:
  - sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
    label: TESTER
    role: TESTER
    status: sleeping
---

Починить фикстуру драйвера R-5, не ослабляя правило: даты в фикстуре согласованы (дата проверки — сегодня, или git-дерево с коммитом тех же дат), чтобы «missing dependency» падал по делу, а healthy-состояние было зелёным. Перемерить кейс r-5-odnim-progonom… через case_run: зелёный на текущей сборке, evidence и testHash обновлены.
