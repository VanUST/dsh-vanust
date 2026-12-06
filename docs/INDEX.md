# Реестр живых документов

Один реестр проекта. Строка называет путь, тип, владельца, назначение, срок следующей проверки,
дату последней проверки и ссылки. Статус stale не хранится: его считает
`plugins/project-state/lib/docs-registry.mjs` по битой ссылке, пропущенному сроку или
изменённой зависимости; проекция — `state/views/docs.json`. Эфемерные факты живут в журнале,
библиотеке кейсов и проекциях, а не отдельным файлом.

| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |
|---|---|---|---|---|---|---|
| docs/INDEX.md | реестр | orchestrator | этот реестр: типы, владельцы, сроки и ссылки живых документов | 2027-03-04 | 2026-12-06 | docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, rules/DEPLOYMENT.md, README.md, AGENTS.md |
| docs/GUIDE.md | справочник | orchestrator | навигация: что где лежит и что читать дальше | 2027-03-04 | 2026-12-06 | docs/ARCHITECTURE.md, docs/TERMINOLOGY.md |
| docs/ARCHITECTURE.md | справочник | architect | границы, владельцы, контракты и инварианты | 2027-03-04 | 2026-12-06 | docs/GUIDE.md, docs/TERMINOLOGY.md |
| docs/TERMINOLOGY.md | справочник | orchestrator | слова проекта: одно понятие — одно имя | 2027-03-04 | 2026-12-06 | docs/GUIDE.md, docs/ARCHITECTURE.md |
| rules/DEPLOYMENT.md | справочник | devops | развёртывание, установка и обновление набора | 2027-03-04 | 2026-12-06 | install.sh |
| README.md | доменный | orchestrator | вход в проект: состав набора и быстрый старт | 2027-03-04 | 2026-12-06 | docs/GUIDE.md, rules/DEPLOYMENT.md |
| AGENTS.md | справочник | orchestrator | общие правила агентов рабочего пространства | 2027-03-04 | 2026-12-06 | docs/TERMINOLOGY.md, docs/ARCHITECTURE.md |
| PLAN.md | доменный | владелец (человек); ведёт orchestrator | консолидированный план программы «Честное состояние»: волны, задачи и цитаты владельца | 2027-03-04 | 2026-12-05 | docs/GUIDE.md, docs/analysis/init-execution.json |
| HARNESS-REVIEW.md | доменный | architect | оценка соответствия программы и согласованный порядок устранения разрывов | 2027-03-05 | 2026-12-06 | PLAN.md, docs/ARCHITECTURE.md |
