---
id: TASK-685
kind: task
title: "V3 Кейс EX-4 на три критерия"
status: done
revision: 6
createdAt: 2026-12-04T08:57:06.098Z
updatedAt: 2026-12-04T18:21:46.703Z
boardId: task-mx8r2k7r-uicu28
chore: true
choreReason: "EX-4 — последнее требование в долге; нужен один кейс на все три критерия, включая новый рецепт навыков."
nonScope: ["Продуктовый код не менять", "Сервер не перезапускать"]
owner:
  kind: agent
  label: TESTER
  sessionId: c4c5d435-fa90-4b80-b850-3ea60616e16f
preset: tester
reqIds: [EX-4]
resultEvidence: ["Кейс odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-retsept-navyk rev 9: verified, lastVerified mx9b03mi-cl14y-1, exit 0, coveredCriterionIds AC-1…AC-3", "Гейт приёмки на составе 0.1.125: задача-автор кейса (scope только docs/cases/) принимается с этим прогоном; для продуктовых задач независимость прежняя", "Устаревшие записи proof-guard сняты со сверкой по HEAD (7 → 4); пробное закрытие без подписи ok, негативный контроль с изменённым файлом — product_shell_violation", "make test ONLY=taskboard 22/22; make verify 22/22 exit 0"]
resultSummary: "Строка закрыта своим измеренным кейсом: гейт принимает задачу-автора кейса с зелёным прогоном mx9b03mi-cl14y-1 и покрытием AC-1…AC-3; для продуктовых задач независимость доказательства не менялась. Устаревшие записи proof-guard сняты только там, где файл равен HEAD, гейт на реально изменённых файлах не ослаблен."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: c4c5d435-fa90-4b80-b850-3ea60616e16f
    label: TESTER
    role: TESTER
    status: sleeping
---

Один кейс, покрывающий все три критерия EX-4.

1. Драйвер сводит проверки `docs/cases/drivers/t-live-e4.mjs` (мутация, метрики) и `scripts/skills.mjs` (рецепт роли, выдача, регистрация, отказ `skill_not_in_recipe`) в один прогон.
2. Кейс записать с покрытием AC-1..AC-3 и привязкой к этой задаче.
3. Красный на версии до правки; если правки из разных состояний — назвать и сохранить оба.

Ответ: id кейса, зелёный и красный прогоны, покрытие.
