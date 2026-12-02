---
id: TASK-607
kind: task
title: "Маршрут ARCHITECT выбирает оркестратор; недоступный провайдер — запасной маршрут"
status: done
revision: 14
createdAt: 2026-12-01T19:56:19.386Z
updatedAt: 2026-12-02T12:59:15.681Z
acceptance:
  - text: "ARCHITECT-ребёнок запускается на deepseek, когда гранта codex нет; активация не падает"
    done: false
  - text: "явный provider/model оркестратора имеет приоритет в пределах allowedModels"
    done: false
  - text: "недоступность провайдера записана в журнал как запасной маршрут, а не как failure"
    done: false
  - text: "make verify и make test зелёные"
    done: false
boardId: task-mx54armc-42jwgu
nonScope: ["восстановление доски из журнала — другая инициатива (taskboard-restore-from-ledger)", "персоны и комментарии профиля — наряд «поверхность промпта»", "перезапуск сервера — полоса DEVOPS"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-329, REQ-330]
resultEvidence: ["role-model 0.1.14: startRouteFor, providerHasCredential, initialRoute — маршрут выбирается до первого запроса, запасной ставится при отсутствии записи credential", "orchestrator 0.1.94: delegationRoute спрашивает startRouteFor и несёт source/cause", "role-route-proof 11/11, role-model 24/24, delegation-route 9/9, make verify exit 0", "живая проверка 2026-12-02 15:59: делегирование ARCHITECT без явного provider/model → route {provider: deepseek-official, model: deepseek-flash, source: role-fallback, cause: provider-unavailable}", "явный provider/model оркестратора по-прежнему главнее (кейс в role-route-proof)"]
resultSummary: "Маршрут роли выбирается оркестратором, недоступный провайдер даёт запасной маршрут до первого запроса. Живая проверка: ARCHITECT без явного маршрута стартовал с source role-fallback, cause provider-unavailable; явный выбор главнее; пруфы 11/11, 24/24, 9/9, make verify exit 0."
role: BACKEND
scope: [plugins/role-model/, profile/cordis.patch.yml, plugins/orchestrator/, scripts/]
---

Сделать маршрут роли выбираемым оркестратором: явный provider/model ребёнка имеет приоритет, а недоступный провайдер даёт запасной маршрут вместо падения активации. Сейчас ARCHITECT не стартует вообще: четыре запуска умерли за 150–250 мс, сессия не создаётся, гранта openai-codex на машине нет. Сначала подтвердить точку падения (role-model на agent/created или монтаж пресета), затем починить и доказать на живом ребёнке: ARCHITECT на deepseek запускается.
