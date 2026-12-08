---
id: TASK-975
kind: task
title: "Расширить кейс R-1 до всех критериев и перемерить"
status: review
revision: 5
createdAt: 2026-12-08T14:40:03.217Z
updatedAt: 2026-12-08T14:50:06.829Z
acceptance:
  - text: "Драйвер кейса покрывает PV-AC-1, PV-AC-2 и PV-AC-5: добавлено состояние «проекция недоступна/неполна — карточка говорит not measured»; CASE_SUMMARY называет все три критерия."
    done: false
  - text: "Красный на копии прежней сборки 0c11a1a (wrong-product) и зелёный на текущей; кейс verified, linkedTaskId task-mxes8t0p-26j3x4."
    done: false
  - text: "Продукт не менялся; возвращены runId обоих прогонов."
    done: false
boardId: task-mxet2oau-2nwbq2
nonScope: ["Не менять продукт, state/ и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: TESTER
  sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
sessions:
  - sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
    label: TESTER
    role: TESTER
    status: sleeping
---

Расширить кейс R-1 до всех действующих критериев: добавить в драйвер состояние «проекция недоступна или неполна — карточка говорит not measured» (PV-AC-2) и переназвать покрытие на PV-AC-1, PV-AC-2, PV-AC-5. Снять красный на копии прежней сборки 0c11a1a (wrong-product) и зелёный на текущей; кейс verified, привязан к задаче исправления task-mxes8t0p-26j3x4; вернуть runId обоих прогонов.
