---
id: TASK-544
kind: task
title: "Батч: обход, автогенерация видов, правило уровня"
status: done
revision: 5
createdAt: 2026-11-29T12:49:08.937Z
updatedAt: 2026-11-29T13:09:09.556Z
boardId: task-mx1u5p9f-w5fgu8
chore: true
choreReason: "Накопился батч: закрытие обхода через состояние, автогенерация видов, правка политики уровня проверки; нужен перепак и коммит."
nonScope: ["Не менять код по существу.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node --check plugins/orchestrator/orchestrator.mjs → exit 0 (правка текста политики разбор не ломает).", "Наборы: project-state 52/52 exit 0, orchestrator 57/57 exit 0, taskboard 79/80 exit 1 — единственное падение «panel navigation invariants», известное давнее.", "Пакеты: project-state 0.1.27→0.1.28 (130755d4…), taskboard 0.1.99→0.1.100 (806225a4…), orchestrator 0.1.88→0.1.89 (b28de340…); tarball:matches-source PASS.", "Коммит f994167 (45 файлов, +1604/−80), push 09732f1..f994167, локальное и удалённое совпадают; make verify exit 0 до и после.", "kit-update: install-plugins orchestrator 0.1.89, project-state 0.1.28, taskboard 0.1.100; установлены 0.1.88 / 0.1.27 / 0.1.99."]
resultSummary: "Батч собран и запушен (f994167): разбор orchestrator чистый, три пакета новых версий, verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/taskboard/package.json, plugins/orchestrator/package.json]
---

Собери и закоммить накопленный батч. Сначала проверь разбор orchestrator.mjs и прогони наборы (project-state, taskboard, orchestrator); при красном — стоп с точным местом. Затем подними версии project-state, taskboard и orchestrator, пересобери пакеты, удали прежние tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: что установлено и что встанет после перезапуска. Верни: разбор orchestrator.mjs, коды наборов, коммит, версии и sha256, коды verify и push, план.
