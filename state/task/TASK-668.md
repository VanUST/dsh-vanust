---
id: TASK-668
kind: task
title: "Включить приём изображений у Qwen4-Max в профиле web"
status: done
revision: 3
createdAt: 2026-12-22T14:58:56.595Z
updatedAt: 2026-12-22T14:59:19.367Z
acceptance:
  - text: "В собранном профиле web у qwen4-max есть input: [text, image]"
    done: false
  - text: "Профиль загружается без ошибок (dsh --profile web --dump-config, код 0)"
    done: false
boardId: task-mxytx4bv-g0n3xq
chore: true
choreReason: "Исправление конфигурации профиля харнесса: модель qwen4-max не заявляла вход изображений, из-за чего харнесс заменял картинки текстом."
nonScope: ["Перезапуск dsh web и замена сервера :3080", "Изменение других моделей qwen-plus", "Изменение кода DSH"]
owner:
  kind: agent
  label: DEVOPS
resultEvidence: ["cordis.patch.yml:1132 добавлено `input: [text, image]` для qwen4-max", "node .../dsh/lib/bin.js --profile web --dump-config | grep -A14 'id: qwen4-max' → input: [text, image], код 0", "POST http://127.0.0.1:18081/v1/chat/completions с PNG красная/синяя половина → 200, ответ «Левая половина красная, правая синяя», usage.prompt_tokens_details.image_tokens=72"]
resultSummary: "В ~/.dsh/profiles/web/cordis.patch.yml модели qwen4-max добавлено input: [text, image]. Собранный профиль web содержит эти модальности; шлюз Qwen4-Max ранее доказал, что видит изображение."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/]
---

В профиле web у модели qwen-plus/qwen4-max объявить входные модальности text и image, чтобы харнесс передавал картинки модели, а не подменял их текстом. Проверено: шлюз qwen4-max видит изображение.
