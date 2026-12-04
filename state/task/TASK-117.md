---
id: TASK-117
kind: task
title: "B14: человеческий слой записи и линт из словаря"
status: done
revision: 25
createdAt: 2026-12-04T17:10:56.528Z
updatedAt: 2026-12-04T17:46:56.709Z
acceptance:
  - text: "Новая или изменённая запись без human или с заглушкой/перелимитом отклоняется до записи; старая запись читается с предупреждением (красный до правки, зелёный после)."
    done: false
  - text: "Текст human с термином из запрещённых заменителей или внутренним именем без пояснения отклоняется правилами, сгенерированными из словаря; пояснённый термин проходит."
    done: false
  - text: "Панель и план показывают human первой, идентификатор после; старые записи видны с пометкой."
    done: false
  - text: "Отчёт специалиста обязан содержать сводку для владельца — форма задаётся брифом, наличие проверяет приёмка."
    done: false
  - text: "Тесты каждого поведения красные на старом коде и зелёные после; изменённые плагины перепакованы; make verify зелёный."
    done: false
boardId: task-mx98plux-8t0gg8
nonScope: ["Не переписывать существующие записи, кейсы и строки задач", "Не менять правила словаря (B15 сделан) и реестр документов (B20)", "Не устанавливать архивы и не перезапускать 3080", "Не менять docs/ARCHITECTURE.md"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-017]
resultEvidence: ["make test ONLY=analysis 8/8, ONLY=test-cases 12/12, ONLY=taskboard 22/22, tests/b14/human.test.mjs 3/3, make verify 22/22 — всё exit 0", "node scripts/emit-language-rules.mjs --check — canonical and copies match the glossary, exit 0; копии language-rules.json в трёх архивах, правило check-portability language-rules:copies-identical", "Зелёный прогон кейса L-1 mx99c8nj-zn30l-1: node docs/cases/drivers/t-live-language.mjs — exit 0, 2/2, coveredCriterionIds REQ-017-C01…C03; красный mx99c6gi-bvm5j-1 на копии HEAD — exit 1", "Архивы: analysis 0.1.38 dc9f5214…, test-cases 0.1.58 52c8a676…, taskboard 0.1.123 fe3485a6…, project-state 0.1.44 dcbaab1a…, panel 0.1.85 9b9b9f9b…, delegation-brief 0.1.11 d744b160…"]
resultSummary: "Человеческий слой записи сделан и измерен: поле human {what, why, status, fromYou} у трёх владельцев с линтом на границе инструментов по правилам из двухрегистрового словаря; байтовые копии правил в трёх архивах с проверкой в переносимости и упаковке; формулировка показывается первой в панели и плане, старая запись читается с humanMissing; отчёт специалиста начинается сводкой для владельца. Все целевые наборы и make verify зелёные; шесть плагинов перепакованы. Кейс L-1: красный mx99c6gi на копии HEAD, зелёный mx99c8nj (2/2)."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/package.json, plugins/analysis/language-rules.json, plugins/test-cases/test-cases.mjs, plugins/test-cases/package.json, plugins/test-cases/language-rules.json, plugins/taskboard/taskboard.mjs, plugins/taskboard/package.json, plugins/taskboard/language-rules.json, plugins/project-state/lib/views.mjs, plugins/project-state/package.json, plugins/project-state-panel/client.js, plugins/project-state-panel/package.json, plugins/delegation-brief/lib/required-output.mjs, plugins/delegation-brief/package.json, scripts/emit-language-rules.mjs, scripts/run-language-rules-copies.mjs, scripts/check-portability.mjs, scripts/pack-plugin.mjs, tests/b14/, plugins/cc-dsh-analysis-0.1.35.tgz, plugins/cc-dsh-analysis-0.1.36.tgz, plugins/cc-dsh-test-cases-0.1.54.tgz, plugins/cc-dsh-test-cases-0.1.55.tgz, plugins/cc-dsh-taskboard-0.1.121.tgz, plugins/cc-dsh-taskboard-0.1.122.tgz, plugins/cc-dsh-project-state-0.1.43.tgz, plugins/cc-dsh-project-state-0.1.44.tgz, plugins/cc-dsh-project-state-panel-0.1.84.tgz, plugins/cc-dsh-project-state-panel-0.1.85.tgz, plugins/cc-dsh-delegation-brief-0.1.10.tgz, plugins/cc-dsh-delegation-brief-0.1.11.tgz]
---

Дать записям человеческий слой (B14) по решению ARCH-LANGUAGE-1.

1. Поле `human {what, why, status, fromYou}` в трёх владельцах: запись анализа (требование), кейс, строка задачи. Лимит 500 символов суммарно; у каждого владельца — запись при создании и обновление при закрытии; текст не меняет машинный статус и не заменяет доказательство. Старые записи без поля читаются (предупреждение, не отказ).
2. Линт при записи: отклонять до записи, если поле отсутствует у новой или изменённой записи, если часть пуста или это заглушка (`TODO`, `—`, `n/a`), если превышен лимит, если текст нарушает правила из `node scripts/check-glossary.mjs --emit-language-rules` (запрещённые заменители, внутренние имена без пояснения, идентификаторы без строки в словаре). Битая ссылка в тексте — предупреждение. Правила не дублировать.
3. Показ: панель и план показывают формулировку первой (что/зачем/статус/от вас), идентификатор и подробности — после, под раскрытием; старая запись — заголовок плюс пометка, что человеческой формулировки нет.
4. Отчёт специалиста: обязательная сводка для владельца в начале (итог, что дальше, что нужно от него); форма — в `required-output.mjs`, наличие проверяется при приёме.

Тесты: на каждое поведение — красный на старом коде и зелёный после. Перепаковать только изменённые плагины с подъёмом версий. `make verify` зелёный. В ответе — что изменено, выводы тестов до/после, версии и SHA-256 архивов, что не проверено.
