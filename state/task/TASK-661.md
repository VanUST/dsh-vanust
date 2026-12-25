---
id: TASK-661
kind: task
title: "H11/T5 — DEVOPS: собрать и установить H11-части без перезапуска :3080"
status: done
revision: 7
createdAt: 2026-12-22T14:23:34.378Z
updatedAt: 2026-12-23T10:14:01.200Z
acceptance:
  - text: "Названы версии, tarball'ы, sha256, команды/вывод/коды, статус :3080 и что не проверено."
    done: false
boardId: task-mxysnn3e-4xsisl
nonScope: ["Не останавливать и не перезапускать :3080; не запускать kit-update --apply; не менять исходники плагинов (кроме version в package.json), state, docs и profile/cordis.patch.yml", "Не выводить секреты; временный инстанс только на альтернативном порту и с отдельным DSH_HOME/профилем"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-H31, R-H41]
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/<plugin> -> exit 0; tarball'ы cc-dsh-analysis-0.1.97.tgz (ccb5d417…), project-state-0.1.78 (7543cfcb…), orchestrator-0.1.159 (7a7e4bc3…), project-state-panel-0.1.156 (27d96da9…)", "diff -r <tarball>/package <установленный каталог> -> MATCH для всех четырёх; client.js sha256 19e8a018…, orch-limit.mjs c3f95173… совпадают с исходниками", "node --test plugins/{analysis,project-state,orchestrator,project-state-panel}/test/*.test.mjs -> 110, 93, 137, 109 pass; exit 0", "кандидат :3199 с DSH_HOME=/tmp/h11-install/home: HTTP 200, новый client.js 539501 B, prefix == исходник; остановлен TERM, порт свободен", ":3080 до/после: PID 1976461, старт 16:19:31, HTTP 401; kit-update --check exit 0, drift install-plugins"]
resultSummary: "H11-части упакованы и установлены в профиль без остановки :3080: analysis 0.1.97, project-state 0.1.78, orchestrator 0.1.159, project-state-panel 0.1.156. Установленные деревья совпадают с tarball'ами, client.js и orch-limit.mjs совпадают с исходниками; тесты четырёх плагинов зелёные. Кандидат на :3199 поднялся и отдал новый бандл, остановлен; :3080 PID 1976461 не менялся. Новый код вступит в силу при следующей загрузке; kit-update --check видит drift install-plugins."
role: DEVOPS
scope: [plugins/analysis/package.json, plugins/project-state/package.json, plugins/orchestrator/package.json, plugins/project-state-panel/package.json, "plugins/cc-dsh-analysis-*.tgz", "plugins/cc-dsh-project-state-*.tgz", "plugins/cc-dsh-orchestrator-*.tgz", "plugins/cc-dsh-project-state-panel-*.tgz", /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-analysis/, /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-project-state/, /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-orchestrator/, /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/dsh-project-state-panel/, /tmp/h11-install/]
---

Собрать и установить в установленный профиль H11-части без остановки и перезапуска :3080: plugins/analysis, plugins/project-state, plugins/orchestrator (lib/orch-limit.mjs и др.), plugins/project-state-panel (пересобранный client.js). Проверить версии package.json, при необходимости поднять по существующей схеме; упаковать tarball'ы штатным scripts/pack-plugin.mjs, прогнать тесты затронутых плагинов. Установить новые пакеты в профиль /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/ безопасно для следующей загрузки (атомарная замена файлов с бэкапом в /tmp/h11-install/, cordis.patch.yml и другие плагины не менять), не останавливая :3080 и не запуская kit-update --apply. Проверить кандидат на альтернативном порту с отдельным DSH_HOME/профилем и остановить только временный процесс; если поднять нельзя — назвать причину. Вернуть версии, пути tarball'ов, sha256 исходников и установленных файлов, статус :3080 (PID и время старта до/после), результат kit-update --check, тесты и что не проверено.
