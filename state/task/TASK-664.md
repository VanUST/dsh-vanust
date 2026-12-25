---
id: TASK-664
kind: task
title: "H11/T5 — DOCS: документация оценки, предела, факта и прогноза"
status: done
revision: 7
createdAt: 2026-12-22T14:33:31.775Z
updatedAt: 2026-12-22T15:26:58.937Z
acceptance:
  - text: "Названы изменённые файлы, проверка документации (команды/вывод/коды) и что не проверено."
    done: false
boardId: task-mxyt0ft0-aqsr5p
nonScope: ["Не менять продукт, state, план, docs/INDEX.md (если регистрация не нужна) и :3080; не выводить секреты"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-H31, R-H41]
resultEvidence: ["docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/GUIDE.md изменены; git diff --check exit 0", "node scripts/check-glossary.mjs -> exit 0 (110 owner words, 7 template terms)", "lychee --offline docs/ARCHITECTURE.md docs/GUIDE.md docs/TERMINOLOGY.md -> exit 0, 6 links OK", "node scripts/check-documentation.mjs -> exit 1, FAIL только document_stale у README.md, AGENTS.md, docs/OWNER-BRIEF.md, docs/archive/PLAN.md (предсуществующее, вне scope)", "make verify -> exit 2 на check-portability (designmap не находит ../../project-state/lib/docs-handoff.mjs), до остальных шагов не дошёл"]
resultSummary: "Документация H11 обновлена по реализации: CT-PLAN с estimate/timeLimit и историями, факт как календарный размах max-min, неизвестное null; CT-SESSION с task_stop planId и четырьмя вариантами; CT-REQUIREMENT/CT-DECISION с forecast/falsification и историей; устаревшее утверждение о R-H41 исправлено (R-H31/R-H41 доказаны, R-H42–R-H47 предложение); термины и навигация GUIDE добавлены."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/GUIDE.md]
---

Обновить действующую документацию по завершённому H11, точно по фактам реализации (без новых обещаний). Точные формулировки архитектора: (1) docs/ARCHITECTURE.md, CT-PLAN и раздел 7: пункт плана несёт estimate {unit,value,by,at} и timeLimit {limit,minimumUsefulResult,demoDate,returnConditions} с историями; пересмотр оценки требует причину (plan_estimate_reason_required), предел правит только владелец (plan_owner_required); факт — календарный размах max-min моментов, параллельная работа не складывается, неизвестное null, не ноль; добавить estimate/timeLimit/estimateHistory/timeLimitHistory в поля пункта под plan-fields.mjs. CT-SESSION: task_stop planId останавливает только затронутых и зависимых, 4 варианта владельцу (orch-limit.mjs). Поправить устаревшее «R-H41–R-H47 остаются предложением и не добавляют поля»: R-H31/R-H41 доказаны, поля добавлены; предложением остаются R-H42–R-H47. (2) docs/ARCHITECTURE.md, CT-DECISION/CT-REQUIREMENT: требование и решение несут прогноз и условие опровержения (свободный текст ≤2000); агент правит только их, остальное решение — владельца; пересмотр пишется в историю с before/after и причиной; инварианты: пересмотр оценки с причиной, предел только владельца; факт не складывает параллельную работу, неизвестное не ноль; старый прогноз сохранён в истории. (3) docs/TERMINOLOGY.md: добавить строки «оценка» (estimate), «предел времени» (timeLimit), «факт затрат» (fact), «прогноз» (forecast), «условие опровержения» (falsification), «четыре варианта при пределе» — слово, идентификатор, определение, формулировка для владельца; термин «срок следующего уточнения» не вводить, пока отдельного поля нет. (4) docs/GUIDE.md: навигация к оценке/пределу/факту в пункте плана и к прогнозу/условию в требовании/решении; §2.4 про проекцию плана с оценкой/пределом/фактом. Прогнать штатную проверку документации и вернуть команды/вывод/коды, список изменённых файлов и что не проверено. Не менять продукт, state, план и :3080.
