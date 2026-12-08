---
id: TASK-966
kind: task
title: "Переупаковать панель, запушить и подготовить перезапуск :3080"
status: active
revision: 3
createdAt: 2026-12-08T13:42:51.678Z
updatedAt: 2026-12-08T13:42:54.191Z
acceptance:
  - text: "Панель переупакована (0.1.107), check-portability exit 0; коммит и пуш, remote HEAD совпадает."
    done: false
  - text: "kit-update --apply и --check --json: расхождений нет; установленный профиль ссылается на новый tarball панели."
    done: false
  - text: "В отчёте: точная команда запуска сервера (как запущен pid 1506639), команда остановки и команда старта на :3080; сервер НЕ перезапущен."
    done: false
boardId: task-mxer1en6-l9ta3s
chore: true
choreReason: "Переупаковка, коммит и подготовка перезапуска :3080 по решению владельца («скажи как перезагрузить»); нового требования не реализует."
nonScope: ["Не перезапускать и не останавливать :3080; не менять профиль вручную; не трогать чужие файлы, state/ и сессии; не делать git checkout/reset/clean."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [plugins/project-state-panel/, docs/cases/, docs/analysis/]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: active
---

Подготовить перезапуск :3080: переупаковать панель (0.1.106 → 0.1.107, check-portability зелёный), закоммитить и запушить работу (правка вёрстки, кейсы, драйверы, запись анализа, state/), выполнить node scripts/kit-update.mjs --apply --no-tools --keep-model-config и --check --json (без расхождений), подтвердить, что установленный профиль ссылается на 0.1.107. В отчёте — точные команды остановки и запуска сервера на :3080 (как запущен pid 1506639). Сервер не перезапускать.
