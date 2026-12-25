---
id: TASK-625
kind: task
title: "H05 — заменить негодный контрольный отказ на поведенческий"
status: done
revision: 7
createdAt: 2026-12-22T11:14:35.033Z
updatedAt: 2026-12-22T11:24:01.503Z
acceptance:
  - text: "Названы runId red, коммит, вывод/exit code, статус кейса, case_gate и что не проверено."
    done: false
boardId: task-mxylwlfu-ir6zec
chore: true
choreReason: "Исправление контрольного отказа H05: текущий red падает на импорте; нужен реальный поведенческий отказ."
nonScope: ["Не менять продукт, profile, production state/docs, :3080; временные файлы только в /tmp; не выводить секреты", "Не создавать искусственную поломку и не использовать CASE_NEGATIVE_CONTROL как красный"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run red wrong-product cwd /tmp/h05-red-h05, head 0b06be32 -> runId mxylxla6-6ap85-1, exit 1, AssertionError ... scenario.mjs:44", "case_get stsenariy-h05-...: status verified, rev 14, redFirst mxylxla6-6ap85-1, lastVerified mxylv42h-s4zr0-1", "case_gate task-mxt5k62c-di7hbl -> ok true, blockers []", "временные файлы удалены"]
resultSummary: "Негодный контрольный отказ заменён поведенческим: redFirst кейса H05 — mxylxla6-6ap85-1 на коммите 0b06be32, exit 1 с AssertionError 'a scenario naming only the final result is refused' (scenario.mjs:44), без ERR_MODULE_NOT_FOUND и CASE_NEGATIVE_CONTROL. Кейс остался verified rev 14, case_gate по task-mxt5k62c-di7hbl ok true, blockers []."
role: TESTER
scope: [docs/cases/h05-verification/, docs/cases/stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi.json]
---

Исправить контрольный отказ кейса stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi: текущий redFirst mxylv12f-6jigc-1 на коммите 1418c5b7 падает с ERR_MODULE_NOT_FOUND (нет plugins/orchestrator/lib/orch-policy.mjs), это сбой импорта, а не нарушение поведения. Найти в локальной истории настоящий прошлый коммит до H05, в котором драйвер docs/cases/h05-verification/scenario.mjs импортируется и запускается (например 0b06be320549fd599f365a03bcda85d404210cfc или другой доступный; проверить git cat-file), создать изолированную Git-копию с .git в /tmp, положить туда только текущий scenario.mjs (продукт прошлой версии), прогреть и выполнить case_run red wrong-product с cwd этой копии; ожидать exit 1 по конкретному нарушению поведения H05 (сообщение assert/проверки, не ERR_MODULE_NOT_FOUND, не CASE_NEGATIVE_CONTROL). Если такой коммит найти нельзя — вернуть это как недостающее доказательство, не подделывать красный. После успешного red прочитать case_get (redFirst, status, testHash, lastVerified) и case_gate по task-mxt5k62c-di7hbl; при необходимости перепроверить green, если red-прогон сбросил статус. Вернуть runId red, точный вывод/exit code, коммит, статус кейса, case_gate и что не проверено; временные файлы удалить. Не менять продукт, profile, state, :3080; не выводить секреты.
