---
id: TASK-648
kind: task
title: "Проба доступности модели OpenAI перед делегированием, фолбэк на дипсик"
status: done
revision: 4
createdAt: 2026-12-02T13:39:58.217Z
updatedAt: 2026-12-02T13:40:05.990Z
acceptance:
  - text: "OpenAI-маршрут с упавшей пробой стартует на deepseek-official/deepseek-flash"
    done: false
  - text: "рабочая модель OpenAI сохраняет маршрут"
    done: false
  - text: "не-OpenAI маршрут пробу не вызывает"
    done: false
  - text: "таймаут пробы трактуется как недоступность"
    done: false
boardId: task-mx66aml4-lk28zv
inline: true
reqIds: [REQ-342, REQ-343]
resultEvidence: ["node --test plugins/orchestrator/test/delegation-route.test.mjs → 14 pass, 0 fail (5 новых: падающая проба → deepseek, правило роли → deepseek, рабочая модель сохраняет маршрут, не-OpenAI не пробуется, таймаут = недоступность)", "node --test plugins/orchestrator/test/*.test.mjs из корня репозитория → 84 pass, 0 fail", "plugins/orchestrator/orchestrator.mjs: probeModelRoute (1 токен, таймаут 5 с, AbortController) + withProbe (источник probe-fallback, cause provider-unavailable, from исходного маршрута)"]
resultSummary: "Добавлена проба доступности модели перед делегированием: для маршрутов OpenAI (openai-codex, openai) оркестратор делает минимальный запрос на 1 токен с таймаутом 5 с; отказ или таймаут заменяет маршрут на конфигурируемый маршрут дипсика с source 'probe-fallback', cause 'provider-unavailable' и исходным маршрутом в from. Не-OpenAI маршруты пробы не вызывают; композиция без сервиса llm пробу пропускает. Тесты добавлены и проходят."
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/test/delegation-route.test.mjs, docs/analysis/delegation-route-probe.json]
steps: ["запись анализа delegation-route-probe", "проба probeModelRoute в оркестраторе", "фолбэк withProbe с источником probe-fallback", "тесты маршрута", "прогон тестов оркестратора"]
stepsDone: 5
---

Везде, где субагент делегируется на маршрут OpenAI, сначала выполняется минимальная проба модели; при отказе ребёнок автоматически стартует на конфигурируемом маршруте дипсика, причина видна в результате и журнале.
