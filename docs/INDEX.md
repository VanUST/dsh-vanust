# Реестр живых документов

Один реестр проекта. Строка называет путь, тип, владельца, назначение, срок следующей проверки,
дату последней проверки и ссылки. Статус stale не хранится: его считает
`plugins/host-kit/lib/docs-registry.mjs` по битой ссылке, пропущенному сроку или
изменённой зависимости; проекция — `state/views/docs.json`. Эфемерные факты живут в журнале,
библиотеке кейсов и проекциях, а не отдельным файлом.

| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |
|---|---|---|---|---|---|---|
| docs/INDEX.md | реестр | orchestrator | этот реестр: типы, владельцы, сроки и ссылки живых документов | 2027-03-21 | 2026-12-26 | docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, rules/DEPLOYMENT.md, README.md, AGENTS.md |
| docs/GUIDE.md | справочник | orchestrator | навигация по новой версии и архиву | 2027-03-21 | 2026-12-25 | docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/archive/project-plugins-v1.tar.gz |
| docs/ARCHITECTURE.md | справочник | architect | новая версия: план и архитектура согласованы с уточнениями (дерево по темам, «Обзор» — авторская HTML-страница), реализация поэтапно; прежняя архитектура — в архивной части | 2027-03-21 | 2026-12-25 | docs/GUIDE.md, docs/TERMINOLOGY.md |
| docs/TERMINOLOGY.md | справочник | orchestrator | слова проекта: одно понятие — одно имя | 2027-03-21 | 2026-12-25 | docs/GUIDE.md, docs/ARCHITECTURE.md |
| rules/DEPLOYMENT.md | справочник | devops | развёртывание, установка и обновление набора | 2027-03-21 | 2026-12-26 | install.sh |
| README.md | доменный | orchestrator | вход в проект: состав набора и быстрый старт | 2027-03-22 | 2026-12-26 | docs/GUIDE.md, rules/DEPLOYMENT.md |
| AGENTS.md | справочник | orchestrator | общие правила агентов рабочего пространства | 2027-03-22 | 2026-12-25 | docs/TERMINOLOGY.md, docs/ARCHITECTURE.md |
| docs/OWNER-BRIEF.md | доменный | владелец (человек); ведёт orchestrator | указания владельца: дословные цитаты из чата — основание требований | 2027-03-22 | 2026-12-25 | docs/GUIDE.md |
| docs/archive/UX-PLAN.md | доменный | владелец (человек); ведёт orchestrator | архив плана исправления клиентской части рабочего процесса: этапы, наблюдения, предложения и условия проверки — разбор клиентской части PLAN.md | 2027-03-16 | 2026-12-16 | docs/archive/PLAN.md |
| docs/archive/PLAN.md | доменный | docs | архив завершённого плана программы: модель плана, ответы на замечания, шаги и остатки старой программы | 2027-03-22 | 2026-12-25 | docs/GUIDE.md, docs/ARCHITECTURE.md |
| HARNESS-PLAN.md | доменный | architect | план изменений dsh-kit от замысла до приёмки продукта владельцем: историческая ревизия 1 (24 требования, 10 пунктов), не обновляется; материалы прежней версии — state/views/plan.md и docs/analysis/harness-evolution.json | 2027-03-21 | 2026-12-25 | docs/analysis/harness-evolution.json, state/views/plan.md, notes/TODO.md |
