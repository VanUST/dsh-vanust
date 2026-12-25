---
id: TASK-597
kind: task
title: "H04/R-H50 — независимый успешный прогон кейса (reviewer)"
status: done
revision: 8
createdAt: 2026-12-21T15:37:22.713Z
updatedAt: 2026-12-21T15:57:21.867Z
acceptance:
  - text: "Названы runId, команда, exit code и вывод case_run; кейс и продукт не изменены."
    done: false
boardId: task-mxxfupug-0wxhxq
chore: true
choreReason: "Независимый успешный прогон кейса R-H50 пресетом reviewer для закрытия задачи приёмки H04."
nonScope: ["Не менять продуктовый код, профиль, state, план и анализ; не перезапускать :3080; не выводить секреты", "Не редактировать кейс и его JSON; только сохранить измеренный прогон"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
resultEvidence: ["case_run green runId mxxfwcxb-qv3g1-1, exit 0, stdout docs/cases/runs/folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim/mxxfwcxb-qv3g1-1/stdout.log: {\"ok\":true,\"case\":\"R-H50\",\"covered\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"],\"qwen\":{\"provider\":\"qwen-plus\",\"model\":\"qwen4-max\",\"reasoningEffort\":\"high\"},\"astra\":{\"provider\":\"openai-codex\",\"model\":\"gpt-6.3-astra\",\"reasoningEffort\":\"xhigh\"}}", "case_get ревизия 8 -> 9, статус verified, passed 1, flaky false, needsRed false", "git status --short -- plugins: продуктовых изменений нет"]
resultSummary: "REVIEWER выполнил независимый успешный прогон кейса R-H50: case_run green по folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim, ревизия 8 -> 9, runId mxxfwcxb-qv3g1-1, exit 0, stdout {\"ok\":true,\"case\":\"R-H50\",\"covered\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"],\"qwen\":{\"provider\":\"qwen-plus\",\"model\":\"qwen4-max\",\"reasoningEffort\":\"high\"},\"astra\":{\"provider\":\"openai-codex\",\"model\":\"gpt-6.3-astra\",\"reasoningEffort\":\"xhigh\"}}; кейс verified, flaky false, needsRed false; продуктовые файлы не изменены."
role: REVIEWER
scope: [docs/cases/folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim.json]
---

Выполнить один вызов case_run в режиме green по кейсу folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim: сначала case_get для актуальной ревизии, затем case_run({id, expectedRevision, mode:"green"}) и вернуть runId, exit code и вывод. Драйвер docs/cases/h04-qwen/r50-qwen-astra.mjs на текущих исходниках проходит. Не менять продукт, кейс, его JSON, профиль, state и :3080; только сохранить измеренный прогон.
