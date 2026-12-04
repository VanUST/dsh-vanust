---
id: TASK-156
kind: task
title: "Изоляция тестов от живого журнала и зелёный proof"
status: done
revision: 5
createdAt: 2026-12-04T18:54:05.698Z
updatedAt: 2026-12-04T19:00:15.595Z
acceptance:
  - text: "state-merge-proof снова 23/23 (или объяснено, почему ожидание изменилось законно, с доказательством)."
    done: false
  - text: "Полный make test зелёный; make verify зелёный."
    done: false
  - text: "Ни один прогон тестов больше не пишет в живой state/: доказательство — журнал до и после прогона совпадает."
    done: false
boardId: task-mx9ce8sa-zcph3h
nonScope: ["Не править state/ руками", "Не перезапускать сервер", "Не менять правила приёмки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["Причина: state-merge запускал вторую regenerateViews после service.ready — гонка переписывала coverage/docs/index с новым generatedAt; оставлена одна генерация", "scripts/state-merge-proof.mjs — 5 прогонов подряд 23/23, exit 0", "Полный make test 143/143 (94 plugin, 32 acceptance, 17 proof, 6 quarantined из 149) exit 0", "Изоляция: sha256 state/events.jsonl до и после полного прогона совпадает (585b201e…), задач до 156 и после 156", "make verify 22/22; project-state 0.1.49 929d8fd0…"]
resultSummary: "Гонка в state-merge устранена: одна перегенерация проекций вместо двух, proof 5/5 по 23/23, полный make test 143/143. Изоляция тестов от живого журнала доказана совпадением sha журнала и числа задач до и после полного прогона."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/package.json, scripts/state-merge-proof.mjs, scripts/state-merge.mjs, tests/b22/, plugins/cc-dsh-project-state-0.1.49.tgz]
---

Вернуть полный зелёный прогон после ввода корня проекта и доказать, что тесты больше не пишут в живой журнал.

1. Воспроизведи `scripts/state-merge-proof.mjs` и назови, какое именно ожидание «второй прогон не меняет ни байта» нарушено и почему (путь корня, перегенерация проекций, время).
2. Исправь причину: тестовый прогон обязан работать в своём временном корне и не касаться `state/` проекта.
3. Докажи изоляцию: зафиксируй `sha256 state/events.jsonl` и число строк в `state/task/` до и после полного `make test` — должны совпасть.
4. `make test` и `make verify` — коды; перепакуй изменённое с подъёмом версии.

Верни: причина падения proof, что изменено, доказательство изоляции (два sha), коды прогонов, версии и sha архивов, что не проверено.
