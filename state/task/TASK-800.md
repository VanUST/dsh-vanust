---
id: TASK-800
kind: task
title: "Браузерная проверка панели и смены требования"
status: done
revision: 8
createdAt: 2026-12-05T20:06:23.023Z
updatedAt: 2026-12-06T09:54:44.745Z
acceptance:
  - text: "node docs/cases/drivers/panel-item2.mjs → exit 0, все проверки pass, скриншоты приложены"
    done: false
  - text: "Три прежних падения — исправлены в драйвере (статус строчными, payload правки с op upsert и requirements, карточка), а не в продукте"
    done: false
  - text: "Смена критерия: матрица и экран Requirements/Plan после перезагрузки страницы отражают новый статус; Refresh views без перезагрузки — названное наблюдение с файлом-владельцем, не дефект, если контракт не требует перечитывания записи"
    done: false
  - text: "CASE_NEGATIVE_CONTROL=panel-item2-p1 → exit 1 (контрольный красный); кейс записан только при реальном красном, иначе названа причина"
    done: false
  - text: ".tmp/panel-item2/ убран; драйвер docs/cases/drivers/panel-item2.mjs остаётся; живой :3080 не тронут"
    done: false
boardId: task-mxauemd5-jetqht
nonScope: ["plugins/ — не менять продуктовый код", "state/, docs/analysis/ живого проекта — не менять", "Живой сервер :3080 и установленный профиль", "Другие кейсы"]
owner:
  kind: agent
  label: TESTER
  sessionId: e36c8926-806d-461b-a50c-ea8234b74989
preset: tester
reqIds: [REQ-326, REQ-327, REQ-328]
resultEvidence: ["Таймлайн TESTER: node docs/cases/drivers/panel-item2.mjs → 12/12 PASS, exit 0; три прежних падения исправлены в драйвере (proven строчными, /analysis op upsert с requirements[].id, карточка проверяет объект evidence).", "plugins/project-state/package.json: version 0.1.51, sha256 6b2dd720…38366b — совпадает с записью product_shell_violation; mtime 23:06:26, архив cc-dsh-project-state-0.1.51.tgz — 23:06:27.", "DEVOPS task-mxaudvq2-ylbnkd (done): pack-plugin --dir plugins/project-state → 0.1.50 -> 0.1.51, sha256 1ad9fcbc…, exit 0; манифест архива package/package.json: version 0.1.51."]
resultSummary: "Браузерная проверка панели и смены требования: драйвер docs/cases/drivers/panel-item2.mjs — 12/12 PASS, exit 0; матрица и экраны Requirements/Plan показывают покрытие AC-1/AC-2 кейсом item2-case, AC-3 не покрыт; после Refresh и перезагрузки требование читается unverified, план относит его к «Unrecognized status». Два дефекта панели названы и не чинились: человеческая дельта {what,status,fromYou} не рендерится; изменённое неподтверждённое требование не попадает в группу действия владельца."
role: TESTER
scope: [docs/cases/drivers/, .tmp/panel-item2/]
sessions:
  - sessionId: e36c8926-806d-461b-a50c-ea8234b74989
    label: TESTER
    role: TESTER
    status: sleeping
---

Довести драйвер panel-item2.mjs до зелёного после таймбокса: исправить три неверных ожидания (статус строчными, payload правки с op upsert и requirements, проверка карточки), проверить смену критерия по матрице и по экрану Requirements/Plan после перезагрузки страницы, отдельно назвать поведение Refresh views (проекция обновилась, запись анализа нет) как наблюдение с файлом-владельцем, снять контрольный красный, записать кейс только при реальном красном и убрать стенд.
