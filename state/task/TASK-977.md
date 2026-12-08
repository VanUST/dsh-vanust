---
id: TASK-977
kind: task
title: "Собрать пакеты с правками R-1/R-6 и подготовить сходимость"
status: done
revision: 7
createdAt: 2026-12-08T14:51:15.268Z
updatedAt: 2026-12-08T15:54:50.969Z
acceptance:
  - text: "sha256 docs/OWNER-BRIEF.md назван; пакеты project-state, project-state-panel, test-cases переупакованы, check-portability exit 0."
    done: false
  - text: "Коммит и пуш, remote HEAD совпадает; kit-update --apply exit 0, --check без расхождений; установленные версии названы."
    done: false
  - text: "Сервер НЕ перезапущен; в отчёте — команда перезапуска через обёртку."
    done: false
boardId: task-mxethd3u-qf1zxd
chore: true
choreReason: "Собрать пакеты с правками R-1/R-6, опубликовать и подготовить сходимость; перезапуск делает владелец."
nonScope: ["Не перезапускать :3080; не менять профиль вручную; не трогать state/ вручную и чужие файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["sha256 OWNER-BRIEF 8aecedfc…; project-state 0.1.56, panel 0.1.108, test-cases 0.1.64; check-portability 22/22", "Коммит 68e8d68, push exit 0, ls-remote = 68e8d68; kit-update --apply exit 0, --check drift null"]
resultSummary: "Пакеты с правками R-1/R-6 собраны, опубликованы и установлены; профиль сведён (drift null)."
role: DEVOPS
scope: [plugins/project-state/, plugins/project-state-panel/, plugins/test-cases/]
---

Собрать и опубликовать правки R-1/R-6: назвать sha256 docs/OWNER-BRIEF.md; переупаковать project-state, project-state-panel, test-cases; check-portability; закоммитить и запушить; kit-update --apply и --check без расхождений; подтвердить установленные версии. Сервер не перезапускать; в отчёте — точная команда перезапуска.
