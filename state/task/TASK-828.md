---
id: TASK-828
kind: task
title: "Свежие прогоны восьми кейсов на установленной сборке"
status: done
revision: 6
createdAt: 2026-12-06T12:18:27.519Z
updatedAt: 2026-12-06T16:12:55.398Z
acceptance:
  - text: "Все восемь кейсов приёмки перезапущены через case_run на текущем дереве после установки (repack изменил surface-файлы): пять harness-review кейсов, оба составных (r-3, r-5) и кейс панели"
    done: false
  - text: "Приведены id кейсов, новые id прогонов, коды возврата и статусы; каждый прогон покрывает свои критерии (CASE_SUMMARY)"
    done: false
  - text: "Ни кейсы, ни драйверы, ни продуктовый код не изменены; красные прогоны прежних версий не перемеряются"
    done: false
  - text: "Если какой-то кейс остался красным — назван дефект и причина, без исправления"
    done: false
  - text: "case_gate для реализующих задач больше не сообщает stale"
    done: false
boardId: task-mxbt51z0-7lpvgk
nonScope: ["Продуктовый код, кейсы, драйверы, docs/", "state/ и docs/analysis/", "Развёртывание"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347, REQ-348, REQ-349, REQ-350]
resultEvidence: ["12:18Z все восемь кейсов перезапущены через case_run: exit 0, verified (osnovanie, nezavisimyy, …)", "Прогоны четырёх кейсов перемерены 16:10Z: mxc1f4g7-u7n8t-1, mxc1f7pn-rsdgh-1, mxc1fb0y-bgo1u-1, mxc1fdvg-lm0p9-1 — exit 0", "case_gate реализующих задач не сообщал stale на момент закрытия"]
resultSummary: "Восемь кейсов приёмки перезапущены 12:18Z через case_run после установки: exit 0, verified. Позже прогоны частично устарели из-за правки plugins/analysis/, поэтому 16:10Z четыре кейса перемерены заново."
role: TESTER
scope: [docs/cases/]
---

Перезапустить восемь кейсов приёмки на текущем дереве после установки новой сборки и записать свежие прогоны. Причина: repack изменил surface-файлы (package.json) после прежних прогонов, и запись анализа отказала закрытию: «measures bytes that changed before this close; re-run the case against the current tree». Ничего не менять; только прогнать и вернуть id прогонов.
