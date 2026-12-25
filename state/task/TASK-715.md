---
id: TASK-715
kind: task
title: "B4 — TESTER: независимый кейс API задач и кейсов"
status: done
revision: 7
createdAt: 2026-12-23T14:08:20.153Z
updatedAt: 2026-12-23T14:18:04.057Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикт R-BUG-5, case_gate и что не проверено."
    done: false
boardId: task-my07jvm1-sanpzr
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный вердикт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-BUG-5
reqIds: [R-BUG-5]
resultEvidence: ["red my07n7wr-5g5jv-1; green my07n9r4-1qxtz-1", "case verified; covered AC-1,AC-2; case_gate ok", "proof R-BUG-5 rev 14"]
resultSummary: "Кейс B4 написан и измерен: красный на старой схеме, зелёный на текущем дереве; все семь проверок пройдены; вердикт записан."
role: TESTER
scope: [docs/cases/]
---

Написать независимый кейс R-BUG-5 (B4) и измерить red/green: (1) task_batch create принимает changeClass, verification, human (как task_create); (2) task_create отдаёт acceptance строками, delegate_task принимает строки; (3) delegate_task с taskId не требует title, а без taskId пустой title отклоняется; (4) case_verify с redFirst не перезаписывает измеренный wrong-product red (source wrong-product, redSource runner); (5) case_run работает из подкаталога (workspaceRoot по docs/cases), не зависит от cwd; (6) case_repin — массовая перепроверка/перепривязка общего драйвера: меняет testHash, сбрасывает verified/redFirst в stale с историей repin; (7) case_repin добавлен в allow-list роли tester в profile/cordis.patch.yml (эффективная композиция). Проверять реальные сервисы/инструменты на временной библиотеке; красный — на прошлой версии (копия до B4) по поведению, не по импорту; зелёный — на текущем дереве. Записать кейс(ы) в docs/cases/h27-b4/ через case_record, reqId R-BUG-5, covered AC-1,AC-2; linkedTaskId task-my07c9oq-ii862v; после green записать вердикт R-BUG-5 с taskId task-my07c9oq-ii862v, проверить case_gate. Не менять продукт, profile, state, analysis, :3080; временные файлы только /tmp. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикт, case_gate и что не проверено.
