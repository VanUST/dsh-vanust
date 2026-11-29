---
id: TASK-581
kind: task
title: "Одна фраза — один источник"
status: done
revision: 4
createdAt: 2026-11-29T18:02:01.009Z
updatedAt: 2026-11-29T18:04:41.397Z
boardId: task-mx25c1kp-g4zsaz
chore: true
choreReason: "Правило живёт в двух местах: мёртвый блок карточки несёт старую фразу про пустую инициативу, и при оживлении она вернётся."
nonScope: ["Не менять генератор видов.", "Не переименовывать функции."]
owner:
  kind: agent
  label: UX/UI
  sessionId: 7f24c213-e87a-495b-b738-78c72c201fe1
preset: ux
resultEvidence: ["Удалён недостижимый рендерер карточки initiativeRow (client.js:2295–2343); до удаления во всём файле было ровно одно вхождение initiativeRow — само определение, то есть вызовов не было.", "Поиск после правки: initiativeRow 0, «No requirement in this index names this initiative» 0, «regenerate them with» 0, «В этой инициативе пока нет требований» 1 — фраза живёт в одном месте.", "Драйверы: radar exit 0 (после setup.mjs), empty exit 0; node --test plugins/project-state-panel/test fail 0; panel-ux verify exit 0."]
resultSummary: "Вторая копия фразы удалена вместе с недостижимым рендерером карточки; текст пустой инициативы живёт в одном месте, драйверы и тесты зелёные."
role: UX/UI
scope: [plugins/project-state-panel/client.js, .tmp/plan-radar/]
sessions:
  - sessionId: 7f24c213-e87a-495b-b738-78c72c201fe1
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Убери вторую копию фразы про пустую инициативу: мёртвый блок карточки (client.js:2313) несёт старую английскую строку, и если блок оживёт, неверное сообщение вернётся. Сделай так, чтобы текст жил в одном месте — общий помощник или удаление недостижимого блока с доказательством недостижимости. Верни: что сделал, куда переехала фраза, поиск по старой строке (0 совпадений), коды драйверов.
