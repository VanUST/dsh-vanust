---
id: TASK-969
kind: task
title: "Проверить бюджет промптов и запушить правку знания о состоянии"
status: done
revision: 6
createdAt: 2026-12-08T13:54:52.860Z
updatedAt: 2026-12-08T14:51:17.188Z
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
preset: devops
resultEvidence: ["check-prompt-budget exit 0: max 3358 B, budget 3400 B, 12 prefixes", "check-preset-configs exit 0: 147 validated, 1 unverifiable, 0 refused; check-documentation exit 0", "Коммит 0c11a1a711d3d6d447fd3916dffc0e65f525576f (16 файлов) запушен; ls-remote main = 0c11a1a", "kit-update --check --json: drift cordis.patch.yml (write-profile-files); сервер pid 3893865, панель 0.1.107 загружена"]
resultSummary: "Правка опубликована: три гейта зелёные (prompt-budget 3358/3400, preset-configs, documentation), коммит 0c11a1a запушен, remote совпадает. Установленный профиль ещё не содержит правку — kit-update --check показывает drift cordis.patch.yml; следующий запуск через обёртку применит её сам."
role: DEVOPS
scope: [profile/cordis.patch.yml, docs/GUIDE.md]
---

После замечаний ревью: прогнать check-prompt-budget (все 12 префиксов ≤ 3400 B), check-preset-configs и check-documentation; закоммитить правку profile/cordis.patch.yml и docs/GUIDE.md вместе с остальными изменениями DOCS-задачи и запушить; подтвердить remote HEAD. Сервер не перезапускать.
