---
id: TASK-012
kind: task
title: "A1b Документ архитектуры: контракты после подтверждённых решений"
status: done
revision: 6
createdAt: 2026-12-02T16:40:50.665Z
updatedAt: 2026-12-02T17:17:09.296Z
boardId: task-mx6cr8o7-hiayvy
chore: true
choreReason: "Документ-владелец противоречит подтверждённым решениям: CT-DEBT говорит «долг = planned», CT-REQUIREMENT — «поля source нет», ссылка на удалённую запись мертва. Пока документ врёт, каждая следующая сессия читает неверный контракт."
nonScope: ["Код и тесты не менять", "Новых правил и контрактов не придумывать: только подтверждённые решения ARCH-* и факты кода", "docs/GUIDE.md и README плагинов — отдельная задача INIT-DOCS"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs → exit 0, documentation ok; 30 плагинов сходятся, правила разработки имеют одного владельца", "lychee --offline --no-progress docs/ARCHITECTURE.md → 3 ссылки, 3 OK, 0 ошибок, exit 0", "git diff --stat docs/ARCHITECTURE.md → 1 файл, 17 вставок, 14 удалений", "Проверки, на которые теперь ссылается таблица: node --test tests/b1/*.test.mjs → 9/9; debt.test.mjs + capability.test.mjs → 8/8; journal.test.mjs + board-lock.test.mjs → 7/7 — все exit 0"]
resultSummary: "docs/ARCHITECTURE.md приведён к подтверждённым решениям и коду: CT-RESTORE знает needs-rebrief; CT-DEBT описывает новый долг (unverified + violated + просроченные deferred, исключения, nextExpiry, отказы отсрочки и снятия); CT-REQUIREMENT получил статусы, tier, source, передачу ссылок на прогоны, объект доказательства, правило proven и отказ кейса без критерия; добавлен CT-DRIFT по ARCH-DRIFT-1 с честной пометкой, что события и проекции ещё нет; добавлен INV-4; шесть мёртвых ссылок на удалённые записи заменены существующими проверками или честной строкой «проверки нет»."
role: DOCS
scope: [docs/ARCHITECTURE.md]
steps: ["Прочитать решения и README после B1", "Переписать CT-REQUIREMENT, CT-DEBT, CT-DRIFT, CT-RESTORE по фактам", "Обновить таблицу инвариантов и их проверки", "Убрать мёртвую ссылку на удалённую запись, не выдумывая замену", "node scripts/check-documentation.mjs — exit 0"]
stepsDone: 0
---

Привести docs/ARCHITECTURE.md в соответствие с подтверждёнными решениями ARCH-EVIDENCE-1, ARCH-STATUS-1, ARCH-DRIFT-1 и с кодом после B1.

Источники (не выдумывать ничего сверх них): docs/analysis/init-truth.json (decisions[]), reports/checkpoint-a-2026-12-02.md, plugins/analysis/README.md и plugins/taskboard/README.md после B1, reports/c1/README.md.

Что исправить:
1. CT-REQUIREMENT: закрытие передаёт ссылки на прогоны (`resultRuns` / `results[].runs`), доказательство пишет только сервис записи анализа объектом `{runId, build, finishedAt, exitCode, caseId, coveredCriterionIds}`; статусы требования `unverified | proven | violated | deferred | withdrawn | superseded`, `tier`, `source`, `expiresAt`, `ownerQuote`; `proven` — один допустимый прогон на все действующие критерии плюс контрольный отказ.
2. CT-DEBT: долг = `unverified` + `violated` + просроченные `deferred`; исключены `withdrawn`, `superseded`, `backlog` и действующие отсрочки; порог 10 не изменился; одно число считает запись анализа, панель и лента читают.
3. CT-DRIFT: событие старта `{profileHash, plugins, startedAt}` и проекция `drift {status, count, changes, running, installed}`; `unknown` вместо нуля.
4. CT-RESTORE: `needs-rebrief` — открытая строка, `cancelled` — закрытая.
5. Таблица инвариантов (§4): добавить INV-4 «текст результата задачи не является доказательством» и проверки, которые действительно существуют (tests/b1/*, гейт кейсов, make test).
6. Мёртвая ссылка `analysis/taskboard-write-integrity.json` в §4 и §6: записи больше нет; заменить на существующее доказательство (кейсы/отчёт C1) или убрать ссылку, не выдумывая файл.
7. Убедиться, что документ не повторяет состояние (нет версий, номеров задач, счётчиков) — таково требование scripts/check-documentation.mjs.

Проверка: `node scripts/check-documentation.mjs` — exit 0. `make verify` сейчас красный по `tarball:matches-source` (пакеты не перепакованы) — это не твоя проверка, не пытайся его починить; приведи вывод check-documentation и `git diff --stat docs/ARCHITECTURE.md`.

Ответ: что именно исправлено по пунктам, цитаты проверок, и что осталось неверным, если что-то осталось.
