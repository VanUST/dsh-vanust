---
id: TASK-520
kind: task
title: "GUIDE: сверить с сегодняшними правилами и вернуть verify в зелёное"
status: done
revision: 4
createdAt: 2026-11-28T21:08:52.377Z
updatedAt: 2026-11-28T21:11:14.719Z
boardId: task-mx0wkhza-jrsw2i
chore: true
choreReason: "После коммита make verify красный: дата проверки docs/GUIDE.md старше файлов, которые он описывает, а правило про флаг влияния на архитектуру в GUIDE не отражено."
nonScope: ["Не менять код плагинов и политику.", "Не трогать ARCHITECTURE и TERMINOLOGY по существу."]
owner:
  kind: agent
  label: DOCS
  sessionId: 4ffe0019-2f15-446e-89e0-1257ad7a3092
preset: docs
resultEvidence: ["check-documentation exit 0 (documentation ok); make verify exit 0, в нём role table ok и prompt playbooks ok.", "Сверено и дописано по трём изменениям: правило флага влияния на архитектуру (§7.1), роль TESTER и браузер из .tools (§4, §2.1), вкладка плана читает вид один раз (§1).", "Дата проверки 2026-11-29 поставлена после сверки; изменён только docs/GUIDE.md.", "Основания строк названы: orchestrator.mjs:517 и :881, store.mjs:1905, analysis README:67, profile cordis.patch.yml:604–609, project-state-panel README:16,24."]
resultSummary: "GUIDE сверен с сегодняшними правилами и дополнен тремя изменениями, дата проверки поставлена после сверки, проверка документации и make verify снова зелёные."
role: DOCS
scope: [docs/GUIDE.md]
sessions:
  - sessionId: 4ffe0019-2f15-446e-89e0-1257ad7a3092
    label: DOCS
    role: DOCS
    status: sleeping
---

Верни проверку документации в зелёное состояние честным путём. Сейчас make verify падает: docs/GUIDE.md датирован 2026-11-28, а файлы, на которые он ссылается (plugins/orchestrator/orchestrator.mjs, state/views/plan.md), датированы 2026-11-29. Сделай: (1) сверь содержимое GUIDE с тем, что изменилось сегодня: правило о том, когда ставится флаг влияния на архитектуру (компонент, контракт, владелец данных, внешняя зависимость), роль TESTER и браузер из .tools, вкладка плана; (2) допиши то, чего нет, и убери то, что больше неверно; (3) только после сверки поставь новую дату проверки; (4) прогони node scripts/check-documentation.mjs и приложи код, затем make verify и приложи код. Верни: что изменил, коды.
