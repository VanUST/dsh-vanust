---
id: TASK-598
kind: task
title: "H04/R-H50 — успешный прогон кейса после переноса связи (reviewer)"
status: done
revision: 7
createdAt: 2026-12-21T15:51:56.325Z
updatedAt: 2026-12-21T17:39:51.860Z
acceptance:
  - text: "Названы runId, команда, exit code и вывод case_run; кейс и продукт не изменены."
    done: false
boardId: task-mxxgdfhw-osgw67
chore: true
choreReason: "Независимый успешный прогон кейса R-H50 пресетом reviewer после переноса связи на задачу приёмки."
nonScope: ["Не менять продуктовый код, профиль, state, план и анализ; не перезапускать :3080; не выводить секреты", "Не редактировать кейс и его JSON; только сохранить измеренный прогон"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
resultEvidence: ["case_run green runId mxxgkk3r-lvr4u-1, exit 0, stdout docs/cases/runs/folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim/mxxgkk3r-lvr4u-1/stdout.log: {\"ok\":true,\"case\":\"R-H50\",\"covered\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"],\"qwen\":{\"provider\":\"qwen-plus\",\"model\":\"qwen4-max\",\"reasoningEffort\":\"high\"},\"astra\":{\"provider\":\"openai-codex\",\"model\":\"gpt-6.3-astra\",\"reasoningEffort\":\"xhigh\"}}", "case_get ревизия 15 -> 16, статус verified, passed 1, flaky false, needsRed false", "git status --short -- plugins: продуктовых изменений нет"]
resultSummary: "REVIEWER выполнил независимый успешный прогон кейса R-H50 после переноса связи: case_run green на ревизии 15 -> 16, runId mxxgkk3r-lvr4u-1, exit 0, stdout {\"ok\":true,\"case\":\"R-H50\",\"covered\":[\"AC-1\",\"AC-2\",\"AC-3\",\"AC-4\"],\"qwen\":{\"provider\":\"qwen-plus\",\"model\":\"qwen4-max\",\"reasoningEffort\":\"high\"},\"astra\":{\"provider\":\"openai-codex\",\"model\":\"gpt-6.3-astra\",\"reasoningEffort\":\"xhigh\"}}; кейс verified, flaky false, needsRed false; продукты не изменены."
role: REVIEWER
scope: [docs/cases/folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim.json]
---

Выполнить один вызов case_run в режиме green по кейсу folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim: сначала case_get для актуальной ревизии (ожидается 15 или больше), затем case_run({id, expectedRevision, mode:"green"}) и вернуть runId, exit code и вывод. Драйвер docs/cases/h04-qwen/r50-qwen-astra.mjs на текущих исходниках проходит. Не менять продукт, кейс, его JSON, профиль, state и :3080; только сохранить измеренный прогон.
