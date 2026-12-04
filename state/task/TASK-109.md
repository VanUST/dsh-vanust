---
id: TASK-109
kind: task
title: "Починить гейты закрытия: класс, критерии, shell-резолюция"
status: done
revision: 7
createdAt: 2026-12-04T16:33:40.243Z
updatedAt: 2026-12-04T16:51:13.790Z
acceptance:
  - text: "Каждое из четырёх расхождений закрыто тестом, который падает на текущем коде и проходит после правки; выводы команд и коды возврата в ответе."
    done: false
  - text: "task_update меняет changeClass; закрытие видит новый класс."
    done: false
  - text: "Классификатор при закрытии меряет файлы задачи по её scope; строка с L1 и чужой L2-работой в дереве закрывается, а честная L2, объявленная L1, по-прежнему отвергается."
    done: false
  - text: "Гейт критериев засчитывает coveredCriterionIds и по-прежнему отказывает, если ни один приемлемый кейс не назвал критерий."
    done: false
  - text: "shellResolution без actorPreset больше не проходит; BACKEND-пресет получает task_close; accept-task передаёт резолюцию флагом."
    done: false
  - text: "Перепакованы три плагина с поднятыми версиями, check-portability и make verify зелёные; установка не выполнялась."
    done: false
boardId: task-mx97dojm-iackwc
nonScope: ["Не менять политику поверхности кейсов и библиотеку прогонов", "Не устанавливать архивы в профиль и не перезапускать 3080", "Не закрывать старые строки review и не откатывать чужие изменения", "Не менять docs/ARCHITECTURE.md — это зона архитектора"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-016]
resultEvidence: ["plugins/taskboard/taskboard.mjs:2702–2708 — update применяет changeClass, недопустимое значение даёт change_class_invalid; :3985–4001 — класс при закрытии считается по файлам задачи после baseline-фильтра; :1218–1237 — shellResolution всегда требует совпадающий actorPreset, actor human — исключение", "plugins/test-cases/test-cases.mjs:598–607 — гейт критериев засчитывает criterionId или coveredCriterionIds", "plugins/orchestrator/role-tools.mjs:17,25 — close: ['task_close'] и role backend включает close; profile/cordis.patch.yml — task_close в allow-листе BACKEND", "Красные тесты на текущем коде: close-gates 1/4 fail exit 1, batch-gate 7/8 fail exit 1, accept-task-shell 0/1 fail exit 1; после правки 4/4, 8/8, 2/2 (логи /tmp/new-tests-*.log)", "make test ONLY=taskboard 22/22 exit 0; ONLY=orchestrator 15/15 exit 0 (1 прежний карантин); make verify exit 0; node scripts/check-portability.mjs 21/21 exit 0", "Архивы: taskboard 0.1.121 19b4649ec29b2773d45bb870913520c4dc1dce5984f62895a5a0d07cfac5e9f8; test-cases 0.1.54 7601954b852b47e442caa8ba267c54c95690bf20dab59e9ae27d17c2122a827b; orchestrator 0.1.114 469165915f42cb9b5c435425ca4b776a62200d0125e2ba0321fc57bb7a4ac528"]
resultSummary: "Четыре расхождения гейтов закрытия починены на источнике, каждое тестом, падавшим на старом коде: task_update применяет changeClass; класс при закрытии считается по файлам задачи (baseline + scope), а не по всему дереву; гейт критериев засчитывает criterionId или coveredCriterionIds; shellResolution всегда требует совпадающий пресет (исключение — actor human), у BACKEND появился task_close, accept-task — флаг --resolve-shell. Новые тесты: красные exit 1 → зелёные exit 0 (4/4, 8/8, 2/2). make test ONLY=taskboard 22/22, ONLY=orchestrator 15/15 (1 карантин), make verify exit 0, check-portability 21/21. Перепакованы taskboard 0.1.121, test-cases 0.1.54, orchestrator 0.1.114; установка не выполнялась."
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/package.json, plugins/taskboard/test/, plugins/test-cases/test-cases.mjs, plugins/test-cases/package.json, plugins/test-cases/test/, plugins/orchestrator/role-tools.mjs, plugins/orchestrator/package.json, plugins/orchestrator/test/, scripts/accept-task.mjs, profile/cordis.patch.yml, plugins/cc-dsh-taskboard-0.1.120.tgz, plugins/cc-dsh-taskboard-0.1.121.tgz, plugins/cc-dsh-test-cases-0.1.53.tgz, plugins/cc-dsh-test-cases-0.1.54.tgz, plugins/cc-dsh-orchestrator-0.1.113.tgz, plugins/cc-dsh-orchestrator-0.1.114.tgz]
---

Починить на источнике четыре расхождения доски, из-за которых семь готовых строк не закрываются, каждое с тестом, падающим на текущем коде.

1. `task_update` объявляет `changeClass` изменяемым полем (TASK_UPDATE_FIELDS, taskboard.mjs:353), но тело обновления его не читает. Применять поле как остальные: валидное значение L0/L1/L2 записывать и зеркалить. Тест: update меняет класс, последующее закрытие видит новый.

2. Классификатор при закрытии (taskboard.mjs:1998–2007) сравнивает объявленный класс с диффом всего дерева от baseCommit. Считать по файлам самой задачи: её `scope`; при пустом scope — прежнее поведение (весь дифф), чтобы не потерять настоящий L2. Тест: строка L1 с чужим L2 в дереве закрывается; строка L1, чьи собственные файлы — L2, по-прежнему отвергается.

3. Гейт критериев (test-cases.mjs:598–601) засчитывает критерий только по `criterionId`, тогда как запись анализа (`store.mjs:2286–2293`, ARCH-CASE-2) читает `coveredCriterionIds`. Засчитывать критерий, названный любым из двух полей, у приемлемого кейса; отказ, когда не назван ни одним. Тест на оба поля и на отказ.

4. `shellResolution` проверяется только когда вызывающий передал `actorPreset` (taskboard.mjs:1206) — поэтому оркестратор подписал `by:"backend"` без пресета. Проверять всегда: без совпадающего пресета — отказ `shell_resolution_role_required`, исключение только для actor `human`. Чтобы владелец зоны мог действовать, добавить `task_close` в пресет BACKEND (role-tools.mjs:14), и научить `scripts/accept-task.mjs` флагу `--resolve-shell <reason>` (owner определяется по путям так же, как в доске).

Проверки: новые тесты сначала красные на текущем коде, потом зелёные (приведи оба вывода); `make test ONLY=taskboard`, `make test ONLY=orchestrator` или эквивалент, `make verify`; `node scripts/check-portability.mjs`. Перепаковать только изменённые плагины с подъёмом версий (taskboard, test-cases, orchestrator) штатной командой; установку не делать.

Верни: что изменено по файлам, выводы новых тестов до/после, коды возврата проверок, новые версии и SHA-256 архивов, что не проверено.
