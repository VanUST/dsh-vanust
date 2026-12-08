---
id: TASK-938
kind: task
title: "Измерить, что сохранение требования действительно видно из другой сессии"
status: done
revision: 8
createdAt: 2026-12-07T15:17:22.190Z
updatedAt: 2026-12-08T10:55:48.273Z
acceptance:
  - text: "Красный на неверном продукте и зелёный на текущей сборке: команда, вывод, код возврата, сборка."
    done: false
  - text: "Новый кейс с PX-AC-1, драйвером, testHash и границей вывода; старый кейс не перепривязан без причины."
    done: false
  - text: "Точное действие входа в панель и результат его проверки (живой экземпляр или явно помеченный одноразовый)."
    done: false
  - text: "Ничего в продукте, записях и :3080 не изменено."
    done: false
boardId: task-mxdez4ao-a2w0hp
nonScope: ["Не менять продукт, реальные записи анализа и state/, не перезапускать и не обновлять :3080, не печатать токен или иные секреты, не менять решение о языке."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: REQ-357
reqIds: [REQ-357]
resultEvidence: ["case_gate sokhranenie-trebovaniya-chitaetsya-iz-drugoi-sessii: verified, blockers [], testHashOk true, redSource wrong-product, runBy tester", "Green: mxdfm90c-xqyfv-1 exit 0, 13/13, saveCommands=1, session2Values=3, fileValues=3, pageErrors=0", "Red wrong-product /tmp/pv-cross-wrong: mxdflvyx-yozt1-1 exit 1, 7 проверок; negative control mxdfliqc-31khg-1 exit 1", "docs/cases/runs/sokhranenie-trebovaniya-chitaetsya-iz-drugoi-sessii/mxdfm90c-xqyfv-1/*.png; docs/cases/runs/owner-login-live-3080/*.png; pid :3080 1506639 не менялся", "docs/cases/drivers/pv-cross-session-save.mjs testHash 13bf2fa7dc79840f…; surfaceFiles plugins/project-state-panel/, plugins/analysis/"]
resultSummary: "Сохранение требования доказано: после одной правки текста, веса и критериев запись читается из нового контекста браузера и файл несёт те же значения на rev+1. Кейс sokhranenie-trebovaniya-chitaetsya-iz-drugoi-sessii (PX-AC-1, REQ-357) записан и verified: зелёный mxdfm90c-xqyfv-1 exit 0, 13/13, saveCommands=1; красный на неверном продукте mxdflvyx-yozt1-1 exit 1 — падают именно проверки новых значений, подготовка прошла; контрольный отказ mxdfliqc-31khg-1. case_gate: blockers [], testHashOk true. Вход владельца проверен на живой :3080 без записи: State → Requirements → R-3 показывает Evidence Now; Plan открывается «Work plan» (английские подписи на живой сборке). Найден дефект: сообщение «сохранено» недостижимо — карточка закрывается сразу, .ps-notice пуст."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Доказать или опровергнуть, что сохранение требования из панели действительно записано и читается вне той страницы, которая его сохранила. На одноразовом втором экземпляре (свой порт, копия docs/analysis и state/; :3080 не трогать) в реальном браузере изменить у требования копии текст, вес и критерии одним проходом и сохранить; затем в НОВОМ контексте браузера (другая сессия) открыть панель и прочитать запись через её публичный путь чтения — все три значения должны быть на месте. Дополнительно прочитать запись в файле и указать, чем этот путь отличается от публичного. Контроль: копия, где экран сообщает «сохранено», но запись заглушена, — кейс обязан отказать ИЗ-ЗА отсутствующего изменения, а не из-за сломанной подготовки. Оформить кейс приёмки через библиотеку кейсов (docs/cases + драйвер), criterionId PX-AC-1, linkedTaskId — задача реализации панели, не эта проверка; снять красный на неверном продукте и зелёный на текущей сборке с командой, выводом и сборкой. Отдельно: вход владельца в панель — открыть панель (живую :3080, не печатая токен, либо тот же билд на одноразовом экземпляре с явной пометкой), проверить, что вкладки Plan и Requirements открываются и карточка требования показывает состояние доказательства; записать точное действие (куда нажать) и безопасные снимки. Текущий кейс r-3-russkie-podpisi... падает на английских подписях плана — это НЕ предмет этой задачи и НЕ повод менять язык; не трогай его условие и не «исправляй» подписи.
