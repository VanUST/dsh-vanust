---
id: TASK-775
kind: task
title: "Проверка после перезапуска: дрейф, версии, живой сервер"
status: done
revision: 5
createdAt: 2026-12-05T18:15:16.630Z
updatedAt: 2026-12-05T18:23:51.785Z
acceptance:
  - text: "AC-1: `node scripts/kit-update.mjs --check --json` → `drift: null` и `plan: []` (или назвать, что осталось и почему)"
    done: false
  - text: "AC-2: версии установленных плагинов в `C:\\Users\\1\\.dsh\\profiles\\web\\node_modules\\@cc\\<пакет>\\package.json` совпадают с принятыми в плане (как минимум `dsh-orchestrator`, `dsh-taskboard`, `dsh-analysis`, `dsh-test-cases`); таблица «пакет → установленная версия» приведена"
    done: false
  - text: "AC-3: сервер жив и слушает: pid, порт 3080, HTTP-ответ на `http://127.0.0.1:3080/` (код)"
    done: false
  - text: "AC-4: `C:\\Users\\1\\.dsh\\deploy.log` (если есть) — последняя строка про этот перезапуск; если файла нет — сказать"
    done: false
  - text: "AC-5: ничего не перезапускать и не менять; токен не печатать"
    done: false
boardId: task-mxaqg2ws-nq3fdh
chore: true
choreReason: "Владелец перезапустил сервер после подтягивания обновления; нужно подтвердить, что дрейф снят и установлены принятые версии."
nonScope: ["не перезапускать сервер", "не менять профиль и плагины", "не печатать токен"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["`node scripts/kit-update.mjs --check --json` → `\"drift\": null`, `\"plan\": []` (exit 0)", "`Get-NetTCPConnection -LocalPort 3080` → pid 18368, start `2026-12-05T21:14:36`", "`curl http://127.0.0.1:3080/` → `http=401` (сервер жив, требует авторизации)", "версии `@cc/dsh-orchestrator 0.1.114`, `@cc/dsh-taskboard 0.1.126`, `@cc/dsh-analysis 0.1.42`, `@cc/dsh-test-cases 0.1.59` — совпадают с принятыми"]
resultSummary: "Перезапуск применил обновление: `drift: null`, `plan: []`; четыре ключевых пакета в принятых версиях (orchestrator 0.1.114, taskboard 0.1.126, analysis 0.1.42, test-cases 0.1.59), установка 21:14:33 до старта процесса 21:14:36; сервер жив на 3080 (HTTP 401), pid 18368."
role: DEVOPS
scope: ["прочее: `node scripts/kit-update.mjs --check`, чтение `profiles/web/node_modules/@cc/*/package.json`, `Get-NetTCPConnection`, `curl`/`Invoke-WebRequest` к 127.0.0.1:3080"]
---

Подтвердить, что перезапуск применил обновление: `node scripts/kit-update.mjs --check --json` (ожидается `drift: null`, `plan: []`), версии плагинов в профиле против принятых, живой сервер на 3080 и последняя строка `deploy.log`.
