---
id: TASK-942
kind: task
title: "Проверить документацию после отчёта архитектору"
status: done
revision: 7
createdAt: 2026-12-08T10:47:20.326Z
updatedAt: 2026-12-08T12:28:15.278Z
acceptance:
  - text: "Команда, полный вывод и код возврата приведены дословно."
    done: false
  - text: "Находки, если есть, названы кодом и путём; ничего не исправлено."
    done: false
  - text: "Видно, что новый отчёт зарегистрирован и его ссылки проверены."
    done: false
boardId: task-mxekrq4r-3r3rm4
chore: true
choreReason: "Проверка ссылок и реестра после добавления отчёта; правок не требуется, нужен вывод команды."
nonScope: ["Ничего не менять: ни отчёт, ни реестр, ни документы, ни state/. Только чтение и запуск проверки."]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs — exit 1; пять находок: undeclared_document docs/OWNER-BRIEF.md, document_stale docs/GUIDE.md (kit-update.mjs, dsh-wrapper.sh), document_stale docs/ARCHITECTURE.md (dsh-wrapper.sh), document_stale PLAN.md", "Контроль в /tmp/docs-check-control: те же пять плюс document_unregistered HARNESS-REVIEW-REPORT.md — новый отчёт не добавляет находок", "lychee --offline HARNESS-REVIEW-REPORT.md → 31/31 OK, exit 0; 19 уникальных целей, все существуют", "docs/INDEX.md:20 — строка отчёта; state/views/docs.json — stale:null, problems: []"]
resultSummary: "Проверка документации запущена: `node scripts/check-documentation.mjs` — код 1, пять старых находок (OWNER-BRIEF вне списка; даты GUIDE и ARCHITECTURE старше scripts/kit-update.mjs и scripts/dsh-wrapper.sh; PLAN.md устарел по зависимости). Новый отчёт не добавляет ни одной: контроль без его строки в реестре даёт те же пять плюс document_unregistered. Отчёт зарегистрирован, его 19 целей ссылок существуют (lychee 31/31, код 0), проекция docs.json содержит строку без stale. Ничего не исправлено."
role: DOCS
---

Запустить проверку документации в /home/iustimov/dsh-kit и привести дословно команду, полный вывод и код возврата. Если есть находки — назвать их кодом, путём и подробностью, ничего не исправлять. Отдельно подтвердить, что новый отчёт HARNESS-REVIEW-REPORT.md зарегистрирован в docs/INDEX.md и его ссылки проверены. Если проверка падает из-за нового отчёта — сказать именно это и не править.
