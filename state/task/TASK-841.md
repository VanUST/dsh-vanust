---
id: TASK-841
kind: task
title: "Три чата падают с ENOENT на журнале сессии: разбор и защита хранилища"
status: done
revision: 3
createdAt: 2026-12-06T15:43:19.084Z
updatedAt: 2026-12-06T15:44:02.375Z
acceptance:
  - text: "Причина названа с доказательством: возраст домашнего каталога, состав sessions/, отсутствие файла на диске"
    done: false
  - text: "Снимок и восстановление работают на настоящем хранилище и на временном доме"
    done: false
  - text: "check называет потерянные журналы и команду восстановления"
    done: false
  - text: "Проверки зелёные: scripts/check-documentation.mjs и node --test"
    done: false
boardId: task-mxc0gbko-wl8lyv
chore: true
choreReason: "Отказ: три рабочих чата не могут продолжиться, журналов сессий нет в домашнем каталоге харнесса. Нужен разбор, восстановление и защита от повтора."
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node --test scripts/test/session-backup.test.mjs scripts/test/installer-steps.test.mjs -> tests 16, pass 16, fail 0", "node scripts/session-backup.mjs snapshot --home C:\\Users\\1\\.dsh -> snapshot 20261206-184007: 2 log(s), 2 written", "node scripts/session-backup.mjs check --home C:\\Users\\1\\.dsh -> live store has all 2 log(s) of snapshot 20261206-184007", "node scripts/session-backup.mjs list -> 20261206-184007  2 log(s) under C:\\Users\\1\\.dsh-session-backups", "the exact block added to scripts/dsh-wrapper.ps1, run against a temp home -> snapshot-dirs=1, kit-boot.log: 'session-backup: snapshot 20261206-184048: 1 log(s), 1 written'", "PowerShell Parser::ParseFile on scripts/dsh-wrapper.ps1 -> parse-errors=0; ~/.dsh/bin/dsh.ps1 regenerated (16024 bytes)", "node scripts/check-documentation.mjs -> documentation ok; node scripts/check-glossary.mjs -> glossary ok", "diagnosis: C:\\Users\\1\\.dsh created 2026-12-06 18:06:45, sessions 18:09:58, 2 logs on disk; storages/workspace.json names 7 workspaces with session ids from 26.09-30.11", "search: no 567ca190 file under ~/.dsh, ~/.npm/dsh, ~/.dsh-kit-backups, .cache/verify/home, or the recycle bin"]
resultSummary: "Причина: домашний каталог харнесса, к которому подключён сервер, создан 2026-12-06 18:06:45 и содержит два журнала, тогда как браузер восстановил чаты прежнего дома; шов сохранения журналы не удаляет (README модуля: «Nothing deletes session files»), а на продолжении отсутствующий журнал не пересоздаётся — ход падает с ENOENT. Защита: снимки хранилища вне дома при каждом запуске dsh web и строка с перечнем потерянных журналов и командой восстановления."
role: BACKEND
scope: [scripts/session-backup.mjs, scripts/test/session-backup.test.mjs, scripts/dsh-wrapper.ps1, rules/DEPLOYMENT.md]
steps: ["Осмотреть домашний каталог харнесса, хранилище журналов и каталог рабочих пространств", "Найти файл упавшей сессии и убедиться, что его нет ни в одном известном месте", "Написать снимки хранилища вне домашнего каталога и проверку потерянных журналов", "Подключить check и snapshot к запускатору", "Задокументировать процедуру и прогнать проверки"]
stepsDone: 5
---

Определить, почему три чата одновременно начали падать с ENOENT на session.v4.jsonl.zstd, вернуть харнесс в рабочее состояние и сделать потерю журнала сессии видимой и восстановимой.
