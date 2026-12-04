---
id: TASK-082
kind: task
title: "D6 Проверочный экземпляр на 3082 и снимки панели"
status: done
revision: 10
createdAt: 2026-12-04T08:10:39.039Z
updatedAt: 2026-12-04T16:51:18.413Z
boardId: task-mx8pess7-nr6f38
chore: true
choreReason: "Нужен проверочный экземпляр на соседнем порту, чтобы смотреть панель нового клиента без перезапуска живого сервера."
nonScope: ["Не трогать живой 3080 и его сессии", "Не менять код репозитория", "Не трогать ~/.dsh кроме чтения"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 222f2acd-5330-4238-beea-f189596b7324
preset: devops
resultEvidence: ["node scripts/accept-task.mjs --id task-mx8pess7-nr6f38"]
resultSummary: "work complete, acceptance via installed build"
role: DEVOPS
scope: [reports/verify-3082/]
sessions:
  - sessionId: 222f2acd-5330-4238-beea-f189596b7324
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Поднять проверочный экземпляр на соседнем порту из копии и снять панель глазами.

1. Скопировать дерево и дом в `/tmp/dsh-verify/repo` и `/tmp/dsh-verify/home` — копия, не живой дом.
2. Поднять экземпляр установленным запускатором с копией дома: `DSH_HOME=/tmp/dsh-verify/home ~/.dsh/bin/dsh web --port 3082` (флаги уточнить по `--help`). Живой 3080 не трогать.
3. Записать код ответа на `http://127.0.0.1:3082`.
4. Снять панель существующим драйвером снимков (`docs/cases/drivers/t-live-panel-p-proof.mjs`, примеры в `reports/t-live/`) против 3082; PNG в `reports/verify-3082/`.
5. Если драйвер привязан к 3080 — назвать это и снять снимки доступным способом.
6. Погасить экземпляр после снимков; сказать, что осталось запущенным.

Ответ: код ответа на 3082, пути к PNG, что видно на панели (требования, долг, карантин, Mutation, чип «ждёт решения», расхождение сборки), что не удалось. Верни сводку в задачу.
