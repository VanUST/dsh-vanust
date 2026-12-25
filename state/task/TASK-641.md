---
id: TASK-641
kind: task
title: "R-H58/BACKEND — загрузка чатов: прямое чтение заголовка и кеш корпуса"
status: done
revision: 8
createdAt: 2026-12-22T12:38:37.906Z
updatedAt: 2026-12-22T13:27:14.985Z
acceptance:
  - text: "Названы diff, команды/вывод/коды, замер до/после или причина его отсутствия и что не проверено."
    done: false
boardId: task-mxyowoxz-1h6rws
nonScope: ["Не менять web-клиент, profile, state, product plugins, docs и :3080; не выводить секреты", "Не перезапускать :3080; проверка только на временном инстансе"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H58
reqIds: [R-H58]
resultEvidence: ["node --test .../dsh-session-query/test/corpus-cache.test.mjs -> tests 2 pass 2 fail 0", "case h16-... verified rev4, coveredCriterionIds AC-1/AC-2/AC-3; case_gate task-mxyowoxz-1h6rws ok true", "замер: persistence.list 38.51 ms, stat 0.67–1.23 ms; listSessions 43.88 ms -> 0.24 ms; readSession stat=1 list=0", "node docs/cases/h16-session-corpus/load.mjs -> exit 0 mxyqlr87-2n69g-1; red -> exit 1 mxyqkwap-rp6vt-1"]
resultSummary: "SessionCorpus.load читает заголовок одной сессии через stat без полного list; листинг корпуса кешируется и инвалидируется на session/created/session/event; оконное чтение не включено, так как существующий API отдаёт только полный валидный журнал. Замер на копии 28 сессий: stat 0.67–1.23 мс вместо list 38.51 мс, повторный листинг 0.24 мс; независимый кейс H16 verified rev4 (red 24b1d004 mxyqkwap-rp6vt-1, green mxyqlr87-2n69g-1); case_gate ok."
role: BACKEND
scope: [/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-session-query/, /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-session-persistence-jsonl/]
---

По ревью архитектора TASK-638 выполнить шаги 1–2 для R-H58 в установленном ядре DSH (не в ките): (1) в dsh-session-query load() читать заголовок одной сессии напрямую (findLog/readGenerationHeader) вместо полного листинга корпуса; кешировать листинг корпуса с корректной инвалидацией по появлению/записи сессии, чтобы новая сессия сразу была видна; (2) проверить, использует ли путь открытия чата оконное чтение SESSION_QUERY_READ_WINDOW_MAX, и включить его без изменения поведения истории. Сохранить существующие контракты и API; добавить/обновить тесты пакетов; проверить на временном инстансе/копии домашнего каталога, не останавливая :3080. Вернуть diff, команды/вывод/коды, замер до/после или объяснение почему замер отложен, что не проверено. Не менять web-клиент, profile, state, product plugins и :3080; не выводить секреты.
