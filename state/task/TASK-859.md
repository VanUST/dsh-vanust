---
id: TASK-859
kind: task
title: "Фикс: привязка к задаче пишет контракт вызова в строку"
status: done
revision: 5
createdAt: 2026-12-06T18:33:25.722Z
updatedAt: 2026-12-06T18:42:39.375Z
boardId: task-mxc6izr2-17jnd6
nonScope: ["Клиент панели, ядро состояния и таскборд (кроме использования существующих полей) — не менять", "Живой сервер 3080 и установленный дом не трогать", "Не менять поведение создания задачи (ветка без taskId)"]
owner:
  kind: agent
  label: BACKEND
  sessionId: ab9b8135-411c-4aff-bf08-ec405e2b680d
preset: backend
reqIds: [REQ-348]
resultEvidence: ["node .dsh/tmp/attach-contract-proof.mjs — 13/13 PASS, EXIT=0: строка получает title/objective/scope/nonScope/constraints вызова; неизменённый критерий сохраняет done; бриф ребёнку называет новый заголовок и цель", "Тот же прогон на оркестраторе из HEAD (detached worktree) — 2/13, 11 FAIL, EXIT=1: бриф называет прошлую работу", "node --test plugins/orchestrator/test/session-reuse.test.mjs — 5/5, EXIT=0; новый случай падает на копии orchestrator.mjs из HEAD (EXIT=1)", "node --test \"plugins/orchestrator/test/*.test.mjs\" — 111 pass, 1 fail (architect-consult-gate.test.mjs:201, падает и с HEAD при том же дереве — чужая незакоммиченная работа)", "node scripts/check-boundaries.mjs --check → gate ok, exit 0"]
resultSummary: "Привязка к существующей задаче пишет в строку контракт вызова (title, objective, acceptance, scope, nonScope, constraints), бриф рендерится из обновлённой строки — специалист получает новый бриф, а не прошлый. Проверки объёма и oracle судят по записываемому контракту, ревизия берётся из updated.task. Доказано на настоящем таскборде и оркестраторе (13/13 против 2/13 на HEAD), тест 5/5, красный на копии из HEAD."
role: BACKEND
scope: [plugins/orchestrator/]
sessions:
  - sessionId: ab9b8135-411c-4aff-bf08-ec405e2b680d
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Починить баг: delegate_task с taskId выбрасывает контракт вызова, и специалист получает прошлый бриф.

Причина (установлена): в ветке привязки plugins/orchestrator/orchestrator.mjs:1719–1732 в строку задачи пишутся только status/role/preset/priority/owner, а бриф рендерится из строки (title/objective/acceptance, :779–788). Переданные в вызове title, objective, acceptance, scope, nonScope, constraints молча отбрасываются — специалист видит тот же бриф и отвечает отчётом о той же работе.

Решение (принято): привязка ОБНОВЛЯЕТ строку контрактом вызова, а не отказывает — так специалист получает ровно то, что сказал оркестратор, и не нужно помнить порядок «сначала task_update». Обновление идёт тем же taskboard.update и оставляет событие в истории строки.

Сделай:
1. В ветке привязки добавь в patch поля вызова, когда они даны: title, objective, acceptance (критерии), scope, nonScope, constraints. Критерии сливаются по существующему правилу таскборда (флаги done у неизменённых сохраняются). Пустые/непереданные поля не затирают строку.
2. Проверку столкновения объёма (:1714) и гейт oracle (:1717) веди по тому контракту, который будет записан: если scope/acceptance переданы в вызове — по ним, иначе по строке. Если из-за этого вызов начнёт отказывать там, где раньше проходил, назови это в отчёте как ожидаемое ужесточение.
3. Ревизию для последующих вызовов (linkChild/touchAgent) бери из updated.task, а не из старой строки.
4. Тест: в plugins/orchestrator/test/session-reuse.test.mjs добавь случай, который подаёт в вызове title/objective/acceptance, ОТЛИЧНЫЕ от строки, и проверяет, что (а) строка обновилась, (б) бриф, отданный sendMessage, содержит новый objective и новый title, (в) флаги done у неизменённых критериев целы. Сейчас этот случай зелёный при баге — сделай его красным на копии orchestrator.mjs из HEAD (git show) и зелёным после правки.
5. Прогони node --test plugins/orchestrator/test/session-reuse.test.mjs и приведи вывод и код возврата; отдельно — красный прогон на копии.
