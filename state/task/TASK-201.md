---
id: TASK-201
kind: task
title: "Добавить GPT-6.3 Astra в модели openai-codex"
status: done
revision: 3
createdAt: 2026-12-14T12:33:34.695Z
updatedAt: 2026-12-14T12:34:00.638Z
acceptance:
  - text: "gpt-6.3-astra присутствует в списке моделей openai-codex в обоих файлах профиля"
    done: false
  - text: "YAML профиля разбирается без ошибки"
    done: false
boardId: task-mxn97f35-lzs6p4
chore: true
choreReason: "Правка конфигурации профиля по прямой просьбе владельца: добавить модель."
inline: true
resultEvidence: ["grep -n 'gpt-6.3-astra' profile/cordis.patch.yml -> line 1172; $DSH_HOME/profiles/web/cordis.patch.yml -> line 1190", "YAML профиля разобран парсером yaml: exit 0"]
resultSummary: "Модель gpt-6.3-astra добавлена в список openai-codex в профиле кита и в установленном профиле web."
scope: [profile/cordis.patch.yml, /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml]
---

В списке моделей маршрута openai-codex появилась GPT-6.3 Astra с теми же возможностями, что GPT-6.2 Astra; харнесс не перезапускался.
