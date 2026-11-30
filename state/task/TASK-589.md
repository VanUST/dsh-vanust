---
id: TASK-589
kind: task
title: "Интерфейс на английском, данные любого языка"
status: done
revision: 5
createdAt: 2026-11-30T08:16:14.694Z
updatedAt: 2026-11-30T08:20:32.233Z
boardId: task-mx2zulj7-t4vzna
nonScope: ["Не переводить данные: заголовки требований и инициатив, тексты требований, идентификаторы.", "Не менять генератор видов."]
owner:
  kind: agent
  label: UX/UI
  sessionId: 7f24c213-e87a-495b-b738-78c72c201fe1
preset: ux
reqIds: [REQ-313]
resultEvidence: ["Стадии: proposed / in progress / not started / waiting for proof / broken / verified; для пустой инициативы — no requirements.", "Шапка: 22 requirements broken · 1 requirement in progress · 157 requirements waiting for proof · 23 requirements verified · 87 requirements not started · 14 requirements proposed, сумма 304.", "Группы broken · 9 initiatives и так далее; сортировка by stage / by progress / by activity / by title.", "Четыре пустых состояния по-английски, в тексте про критерии нет обещания перегенерации; подсказки N/M — verified N of M requirements / cases.", "Кириллических интерфейсных строк в вкладке плана 0; данные остались русскими — 57 из 65 видимых заголовков.", "Сохранено: сумма 304, N/M, сортировка, липкие заголовки, компактные пустые состояния 4 px, три чтения, axe 0; драйвер красный exit 1 с 34 провалами, зелёный exit 0."]
resultSummary: "Интерфейс вкладки плана переведён на английский по правилу владельца; данные остались на своём языке; кириллических интерфейсных строк в вкладке 0."
role: UX/UI
scope: [plugins/project-state-panel/client.js, .tmp/plan-lang/]
sessions:
  - sessionId: 7f24c213-e87a-495b-b738-78c72c201fe1
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Приведи интерфейс вкладки плана к одному языку по решению владельца: интерфейс английский, данные любого языка. Переведи на английский интерфейсные строки: четыре пустых состояния в теле требования, названия шести стадий, текст шапки с числами, подписи групп в оглавлении. Смысл не менять: broken, in progress, waiting for proof, verified, not started, proposed; числа с единицей счёта. Ложное обещание про перегенерацию не возвращать. Проверь поиском по файлу, что русских интерфейсных строк не осталось, а русский текст из данных остался. Прогони драйвер красным по каждому пункту и зелёным, приложи скриншоты. Верни: таблицу «было → стало» по стадиям, шапке и пустым состояниям, результат поиска, коды.
