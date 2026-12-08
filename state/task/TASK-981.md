---
id: TASK-981
kind: task
title: "Скилл редактора русского текста для всех пресетов"
status: done
revision: 3
createdAt: 2026-12-08T15:47:56.251Z
updatedAt: 2026-12-08T15:48:12.012Z
acceptance:
  - text: "humanizer-ru появляется в каталоге скиллов сессии без перезапуска"
    done: false
  - text: "AGENTS.md содержит короткое обязательное правило для ответов, интерфейса и слайдов"
    done: false
  - text: "линтер humanizer-ru запускается и даёт балл на плохом тексте"
    done: false
  - text: "dshmarket установлен в профиль web и попадает в собранную конфигурацию и клиентскую выдачу второго сервера"
    done: false
boardId: task-mxeviaic-7tqtrk
chore: true
choreReason: "Установка скилла и правило письма — настройка развёртывания для владельца, требование в записи анализа не заводится."
inline: true
resultEvidence: ["Каталог сессии: после установки пришло сообщение о полной замене каталога, строка humanizer-ru в <available_skills> (2026-12-08 ~18:45).", "~/.npm/dsh/skills/humanizer-ru: SKILL.md 28 596 B, references/ (5 файлов), scripts/ (4 файла); frontmatter name=humanizer-ru, MIT, v4.4.0.", "python3 ~/.npm/dsh/skills/humanizer-ru/scripts/lint_style.py /tmp/hzr-test.txt -> \"Машинный стиль: много признаков (балл 10.0; слов 15)\".", "AGENTS.md: добавлен раздел «Русский текст для владельца» (7 пунктов, включая загрузку скилла и линтер).", "dsh plugin --profile web add dshmarket -> \"dependencies: + dshmarket ^1.86.1\"; node_modules/dshmarket = 1.86.1; dsh.profile.bundles += dshmarket.", "dsh --profile web --dump-config -> \"- id: dsh-market / name: dshmarket\" (exit 0).", "Второй сервер dsh web --port 3099: страница 43 437 B содержит {\"id\":\"dshmarket\",\"url\":\"plugins/??dshmarket/client.js&rev=6903a3f3bfff\"}; порт 3099 закрыт после проверки."]
resultSummary: "Скилл humanizer-ru установлен в $DSH_HOME/skills и виден каталогу сессии без перезапуска; в AGENTS.md добавлено короткое обязательное правило для ответов, интерфейса и слайдов с линтером; dshmarket 1.86.1 добавлен в профиль web и проверен вторым сервером на :3099."
scope: [AGENTS.md, /home/iustimov/.npm/dsh/skills/humanizer-ru/, /home/iustimov/.npm/dsh/profiles/web/package.json]
steps: ["Установить humanizer-ru в $DSH_HOME/skills", "Добавить правило в AGENTS.md", "Проверить каталог скилла и линтер", "Установить dshmarket в профиль web", "Проверить сборку профиля вторым сервером"]
stepsDone: 5
---

Владелец получает хороший русский текст от любого пресета: скилл humanizer-ru виден в каталоге сессии, рабочее правило в AGENTS.md требует его применять, длинный текст проверяется линтером. Плюс плагин dshmarket установлен в профиль web.
