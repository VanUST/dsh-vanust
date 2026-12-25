---
id: TASK-676
kind: task
title: "Батч A2b — TESTER: независимые кейсы R-H33–R-H38 с задачами из трассировки"
status: review
revision: 9
createdAt: 2026-12-22T16:10:52.401Z
updatedAt: 2026-12-22T16:50:58.612Z
acceptance:
  - text: "Таблица по R-H33–R-H38: кейс, red/green runId, revision/status, вердикт/пробел, linkedTaskId; команды/вывод/коды и что не проверено."
    done: false
boardId: task-mxywhn03-nm22p0
nonScope: ["Не менять продукт, profile, production state, analysis и :3080; не выводить секреты", "Не подгонять кейс под реализацию"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H33, R-H34, R-H35, R-H36, R-H37, R-H38]
role: TESTER
scope: [docs/cases/h07-panel/, docs/cases/]
---

По отчёту TASK-674: создать/расширить независимые живые кейсы для R-H33–R-H38 с верными linkedTaskId из трассировки, и измерить настоящий wrong-product red на прошлой версии (git-копия до H07-правок, например 24b1d004) и green на изолированном кандидате :3082 с панелью 0.1.156 (DSH_HOME/профиль в /tmp; :3080 не трогать; временный сервер остановить). Требования и задачи: (1) R-H33 — история изменений плана и требований: прежнее содержание, дата и причина видны; старые значения рядом; история не удаляется (AC-1/AC-2); linkedTaskId для кейса = task-mxx4r8iy-v153mt (TASK-548, есть в trace R-H33). (2) R-H34 — читаемый список, одно редактирование, быстрые действия (AC-1/AC-2/AC-3); linkedTaskId = task-mxx4m4fu-ekizhv (TASK-545, в trace R-H34). (3) R-H35–R-H38 — единая сортировка oldest/newest во всех списках, отдельный фильтр статуса вместе с сортировкой (R-H35); подробности справа во всех пяти разделах (R-H36); компактный заголовок с рабочей областью/чатом и одной отметкой расхождения сборок (R-H37); единая палитра, цвета разделов различимы (R-H38); один общий живой кейс может покрыть R-H35–R-H38, linkedTaskId = task-mxx4ph6x-9kdzf9 (TASK-546, в trace R-H35–R-H38). Для каждого кейса: case_record с testPath/runCommand, failsWhen/trigger/oracle/realism, coveredCriterionIds по критериям; запустить red на копии прошлой версии и green на кандидате; записать verdicts с taskId, равным linkedTaskId; вернуть таблицу: требование, кейс, red/green runId, revision/status, вердикт/пробел. Если какой-то критерий нельзя проверить на живом кандидате без production-данных, использовать временные данные в workspace кандидата /tmp и назвать это. Не менять продукт, profile, production state, analysis и :3080; править только docs/cases/.
