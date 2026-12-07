---
id: TASK-722
kind: task
title: "Развёртывание: установка шести архивов в профиль"
status: done
revision: 5
createdAt: 2026-12-04T17:43:32.898Z
updatedAt: 2026-12-04T17:46:25.496Z
acceptance:
  - text: "Шесть архивов установлены в профиль; установленные версии совпадают (analysis 0.1.38, test-cases 0.1.58, taskboard 0.1.123, project-state 0.1.44, panel 0.1.85, delegation-brief 0.1.11), sha256 архивов совпадают с перечисленными."
    done: false
  - text: "Установка проверена снаружи процесса: пакеты резолвятся и импортируются из профиля; state/views/docs.json генерируется новой версией project-state."
    done: false
  - text: "Сервер не перезапускался и не останавливался; в ответе — точная команда перезапуска для владельца и что проверить после него."
    done: false
boardId: task-mx99vjcw-9zw0w8
nonScope: ["Не перезапускать сервер и не останавливать его", "Не править исходники в plugins/ и документы", "Не закрывать и не открывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-338]
resultEvidence: ["sha256 шести архивов совпали: analysis 0.1.38 dc9f5214…, test-cases 0.1.58 52c8a676…, taskboard 0.1.123 fe3485a6…, project-state 0.1.44 dcbaab1a…, panel 0.1.85 9b9b9f9b…, delegation-brief 0.1.11 d744b160…", "Версии снаружи процесса (cwd=/home/omega-luler/.dsh/profiles/web): node -e require('<pkg>/package.json').version → 0.1.38 / 0.1.58 / 0.1.123 / 0.1.44 / 0.1.85 / 0.1.11, exit 0; require.resolve находит пакеты в node_modules/@cc/, node --check по шести main — exit 0", "state/views/docs.json новой project-state 0.1.44: wrote rows=8 complete=true generatedAt 2026-12-04T17:44:45.944Z; readback rows 8 schemaVersion 1 — восемь строк реестра, включая PLAN.md", "Сервер не тронут: PID 532749, старт 2026-12-04 19:49:49, порт 127.0.0.1:3080, curl / → 401; mtime пакетов 20:44:31 позже старта — новый состав вступит в силу после перезапуска", "Бэкап отката reports/deploy-12-04b/backup/ (packages/<name>/ + profile/package.json, pnpm-lock.yaml, cordis.patch.yml, SHA256SUMS); лог reports/deploy-12-04b/DEPLOY.txt"]
resultSummary: "Шесть архивов установлены в профиль web и доказано снаружи: sha256 совпали, версии резолвятся из профиля (0.1.38/0.1.58/0.1.123/0.1.44/0.1.85/0.1.11), docs.json новой project-state даёт 8 строк реестра. Сервер не тронут — PID 532749 жив, новый состав вступит в силу после перезапуска владельцем. Бэкап отката и лог развёртывания на месте."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.38.tgz, plugins/cc-dsh-test-cases-0.1.58.tgz, plugins/cc-dsh-taskboard-0.1.123.tgz, plugins/cc-dsh-project-state-0.1.44.tgz, plugins/cc-dsh-project-state-panel-0.1.85.tgz, plugins/cc-dsh-delegation-brief-0.1.11.tgz, profile/]
---

Установить шесть архивов в профиль по rules/DEPLOYMENT.md и доказать установку снаружи процесса, не трогая сервер.

1. Сверить sha256 шести архивов с перечисленными.
2. Установить их в профиль (распаковка в установленный каталог пакетов, как в предыдущих развёртываниях); если профиль требует строк в patch-файле — добавить новые версии, старые оставить для отката.
3. Проверить снаружи: пакеты резолвятся (`node -e "require('@cc/dsh-taskboard')"` и остальные), версии совпадают, `state/views/docs.json` генерируется новой project-state и содержит 8 строк реестра.
4. Откат: назвать, как вернуть предыдущие версии (какие архивы предыдущих версий остались).
5. Не перезапускать сервер. В ответе — что установлено, вывод проверок, точная команда перезапуска для владельца и что проверить после него (панель, human-поля в новых записях).
