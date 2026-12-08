---
id: TASK-982
kind: task
title: "Библиотека скиллов переехала в проект"
status: done
revision: 3
createdAt: 2026-12-08T15:56:23.988Z
updatedAt: 2026-12-08T15:56:27.006Z
acceptance:
  - text: "Все 124 скилла лежат в .agents/skills и закоммичены"
    done: false
  - text: "домашний путь харнесса — ссылка на .agents/skills"
    done: false
  - text: "скилл грузится из проекта (resourceBase указывает в проект)"
    done: false
  - text: "проверки документации, бюджета промпта, глоссария и таблицы ролей зелёные"
    done: false
boardId: task-mxevt6ej-isjk4r
chore: true
choreReason: "Перенос библиотеки и правило её места — настройка развёртывания, требование в записи анализа не заводится."
inline: true
resultEvidence: ["ls -la ~/.npm/dsh/skills -> skills -> /home/iustimov/dsh-kit/.agents/skills", "skill_inventory: total 124, library через ссылку", "skill humanizer-ru: resourceBase /home/iustimov/dsh-kit/.agents/skills/humanizer-ru, 15 339 символов", "git commit 240c5ca: 226 files changed, 37 686 insertions (только .agents и AGENTS.md)", "check-documentation ok; check-prompt-budget 3358 B при бюджете 3400 B; check-glossary ok; check-role-table ok", "страница :3080 после перезапуска: 43 437 B, 5 вхождений dshmarket"]
resultSummary: "Библиотека скиллов (124 скилла, 4,3 МБ) перенесена в .agents/skills и закоммичена (240c5ca, 226 файлов); $DSH_HOME/skills — символическая ссылка на проект, поэтому skill_evolve пишет туда же. Скилл грузится с resourceBase в проекте, проверки кита зелёные, маркет после перезапуска жив."
scope: [.agents/skills/, AGENTS.md]
steps: ["Перенести библиотеку в .agents/skills", "Сделать домашний путь ссылкой", "Проверить загрузку скилла из проекта", "Прогнать проверки кита", "Закоммитить"]
stepsDone: 5
---

Библиотека скиллов лежит в репозитории (.agents/skills) и коммитится вместе с ним; домашний путь харнесса — символическая ссылка на неё, поэтому skill_evolve пишет новые скиллы в проект.
