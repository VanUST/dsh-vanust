---
id: TASK-778
kind: task
title: "Проверить план обновления с task_wait (0.1.116)"
status: done
revision: 4
createdAt: 2026-12-05T18:23:48.287Z
updatedAt: 2026-12-05T18:24:47.799Z
acceptance:
  - text: "AC-1: `node scripts/kit-update.mjs --check --json` → в плане `install-plugins` содержит `cc-dsh-orchestrator-0.1.116.tgz`; `drift.reason` назван"
    done: false
  - text: "AC-2: тарбол на месте: `plugins/cc-dsh-orchestrator-0.1.116.tgz`, его sha256 приведён и совпадает с `4d5e002249760a3319ac07e68b312c3a42002bd19d5509027fbc5b9fdc35ec2e` (или назвать расхождение)"
    done: false
  - text: "AC-3: `--apply` НЕ запускался, сервер не перезапускался (pid и порт приведены); в отчёте — точная команда перезапуска для человека"
    done: false
  - text: "AC-4: `git status --short` не содержит конфликтов и незавершённых путей; названо, что ещё осталось незакоммиченным (кратко)"
    done: false
  - text: "AC-5: токен не печатать"
    done: false
boardId: task-mxaqqzkm-lbk03n
chore: true
choreReason: "Правка оркестратора (task_wait, 0.1.116) собрана в исходниках; нужно подтвердить, что план обновления её видит, и дать владельцу команду перезапуска."
nonScope: ["не запускать `kit-update --apply`", "не перезапускать сервер", "не печатать токен"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: f3cf6909-d813-4c66-bc9f-4b3f2056134c
preset: devops
resultEvidence: ["`node scripts/kit-update.mjs --check --json` → `drift.reason=kit-changed`, `plan={\"action\":\"install-plugins\",\"items\":[\"cc-dsh-orchestrator-0.1.116.tgz\"]}`", "`Get-FileHash plugins\\cc-dsh-orchestrator-0.1.116.tgz -Algorithm SHA256` → `4D5E002249760A3319AC07E68B312C3A42002BD19D5509027FBC5B9FDC35EC2E`, совпадает; размер 61 806 B", "`Get-NetTCPConnection -LocalPort 3080` → pid 18368; живой профиль `@cc/dsh-orchestrator 0.1.114` (до перезапуска)"]
resultSummary: "План обновления содержит только `install-plugins` → `cc-dsh-orchestrator-0.1.116.tgz`; sha256 тарбола совпадает с ожидаемым; сервер пока на 0.1.114, перезапуск — за владельцем."
role: DEVOPS
scope: ["прочее: `node scripts/kit-update.mjs --check`, `Get-FileHash` тарбола, `git status`, `Get-NetTCPConnection`"]
sessions:
  - sessionId: f3cf6909-d813-4c66-bc9f-4b3f2056134c
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Подготовить установку правки `task_wait`: прогнать `node scripts/kit-update.mjs --check --json` и подтвердить, что в плане `cc-dsh-orchestrator-0.1.116.tgz`; сверить sha256 тарбола; назвать команду перезапуска для человека. Ничего не применять.
