---
id: TASK-537
kind: task
title: "Проверка после перезапуска: версии, дрейф, виды"
status: done
revision: 5
createdAt: 2026-11-29T12:37:07.421Z
updatedAt: 2026-11-29T12:41:07.929Z
boardId: task-mx1tq8hq-hiaj9s
chore: true
choreReason: "Владелец перезапустил сервер: нужно подтвердить, что встали 0.1.27 и 0.1.57, дрейфа нет, а виды несут иерархию."
nonScope: ["Не останавливать и не перезапускать сервер.", "Не менять код и пакеты."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --check: drift null, plan [], appliedHead = HEAD 7d0c867, changedSinceApplied [].", "Профиль web: project-state 0.1.27, project-state-panel 0.1.57.", "Команда /state {\"op\":\"regenerate\"}: ok true, fresh true, wrote false, seq 3974, lag 0 — проекции уже свежие, сервер записал их при старте.", "state/views/index.json: 304 из 304 требований с полем initiative, generatedAt и lastSeq 3974; cases.json 37 880 B, 122 кейса.", "Порт 3080 слушает (pid 52500), корень отдаёт 401 — сервер жив и требует токен."]
resultSummary: "Перезапуск подтверждён: дрейфа нет, стоят 0.1.27 и 0.1.57, виды несут инициативу у всех 304 требований, индекс кейсов на месте — данные и код согласованы."
role: DEVOPS
scope: [state/views/]
---

Подтверди, что после перезапуска рабочего сервера 3080 установлены новые пакеты и состояние согласовано. Сделай: (1) node scripts/kit-update.mjs --check --json и покажи drift и план; (2) версии project-state и project-state-panel в профиле web; (3) перегенерируй виды командой состояния (op regenerate) против C:\\dsh-kit и покажи ответ (fresh/wrote, seq, generatedAt, файлы); (4) проверь в state/views/index.json, что поле initiative есть у всех требований, а cases.json на месте и непустой; (5) скажи, слушает ли 3080 и что отдаёт корень. Верни: drift, версии, ответ команды, числа по индексу, состояние порта.
