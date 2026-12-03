---
id: TASK-023
kind: task
title: "D1-CONVERGE Что реально работает и сведение машины к волне 1"
status: done
revision: 7
createdAt: 2026-12-02T18:25:31.483Z
updatedAt: 2026-12-02T18:32:17.372Z
boardId: task-mx6ghuyc-w0es2f
chore: true
choreReason: "Владелец перезапустил, но живёт старая сборка; надо понять, какой дом и какие пакеты реально работают, свести машину и дать одну точную команду перезапуска."
nonScope: ["Сервер не останавливать и не перезапускать: это делает владелец", "Продуктовый код не менять", "Второй дом не сносить и не переустанавливать без причины"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["reports/d1/CONVERGE.md — таблица фактов, лог проверки пути сведения, где запрещён --apply", "Живой процесс PID 126540, cwd /home/omega-luler/tasks/dsh-vanust, DSH_HOME=/home/omega-luler/.dsh в /proc/126540/environ; :3080 → 401 до и после", "Установленные пакеты старые: analysis 0.1.25, taskboard 0.1.108, project-state 0.1.35, state-feed 0.1.16, project-state-panel 0.1.68, orchestrator 0.1.100; appliedAt 13:08, profileHash отсутствует", "Причина перезапуска без новой сборки: PATH сервера — nvm первым, ~/.dsh/bin четвёртым, поэтому start.sh выполнил глобальный dsh; в окружении нет DSH_LAUNCH_*/DSH_LOADED_PROFILE_HASH, файлы профиля 20:51/16:08 не менялись", "Проверка пути сведения на копии дома: kit-update --apply --keep-model-config --no-harness --no-tools --home /tmp/dsh-converge-test → exit 0, versions 0.1.26/0.1.109/0.1.36/0.1.17/0.1.69/0.1.102, profileHash 45bc3652…, затем --check → drift null, plan []", "rules/DEPLOYMENT.md:907-912 запрещает --apply при живом сервере, который смотрит на собственный профиль"]
resultSummary: "Установлено, что живёт старая сборка и почему перезапуск не помог: сервер PID 126540 на домашнем каталоге /home/omega-luler/.dsh, пакеты 0.1.25/0.1.108/0.1.35/0.1.16/0.1.68/0.1.100, применения не было; start.sh взял глобальный dsh из nvm (PATH), а не установленный launcher, поэтому ни отпечатка, ни применения. `--apply` на живом доме запрещён правилами развёртывания, поэтому машина не тронута; путь сведения проверен на одноразовой копии дома — шесть пакетов ставятся, `drift: null`. Владельцу дана одна команда запуска через установленный launcher: `DSH_HOME=/home/omega-luler/.dsh /home/omega-luler/.dsh/bin/dsh web --restart --port 3080`."
role: DEVOPS
scope: [reports/d1/]
steps: ["Определить PID, cwd и DSH_HOME живого сервера", "kit-update --check для ~/.dsh и для дома по умолчанию; версии в профиле и kit-state", "Объяснить отсутствие start-события и drift", "Применить сведение в ~/.dsh (если безопасно), проверить профиль и пакеты", "Дать одну точную команду перезапуска с ожидаемым результатом"]
stepsDone: 0
---

Разобраться, какая сборка реально работает, и свести машину к собранной волне 1.

Факты, которые надо установить (командами, не догадкой):
1. PID живого сервера, его cwd и переменные окружения (в частности `DSH_HOME`, аргументы запуска) — `ps`, `/proc/<pid>/environ`, `/proc/<pid>/cwd`.
2. Какой дом он обслуживает и какие версии плагинов реально загружены: `node scripts/kit-update.mjs --check --json` для дома `--home /home/omega-luler/.dsh` и для дома по умолчанию; версии в `<home>/profiles/web/node_modules` и в `<home>/.dsh-kit-state.json`.
3. Почему после перезапуска нет события `start` в `state/events.jsonl` и нет `drift` в `state/views/index.json`: старая сборка загружена или проекции не перегенерированы.

Затем свести машину, не останавливая сервер:
4. `node scripts/kit-update.mjs --apply --keep-model-config --home /home/omega-luler/.dsh` (флаги подтвердить `--help`); проверить, что профиль перезаписан, пакеты установлены (analysis 0.1.26, taskboard 0.1.109, project-state 0.1.36, state-feed 0.1.17, project-state-panel 0.1.69, orchestrator 0.1.102), `.dsh-kit-state.json` обновлён, `--check` больше не показывает ждущих действий.
5. Если `--apply` при работающем сервере небезопасен по документации (`rules/DEPLOYMENT.md`) — не запускать, а назвать точную последовательность для владельца.

Ответ: что реально работает (PID, дом, версии), почему перезапуск не дал новой сборки, что применено, и одна точная команда перезапуска для владельца (`DSH_HOME=... dsh web --restart` или `start.sh`) с ожидаемым результатом (`start` с `profileHash`, `drift: in-sync`, `count: 0`). Верни сводку и доказательства в задачу.
