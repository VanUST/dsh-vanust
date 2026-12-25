---
id: TASK-617
kind: task
title: "DOCS — записать условие работы об альтернативном порте"
status: done
revision: 7
createdAt: 2026-12-22T10:15:53.427Z
updatedAt: 2026-12-22T11:59:32.734Z
acceptance:
  - text: "Назван добавленный текст, путь и что не проверено."
    done: false
boardId: task-mxyjt4c9-7fo1p6
chore: true
choreReason: "Владелец попросил записать постоянное условие работы; файл правил принадлежит роли DOCS."
nonScope: ["Не менять другие файлы, профиль, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["git diff -- rules/DEPLOYMENT.md показывает только добавленный пункт 10", "node scripts/check-documentation.mjs: проверки rules/DEPLOYMENT.md PASS; общий exit 1 из-за посторонних существующих замечаний (TMP_ARCH_OUTPUT.md, README.md, AGENTS.md, docs/OWNER-BRIEF.md, docs/archive/PLAN.md)"]
resultSummary: "В rules/DEPLOYMENT.md раздел 6 добавлен пункт 10: новый живой инстанс проверяется на альтернативном порту с собственным одноразовым DSH_HOME и профилем; :3080 для проверки не останавливается; после проверки останавливается только временный процесс."
role: DOCS
scope: [rules/DEPLOYMENT.md]
---

В rules/DEPLOYMENT.md, в разделе «6. Rules you must not break while operating this», добавить пункт 10: рабочий инстанс :3080 никогда не останавливается для проверки; новая живая версия проверяется на отдельном инстансе на альтернативном порту с собственным одноразовым DSH_HOME/профилем, после проверки останавливается только временный процесс. Другие файлы и правила не менять. Вернуть фрагмент файла и путь.
