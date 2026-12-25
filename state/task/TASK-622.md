---
id: TASK-622
kind: task
title: "H08 — оформить кейс и измерить red/green на кандидате :3081"
status: done
revision: 7
createdAt: 2026-12-22T10:46:21.918Z
updatedAt: 2026-12-22T11:08:39.459Z
acceptance:
  - text: "Названы runId красного и зелёного, команды/вывод/коды, статус кейса, case_gate и что не проверено."
    done: false
boardId: task-mxykwbki-a8vgw9
chore: true
choreReason: "Оформление и измерение живого кейса H08 на временном кандидате :3081 по условию владельца об альтернативном порте."
nonScope: ["Не менять продукт, profile, production state, :3080 и :3081; временные файлы только в /tmp и временном workspace кандидата; не выводить секреты", "Временный сервер только на порту 3199 в /tmp; остановить и удалить временные файлы; :3081 не останавливать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_get h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi: revision 6, status verified, testPath docs/cases/h08/handoff-live.mjs", "case_run red wrong-product cwd /tmp/h08-old-tree -> runId mxylc2jp-g2gsq-1, exit 1, failedAt register-and-core-docs, реальная старая панель шлёт /docs вместо /docs-register", "case_run green на :3081 -> runId mxyld5kw-4mo4a-1, exit 0: copyAll meta 'Документов: 12 · объём: 533917 байт · скрытых строк: 2', skipped 6, emptyDisabled true, refusalManual true; overview sandbox '', srcdoc 450454, csp true, fallback true, missing true, oldMapUnchanged true; registration coreDocsAfter true", "case_verify verdicts R-H39/R-H40 на mxyld5kw-4mo4a-1; case_gate task-mxx5jvrr-gqd2m1 ok true, blockers []", "временный сервер :3199 остановлен, /tmp/h08-old-tree и /tmp/h08-old-home удалены; docs/INDEX.md временного workspace восстановлен"]
resultSummary: "Живой кейс H08 создан и подтверждён: h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi, rev 6, status verified. Green на кандидате :3081 — mxyld5kw-4mo4a-1 (exit 0): копирование всех/выбранных (12 документов, 533917 байт, 2 скрытые строки, 6 пропусков), пустой выбор disabled, отказ буфера показан как ручное копирование, Overview в sandbox=\"\" с CSP default-src 'none', текстовый запас и missing при html=null, старая карта не изменена, регистрация через /docs-register и /docs после неё работают. Wrong-product red на изолированной Git-копии 24b1d004 — mxylc2jp-g2gsq-1 (exit 1 по реальному отсутствию /docs-register). Verdicts R-H39 и R-H40 записаны на mxyld5kw-4mo4a-1; case_gate task-mxx5jvrr-gqd2m1 ok true, blockers []. :3199 остановлен, временные файлы удалены; :3081 оставлен."
role: TESTER
scope: [docs/cases/]
---

Оформить и измерить живой кейс H08 (R-H39, R-H40) на кандидате :3081; не чинить seed-сессию и не трогать :3080. Использовать уже привязанную рабочую сессию, у которой появилась кнопка State (id начинается session-cac0db07; НЕ повреждённую session-bf2d1b78). URL кандидата — /tmp/h08-candidate/home/web-url.txt, workspace /tmp/h08-candidate/workspace. Создать docs/cases/h08/handoff-live.mjs и запись кейса через case_record (reqId R-H39, в тексте R-H40; linkedTaskId task-mxx5jvrr-gqd2m1; coveredCriterionIds AC-1, AC-2, AC-3; automated, status по измерению). Драйвер по умолчанию читает URL кандидата из /tmp/h08-candidate/home/web-url.txt, а если рядом с драйвером есть target-url.txt — из него (для копии старой версии). Живые проверки: Documents → копирование всех и выбранных (в буфере возвращённый текст; показаны объём, пропуски, скрытые строки; пустой выбор disabled/не копирует всё; отказ буфера не выдаётся за успех); текст не содержит путей docs/analysis, docs/cases, бинарных/секретных/symlink-наружу (при необходимости временный фикстурный файл/симлинк только во временном workspace кандидата, затем восстановить); Overview из панели в iframe sandbox="" без скриптов/сети/хранилища/команд, srcDoc непустой; при html=null виден текст и missing (можно проверить через временную подмену/сценарий, не ломая продукт); старые карты не удалены; регистрация через панель (команда /docs-register) не ломает /docs ядра — после регистрации тестовой строки вернуть docs/INDEX.md временного workspace в исходное состояние. Затем контрольный отказ: изолированная Git-копия коммита 24b1d0046486ac22f9b5d8bf8cf5986412bac70b в /tmp с .git, тот же драйвер и target-url.txt, временный DSH_HOME и сервер на отдельном порту 3199; прогреть; case_run red wrong-product cwd этой копии, ожидать exit 1 по реальному отсутствию H08 (не CASE_NEGATIVE_CONTROL). Затем case_run green на кандидате :3081; если exit 0 — кейс verified; записать case_verify verdicts R-H39 и R-H40 на зелёный run; проверить case_get и case_gate по task-mxx5jvrr-gqd2m1; временный сервер 3199 остановить и удалить временные файлы; :3081 оставить работать. Вернуть runId красного и зелёного, команды/вывод/коды, статус кейса, case_gate и что не проверено. Не менять продукт, profile, state и :3080; не выводить секреты.
