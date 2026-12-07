---
id: TASK-758
kind: task
title: "Диагноз: почему запуск из /home пишет в домашний журнал"
status: done
revision: 6
createdAt: 2026-12-04T19:15:29.288Z
updatedAt: 2026-12-04T19:20:44.398Z
acceptance:
  - text: "Названо, чем именно запущен живой процесс: бинарь, cwd, окружение (DSH_*), профиль, и сработал ли установленный запускатор."
    done: false
  - text: "Названо, какой проект и какой журнал выбрал state-feed в этом запуске и почему третье правило (projectRoot из записи установки) не сработало."
    done: false
  - text: "Решение: что чинить (код) или какую команду запуска дать владельцу — с доказательством для каждого варианта."
    done: false
  - text: "Названа версия state-feed/project-state, реально загруженная процессом, если её можно установить."
    done: false
boardId: task-mx9d5r5z-i4xka0
nonScope: ["Не перезапускать и не останавливать сервер", "Не менять пакеты профиля и запись установки", "Не править state/"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-343]
resultEvidence: ["Процесс 672244: `node /home/omega-luler/.nvm/versions/node/v24.22.3/bin/dsh web`, cwd /home/omega-luler, DSH_* в environ — 0 строк", "start.sh:89 `exec dsh web` берёт dsh из PATH; PATH ставит глобальный бинарь раньше ~/.dsh/bin", "state-feed 0.1.24 index.mjs:154 ждёт core.projectRoot; публикуемый сервис project-state (index.mjs:244) его не отдаёт — grep projectRoot в index.mjs = 0", "resolveProjectRoot('/home/omega-luler') → /home/omega-luler/tasks/dsh-vanust, exit 0; .dsh-kit-state.json содержит projectRoot", "Следствие: запасной путь взял requested=/home/omega-luler и создал там state/ (mtime 22:11:44), записав seq 8 с plugins:null"]
resultSummary: "Причина названа двумя фактами: процесс поднят сырым глобальным dsh из PATH (нет ни одной DSH_*, состав не измерен), и state-feed не может вызвать резолвер корня, потому что публикуемый сервис project-state не экспортирует projectRoot. Оба факта проверены командами."
role: DEVOPS
---

Диагностировать, почему запуск из домашнего каталога снова записал событие старта в домашний журнал, а не в журнал проекта.

1. Живой процесс: PID, `ps -o pid,lstart,args`, `/proc/<pid>/cmdline`, `/proc/<pid>/cwd`, `/proc/<pid>/environ` — есть ли `DSH_PROJECT_ROOT`, `DSH_LOADED_PLUGINS`, `DSH_LOADED_PROFILE_HASH`.
2. Чем он запущен: установленный `$DSH_HOME/bin/dsh` (запускатор) или другой бинарь; что делает `start.sh` из рабочего дерева — какой бинарь вызывает и с каким cwd.
3. Какой файл журнала процесс пишет и по какому правилу: в установленном `state-feed 0.1.24` найди код резолва корня (`core.projectRoot`) и проверь, что версия 0.1.24 действительно загружена (например, по наличию строки/экспорта в установленном пакете и mtime профиля).
4. Почему третье правило (projectRoot из `.dsh-kit-state.json`) не сработало: путь к файлу, который читает плагин, против фактического расположения.
5. Дай вывод: что чинить в коде или какую точную команду дать владельцу, чтобы событие легло в журнал проекта.

Верни: факты с командами и кодами, причину, предложение, что не проверено. Сервер не трогать.
