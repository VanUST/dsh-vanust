---
id: TASK-576
kind: task
title: "Qwen-порог компакции 0.5 вместо 0.8"
status: open
revision: 2
createdAt: 2026-12-21T12:23:40.699Z
updatedAt: 2026-12-21T12:25:16.782Z
acceptance:
  - text: "Все 11 compaction-basic блоков содержат thresholdRatio 0.5 для qwen4-max, qwen3.8-max, qwen3.8-flash."
    done: false
  - text: "Владельцу названы границы: DeepSeek 1 048 576×0.5=524 288 токенов, Qwen 1M×0.8=800 000 до правки и 1M×0.5=500 000 после; конфигурация проверена."
    done: false
boardId: task-mxx8xml8-58kalc
inline: true
nonScope: ["Не менять плагины, state, docs, план; не перезапускать :3080"]
reqIds: [R-H51]
scope: [profile/cordis.patch.yml]
---

В profile/cordis.patch.yml задать всем трём моделям qwen-plus (qwen4-max, qwen3.8-max, qwen3.8-flash) thresholdRatio 0.5 в каждом из 11 блоков compaction-basic, как у deepseek-flash (0.5); объяснить границы до и после и проверить конфигурацию.
