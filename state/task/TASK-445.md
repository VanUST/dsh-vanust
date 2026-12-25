---
id: TASK-445
kind: task
title: "H01 — исходные замеры до оптимизации"
status: done
revision: 18
createdAt: 2026-12-16T13:58:26.028Z
updatedAt: 2026-12-22T17:01:48.740Z
acceptance:
  - text: "Один объём, версия и среда описаны; холодный и повторный запуск, короткий и длинный чат измерены; этапы разделены; пропущенный замер не заменён нулём."
    done: false
  - text: "Записан метод сравнения «после»; параллельное время не суммировано; для совместимого набора N проверок потенциальная экономия (N−1)×время подготовки названа отдельно и не выдана за замер."
    done: false
  - text: "Прогон повторён по тому же методу, числа сверены с исходными; работающий харнесс не перезапускался и не менялся; названо, что не измерено и почему."
    done: false
boardId: task-mxq74937-725mb1
nonScope: ["Не менять требования R-H01/R-H21, docs/analysis/harness-evolution.json, код продукта, state/", "Не перезапускать :3080; не создавать новых сессий/чатов"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H01, R-H21]
resultArtifacts: [docs/cases/h01-baseline/baseline-2026-12-16.json, docs/cases/h01-baseline/repeat-2026-12-16.json, docs/cases/h01-baseline/driver.mjs, docs/cases/h01-baseline/check.mjs]
resultEvidence: ["node docs/cases/h01-baseline/driver.mjs --label baseline ... (exit 0) и --label repeat ... (exit 0)", "node docs/cases/h01-baseline/check.mjs (exit 0; run mxq8um6g-ayoey-1; failures 0; launches 2; chats 2; 35 метрик; объём 141 = 141; deployment_unchanged 1)", "Кейс iskhodnye-zamery-h01-zapisany-s-metodom-povtorom-i-neizmeren rev 12 verified; red run mxq8ue4h-izgdn-1 exit 1; поверхность docs/cases/h01-baseline + scripts/session/session-log.mjs; вердикты R-H01/R-H21 (case_verify, роль tester)", "Решение архитектора GPT-6.3 Astra: task-mxq8bsud-fxfsg3 (rev 7) — свежий контекст браузера достаточен для H01; процессный холодный старт не требуется; H10 берёт независимую приёмку R-H01/R-H21.", "docs/cases/h01-baseline/{baseline-2026-12-16.json, repeat-2026-12-16.json, driver.mjs, check.mjs}"]
resultSummary: "Исходные замеры H01 сняты и записаны с методом сравнения «после» и повторным прогоном на одном объёме/версии/среде без перезапуска и изменения работающего харнесса. Объём выровнен (141 сессия в обоих прогонах), check.mjs прошёл (exit 0, 35 сравнимых метрик, deployment_unchanged 1). Холодный запуск измерен как свежий контекст браузера (решение архитектора), процессный холодный старт не измерялся и назван ограничением; оптимизация не начиналась. Кейс перепроверен на поверхности docs/cases/h01-baseline + scripts/session/session-log.mjs; вердикты R-H01/R-H21 записаны через case_verify (rev 12)."
role: TESTER
scope: [docs/cases/]
---

Снять и записать исходные замеры работы dsh-kit по плану H01 (PLAN-001, order 10) на одном объёме, версии и среде: холодный и повторный запуск, короткий и длинный чат. Разделить этапы: список, история, первый видимый текст, готовность ввода, панель, сеть, отрисовка, время до принятого результата, продублированные сборки, очереди, расход моделей и вызовы. Записать метод сравнения «после», повторить прогон по тому же методу и сверить числа. Поведение и оптимизацию не менять; работающий харнесс не перезапускать.
