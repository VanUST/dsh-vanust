---
id: TASK-601
kind: task
title: "Ответ ревьюверу 12 персон: контекст и разбор"
status: done
revision: 3
createdAt: 2026-12-01T19:20:22.730Z
updatedAt: 2026-12-01T19:22:08.946Z
acceptance:
  - text: "Каждое утверждение §2 ревьювера имеет вердикт (подтверждено / поправка / неверно) с file:line"
    done: false
  - text: "Дан недостающий контекст: анатомия промпта, ROOT/CHILD policy, AGENTS.md, секции гейтов, каталог навыков"
    done: false
  - text: "Отдельно назван новый факт, которого в ревью не было (research-first allowPaths по умолчанию пуст, waiver недоступен)"
    done: false
  - text: "Названо, что не измерено и почему"
    done: false
boardId: task-mx530jl3-psd8di
chore: true
choreReason: "Ответ на ревью — read-only handoff-документ для внешнего ревьювера; требований не реализует, но записывается файлом в reports/."
inline: true
nonScope: ["profile/cordis.patch.yml — не менять: это ответ, а не правка персон", "plugins/ — не менять", "docs/ — не менять: документ живёт в reports/"]
resultEvidence: ["reports/reviewer-answer.md — документ 9 разделов", "profile/cordis.patch.yml:1424 против :1471-1475 (architect: комментарий против кода)", "profile/cordis.patch.yml:151-152 против :513 (orchestrator intake против case_update)", "profile/cordis.patch.yml:2075 против :687-698 (gatherer: design map без инструмента)", "plugins/research-first/research-first.mjs:84 — allowPaths по умолчанию пуст; research_waive нет ни в одном allow-листе", "plugins/tool-families/tool-families.mjs:210-228 — tools.restrict маскирует только глобальные инструменты", "plugins/orchestrator/orchestrator.mjs:446,465,535 — ROOT_COMMON_POLICY / ROOT_POLICY / CHILD_POLICY", "https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/system-prompt.md — сборка промпта из секций, персона — одна секция"]
resultSummary: "Написан reports/reviewer-answer.md: ответ внешнему ревьюверу с недостающим контекстом (анатомия промпта, ROOT_POLICY/CHILD_POLICY, AGENTS.md, ANALYSIS_POLICY, секции гейтов, каталог навыков) и вердиктом по каждому утверждению его §2 с file:line: 6 подтверждено, 3 поправки, 2 неверны по причине."
scope: ["reports/reviewer-answer.md — документ-ответ, gitignored evidence, не контракт"]
---

Собрать полноценный ответ ревьюверу, который читал только profile/cordis.patch.yml: дать недостающий контекст (устройство системного промпта, ROOT_POLICY/CHILD_POLICY, AGENTS.md, секции плагинов и гейтов, каталог навыков), разобрать каждое утверждение его §2 с file:line и назвать, что нельзя заключить без измерения.
