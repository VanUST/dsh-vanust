---
id: TASK-968
kind: task
title: "Проверить правку промптов и GUIDE §2.4"
status: done
revision: 5
createdAt: 2026-12-08T13:50:59.115Z
updatedAt: 2026-12-08T13:54:57.380Z
acceptance:
  - text: "git diff profile/cordis.patch.yml показывает только добавленную строку-указатель в 12 блоках персон и ничего больше; allow-листы и строки инструментов не тронуты."
    done: false
  - text: "Раздел docs/GUIDE.md §2.4 существует, точен и не противоречит ARCHITECTURE.md/TERMINOLOGY.md."
    done: false
  - text: "Вердикт pass/fail с findings и путями; рабочее пространство не изменено."
    done: false
boardId: task-mxerbuwx-frm5c0
chore: true
choreReason: "Независимая проверка правки промптов и GUIDE после гибели DOCS-сессии при перезапуске; требования не реализует."
nonScope: ["Не править файлы, state/, записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: REVIEWER
  sessionId: 558dfc67-a1b4-41d0-921a-70f62a30d4a9
preset: reviewer
resultEvidence: ["git diff --numstat: docs/GUIDE.md 12/0, profile/cordis.patch.yml 24/0; 12 хунков, 0 удалений; 12 указателей в 12 пресетах", "node scripts/check-prompt-budget.mjs → exit 1, max 3465 B > 3400 (tester); на HEAD — 3386 B, exit 0", "GUIDE.md:162 «единственный писатель state/» против store.mjs:132,2410 (state/clarity.ndjson); GUIDE.md:168 REQ через /state против client.js:4154,4718 и ARCHITECTURE.md:43", "check-preset-configs exit 0 (147 строк, 0 отказов); check-documentation/glossary exit 0"]
resultSummary: "Ревью правки промптов и GUIDE §2.4: вердикт BLOCK. Дифф по объёму чистый (12 указателей в 12 пресетах, allow-листы целы), но check-prompt-budget красный (tester 3465 > 3400 B) и §2.4 неточен в двух местах: «единственный писатель state/» (запись анализа пишет state/clarity.ndjson) и REQ через /state (дверь — /analysis upsert)."
role: REVIEWER
sessions:
  - sessionId: 558dfc67-a1b4-41d0-921a-70f62a30d4a9
    label: REVIEWER
    role: REVIEWER
    status: sleeping
---

Проверить правку DOCS-задачи 967: в 12 блоках персон profile/cordis.patch.yml добавлена одна и та же строка-указатель на docs/GUIDE.md §2.4; раздел §2.4 «Плагин состояния» существует и точен. Подтвердить по git diff, что кроме этих 12 строк ничего не изменилось (allow-листы и состав инструментов целы), и что раздел не противоречит ARCHITECTURE/TERMINOLOGY. Вернуть вердикт pass/fail с findings.
