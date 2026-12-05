---
id: TASK-728
kind: task
title: "B16: журнал «непонятно» и аудит понятности"
status: done
revision: 6
createdAt: 2026-12-04T17:57:43.049Z
updatedAt: 2026-12-04T18:00:45.701Z
acceptance:
  - text: "Сигнал «непонятно» пишется одной операцией в журнал с адресом записи и дословной цитатой владельца; инструмент смонтирован корню (allow-list профиля, аудит пресетов зелёный)."
    done: false
  - text: "Аудит выдаёт список адресов записей без human или помеченных сигналом, выборочно, и ничего не меняет в статусах."
    done: false
  - text: "Тесты: красные на старом коде, зелёные после; тест allow-list падает при удалении строки; make verify зелёный."
    done: false
boardId: task-mx9adr23-eya51a
nonScope: ["Не менять существующие записи и кейсы", "Не перезапускать сервер и не устанавливать архивы", "Не менять docs/ARCHITECTURE.md"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-342]
resultEvidence: ["analysis 0.1.40 4988beb7…: claritySignal(cwd,{address,quote,by}) пишет строку {at,kind:\"clarity\",address,quote,by} в state/clarity.ndjson; запись анализа не читает и не меняет", "plugins/analysis/analysis.mjs — инструмент clarity_signal; profile/cordis.patch.yml — в families.orchestrator.allow; аудит: orchestrator granted 52 (было 51), покрытие 100%", "node --test tests/b16/clarity.test.mjs — 4/4 exit 0; на копии старого store — exit 1 (нет claritySignal); allow-list на копии без строки — 3/4 exit 1", "node scripts/audit-clarity.mjs --limit 2 — clarity-audit: 0 signal(s), 6 record(s) without human, showing 2 of 6, exit 0; байты записей до и после совпадают", "make verify 22/22 exit 0; кейс a-1-… (TEST-073) зелёный mx9agkq7-5fbu0-1, 2/2, критерии A-1-C01…C03"]
resultSummary: "Сигнал «непонятно» пишется одной операцией в append-only state/clarity.ndjson с адресом записи и дословной цитатой, не меняя ни байта записи; инструмент clarity_signal смонтирован корню (51 → 52, покрытие 100%); выборочный аудит scripts/audit-clarity.mjs печатает список адресов и ничего не пишет. Тесты 4/4, make verify 22/22. Кейс A-1: красный mx9agiju на копии HEAD, зелёный mx9agkq7 (2/2)."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/analysis.mjs, plugins/analysis/package.json, scripts/audit-clarity.mjs, profile/cordis.patch.yml, tests/b16/, plugins/cc-dsh-analysis-0.1.40.tgz]
---

Сделать журнал сигнала «непонятно» и выборочный аудит понятности (B16) по записи init-audit.

1. Сигнал: одна операция, которой владелец (или корневая сессия по его словам) помечает запись непонятной; в журнал пишется событие с адресом записи (файл/идентификатор) и дословной цитатой владельца. Статус требования, задача и доказательство не меняются — это наблюдение.
2. Аудит: `scripts/audit-clarity.mjs` (или эквивалент) выдаёт список адресов — записи без человеческой формулировки (`humanMissing`) и помеченные сигналом, — выборочно (не весь корпус сразу; выборку назвать), и ничего не пишет.
3. Монтаж: новый инструмент сигнала добавить в allow-list корня профиля; тест, который падает при удалении строки; `node scripts/audit-preset-composition.mjs` и `make verify` зелёные.
4. Тесты: на каждое поведение красный на старом коде и зелёный после (сигнал с адресом и цитатой, статус не изменился, список аудита, allow-list). Перепаковать изменённые плагины с подъёмом версий; `make verify` зелёный.

Верни: что изменено по файлам, как называется инструмент и где он в профиле, выводы тестов до/после, вывод аудита пресетов, версии и SHA-256 архивов, что не проверено.
