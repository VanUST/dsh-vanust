---
id: TASK-610
kind: task
title: "FR3: таблица required output как данные брифа"
status: done
revision: 7
createdAt: 2026-12-01T20:36:06.511Z
updatedAt: 2026-12-02T10:27:28.598Z
acceptance:
  - text: "delegate_task рендерит секции required output по пресету ребёнка (карта preset→секции — данные, не 12 копий прозы)"
    done: false
  - text: "delegation_brief рендерит те же секции по роли"
    done: false
  - text: "общая часть (доказательство + что не проверил) остаётся в CHILD_POLICY и в карту не попадает"
    done: false
  - text: "бриф без секций для неизвестного пресета деградирует к общей форме, без исключения"
    done: false
  - text: "make verify и тесты обоих плагинов зелёные; форма брифа покрыта тестом"
    done: false
boardId: task-mx55pxjy-znwjgr
nonScope: ["персоны и политики (P1/P3/P4) — другая задача", "линт и allowPaths — закрыты (TASK-603)", "маршрут ролей — в review", "перезапуск сервера"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-324]
resultEvidence: ["plugins/delegation-brief/lib/required-output.mjs — карта 12 строк, один владелец формы", "plugins/orchestrator/orchestrator.mjs — requiredOutputSection(preset), резолвер модуля для дерева и установленной раскладки", "plugins/delegation-brief/lib/brief.mjs + index.mjs — preset в обоих инструментах, тот же блок", "plugins/orchestrator/test/required-output.test.mjs 4/4; delegation-brief brief.test.mjs 9/9; make test ONLY=orchestrator 13/13", "make verify exit 0; tarball'ы 0.1.10/0.1.93, tarball:matches-source PASS", "TEST-142: green mx574nxf-fcwmu-1 (11/11 оба рендерера), red mx574lv0-knd0a-1 (26 провалов на HEAD); case_gate ok"]
resultSummary: "FR3 реализован: карта preset→{artifact, sections} — один модуль, оба рендерера (delegate_task и delegation_brief/return) читают её; неизвестный пресет — общая форма; общая часть осталась в CHILD_POLICY. Тесты 13/13 и 9/9, make verify exit 0, tarball'ы перепакованы. Кейс TEST-142 измерен: 11/11 на текущем дереве, 0/11 на HEAD."
role: BACKEND
scope: [plugins/orchestrator/, plugins/delegation-brief/]
---

Реализовать FR3: по-ролевой контракт на выход живёт данными в брифе. Новый модуль карты preset→{artifact, sections} (12 строк), который читают оба рендерера — delegate_task (orchestrator.mjs) и delegation_brief (lib/brief.mjs); общая часть остаётся в CHILD_POLICY. Без 12 копий прозы в персонах.
