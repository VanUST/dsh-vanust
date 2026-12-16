---
id: TASK-291
kind: task
title: "Интерфейсная задача критика в MATRIX аудита"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:04.180Z
updatedAt: 2026-12-15T12:03:04.180Z
acceptance:
  - text: "MATRIX аудита знает шестую задачу критика — воспроизведение провала интерфейса — и требует для неё mcp__playwright__*."
    done: false
  - text: "audit-preset-composition проходит; строка критика показывает 6 задач и покрытие 100%; остальные роли не изменились."
    done: false
  - text: "Названо, что правка только в scripts/ и что для живой сессии нужны kit-update --apply и перезапуск :3080."
    done: false
boardId: task-mxhizpnl-aolicc
chore: true
choreReason: "Аудит состава не знает интерфейсную задачу критика и считает покрытие по пяти строкам; браузер уже дан."
inline: true
scope: [scripts/audit-preset-composition.mjs]
---

Добавить в MATRIX аудита задачу критика «воспроизвести провал интерфейса» с потребностью в браузере, чтобы покрытие считалось по шести задачам, а не пяти.
