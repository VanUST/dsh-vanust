---
id: TASK-019
kind: task
title: "D1 Подготовка живого развёртывания волны 1: пакеты, бэкап, рука владельцу"
status: done
revision: 9
createdAt: 2026-12-02T18:01:47.159Z
updatedAt: 2026-12-02T18:25:38.313Z
boardId: task-mx6fnbxp-3g21c7
chore: true
choreReason: "Развёртывание волны 1 на живой сервер: без него новые данные и панель остаются в дереве, а B1/B2/B3/B4 не могут закрыться прогонами живой сборки. Перезапуск делает владелец через ./start.sh."
nonScope: ["Сервер не останавливать и не перезапускать изнутри сессии", "kit-update --apply не запускать: это сделает start.sh владельца", "Живые state/ и docs/analysis/ не править", "Ничего не чинить в продукте: только собрать и подготовить развёртывание"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["make verify → exit 0, 73 PASS, 0 FAIL, 20/20 portability and packaging checks passed; tarball:matches-source, tarball:imports-resolve, tarball:version-bumped — PASS (reports/d1/make-verify.log)", "pack-plugin rc 0 ×5: analysis 0.1.26 (385456e2…), taskboard 0.1.109 (22503e71…), project-state 0.1.36 (f6ea1ec3…), state-feed 0.1.17 (123bcdc3…), project-state-panel 0.1.69 (de188aa0…)", "Бэкап: reports/d1/backup/ — профиль 6 211 576 B / 156 файлов (diff -r без различий), .dsh-kit-state.json (sha256 87de2910…), список 30 tarball'ов, старые tarball'ы пяти плагинов, bin-dsh-before", "kit-update --apply launcher не пишет: scripts/kit-update.mjs:432, 435-448, 520-533, 916-918 — только profile, rules, plugins; единственный установщик install.sh:129-130", "Launcher волны 1 установлен: ~/.dsh/bin/dsh 14 939 B, sha256 676ef38c…, bash -n код 0, diff с scripts/dsh-wrapper.sh — одна строка KIT, блок DSH_LOADED_PROFILE_HASH на месте", "Живой прогон установленного launcher'а при занятом порте: exit 1, «a dsh web server is already running on port 3080 … refusing»; PID 3673 и 401 не изменились", "kit-update --profile-hash --home /home/omega-luler/.dsh --profile web → 171436f2…"]
resultSummary: "Развёртывание волны 1 подготовлено к запуску владельцем: пять изменённых плагинов перепакованы и версии подняты, `make verify` 20/20 зелёный, бэкап профиля, `kit-state` и прежних пакетов лежит в `reports/d1/backup/`. Закрыты две ловушки: `start.sh` требует `DSH_HOME=/home/omega-luler/.dsh`, а установленный launcher не обновляется `kit-update --apply` — он установлен вручную из `scripts/dsh-wrapper.sh` (прежний в бэкапе), поэтому событие старта запишет отпечаток. Сервер не остановлен и не перезапущен; живые проверки и приёмка — после запуска владельцем. Отчёт для владельца и следующей сессии: `reports/d1/README.md`."
role: DEVOPS
scope: ["plugins/ пакеты и версии", reports/d1/]
steps: ["Зафиксировать состояние до: kit-update --check, PID, профиль, tarball'ы", "Перепаковать analysis, taskboard, project-state, state-feed, project-state-panel", "make verify — ожидается 20/20", "Бэкап профиля, kit-state и списка tarball'ов в reports/d1/backup/", "Написать reports/d1/README.md: запуск, ожидания, живые проверки, откат, передача следующей сессии"]
stepsDone: 0
---

Подготовить живое развёртывание волны 1 так, чтобы владелец запустил одну команду `./start.sh` и сервер поднялся на новой сборке; самому сервер не останавливать и не перезапускать.

Что сделать:
1. Зафиксировать состояние до: `node scripts/kit-update.mjs --check --json`, PID живого сервера, sha256 установленного профиля, список текущих tarball'ов.
2. Перепаковать изменённые плагины волны 1: `plugins/analysis`, `plugins/taskboard`, `plugins/project-state`, `plugins/state-feed`, `plugins/project-state-panel`. Для каждого `node scripts/pack-plugin.mjs --dir plugins/<name>`; записать новые версии. Не трогать плагины, которых волна не касалась.
3. Прогнать `make verify` — ожидается 20/20, `tarball:matches-source` зелёный. Если другая проверка краснеет — назвать её, не чинить.
4. Сделать бэкап для отката: установленный профиль `$DSH_HOME/profiles/web/` (полный путь подтвердить через `--check`), `.dsh-kit-state.json` и список tarball'ов до перепаковки — в `reports/d1/backup/`.
5. Написать `reports/d1/README.md` для владельца и для следующей сессии: что изменено и какие версии; команда запуска (`cd /home/omega-luler/tasks/dsh-vanust && ./start.sh`); что ожидать (URL, `curl` → 401, `kit-update --check` → `drift: null`, в `state/events.jsonl` событие старта с отпечатком, в `state/views/index.json` поле `drift`); команды живых проверок после старта; откат (профиль и пакеты из бэкапа, снова `start.sh`); и явная строка, что перезапуск завершит текущую сессию — следующая сессия продолжает по доске (`task_list` scope `workspace`, задачи B1/B2/B3/B4 в review).
6. Проверить, что `./start.sh` существует и исполняем, и что его запуск не требует интерактивного ввода сверх уже применённого изменения (`--check` покажет, что ждёт применения).

Запрещено: `kit-update --apply`, остановка сервера, правка живого профиля, правка `state/` и `docs/analysis/`.

Ответ: `reports/d1/README.md`, версии упакованных плагинов, вывод `make verify`, пути бэкапа, и одна строка «готово к ./start.sh / не готово, потому что …».
