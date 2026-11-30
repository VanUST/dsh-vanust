---
id: TASK-592
kind: task
title: "Посчитать токенозатраты по журналам сессий"
status: done
revision: 3
createdAt: 2026-11-30T08:20:34.422Z
updatedAt: 2026-11-30T08:20:40.465Z
acceptance:
  - text: "Разобраны все журналы сессий под ~/.dsh/sessions (кадры zstd, не один кадр)"
    done: false
  - text: "Посчитан расход: промпт, попадание в кэш, выход, по шагам и сессиям"
    done: false
  - text: "Названы аномалии с числами и узкие места с оценкой экономии"
    done: false
boardId: task-mx3006ab-8y2amn
chore: true
choreReason: "Владелец запросил аналитику расхода токенов; правок контракта, кода и данных нет."
inline: true
nonScope: [plugins/, state/, "docs/ кроме отчёта в .tmp"]
resultArtifacts: [.tmp/token-spend/report.md]
resultEvidence: ["node C:\\dsh-kit\\.tmp\\token-spend\\scan.mjs %USERPROFILE%\\.dsh\\sessions .tmp/token-spend/out → sessions 296, интервалов разбора нет", "node .tmp/token-spend/final.mjs .tmp/token-spend/out → промпт 21,09 млрд; контекст 0K-50K: 0,4%, 300K-400K: 22,4%; потолок 200K экономит 41,2%", "node .tmp/token-spend/schema.mjs .tmp/token-spend/out → объявления инструментов 1,28 млрд токенов (6,1%), у standard/child 12,1%", "node .tmp/token-spend/compaction.mjs %USERPROFILE%\\.dsh\\sessions .tmp/token-spend/compaction.json → сжатий 191 в 30 сессиях из 296, сводок 185", "node .tmp/token-spend/sec.mjs … → у orchestrator 32,7 сжатия на 1000 шагов против 2,2 у standard", "Отчёт записан: C:\\dsh-kit\\.tmp\\token-spend\\report.md (10 361 байт)"]
resultSummary: "Разобраны 296 журналов сессий (71 458 шагов, 2 145 ходов). Промпт 21,09 млрд токенов, 99,3% — попадание в кэш; выход 56,6 млн. Состав контекста: вывод инструментов 38,3%, собственный вывод 37,7%, брифы 12,1%, системный промпт 11,8%. Названы 9 аномалий и 6 узких мест с оценкой экономии."
scope: [.tmp/token-spend/]
steps: ["Разобрать 296 журналов сессий (кадры zstd) в шаги и расход", "Посчитать состав контекста и стоимость по инструментам", "Найти аномалии: переполнение контекста, сжатия, повторы, ошибки, повторные чтения", "Записать отчёт в .tmp/token-spend/report.md"]
stepsDone: 4
---

Дать владельцу аналитику токенозатрат харнесса по журналам сессий: что обходится дороже всего, какие есть аномалии использования и какие узкие места указывают на перерасход. Выход — отчёт с числами и доказательствами.
