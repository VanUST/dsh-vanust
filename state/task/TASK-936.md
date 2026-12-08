---
id: TASK-936
kind: task
title: "Свести факты первого показа и исправить навигацию GUIDE"
status: done
revision: 4
createdAt: 2026-12-07T15:17:19.484Z
updatedAt: 2026-12-07T15:41:08.004Z
acceptance:
  - text: "Абзац GUIDE совпадает с кодом панели и её README; путь без клиента назван точными путями."
    done: false
  - text: "Конфликт языка записан как открытое решение владельца, ни язык, ни критерий не изменены молча."
    done: false
  - text: "Факты для показа переданы с file:line и с границей проверки."
    done: false
boardId: task-mxdez2tu-drhnvq
chore: true
choreReason: "Исправление навигации у её владельца и сверка фактов для показа; новых требований не заводит."
inline: true
nonScope: ["Не менять панель, записи анализа, кейсы, state/ и работающее развёртывание."]
resultEvidence: ["docs/GUIDE.md:17-29 — Plan читает state/views/plan.json; путь без клиента назван", "plugins/project-state-panel/client.js:51, 3523-3598, 5301, 5391, 5137-5138", "docs/analysis/panel-owner-view.json R-3 proven (mxc8khqm-r8rwb-1); tri-polya… stale (mxd71xze-larxp-1 exit 1, 7/9)", "docs/cases/osnovanie-trebovaniya-…json verified 13/13; docs/cases/runs/osnovanie-…/** отсутствует", "plugins/project-state-panel/package.json:4 против R-3/PX-AC-3"]
resultSummary: "Факты первого показа сведены, навигация GUIDE исправлена: Plan рисует state/views/plan.json, путь без клиента назван (plan.md; coverage.json + docs/cases/<case-id>.json; docs/analysis/<initiative>.json). Сверено: сохранение требования доказано, вёрстка 23/23; поздний отказ R-3 по русским подписям виден на источнике и на живой :3080, конфликт с package.json:4 вынесен владельцу; R-1 13/13, но вывод прогона отсутствует в HEAD и на диске — ожидание вне критериев. Вход: State → Project state → Requirements/Plan."
scope: [docs/GUIDE.md]
steps: ["Сверить код экрана Plan, README панели и абзац GUIDE.", "Проверить состояние кейсов R-3 и R-1 на текущей сборке по файлам.", "Исправить абзац GUIDE и назвать путь без клиента.", "Передать факты для показа страницы."]
stepsDone: 4
---

Зафиксировать для первого показа достоверное состояние двух возможностей: что говорят принятые записи, что делает текущая сборка и где владелец открывает результат — в панели и без клиента. Исправить абзац GUIDE «Where the work stands», который противоречит панели (будто вкладка Plan читает записи анализа и не читает сгенерированный план; код рисует state/views/plan.json), и назвать путь без клиента: state/views/plan.md для плана, state/views/coverage.json и docs/cases/<case>.json для доказательства требования. Конфликт языка (критерий R-3 «подписи на русском» против package.json «The chrome is English») здесь НЕ решается: он выносится владельцу с обоими источниками.
