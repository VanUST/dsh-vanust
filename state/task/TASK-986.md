---
id: TASK-986
kind: task
title: "Рост навыков убран, библиотека навыков сокращена"
status: done
revision: 3
createdAt: 2026-12-08T16:12:28.428Z
updatedAt: 2026-12-08T16:12:32.144Z
acceptance:
  - text: "в собранной конфигурации профиля нет строк skill-evolve"
    done: false
  - text: "в библиотеке остались только рукописные навыки"
    done: false
  - text: "проверки кита зелёные, кроме чужой правки панели"
    done: false
boardId: task-mxewdu2q-oaf4oz
chore: true
choreReason: "Удаление плагина и чистка библиотеки — обслуживание поставки по прямому указанию владельца, требование в записи анализа не заводится."
inline: true
resultEvidence: ["plugins/inventory.json: 30 -> 29; README/GUIDE/DEPLOYMENT пересчитаны на 29", "pack-plugin: orchestrator 0.1.121 -> 0.1.122, старый tgz удалён", "профиль web: зависимость @cc/dsh-skill-evolve удалена, установлен @cc/dsh-orchestrator 0.1.122", "dsh --profile web --dump-config: строк skill-evolve 0", "библиотека .agents/skills: было 124, осталось humanizer-ru и impeccable; каталог сессии пересобрался на 27 навыков", "make verify: документация, бюджет промпта, глоссарий, таблица ролей, границы — зелёные; портируемость падает только на project-state-panel/client.js (чужая незакоммиченная правка)"]
resultSummary: "Плагин роста навыков удалён из кита и профиля, 122 его навыка стёрты, остались humanizer-ru и impeccable; оркестратор пересобран (0.1.122) без подсказок звать удалённые инструменты."
scope: [plugins/orchestrator/, plugins/inventory.json, profile/cordis.patch.yml, .agents/skills/, docs/GUIDE.md, rules/DEPLOYMENT.md, NOTICE, README.md]
steps: ["Убрать плагин из кита и профиля", "Удалить его навыки", "Пересобрать оркестратор", "Прогнать проверки", "Закоммитить"]
stepsDone: 5
---

Плагин, который сам писал навыки, удалён из кита и профиля; 122 его навыка удалены, остались два рукописных; оркестратор пересобран без подсказок звать удалённые инструменты.
