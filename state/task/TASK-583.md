---
id: TASK-583
kind: task
title: "H13/R-H54 — явный маршрут не подменяется молча"
status: review
revision: 6
createdAt: 2026-12-21T13:22:53.304Z
updatedAt: 2026-12-21T13:24:42.168Z
acceptance:
  - text: "Явно заданный маршрут не подменяется молча при неуспешной probe; отказ именованный, причина таймаута отличается от отказа авторизации, результат probe виден владельцу."
    done: false
  - text: "Тесты orchestrator/role-model проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxxb1rh0-1s3rwm
nonScope: ["Не перезапускать :3080; не менять profile, panel, docs, analysis, state; не выводить секреты", "Не менять R-H51, R-H52, R-H53, R-H55"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H54]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-route.mjs, plugins/orchestrator/test/, plugins/role-model/role-model.mjs, plugins/role-model/test/]
---

По H13/R-H54 исправить orch-route/role-model: явно заданный маршрут (provider/model от оркестратора/владельца) при неуспешной проверке доступности даёт именованный отказ и не подменяется молча на deepseek-flash; таймаут проверки отделён от отказа авторизации; владелец видит результат проверки и причину; per-provider бюджет probe (Astra не 5с; Qwen 60с сохранить); не ломать штатный fallback роли там, где он согласован; добавить/обновить тесты; вернуть команды/вывод/коды и что не проверено. ARCH-H-23 одобрен; :3080 не перезапускать; профиль/UI/state/docs не менять.
