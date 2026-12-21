---
id: TASK-537
kind: task
title: "Компакция контекста Codex — порог 0.8 и устранение двойной компакции"
status: done
revision: 7
createdAt: 2026-12-19T11:47:46.370Z
updatedAt: 2026-12-21T09:08:39.288Z
acceptance:
  - text: "Для Codex-моделей trigger компакции = 0.8 × 272000 = 217600; maxTokens сводки ограничен (16384), headroom 0; модель maxTokens снижен; проверка конфигурации проходит; названо что не проверено."
    done: false
boardId: task-mxucrqw5-qam2tz
chore: true
choreReason: "Исправление настроек компакции по прямому запросу владельца; не новая возможность."
nonScope: ["Не менять код, plugins/, DSH, state, docs, docs/cases", "Не перезапускать :3080; не выводить секреты; не менять другие модели без необходимости"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/check-preset-configs.mjs → 133 validated, 1 unverifiable, 0 refused, PRESET_EXIT:0", "Расчёт: blocks 11, codexPolicies 121, modelsPerBlock [11], expectedTrigger 217600, triggers [217600], bad []", "profile/cordis.patch.yml: maxTokens Codex 32768; modelPolicies thresholdRatio 0.8, headroomTokens 0, maxTokens 16384"]
resultSummary: "Для Codex-моделей профиль настроен на компакцию 0.8: model maxTokens 32768, во всех 11 пресетах thresholdRatio 0.8, headroomTokens 0, maxTokens сводки 16384; trigger 217600 = 0.8×272000. Устранена причина двойной компакции: старый trigger 78464 был ниже порога после сводки 60K."
role: BACKEND
scope: [profile/cordis.patch.yml]
---

Исправь настройки компакции контекста для моделей Codex в profile/cordis.patch.yml. Причина: контекст 272000, maxTokens модели 128000 и headroom 65536 дают trigger floor(min(W×ratio, W−O−B)) = 272000−128000−65536 = 78464 (0.288W), поэтому компакция идёт раньше 0.5; после первой сводки размером ~60K (maxTokens сводки по умолчанию 65536) суммарный контекст снова выше 78464, и цикл compactionRetries сжимает одну сводку второй раз. Исправь: (1) для всех перечисленных в profile Codex-моделей (gpt-6.3-astra, gpt-6.2-astra, gpt-6.2-sol и остальных id Codex в модели/каталоге) снизь maxTokens модели так, чтобы W−O позволяло порог 0.8 (например 32768 при W=272000); (2) во всех блоках compaction-basic modelPolicies для Codex добавь thresholdRatio: 0.8, headroomTokens: 0 и явный maxTokens сводки (например 16384), чтобы trigger = 217600 (0.8×272000) и после сводки контекст был ниже порога; (3) проверь один и тот же результат во всех пресетах; (4) проверь YAML/конфиг штатной проверкой (check-preset-configs/иной доступный парсер) и посчитай фактический trigger для Codex = 217600; :3080 не перезапускай, profile не устанавливай; верни команды/вывод/коды и что не проверено.
