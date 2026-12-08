---
id: TASK-969
kind: task
title: "Проверить бюджет промптов и запушить правку знания о состоянии"
status: active
revision: 3
createdAt: 2026-12-08T13:54:52.860Z
updatedAt: 2026-12-08T13:54:55.047Z
acceptance:
  - text: "check-prompt-budget exit 0 (все 12 префиксов ≤ 3400 B), check-preset-configs exit 0, check-documentation exit 0."
    done: false
  - text: "Коммит с правкой промптов и GUIDE §2.4 запушен, remote HEAD совпадает; :3080 не перезапускался."
    done: false
  - text: "Приведены: max-байты префиксов, вывод гейтов, sha коммита."
    done: false
boardId: task-mxergve0-hqh4qy
chore: true
choreReason: "Проверка и публикация правки промптов и GUIDE после замечаний ревью; требования не реализует."
nonScope: ["Не перезапускать :3080; не менять allow-листы; не трогать state/ и записи анализа вручную."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [profile/cordis.patch.yml, docs/GUIDE.md]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: active
---

После замечаний ревью: прогнать check-prompt-budget (все 12 префиксов ≤ 3400 B), check-preset-configs и check-documentation; закоммитить правку profile/cordis.patch.yml и docs/GUIDE.md вместе с остальными изменениями DOCS-задачи и запушить; подтвердить remote HEAD. Сервер не перезапускать.
