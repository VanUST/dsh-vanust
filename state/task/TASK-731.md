---
id: TASK-731
kind: task
title: "Развёртывание волны 4: четыре архива и профиль"
status: done
revision: 6
createdAt: 2026-12-04T18:02:16.239Z
updatedAt: 2026-12-04T18:15:33.400Z
acceptance:
  - text: "Четыре архива установлены: analysis 0.1.40, project-state 0.1.46, project-state-panel 0.1.87, taskboard 0.1.124; sha256 совпадают."
    done: false
  - text: "Профиль с новыми allow-list (analysis_intake, clarity_signal) установлен вместе с пакетами; версии резолвятся из профиля снаружи процесса."
    done: false
  - text: "Сервер не тронут: в отчёте — команда перезапуска для владельца и что проверить после."
    done: false
boardId: task-mx9ajm2f-jgm93m
nonScope: ["Не перезапускать и не останавливать сервер", "Не править исходники плагинов и документы", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [EX-4]
resultEvidence: ["sha256 четырёх архивов совпали: analysis 0.1.40 4988beb7…, project-state 0.1.46 e4bc1fa4…, panel 0.1.87 06832e30…, taskboard 0.1.124 879150f4…", "Версии из профиля (cwd=/home/omega-luler/.dsh/profiles/web): 0.1.40 / 0.1.46 / 0.1.87 / 0.1.124, exit 0; require.resolve находит пакеты", "Установленный cordis.patch.yml побайтово равен kit-файлу (sha256 a105bf61…); families.orchestrator.allow содержит analysis_intake (:515) и clarity_signal (:517)", "node scripts/audit-preset-composition.mjs --profile <профиль> — orchestrator 52 granted, 100.0%, gaps none, exit 0", "regenerateViews установленной 0.1.46 — ok=true, docs.json 8 строк complete=true, plan.md пересобран; сервер тот же: PID 569588, старт 20:45:41, curl 401, exit 0", "Бэкап отката reports/deploy-12-04c/backup/ (packages/ + profile/ + SHA256SUMS), логи DEPLOY.txt, audit.log, audit-installed.log"]
resultSummary: "Четыре архива и обновлённый профиль установлены без перезапуска: версии 0.1.40/0.1.46/0.1.87/0.1.124 резолвятся из профиля, установленный cordis.patch.yml побайтово равен kit-файлу и несёт analysis_intake и clarity_signal, аудит пресетов по установленному профилю даёт 52 granted и покрытие 100%, проекции пересобраны установленной 0.1.46 (docs.json 8 строк, plan.md). Сервер не тронут — PID 569588 жив; бэкап и логи на месте."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.40.tgz, plugins/cc-dsh-project-state-0.1.46.tgz, plugins/cc-dsh-project-state-panel-0.1.87.tgz, plugins/cc-dsh-taskboard-0.1.124.tgz, profile/]
---

Установить четыре архива и обновлённый профиль снаружи процесса, не трогая сервер.

1. Сверить sha256 четырёх архивов с перечисленными.
2. Установить их в профиль `web`; обновить `package.json` профиля и файлы профиля (`cordis.patch.yml` с новыми allow-list) — взять из рабочего дерева, если установщик копирует их.
3. Проверить снаружи: версии четырёх пакетов резолвятся из профиля; `node scripts/audit-preset-composition.mjs` показывает analysis_intake и clarity_signal у корня (52 granted, покрытие 100%); `state/views/docs.json` и `plan.md` генерируются новыми версиями.
4. Не перезапускать. Назвать точную команду перезапуска (через `./start.sh`, чтобы событие старта несло измеренный состав) и что проверить после: панель, human в новом вызове, analysis_intake/clarity_signal доступны корню.
5. Вернуть: что установлено, вывод проверок, бэкап отката, код возврата каждой команды, что не проверено.
