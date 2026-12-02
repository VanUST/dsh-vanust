---
id: TASK-612
kind: task
title: "Кейс приёмки для FR3: секции брифа по пресету"
status: done
revision: 5
createdAt: 2026-12-01T21:11:39.891Z
updatedAt: 2026-12-02T10:34:41.059Z
acceptance:
  - text: "Драйвер сверяет блок required output обоих рендереров с таблицей наряда для 11 детских пресетов: секции совпадают дословно и в том же порядке"
    done: false
  - text: "Неизвестный пресет/роль — общая форма, без исключения; карта не содержит общей части (доказательство + что не проверил)"
    done: false
  - text: "Кейс записан через case_record с testPath и runCommand, связан с TASK-610 (task-mx55pxjy-znwjgr)"
    done: false
  - text: "Red на копии git HEAD (старый жёсткий блок) и green на текущем дереве, оба через case_run; TEST-строка создана"
    done: false
  - text: "Оракул — таблица наряда и требование FR3, драйвер не выводит ожидание из реализации"
    done: false
boardId: task-mx56znk0-l5gq4c
nonScope: ["продуктовый код и профиль", "маршрут ролей (в review)", "восстановление доски (после ARCH)", "перезапуск сервера"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-324]
resultEvidence: ["docs/cases/both-brief-renderers-name-the-preset-s-required-output-secti.json — кейс TEST-142", "docs/cases/drivers/required-output-acceptance.mjs — драйвер, парсит таблицу наряда как оракул", "green mx574nxf-fcwmu-1 exit 0; red mx574lv0-knd0a-1 exit 1 (копия git HEAD b0d03c7); NC-red mx5746by-2lu45-1 exit 1", "case_gate task-mx55pxjy-znwjgr: ok true, redSource wrong-product, автор/раннер tester, имплементер backend, testHashOk true"]
resultSummary: "Кейс приёмки FR3 записан и измерен: оба рендерера выдают секции пресета из одной карты (11/11), неизвестный пресет — общая форма; красный на копии HEAD (0/11), зелёный на текущем дереве; case_gate зелёный."
role: TESTER
scope: [docs/cases/]
---

Написать и измерить кейс приёмки для FR3: оба рендерера брифа (delegate_task и delegation_brief) выдают секции пресета из одной карты, дословно по таблице наряда; неизвестный пресет — общая форма. Без TEST-строки требование нельзя пометить proven и закрыть TASK-610. Оракул — таблица наряда, не реализация; красный — на копии git HEAD (там жёсткий блок из четырёх пунктов), зелёный — на текущем дереве.
