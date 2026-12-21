---
id: TASK-499
kind: task
title: "План — включить R-H26 и R-H27 в H04, H05, H07 и H10"
status: done
revision: 8
createdAt: 2026-12-18T15:57:14.721Z
updatedAt: 2026-12-19T08:52:52.490Z
acceptance:
  - text: "HARNESS-PLAN.md и state/plan/PLAN-004/005/007/010 отражают R-H26 в H04, R-H27 в H05 и проверку R-H27 в H07 и H10; история пунктов сохранена; проверки проходят; названо, что не удалось сделать."
    done: false
boardId: task-mxt68qgy-4y50mj
chore: true
choreReason: "Подготовка согласованных владельцем дополнений действующего плана; не реализация требования."
nonScope: ["Не менять docs/, docs/analysis/harness-evolution.json, код, плагины, state/req, другие state/ файлы", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–11; не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [HARNESS-PLAN.md, state/plan/]
---

Обнови существующий план harness-evolution без отмены и пересоздания: в HARNESS-PLAN.md и пунктах state/plan H04/H05/H07/H10 включи R-H26 в H04 (прямой диалог владельца с архитектором), R-H27 в H05 (независимая проверка непрерывного сценария на работающем интерфейсе с промежуточными состояниями и checks), а также явно укажи проверку R-H27 в H07 и H10. Обнови requirementIds, description и completionCondition в HARNESS-PLAN.md; обнови state/plan/PLAN-004, PLAN-005, PLAN-007, PLAN-010 через штатный путь, сохранив историю ревизий и ссылки на требования (если зеркала REQ для R-H26/R-H27 ещё не созданы — исправь только доступное и назови, что осталось). Не меняй требования, запись анализа, код и docs/; не перезапускай :3080. Запусти проверки плана/документации (node scripts/check-documentation.mjs --documents-only; подходящие тесты плана) и верни команды/вывод/коды возврата и что не проверено.
