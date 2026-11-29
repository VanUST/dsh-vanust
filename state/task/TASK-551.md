---
id: TASK-551
kind: task
title: "Что установилось после перезапуска на работающего агента"
status: done
revision: 4
createdAt: 2026-11-29T13:09:09.209Z
updatedAt: 2026-11-29T13:10:35.426Z
boardId: task-mx1uvfhh-8bypu8
chore: true
choreReason: "Перезапуск пришёлся на работающего субагента: нужно понять, что установилось и не осталось ли недоделанной правки."
nonScope: ["Не менять код и пакеты.", "Не останавливать сервер."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
resultEvidence: ["kit-update --check: ok true, drift null, plan [], appliedHead = HEAD f994167; сервер жив на 3080, корень 401.", "Установлены: orchestrator 0.1.89, project-state 0.1.28, taskboard 0.1.100, project-state-panel 0.1.57, test-cases 0.1.46.", "В установленном test-cases INTAKE_TOOLS без case_update (пять глаголов), в исходнике — с ним: пакет не пересобран, единственный tgz 0.1.46 от 28.11.", "check-portability: [FAIL] tarball:matches-source для test-cases (test-cases.mjs и README отличаются от пакета).", "Незакоммичено 44 записи: test-cases, тест панели, профиль, кейсы вкладки плана, новый кейс про права, запись анализа panel-hierarchy, строки состояния."]
resultSummary: "Перезапуск прошёл без дрейфа и без поломки состояния, но половина правки не доехала: test-cases не пересобран, поэтому права case_update у оркестратора нет, хотя профиль его разрешает."
role: DEVOPS
scope: [.tmp/post-restart/]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Проверь состояние развёртывания после перезапуска, который пришёлся на работающего субагента. Сделай: (1) node scripts/kit-update.mjs --check --json и покажи drift и план; (2) версии установленных пакетов orchestrator, project-state, taskboard, project-state-panel, test-cases; (3) покажи строку INTAKE_TOOLS из установленного test-cases — попал ли туда case_update; (4) перечисли незакоммиченные файлы рабочего дерева и скажи, чьи это правки по смыслу; (5) проверь, что сервер отвечает и на каком порту. Верни: drift, версии, строку глаголов, список незакоммиченного, состояние порта.
