---
id: TASK-512
kind: task
title: "Запись анализа — внести R-H28–32, критерии и ARCH-H-12…16 задним числом"
status: done
revision: 7
createdAt: 2026-12-19T08:55:42.967Z
updatedAt: 2026-12-19T09:00:35.593Z
acceptance:
  - text: "R-H28–R-H32 добавлены с capability/acceptance/owner source; критерии R-H09/R-H12/R-H26/R-H27 уточнены; ARCH-H-12…16 добавлены; rev увеличен, fingerprint пересчитан, analysis_read/meta fingerprintMatches true и check errors 0."
    done: false
boardId: task-mxu6mfeo-t7mz0z
chore: true
choreReason: "Владелец прямым распоряжением разрешил внести согласованное дополнение плана задним числом; агентские инструменты отклоняют owner-only поля."
nonScope: ["Не менять код, state/, HARNESS-PLAN.md, docs/cases/, требования R-H01–R-H27 кроме уточнений критериев из пакета", "Не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["validateStrict(record) → ok true, findings []; exit 0", "analysis_read/meta → rev 72, check ok errors 0 warnings 0, fingerprint e86cf979…0dfb matches true", "R-H28–R-H32: status planned, draft false, source.kind owner; R-H09/R-H12/R-H26/R-H27: planned с новыми критериями; ARCH-H-12…16 на месте"]
resultSummary: "Запись анализа обновлена до rev 72: R-H28–R-H32 добавлены с capability/acceptance/owner source; критерии R-H09/R-H12/R-H26/R-H27 уточнены и возвращены в planned; ARCH-H-12…16 и trace новых требований внесены; fingerprint пересчитан."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

По распоряжению владельца («Можешь внести все это задним числом») внеси в docs/analysis/harness-evolution.json пакет дополнения из заметки state/task/TASK-511.md (задача task-mxu6ha1e-f93f1z, ревизия 6; если заметки нет — прочитай через задачу): (1) добавь требования R-H28, R-H29, R-H30, R-H31, R-H32 с kind (NFR/FR как в пакете), text, capability, acceptance AC-1… из пакета, status planned, draft false, source {kind:'owner', by:'owner', quote:<дословная цитата владельца из хендоффа или сообщения>, quoteHash=SHA-256 цитаты, capturedAt}; (2) уточни критерии R-H09 (AC-2 новый текст, добавить AC-3), R-H12 (AC-2), R-H26 (AC-1), R-H27 (AC-1, AC-2) по пакету; статусы не меняй — все R-H09/R-H12/R-H26/R-H27 сейчас planned; если какой-то proven — верни в planned с записью истории; (3) добавь decisions[] ARCH-H-12…ARCH-H-16 с decision/rationale/alternatives/requirementIds по пакету (ARCH-H-12 R-H28; ARCH-H-13 R-H29; ARCH-H-14 R-H30; ARCH-H-15 R-H31; ARCH-H-16 R-H31,R-H32); (4) добавь trace-строки для R-H28–R-H32 (пустые tasks/evidence по схеме; если схема требует task — не выдумывай, оставь как допускает schema и назови); (5) увеличь rev на 1, обнови updatedAt/updatedBy:'human', добавь history-запись owner-retroactive с summary, пересчитай fingerprint штатной функцией fingerprintOf; проверь validateStrict и analysis_read/meta: fingerprintMatches true, check ok errors 0. Сохрани R-H01–R-H27 (кроме уточнений критериев) и ARCH-H-1–11; не меняй код, state/, HARNESS-PLAN.md, docs/cases; :3080 не перезапускай. Верни команды/вывод/коды возврата и что не проверено.
