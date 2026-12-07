---
id: TASK-744
kind: task
title: "Волна 5: финальная установка и запись состояния"
status: done
revision: 5
createdAt: 2026-12-04T18:25:09.389Z
updatedAt: 2026-12-04T18:40:01.448Z
acceptance:
  - text: "Все текущие архивы и профиль установлены в профиль web; версии и sha совпадают; аудит пресетов по установленному профилю без пробелов."
    done: false
  - text: "`.dsh-kit-state.json` обновлён так, что kit-update --check не показывает drift по установленным плагинам и профилю."
    done: false
  - text: "Сервер не тронут; названы точная команда перезапуска и проверки после (drift=0, событие старта с составом, docs.json, панель, human)."
    done: false
boardId: task-mx9bd1e5-qpn2oj
nonScope: ["Не перезапускать и не останавливать сервер", "Не править исходники и документы", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-341]
resultEvidence: ["kit-update --apply (exit 0): write-launcher, write-profile-files, write-rules, patch-harness-identity, install-plugins, sync-mcp-servers; plugins.verified ок", "kit-update --check --json после установки: drift null, plan [], applied [], harness 0.2.2-rc.5, server port 3080 running (HTTP 401), repo head d83fa9be, changedSinceApplied []", "Установлены девять архивов: analysis 0.1.41 0000cf26…, taskboard 0.1.125 084a12ab…, test-cases 0.1.59 3b29a4b4…, project-state 0.1.46 e4bc1fa4…, panel 0.1.87 06832e30…, delegation-brief 0.1.11 d744b160…, orchestrator 0.1.114 46916591…, designmap 1.0.6 9bb7f9ab…, state-feed 0.1.22 eb9a570f…", "make verify 22/22 exit 0; аудит пресетов по установленному профилю — 11 пресетов gaps none, orchestrator 52 granted 100%", "Бэкап: reports/deploy-12-04e/backup/ и ~/.dsh/.dsh-kit-backups/20261204-212525/; логи before-check, after-check, apply, deploy"]
resultSummary: "Волна 5 установлена штатным установщиком: девять архивов и профиль из дерева, запись состояния синхронизирована — kit-update --check даёт drift null и пустой план, при этом сервер не тронут. make verify зелёный, аудит пресетов по установленному профилю без пробелов."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.41.tgz, plugins/cc-dsh-taskboard-0.1.125.tgz, plugins/cc-dsh-test-cases-0.1.59.tgz, plugins/cc-dsh-project-state-0.1.46.tgz, plugins/cc-dsh-project-state-panel-0.1.87.tgz, plugins/cc-dsh-delegation-brief-0.1.11.tgz, plugins/cc-dsh-orchestrator-0.1.114.tgz, plugins/cc-dsh-designmap-1.0.6.tgz, plugins/cc-dsh-state-feed-0.1.22.tgz, profile/, .dsh-kit-state.json]
---

Финальное развёртывание волны 5: привести установленный профиль и запись состояния к текущему дереву, не трогая сервер.

1. Сверь `make verify` и `make test` (если `make test` долгий — назови, что именно прогнал, и код).
2. Установи все текущие архивы в профиль web и обнови файлы профиля из дерева; сверь sha256 каждого архива.
3. Обнови `.dsh-kit-state.json` (profileHash и pluginVersions) так, чтобы `node scripts/kit-update.mjs --check --json` показывал отсутствие drift по плагинам и профилю; если скрипт установщика это умеет — используй его, а не ручную правку.
4. Проверь снаружи: версии всех пакетов резолвятся; аудит пресетов по установленному профилю без пробелов; `kit-update --check` — код 0 и пустой список изменений.
5. Не перезапускай. Назови точную команду (`cd /home/omega-luler/tasks/dsh-vanust && ./start.sh`) и что проверить после: событие старта с измеренным составом, `drift: in-sync`, `state/views/docs.json`, панель по токену.

Верни: таблицу «пакет → версия → sha → установлено», вывод kit-update --check до/после, код каждой команды, бэкап откатa, что не проверено.
