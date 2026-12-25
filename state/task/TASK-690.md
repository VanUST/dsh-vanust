---
id: TASK-690
kind: task
title: "R-H61 — DEVOPS: терминал архитектору и PTC по умолчанию для всех пресетов"
status: done
revision: 8
createdAt: 2026-12-23T10:12:54.936Z
updatedAt: 2026-12-23T10:58:15.198Z
acceptance:
  - text: "Названы diff, команды/вывод/коды, проверенные пресеты (PTC и терминал архитектора), установка профиля и что не проверено."
    done: false
boardId: task-mxzz54pp-o2e521
nonScope: ["Не перезапускать :3080 и не менять текущую сессию; проверка только на отдельном DSH_HOME и порту", "Не менять docs, state, analysis, панель и пакеты; не выводить секреты", "Не расширять права записи архитектору — только терминал и PTC"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqId: R-H61
reqIds: [R-H61]
resultEvidence: ["node scripts/audit-preset-composition.mjs -> exit 0", "node scripts/check-preset-configs.mjs -> exit 0 (121 rows validated)", "node scripts/check-role-table.mjs -> exit 0", "node scripts/schema-lint.mjs -> exit 0 (0 red)", "node docs/cases/h23-r61/check.mjs -> exit 0, presets 14, architectTerminal true, livePid 3453345", "case_gate task-mxzz54pp-o2e521 -> blockers []"]
resultSummary: "PTC включён на уровне хоста (tool-executor-native disabled, tool-executor-ptc enabled), архитектору добавлены tool-bash/tool-pwsh и убран запрет команд; изменён исходный и установленный профиль, :3080 не перезапускался. Кейс r-h61... verified rev4, red mxzzqsw4-4slz4-1, green mxzzqvwz-6ddar-1; все 14 пресетов PtcExecutor, architect bash=true."
role: DEVOPS
scope: [profile/cordis.patch.yml]
---

По прямому запросу владельца: (1) дать пресету архитектора терминал (как у PTC-пресета), то есть добавить инструмент командной оболочки; (2) сделать так, чтобы все пресеты по умолчанию использовали режим PTC (вызов инструментов программой). Изменить profile/cordis.patch.yml: включить PTC как исполнитель инструментов по умолчанию для всех пресетов (включая standard и ptc), не оставляя ролевые пресеты на нативном исполнителе; добавить инструмент терминала в preset-architect и поправить его системную инструкцию, чтобы она не запрещала выполнять команды; обновить устаревшие комментарии «no PTC» у ролей, где они станут неверными. Выбрать минимальную форму: либо включить PTC на уровне хоста (отключив нативный исполнитель на хосте), либо добавить строку PTC в каждый пресет — проверить, что один скоуп не получает два исполнителя. Установить изменённый профиль в /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml (сделать резервную копию), НЕ перезапуская :3080 и не меняя текущую сессию. Проверить на отдельном временном DSH_HOME и отдельном порту (не :3080): сессия каждого пресета (все ролевые пресеты, standard, ptc) получает программный режим PTC и не получает прямые вызовы инструментов; архитектор видит инструмент терминала; профильные проверки (audit-preset-composition, check-preset-configs, check-role-table, schema-lint, check-prompt-playbooks) проходят. Вернуть: diff, команды/вывод/коды, какие пресеты проверены и как, что не проверено; не выводить секреты; не трогать docs, state, analysis, панель и живую сборку :3080.
