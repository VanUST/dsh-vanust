---
id: TASK-516
kind: task
title: "DEVOPS — проверить сходимость сборки после исправления маршрута архитектора"
status: done
revision: 7
createdAt: 2026-12-19T09:10:21.488Z
updatedAt: 2026-12-19T09:13:34.437Z
acceptance:
  - text: "Названо: что показывает kit-update --check --json, какая сборка работает, входит ли в неё TASK-515; нужен ли перезапуск/--apply; команды, вывод, коды возврата и что не проверено."
    done: false
boardId: task-mxu75brk-rq9k48
chore: true
choreReason: "Измерение сходимости работающей сборки перед повторным обращением к архитектору; не реализация требования."
nonScope: ["Не перезапускать :3080; не выполнять --apply; не менять файлы, код, state, запись анализа", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/kit-update.mjs --check --json → ok true, drift null, head 0b06be3…, dirty true, exit 0", "profile/cordis.patch.yml source=installed sha256 7db8547b…; orch-route source ca79d001… ≠ installed 993afdfb…; role-model source cf689e66… ≠ installed 5cf8f037…", "curl http://127.0.0.1:3080/ → HTTP 401; ps PID 2937023 запущен 12:09:30 MSK", "state/views/index.json drift in-sync pid 2937023, @cc/dsh-orchestrator 0.1.153, @cc/dsh-role-model 0.1.18"]
resultSummary: "Проверена сходимость: работает dsh 0.2.2-rc.5 PID 2937023; исправленный profile/cordis.patch.yml установлен и загружен, но tarballs plugins/orchestrator и plugins/role-model старые — TASK-515 в работающую сборку не попал; нужны pack-plugin, --apply и перезапуск :3080 (не выполнялись)."
role: DEVOPS
scope: ["scripts/kit-update.mjs — только запуск проверки", "state/views/index.json — только чтение"]
---

Проверь сходимость рабочей сборки харнесса и наличие в ней исправления TASK-515 (архитектор только Astra, без fallback): запусти node scripts/kit-update.mjs --check --json и назови источник/версию запущенной сборки, drift.running, есть ли расхождение исходников и работающей сборки; проверь, загружен ли исправленный profile/cordis.patch.yml и plugins/role-model, plugins/orchestrator. Не перезапускай :3080, не применяй --apply и не меняй файлы; только измерение и отчёт с командами/выводом/кодами. Если для вступления исправления нужен --apply и перезапуск, назови это и не выполняй.
