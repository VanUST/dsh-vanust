---
id: TASK-966
kind: task
title: "Переупаковать панель, запушить и подготовить перезапуск :3080"
status: done
revision: 6
createdAt: 2026-12-08T13:42:51.678Z
updatedAt: 2026-12-08T13:54:54.595Z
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
preset: devops
resultEvidence: ["pack-plugin panel 0.1.106→0.1.107, tarball sha256 9843fe09…; check-portability exit 0 (22/22)", "Коммит e9a2f6297d392f3f7d59f136c9a57e24038c10d4 (40 файлов), push exit 0, ls-remote main = e9a2f62", "kit-update --apply exit 0 (backup 20261208-164356); --check --json drift null; профиль ~/.npm/dsh/profiles/web/package.json → cc-dsh-project-state-panel-0.1.107.tgz, module 0.1.107, client.js sha256 c59b0b8c = исходнику", "Сервер не тронут: pid 1506639, старт 7 дек 15:34:58, curl 401; DSH_LOADED_PLUGINS = panel 0.1.105, analysis 0.1.48, project-state 0.1.54; kit-update server.pids = []"]
resultSummary: "Перезапуск подготовлен: панель 0.1.107 переупакована и установлена, коммит e9a2f62 запушен (remote совпадает), kit-update --apply и --check без расхождений, профиль ссылается на 0.1.107. Живой :3080 не тронут (pid 1506639, старые модули panel 0.1.105). Команды перезапуска переданы владельцу."
role: DEVOPS
scope: [plugins/project-state-panel/, docs/cases/, docs/analysis/]
---

Подготовить перезапуск :3080: переупаковать панель (0.1.106 → 0.1.107, check-portability зелёный), закоммитить и запушить работу (правка вёрстки, кейсы, драйверы, запись анализа, state/), выполнить node scripts/kit-update.mjs --apply --no-tools --keep-model-config и --check --json (без расхождений), подтвердить, что установленный профиль ссылается на 0.1.107. В отчёте — точные команды остановки и запуска сервера на :3080 (как запущен pid 1506639). Сервер не перезапускать.
