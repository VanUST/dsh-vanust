---
id: TASK-964
kind: task
title: "Исправить обрезку панели справа на 1437×1084"
status: done
revision: 9
createdAt: 2026-12-08T13:19:17.790Z
updatedAt: 2026-12-08T13:38:54.163Z
acceptance:
  - text: "На 1437×1084, 1499×1126 и 1280 px карточки требований и их текст полностью видны: нет обрезки справа, нет горизонтальной прокрутки, строки переносятся."
    done: false
  - text: "Снимки до/после в браузере на текущем client.js; console без ошибок; замер scrollWidth ≤ clientWidth для основной колонки."
    done: false
  - text: "Логика панели, подписи и данные не меняются."
    done: false
boardId: task-mxeq6zaz-45zhk2
nonScope: ["Не менять данные, службы, state/, кейсы и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: UX/UI
  sessionId: f5afc128-4ece-424f-91e2-19665085cae5
preset: ux
reqIds: [R-3]
resultEvidence: ["До: 90 px за край на 1280×1084 (4/43), 220 px на 1150×867 (6/43); после: 0 за край, scrollWidth=clientWidth на 1437, 1150, 1499, 1280 — драйвер docs/cases/drivers/pv-requirement-card-width.mjs", "Кейс kartochka-trebovaniya-neobrezana-sprava-na-uzkom-okne-izmer: verified, automated, testHash ea4a8bb…, linked task-mxeq6zaz-45zhk2; case_gate для ux без блокировок по новому кейсу", "Правка: plugins/project-state-panel/client.js — .ps-reqeditor .ps-meta { white-space: normal; overflow-wrap: anywhere; }; sha 70212fca… → c59b0b8c…"]
resultSummary: "Обрезка справа исправлена: строки .ps-meta внутри редактора требования не переносились (nowrap), раскрытая карточка требовала 845 px и срезалась .ps-main без прокрутки. Одна CSS-строка делает 0 карточек за краем на 1437×1084 (в т.ч. при 125% = 1150×867), 1499×1126 и 1280×1084; старый клиент воспроизводил 90/220 px. Независимый automated-кейс verified."
role: UX/UI
scope: [plugins/project-state-panel/client.js]
sessions:
  - sessionId: f5afc128-4ece-424f-91e2-19665085cae5
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Владелец видит обрезку справа: на 1437×1084 текст карточек требований обрезан по правому краю, горизонтальной прокрутки нет. Найти причину в вёрстке plugins/project-state-panel/client.js и исправить так, чтобы на 1437×1084, 1499×1126 и 1280 px карточки и их текст были видны полностью, строки переносились, а горизонтальной прокрутки не было. Логику и подписи не менять; доказать снимками и замером scrollWidth/clientWidth в браузере на текущем client.js.
