---
id: TASK-550
kind: task
title: "Убрать у оркестратора снятие кейсов"
status: done
revision: 11
createdAt: 2026-11-29T13:05:57.067Z
updatedAt: 2026-11-29T13:20:29.522Z
boardId: task-mx1urbe5-gvbw9l
chore: true
choreReason: "Оркестратор получил снятие кейсов (case_deprecate), хотя снятие — полномочие владельца библиотеки; автор с глаголом снятия может убрать неудобное доказательство."
nonScope: ["Не менять данные чужих кейсов.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["В HEAD и в дереве шесть глаголов: case_record, case_update, case_list, case_get, case_drift, case_gate; case_deprecate отсутствует.", "check-role-table exit 0 (22 PASS); test-cases 13/13 exit 0; AUTHOR_ONLY не тронут: чужой кейс отказан, ревизия не изменилась.", "Кейс orkestrator-pravit-tolko-svoi-keysy: красный на дереве с прежним списком (exit 1), зелёный на новом (exit 0), verified, revision 7."]
resultSummary: "Снятия у оркестратора не существовало: проверено по трём местам; case_update оставлен и доказан кейсом с красным на прежнем списке."
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs, plugins/test-cases/README.md, profile/cordis.patch.yml, docs/cases/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Убери у оркестратора снятие кейсов, оставив только правку своих. Сейчас ему выданы case_update и case_deprecate. Снятие — полномочие владельца библиотеки (тестировщика), а не автора: с этим глаголом автор убирает неудобное доказательство. Сделай: (1) убери case_deprecate из карты ролей, строки README и allow-листа профиля; (2) case_update оставь; (3) приведи кейс orkestrator-pravit-tolko-svoi-keysy к новому списку и перепрогони; (4) приложи check-role-table, набор test-cases и фактический список зарегистрированных глаголов. Верни: что изменено, коды проверок, список глаголов.
