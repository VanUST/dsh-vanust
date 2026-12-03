---
id: TASK-034
kind: task
title: "D-PANEL-078 Снять панель 0.1.78 и сравнить с образцом А"
status: done
revision: 6
createdAt: 2026-12-02T20:24:24.522Z
updatedAt: 2026-12-02T20:59:35.148Z
boardId: task-mx6kqqsq-rkpnfa
chore: true
choreReason: "Панель 0.1.78 сделана по образцу А, но в браузере не проверялась; владельцу нужно увидеть пары «А / А с новыми данными» до перезапуска."
nonScope: ["Живой сервер 3080 не трогать", "Код не менять", "Копии после съёмки убрать"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["reports/panel-candidates/A-new-requirements.png и A-new-plan.png — 0.1.78 на одноразовом экземпляре, 1440×1000", "reports/panel-candidates/README.md — раздел «0.1.78 против А»: 7 отличий на Requirements, 6 на Plan", "Скелет А сохранён: те же режимы, двухпанельный навигатор, сортировки by stage/progress/activity/title, четыре инициативы с прогресс-барами", "Живой 3080 не тронут (PID 169677, 401); экземпляр 3081 остановлен, копии удалены"]
resultSummary: "0.1.78 снята и сравнена с образцом А: скелет А сохранён (режимы, двухпанельный план, сортировки, карточки инициатив с прогрессом), отличия — новые данные в строке (статус из записи, покрытие критериев, доказательство, «What the owner needs»), блок BUILD в левой колонке и переезд счётчиков REQ/TASK/TEST туда же. Живой сервер не тронут."
role: DEVOPS
scope: [reports/panel-candidates/]
steps: ["Одноразовый экземпляр 3081 с 0.1.78", "Съёмка Requirements и Plan при 1440", "Сравнение с A-requirements.png и A-plan.png, список отличий", "Остановка и уборка копий"]
stepsDone: 0
---

Снять панель 0.1.78 на одноразовом экземпляре и положить её рядом с образцом А.

1. Поднять одноразовый экземпляр: `cp -a` дерева в `/tmp/dsh-panel-3081`, копию дома в `/tmp/dsh-home-3081`, перенаправить `storages/workspace.json` на копию, свести копию дома к дереву (`--apply --keep-model-config --no-harness --no-tools`), запустить на порту 3081, взять launch URL из вывода в файл.
2. Открыть в headless Chrome при ширине 1440 и снять: экран Requirements и экран Plan.
3. Положить рядом с образцами: `reports/panel-candidates/A-new-requirements.png` и `A-new-plan.png`; в `reports/panel-candidates/README.md` добавить раздел «0.1.78 против А» с честным перечислением отличий (раскладка, плотность, шрифты, отступы, элементы, которых в А не было).
4. Остановить экземпляр, удалить копии.

Ответ: пути двух новых скриншотов, список отличий от A-requirements.png и A-plan.png, вердикт «визуал совпадает / расходится в N местах». Верни сводку в задачу.
