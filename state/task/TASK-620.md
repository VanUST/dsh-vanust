---
id: TASK-620
kind: task
title: "DEVOPS — обновить кандидат H08 на :3081 и проверить активацию панели"
status: done
revision: 7
createdAt: 2026-12-22T10:28:01.117Z
updatedAt: 2026-12-22T11:01:31.335Z
acceptance:
  - text: "Названы команды/вывод/коды, PID, версии, tarball, способ остановки и что не проверено."
    done: false
boardId: task-mxyk8qkp-hfic7u
chore: true
choreReason: "Обновление временного кандидата H08 на :3081 после исправления дубликата команды /docs; рабочий :3080 не останавливается."
nonScope: ["Не останавливать и не менять :3080 и production profile/state/docs/исходники; временные файлы только в /tmp; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin.mjs --dir plugins/project-state-panel --no-bump -> tarball cc-dsh-project-state-panel-0.1.155.tgz sha256 b7d42cea5b1ba373b42a8d35b7f28a2997a8722e3172557ef034dfeed20858ba", "kill -TERM 169089; ss -ltnp :3081 -> pid 190802; grep -cE 'already registered|did not activate' /tmp/h08-candidate/server.log -> 0", "sha256 temp client.js и plugins/project-state-panel/client.js -> ccc603995b997e4c18ba08e24a359e124d087bbcda502f13c45512038a3ec7a4", "boot manifest panel rev e9fc45e86490; HTTP 200 532687 байт sha256 d9c24fec…; docs-handoff sha256 da4216f5…", "ps :3080 PID 6151 не менялся; curl :3080 -> HTTP 401"]
resultSummary: "Временный кандидат H08 на :3081 обновлён до project-state-panel 0.1.155 (tarball plugins/cc-dsh-project-state-panel-0.1.155.tgz, sha256 b7d42cea…), перезапущен только временный процесс: PID 190802. В логе нет ошибок «already registered» и «did not activate»; boot manifest содержит панель rev e9fc45e86490, client.js отдаётся 200 и совпадает с новым файлом (sha256 ccc60399…), docs-handoff.mjs на месте. :3080 не тронут: PID 6151, HTTP 401. :3081 оставлен для TESTER."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-panel-0.1.155.tgz]
---

Перепаковать plugins/project-state-panel (версия 0.1.155, новый client.js) штатным способом в tarball и обновить только временный кандидат H08 в /tmp/h08-candidate (temp DSH_HOME /tmp/h08-candidate/home, workspace /tmp/h08-candidate/workspace), перезапустив только временный процесс на :3081 (старый PID 169089). Не останавливать и не менять :3080 (PID 6151), production profile/state/docs/плагины не менять. После старта :3081 проверить: в логе нет ошибки «command "docs" is already registered» и panel entry активирован; boot manifest содержит project-state-panel версии 0.1.155 (или новый rev); отдаваемый client.js соответствует новому sha256; docs-handoff на месте; :3080 PID/HTTP не изменились. Оставить :3081 работать для проверки TESTER и вернуть команды/вывод/коды, PID, версии, путь tarball и как остановить.
