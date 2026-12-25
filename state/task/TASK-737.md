---
id: TASK-737
kind: task
title: "TESTER — обновить кейс компакции Astra 1M/0.4 и измерить red→green"
status: done
revision: 10
createdAt: 2026-12-24T10:50:20.237Z
updatedAt: 2026-12-24T10:59:07.282Z
acceptance:
  - text: "Кейс обновлён: заголовок, requirement, expected, steps, failsWhen, trigger, oracle и human описывают R-COMPACT-ASTRA, reqId=R-COMPACT-ASTRA, linkedTaskId=task-my1fbfqf-clb6na."
    done: false
  - text: "Измерены red и green: CASE_NEGATIVE_CONTROL=pre-change node scripts/context-bounds-proof.mjs завершается exit 1; node scripts/context-bounds-proof.mjs завершается exit 0; результаты записаны в кейс (или названы runId/причина, если case_run недоступен)."
    done: false
boardId: task-my1fwibl-ji7zoc
nonScope: ["Не менять profile/cordis.patch.yml, scripts/ и установленный профиль", "Не перезапускать :3080", "Не выводить секреты"]
owner:
  kind: agent
  label: TESTER
  sessionId: 54f7ac3b-b6d6-46c1-8def-a3cb41de6c2d
preset: tester
reqId: R-COMPACT-ASTRA
reqIds: [R-COMPACT-ASTRA]
resultEvidence: ["см. результат родительской задачи task-my1fbfqf-clb6na"]
resultSummary: "Задача выполнена в рамках R-COMPACT-ASTRA; измеренный прогон кейса приложен."
role: TESTER
scope: [docs/cases/vse-presety-kompaktyatsya-odinakovo-porog-0-8-u-openai-codex.json]
sessions:
  - sessionId: 54f7ac3b-b6d6-46c1-8def-a3cb41de6c2d
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-24T10:49:56.329Z
---

Обновить существующий кейс vse-presety-kompaktyatsya-odinakovo-porog-0-8-u-openai-codex под новое требование R-COMPACT-ASTRA (окно gpt-6.3-astra 1 000 000, порог компакции 0.4, остальные Codex 0.8; 18 политик в десяти tool-пресетах) и измерить red→green на scripts/context-bounds-proof.mjs.
