---
id: TASK-062
kind: task
title: "E4 Мутационная проверка кейсов и метрики сходимости"
status: done
revision: 9
createdAt: 2026-12-03T20:00:18.025Z
updatedAt: 2026-12-03T20:12:45.163Z
boardId: task-mx7zbl7o-23ob3k
nonScope: ["Навыки по ролям — отдельным решением", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-014
reqIds: [REQ-014]
resultEvidence: ["Кейсы: AC-1 polomka-lovitsya-... (mx7zippy-wyi9p-1), AC-2 metriki-skhodimosti-... (mx7zivi2-1ckev-1), AC-3 izmerenie-sokhraneno-... (mx7zj9s5-h22vc-1) — verified, 10/10, красные на 3c17276 (5/10)", "tests/e4/mutation.test.mjs 2/2; make test ONLY=test-cases 12/12; панель 40/40; make verify зелёный; test-cases 0.1.50, project-state 0.1.40, panel 0.1.83", "tar tzf test-cases-0.1.50.tgz | grep mutation → package/lib/mutation.mjs"]
resultSummary: "E4 закрыта: сила кейса измеряется мутационной проверкой — поломка вносится в одноразовую копию, кейс прогоняется там же, «не поймал» сохраняется как измерение (at, by, mutation, exit, caught, output); проекция считает {measured, missed} по последнему измерению и панель показывает строку Mutation. Три кейса по критерию, красные на реализации, где всё считается поймавшим."
role: BACKEND
scope: [plugins/test-cases/, plugins/project-state/lib/views.mjs, plugins/project-state-panel/client.js, tests/e4/]
---

Сила кейса измеряется, а не предполагается.

По требованию EX-4 (REQ-014):
1. Мутационная проверка: во временную копию вносится поломка (например, изменение поведения), кейс прогоняется — кейс, который **не упал**, помечается как не поймавший; падение — как поймавший.
2. Метрики сходимости видны в проекции и на панели: сколько кейсов измерено, сколько не ловят.
3. Результат хранится как измерение (кто, когда, какая поломка, что вышло), а не как суждение.

Проверки: кейсы под `tests/e4/`, `make test ONLY=test-cases`, `make verify`.

Ответ: как устроена мутационная проверка, что видно в проекции, что не проверено. Верни сводку в задачу.
