---
id: TASK-673
kind: task
title: "F3 Отпечаток записи и доказательство по измеренному"
status: done
revision: 6
createdAt: 2026-12-03T20:31:05.791Z
updatedAt: 2026-12-04T09:54:11.307Z
acceptance:
  - text: "запись анализа читается без fingerprint_mismatch после добавления register в контракты (правка не должна менять семантический отпечаток, либо отпечаток пересчитывается)"
    done: false
  - text: "coveredCriterionIds берётся из измеренного кейсом, а не из аргумента вызывающего; подложенные критерии не дают proven"
    done: false
  - text: "существующая библиотека и make verify зелёные"
    done: false
  - text: "make test ONLY=analysis зелёный"
    done: false
boardId: task-mx80f70q-w455z3
chore: true
choreReason: "Найдено C1: правка B19 (register в нормализации контрактов) сломала отпечаток всех четырёх записей — любой task_close трассированной задачи отказывает analysis_stale; и coveredCriterionIds принимается на веру от вызывающего, что позволяет ложное доказательство."
nonScope: ["Менять правило «один прогон на все критерии»", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: W-3
reqIds: [W-3]
resultEvidence: ["node scripts/accept-task.mjs"]
resultSummary: "accepted by installed build"
role: BACKEND
scope: [plugins/analysis/]
---

Две поломки в записи доказательства, обе найдены разбором C1.

1. **Отпечаток против нормализации.** `register` добавлен в `SEMANTIC_FIELDS` (`store.mjs:108-125, 480`), но не в хранимые файлы — сырой файл совпадает со stored-отпечатком, нормализованный — нет, поэтому `svc.check` даёт `fingerprint_mismatch`, а `recordEvidence`/`taskCloseRefusal` отказывают `analysis_stale` для всех четырёх записей. Смысл: правка кода не должна превращать корректные данные в «отредактированные руками». Починить так, чтобы семантический отпечаток считался по стабильной форме (нормализация не добавляет полей, влияющих на хеш), либо перезапечатать записи при изменении формы.

2. **Доказательство на веру.** `admitCloseRuns` берёт `coveredCriterionIds` из аргумента (`store.mjs:2283, 2341`), а не из измеренного кейсом; dry-run с подложенным набором `['AC-1'..'AC-4']` дал `proven` для кейса, объявившего один критерий. Доказательство должно строиться по тому, что кейс действительно измерил.

Проверки: `make test ONLY=analysis`, `make verify`. Ответ: что изменено, как проверено (отказ и проход), что не проверено.
