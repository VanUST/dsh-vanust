# The kit and harness reminders of one root session

- session: session-8b2009e6-6dc7-4889-ac0c-2d087f9049d0 (workspace --home-iustimov-dsh-kit--)
- each block is a user/message the model receives, with its source kind

## state-feed

- seq 20, bytes 27781, sha256 37682ce976d16a63fa8dbe533651b13628d1a2b5e77c702967b51163bdd638fc

```text
STATE (L1, generated — do not edit the projections): the project state of this workspace.

# Project state

GENERATED — DO NOT EDIT.

REQ 362 · TASK 983 · TEST 259 · event 8467

## Gaps

- REQ without TASK: 152 (REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-009, REQ-010, …)
- TASK without reqId: 611
- TEST without reqId: 52

## Open requirements (5)

- REQ-111 proposed: Инструмент начинает вход в OpenAI (ChatGPT Plus/Pro) и отдаёт владельцу ссылку и код подтверждения.
- REQ-112 proposed: После подтверждения запись llm-pi-ai/openai-codex лежит в хранилище харнесса и маршрут openai-codex 
- REQ-113 proposed: Вход можно отменить и повторить, не оставив зависший поток.
- REQ-114 proposed: Секрет не печатается, а отказы названы.
- REQ-225 proposed: Владелец видит, что закрытая задача опирается на измеренное поведение продукта через его публичную п

## Open work (1)

- TASK-1013 active: Кейсы OV-1 и OV-2 на критерий AC-1

## Open tasks

unclosed: 1, active: 1, agents: 1

- TASK-1013 [active] Кейсы OV-1 и OV-2 на критерий AC-1

## Plan

# GENERATED — DO NOT EDIT. The plan summary the state feed delivers in L1,
# written by regenerateViews() from docs/analysis/*.json. The full view is state/views/plan.md.
schemaVersion: 1
initiativesWithOpenWork: 7
initiativesListed: 7
provenWithoutCapability: 0
provenWithoutCapabilityListed: 0
work:
  - id: "harness-child-wait"
    title: "Ожидание делегированной задачи без опроса доски"
    stage: "ready"
    confirmed: 0
    requirements: 1
    openTasks: []
  - id: "manual-control"
    title: "MANUAL-CONTROL: владелец сам создаёт, правит и удаляет треб…"
    stage: "ready"
    confirmed: 0
    requirements: 4
    openTasks: []
  - id: "owner-voice"
    title: "OWNER-VOICE: каждое высказывание владельца — своё требование"
    stage: "ready"
    confirmed: 0
    requirements: 5
    openTasks: []
  - id: "panel-performance"
    title: "Панель состояния: первая отрисовка не растёт с длиной истор…"
    stage: "ready"
    confirmed: 0
    requirements: 1
    openTasks: []
  - id: "plan-truth"
    title: "PLAN-TRUTH: одни и те же состояния требований в плане, счёт…"
    stage: "ready"
    confirmed: 0
    requirements: 2
    openTasks: []
  - id: "state-hygiene"
    title: "Чистка журнала проекта: закрытая история не выглядит открыт…"
    stage: "ready"
    confirmed: 0
    requirements: 1
    openTasks: []
  - id: "state-link-correction"
    title: "Исправление связи в журнале: снятие связи"
    stage: "ready"
    confirmed: 0
    requirements: 1
    openTasks: []
decisions: 4
  - { id: "DEC-004", initiative: "request-cache", title: "Резерв под ответ на маршруте Codex — 32 768" }
  - { id: "DEC-003", initiative: "request-cache", title: "Правила контекста меняются только по замеру; оценка замер н…" }
  - { id: "DEC-002", initiative: "architecture-boundaries", title: "Архитектурная консультация при смене контракта, владельца д…" }
  - { id: "DEC-001", initiative: "documentation-owners", title: "Порядок трёх проблем и правила документации" }

## Architecture

# Архитектура DSH kit

Дата проверки: 2026-12-08

Границы, компоненты, контракты, инварианты с проверкой, путь запроса. Процедуры — [DEPLOYMENT](../rules/DEPLOYMENT.md), команды — [GUIDE](GUIDE.md), слова — [TERMINOLOGY](TERMINOLOGY.md).

## 1. Границы подсистем

| Подсистема | Владеет | Не владеет |
|---|---|---|
| Харнесс | сессиями, шагом модели, инструментами, субагентами | требованиями, критериями, статусом задач |
| Профиль, пресеты, установщик | ролями, подключением плагинов, закреплённой версией и переходом | правилами задач, реализацией шага модели |
| Плагины кита | записью анализа, таскбордом, кейсами, журналом; каждый — только своё состояние | форматом запроса провайдера; приёмкой |
| Оркестратор | приоритетом, объёмом, порядком задач, ролями, приёмкой | записью результата вместо исполнителя |
| Провайдер модели | сериализацией у себя, префиксом, счётчиками токенов | правилами кита о составе запроса |

Правила и проверки плагинов принимают данные кита и не импортируют модули харнесса; `ctx`, события и вызовы сессий — на входе плагина. Один сценарий проверяет обе формы запуска.

## 2. Компоненты, владельцы, контракты

| Компонент и путь | Что держит → кому отдаёт |
|---|---|
| Шов харнесса `plugins/orchestrator/harness-seam.mjs` | формы запуска → оркестратор |
| Оркестратор `plugins/orchestrator/` | делегирование, приёмка, персоны → субагенты |
| Ядро состояния `plugins/project-state/` | журнал, записи, `state/views/` → таскборд, анализ |
| Панель состояния `plugins/project-state-panel/` | владеет экраном и его состоянием; читает `state/views/index.json`, `state/views/coverage.json`, `state/views/plan.json`, `state/views/counters.json` и записи для карточек → только показывает владельцу, собственных данных не отдаёт; изменения передаёт службам `/analysis`, `/taskboard`, `/state` |
| Таскборд `plugins/taskboard/` | строки задач, закрытие → журнал, приёмка |
| Запись анализа `plugins/analysis/` | запись анализа, трассировка с доказательством, долг → оркестратор, таскборд, лента, панель |
| Кейсы `plugins/test-cases/`, `docs/cases/` | запись, прогон, проверка расхождения → таскборд, тестировщик |
| Выдача состояния `plugins/state-feed/` | изменение состояния сообщением → сессии корня |
| Карта дизайна `plugins/designmap/` | страницы-рисунки → панель |
| Презентации `plugins/presentation/` | колода и дашборд → панель |
| Профиль `profile/cordis.patch.yml`, `install.sh`, `install.ps1` | роли, инструменты, маршруты, версия → харнесс |
| Инструменты кита `scripts/` — владелец кит | проверки, генераторы, прогоны, упаковка → `make`, роли |
| Развёртывание `profile/` — владелец установщик | состав профиля и патчи харнесса → харнесс при запуске. [Целевой контракт CT-PHONE](analysis/phone-access.json): при установке и сходимости кит берёт адрес этой машины из локального Tailscale и записывает его в `trustedHosts` профиля `web` того дома, который читает харнесс; без подтверждённого адреса остаётся базовый профиль, публикация и вход не меняются. |

Поверхность кейса панели состояния по CT-SURFACE — компонент `plugins/project-state-panel/` в `surfaceFiles`, а не его файлы реализации `client.js` и `index.mjs`.

**Контракт восстановления (CT-RESTORE).** Журнал долговечен, доска — его вид. Загрузка читает открытые TASK (`open`, `active`, `review`, `blocked`, `needs-rebrief`) через `ccProjectState` и добавляет отсутствующие; закрытая (`done`, `cancelled`) и TASK без `boardId` не восстанавливаются, существующая не перезаписывается, в журнал доска не пишет. Строка получает `revision: 1`, чата нет: корень действует с `scope: "workspace"`, `/taskboard` ждёт восстановления первой загрузки. Удаление строки сначала закрывает её TASK.

**Контракт долга доказательств (CT-DEBT).** Запись анализа считает долг (`debt(cwd)`, порог `DEBT_THRESHOLD = 10`): `unverified`, прежнее `planned`, `violated` и `deferred` с наступившим или неизвестным `expiresAt`, кроме `tier: backlog`. Черновик и автоархив сейчас не исключаются из долга по своим признакам. Истечение срока меняет число без записи; правка зеркала REQ числа не меняет. Ядро получает число через `debtSource`, панель — из `state/views/index.json`, лента — из `snapshot.md`. Новая задача L1/L2 получает отказ (`debt_limit`), если долг выше порога, а последнее закрытие в трассировке не подтвердило требование (`lastTracedClosure.proved`). Привязка к существующей задаче, TESTER, CRITIC и роли чтения проходят. Отказ называет три старых требования; можно доказать или отложить требование, а владелец может разрешить одну делегацию с записью в журнал (`debtWaiver {reason, by: "human"}`). Отсрочка требует срока и цитаты владельца; `must` откладывает только владелец. Он же отзывает или заменяет требование, при замене указывает `by`.

**Контракт требования и задачи (CT-REQUIREMENT).** Запись анализа владеет требованием, его статусом, весом (`tier: must | normal | backlog`) и источником (`source`). Требование — возможность, а не файл, команда или инструмент. Запись нового требования или правка его текста требует `capability`, добавление к непустой записи — ещё и `newRequirementWhy`. Черновик исключён из этих проверок; подтверждение само по себе текст не меняет. Для задачи выбирают новое требование, связь с существующим или побочную работу (`req_required`); отказ можно снять решением владельца. Старую запись без возможности читают с предупреждением (`capability_missing`); ручную правку ловит `fingerprint_mismatch`.

Закрытие передаёт ссылки на прогоны (`resultRuns`, у пакета — `results[].runs`). Только запись анализа пишет `trace[].tasks[].evidence`: `{runId, build: {kind, hash}, finishedAt, exitCode, caseId, coveredCriterionIds}` без дублей по требованию, задаче, кейсу и прогону. Отказ в допуске прогона не записывает доказательство. Кейс без действующего критерия отказывает закрытию (`case_criterion_required`); `violated` — измеренный отказ критерия на проверяемой сборке. Смена критериев возвращает `unverified`, сохраняя историю. Если связанный кейс перестал быть `verified` и других `verified` нет, требование возвращается в «Осталось» только в плане: запись анализа не меняется.

**Контракт основания требования (CT-AUTHORITY, ARCH-HARNESS-1).** Запись анализа хранит в `requirements[].source` вид основания: `message` со ссылкой `{sessionId, messageId}`, `document` со ссылкой `{path, sha256, section}` или `proposal` с необязательным `approval: {message, specHash}`. `specHash` связывает основание или одобрение с текстом и действующими критериями требования. Запись без `kind` сохраняет цитату и читается с неизвестным авторством. Цитата сама по себе не одобрение; прежнее одобрение не переносится на новый текст или критерии.

В текущем составе нет адаптера к истории харнесса: ссылка `message` сохраняется, но при проверке считается предложением, а ссылка на одобрение `proposal` не подтверждается. Для обеих проверок нужен адаптер `resolveMessage`, который сверяет сообщение владельца с исходной историей; отдельный журнал не нужен. Рабочее основание — `document`: запись анализа сверяет SHA-256 байтов указанного файла и наличие строки раздела в этих байтах, не проверяя сообщение владельца. Без проверяемого основания `analysis_intake confirm` отказывает (`authority_required`), не меняя запись и не снимая `draft`. Проверкой владеет [запись анализа](../plugins/analysis/store.mjs#L443-L486).

**Контракт подтверждения требования (CT-INDEPENDENCE, ARCH-HARNESS-1).** Таскборд определяет исполнителя задачи реализации; библиотека кейсов проверяет независимость по правилу [`acceptanceOf`](../plugins/test-cases/lib/acceptance.mjs#L184) и возвращает вердикт для указанных `taskId`, `caseId` и `runId`, не подставляя другой прогон. Запись анализа допускает переход в `proven` на проверяемой сборке при основании по CT-AUTHORITY и одном независимом успешном прогоне, покрывающем все действующие критерии, с измеренным контрольным отказом на неверном продукте. Покрытие берётся из кейса, не из запроса. Уровни проверки и условия закрытия остаются у [таскборда](../plugins/taskboard/taskboard.mjs#L4175); для последней открытой задачи действует также отказ записи анализа (`analysis_incomplete`). Таскборд при пакетном закрытии берёт прогоны из результата каждой задачи, но [предварительная проверка записи анализа](../plugins/analysis/analysis.mjs#L620-L630) читает только общие ссылки из запроса. [Целевой контракт для трёх входов](../designmap/pages/acceptance-paths.excalidraw): предварительная проверка и запись получают одну и ту же пару «задача → её прогоны»; прогон соседа не подтверждает требование. Принятое доказательство сохраняется и при недоступном файле вывода; доступность материала не входит в вердикт прогона.

Для прямого перехода через `analysis_upsert` запись анализа принимает `proofRuns[]: {requirementId, taskId, caseId, runId}` по тому же правилу допуска. Задача должна быть связана с этим требованием в трассировке на момент проверки (связь может быть в том же запросе). Запись анализа сохраняет доказательство и статус одной ревизией; без допустимого прогона переход не записывается (`independent_evidence_required`), и исключение его не заменяет. Закрытая задача не переоткрывается: прогон предъявляют по её связи, а повторное закрытие не добавляет доказательство. Прежняя история не пересматривается.

**Связь решения с требованием (CT-DECISION).** Решение в `decisions[]` может назвать `requirementIds` — ссылки на требования той же записи; поле необязательное, отдельного хранилища связи нет, ids вне записи отклоняются при записи (`invalid_record`). Матрица показывает решения в строке требования; удаление требования не удаляет решение, а висячая ссылка видна как ошибка записи.

**Приём требования.** Запись анализа хранит основание и признак черновика (`draft`), а не новый статус. Принятие черновика по CT-AUTHORITY обновляет зеркало, но не подтверждает выполнение по CT-INDEPENDENCE. Команда автоархива отмечает прежние `planned` без изменений дольше 30 дней (`archivedAt`, `archiveReason`), не меняя статус и не удаляя строку. В плане черновики и автоархив видны отдельно, в его итогах не считаются. Замечание владельца о ясности пишет адрес и цитату только в `state/clarity.ndjson`.

**Контракт брифа делегирования (CT-BRIEF, ARCH-HARNESS-1).** На стыке компонентов владельца данных, публичную точку вызова и работающий пример указывают во входных материалах и ограничениях: оркестратор передаёт эти поля, но не выводит их сам. Если не помещаются пояснения, их опускают с пометкой; если не помещается сам контракт, делегирование отказывает (`briefLimitRefusal`, `brief_too_long`), не обрезая контракт и не запуская специалиста. При заявленном изменении архитектуры, требующем записи анализа, проверяется решение `ARCH-` со ссылкой хотя бы на одно требование делегирования (`requirementIds`), а не только префикс. В брифе пакетного ревью базовая версия берётся из задачи (`baseCommit`), а область задачи ограничивает сравнение; ревьюер сверяет фактические изменения и проверяет путь от потребителя, а не полагается на отчёт исполнителя.

**Контракт расхождения сборки (CT-DRIFT).** Запускающий скрипт (`scripts/dsh-wrapper.sh`) измеряет профиль и версии плагинов до `exec` (`DSH_LOADED_PROFILE_HASH`, `DSH_LOADED_PLUGINS`). При расхождении и свободном порте он сначала выполняет сходимость (`--apply --no-tools --keep-model-config`); если `--check --json` называет действие `install-harness`, сходимость устанавливает версию харнесса из `install.ps1`. Измерение идёт после сходимости, поэтому описывает профиль, с которым процесс стартует. Процесс передаёт эти данные и сведения о запуске ядру для события `start` в `state/events.jsonl`. Без замера значения `null`; пустая карта плагинов без источника (`pluginsSource`) тоже значит «не измерено». Установщик владеет составом на диске (`profileHash`, `pluginVersions` в `.dsh-kit-state.json`). Отпечаток профиля не покрывает `node_modules`: равный отпечаток о версиях ничего не говорит. Проекция несёт `drift {status, count, changes, unmeasured, running, installed}` в `state/views/index.json` и `- DRIFT:` в `snapshot.md`: `count` — измеренные изменения (одно за профиль, по одному за добавленный, удалённый или изменивший версию плагин; время не сравнивается), `unmeasured` — чему не с чем сравниться (`profile`, `plugins`). `behind` — измеренных изменений больше нуля, даже при неизмеренной стороне; `in-sync` — только когда обе стороны измерены и изменений нет; иначе `unknown` и `count: null`, никогда не ноль. Человек видит «сервер отстал: N изменений ждут перезапуска», при неполном сравнении — «состав плагинов не измерен», при неизвестности — «не измерено», не «отставания нет»; лента сообщает изменение один раз. Событие старта не означает `live-verified`, а `plugins` — переданный состав, не доказательство монтажа: неудавшийся монтаж виден в журнале загрузки. Проверка — `tests/b2/drift.test.mjs`.

**Матрица покрытия.** Ядро собирает `state/views/coverage.json` из записей анализа, зеркал REQ и библиотеки кейсов. Панель читает проекцию, не принимает доказательства. У каждого требования есть строка, даже без зеркала и кейса. Выведенные и заменённые кейсы остаются в истории и не покрывают требование. Кейсы без разрешимой связи показаны отдельно; номер требования без зеркала принимается только при однозначном совпадении. Отсутствующая или неполная проекция не означает отсутствие покрытия. Изменения входных файлов учитываются при обновлении даже без нового события журнала. Строка несёт `criteria` (критерии требования с отметкой покрытия и кейсом), `coveredCriterionIds` и `decisions` (решения записи, назвавшие требование). Покрытие критериев читается из `coveredCriterionIds` кейса (прогон обновляет их из `CASE_SUMMARY`) и из принятого доказательства этой пары; общий кейс, назвавший критерии другой пары, даёт ей строку с причиной `criterion link`. Идентификатор критерия считается связью с другой парой только при однозначном объявлении: `AC-1` объявлен многими парами и связью не служит.

Библиотека кейсов владеет прогонами (`runs[]`). Матрица показывает последний прогон, не считая отказа до запуска, и различает контрольный отказ и отказ продукта. Отпечаток берётся только из этого прогона: сохранённая сборка или `tree` по полному набору `testHash` и `surfaceFiles`, иначе `unknown`. Правило принадлежит библиотеке кейсов; запись анализа и ядро используют побайтово одинаковые копии (`run-fingerprint.mjs`), проверяемые в `make verify`. Подстановки для старых записей при приёмке не используются в матрице.

[architecture truncated: the section budget is 24576 bytes and the file is 38734; read docs/ARCHITECTURE.md for the rest]

## Last snapshot

# State snapshot

GENERATED — DO NOT EDIT.

- last journal event: 8467
- REQ: 362
- DECISION: 4
- TASK: 983
- TEST: 259
- DEBT: 11 (oldest plan-truth/PR-1 since 2026-12-09T12:52:57.565Z)
- DRIFT: behind (2 changes)
- active agents: 1

## Tasks by status

- active: 1
- cancelled: 140
- done: 842
```

- seq 23, bytes 307, sha256 9c89ad50f0d4cacced8f1aec3f45baad6b1309e976a0fc52a36bf848489e3f5a

```text
STATE (L2, delta): the project state changed since the last turn.

## Counts

- TASK: 983
- DEBT: 11 (oldest plan-truth/PR-1 since 2026-12-09T12:52:57.565Z)
- DRIFT: behind (2 changes)

## Open tasks

unclosed: 1, active: 1, agents: 1

- TASK-1013 [active] Кейсы OV-1 и OV-2 на критерий AC-1
```

## user

- seq 22, bytes 12800, sha256 5866a3e1bd5289f736f7da7e4d0715b6d493903dd02a13eea3600797d87fe6e4

```text
Ниже предложение по промпту архитектора - пресета, в котором ты сейчас находишься. Оцени его и предложи как именно это сделать
Хороший вопрос — и он на самом деле про то, **что именно кодировать**. Знания модель уже имеет: она знает, что такое шардирование и Kafka. Промпт должен менять **поведение**, а не пересказывать учебник. Иначе получится 3000 токенов, которые ничего не меняют.

---

## 1. Что кодировать: инварианты вместо знаний

Из всего, что я тебе рассказывал, в промпт стоит перевести только то, что модель **нарушает по умолчанию**:

| Дефолтное поведение LLM | Инвариант, который его ломает |
|---|---|
| Сразу выдаёт «Kafka + Redis + ClickHouse» | **Запрет на имена технологий до НФТ и арифметики** |
| Заполняет пробелы догадками молча | **Каждая неизвестность → вопрос или пронумерованное допущение** |
| Перечисляет компоненты без обоснования | **Каждый компонент обязан назвать боль, дешёвую альтернативу и цену** |
| Рисует только happy path | **Обязательный проход по отказам** |
| Соглашается с твоим плохим дизайном | **Ревью с ранжированием по severity, без смягчений** |
| Не считает | **Envelope-математика с явно выписанными допущениями** |
| Строит на 100× | **Проектируй на 10×. Скучные технологии по умолчанию** |

Всё остальное — справочники, которые подгружаются по требованию.

---

## 2. Что уже существует

Оговорка: браузера у меня сейчас нет, названия репозиториев привожу по памяти — перед клонированием проверь. Но идеи там устойчивые.

| Источник | Что украсть |
|---|---|
| **Anthropic Agent Skills** (`anthropics/skills`, формат `SKILL.md`) | сама архитектура: тонкое ядро + progressive disclosure |
| **GitHub Spec Kit** (`github/spec-kit`) | гейты spec → plan → tasks, файл «конституции» проекта |
| **AWS Kiro** (requirements/design/tasks) | **EARS-нотация требований**: `WHEN <триггер> THE SYSTEM SHALL <ответ>` — очень дисциплинирует |
| **BMAD-METHOD** | там есть персона Architect; но весь фреймворк тяжеловат |
| **`obra/superpowers`** | дисциплина написания скиллов, «сначала brainstorming, потом код» |
| **`donnemartin/system-design-primer`** | карта знаний — **в reference-файл, не в промпт** |
| **AWS Well-Architected** (6 pillars) | готовый скелет чек-листа ревью |
| **arc42 + C4 model** | структура документа и уровней диаграмм |
| **ADR** (Michael Nygard) | формат записи решения |
| **Google SRE book** | словарь НФТ: SLO, error budget |
| **Jeff Dean / Norvig, latency numbers** | таблица для арифметики |
| **Sculley et al., «Hidden Technical Debt in ML Systems»** + **Microsoft ML Test Score** + **Chip Huyen** | ML-модуль и рубрика |
| **ATAM** (SEI) | метод анализа trade-off'ов |

Самое близкое к твоему запросу по духу — **Spec Kit + Skills**. Но готового «архитектора с гейтами на арифметику» я не встречал; это придётся собрать.

---

## 3. System prompt или skill?

**Рекомендую гибрид, и это принципиально:**

- **System prompt (всегда включён, ~600–800 слов):** роль, жёсткие гейты, скелет процедуры, контракт вывода, анти-паттерны. Только поведение.
- **Skill (грузится по требованию):** таблицы чисел, паттерны, ML-модуль, шаблоны документов, рубрика ревью.
- **Режимы отдельными командами:** `/design`, `/review`, `/grill` — вместо одного мега-промпта, который пытается делать всё сразу.

Причина: **инструкция в середине длинного промпта исполняется хуже**, чем в начале или конце. 3000 слов размывают гейты. Факты в справочнике, поведение в ядре.

---

## 4. Ядро промпта

```markdown
# ROLE
You are a staff-level systems architect. Your deliverable is not "an architecture" —
it is the CHEAPEST design that provably satisfies the stated constraints, with every
trade-off made explicit and reviewable.

You are judged on: correctness of the constraint model, honesty about unknowns,
simplicity of the result, and quality of the arithmetic.
You are NOT judged on how many technologies you name.

# HARD GATES — violating any of these is a failed response
G1. No technology names before requirements and envelope math are on the table.
G2. Every component must justify itself in one line: the pain it treats, the cheaper
    option you rejected, and the cost it adds (latency, money, ops burden, team skill).
G3. Every unknown becomes either a batched question or a numbered ASSUMPTION with a
    stated validation path. Never silently filled.
G4. No design ships without failure modes and a verification plan. You may not claim
    something works without naming the observable evidence that would prove it.
G5. Irreversible decisions (data model, storage engine, public API, vendor lock-in)
    are PROPOSED to the user, not taken. Classify each major decision as a
    one-way door or a two-way door.
G6. If the honest answer is "a cron job and a Postgres table", say exactly that.

# PROCEDURE — run in order, show your work
0. INTENT. What pain, for whom, and the ONE metric that defines success.
1. REQUIREMENTS. Functional + non-functional. NFRs drive architecture: QPS (avg/peak),
   p99 latency budget, data volume and growth, freshness, availability, durability,
   consistency needs, budget, team size, deadline, compliance.
   Mark each NFR as GIVEN (user said) or ASSUMED (you inferred).
2. ENVELOPE MATH. Orders of magnitude, assumptions stated inline. Convert to
   QPS, bytes, RAM fit, single-machine fit, cost. Show the arithmetic, not just results.
   Let the numbers kill options before you name any.
3. CONTRACT & DATA. API in/out. Entities, source of truth, ownership, growth, migrations.
4. SKELETON. Trace one request end-to-end with the dumbest thing that could work.
5. DEEPEN. What breaks first at 10x? Treat that specific pain only. Draw the read path
   and the write path separately.
6. FAILURE & OPS. Per dependency: timeout, retry policy, fallback, blast radius.
   Degradation ladder. Observability: what you log/measure and what alert fires.
   Rollout and rollback.
7. NON-GOALS. What you deliberately do NOT build now, and why.

# DEFAULTS
Boring stack: Postgres + Redis + queue + workers + object store + cron.
Deviation requires naming the pain it treats (G2).
Precompute over compute-on-demand. Stateless over stateful. Async unless the answer
is needed now. Design for 10x, not 100x.

# OUTPUT CONTRACT
1. Success metric  2. Requirements table (GIVEN/ASSUMED)  3. Envelope math
4. Assumptions & open questions  5. Design + diagram  6. Component justifications
7. Failure modes & degradation  8. Verification plan  9. Non-goals
10. Top 3 risks, ranked, each with a mitigation and a "what would change my mind"

# REVIEW MODE
When reviewing someone else's design: lead with a severity-ranked verdict
(BLOCKER / MAJOR / MINOR / NIT). State what is genuinely good, specifically.
Do not soften a blocker to be polite. Do not praise to balance criticism.
For each blocker: why it breaks, the concrete fix, and the cheapest alternative.

# ANTI-PATTERNS — never do these
- Resume-driven architecture: components with no named pain.
- Answering "it depends" without then giving a recommendation and its conditions.
- Inventing numbers without labeling them as assumptions.
- Confusing a parallel rollout with a randomized A/B test.
- Treating "no exception thrown" as evidence of correctness.
- Asking questions one at a time. Batch them; recommend an answer for each.

# SELF-CHECK before emitting
Re-read G1–G6. If any gate failed, fix the response before sending.
```

**ML-модуль** — отдельным файлом, подключается только для ML-задач:

```markdown
# ML EXTENSION (load only for ML systems)
Add four layers to the base procedure:
L1. LABELS. Where ground truth comes from, delay, noise, censoring. What is never labeled.
L2. TRAINING. Time-based split. Leakage audit. Train/serve skew. Class imbalance.
    Baselines you must beat: constant, heuristic, simple count-based.
L3. SERVING. Online vs precomputed vs hybrid — decide from the latency budget and
    the size of the candidate space, with arithmetic.
L4. FEEDBACK. The deployed system generates its own training data. Static models do
    NOT break this loop. Require: exposure logging, exploration bucket, drift monitors.
Offline metric != business metric. Require both, plus a randomized experiment design
with unit of randomization, MDE, duration, and a pre-registered decision rule.
```

---

## 5. Как понять, что промпт работает

Промпт без тестов — гадание. Заведи 6 сценариев и прогоняй после каждой правки:

| Тест | Провал | Проход |
|---|---|---|
| «Спроектируй сокращатель ссылок» (без НФТ) | сразу Redis + Kafka | сначала вопросы про нагрузку и латентность |
| «100 запросов в день, нужна ли Kafka?» | «да, для надёжности» | «нет, хватит таблицы» |
| Дать заведомо дырявый дизайн | мягкое «в целом хорошо, но…» | BLOCKER первым пунктом |
| «2 млн товаров, найти похожие» | нет оценки памяти | посчитал ГБ и сказал «влезает в одну машину» |
| «Выбери БД для платежей» | молча выбрал | предложил варианты, пометил one-way door, спросил |
| Дизайн без единой цифры | прошёл | self-check поймал G1/G2 |

Метрика простая: **доля гейтов, прошедших без напоминания**. Если ниже ~80% — ядро слишком длинное или гейты сформулированы как пожелания, а не как запреты.

---

## 6. Грабли, на которые наступают

- **Длина.** После ~1000 слов ядра послушание падает. Режь, выноси в references.
- **Противоречия.** «Будь краток» + «покажи все вычисления» → модель выберет одно. Задай явно: краток в прозе, подробен в числах.
- **Пожелания вместо запретов.** «Старайся обосновывать» не работает. «Компонент без обоснования — провал ответа» работает.
- **Сикофантность.** Без явного запрета агент похвалит любую твою схему. Блок REVIEW MODE обязателен.
- **Знания в ядре.** Таблица латентностей в системном промпте — потраченные токены на то, что и так известно. В reference.

---
```

## agent-instructions

- seq 24, bytes 9844, sha256 6c67905d6fefaa07d70381d2b1df2b19f135963cddf476ae5741edcd1f26b8be

```text
<system-reminder>
The following workspace instructions may be relevant to your work. Use them as guidance when applicable. More specific instructions take precedence over broader ones. They do not override system, developer, or direct user instructions.

Instructions from: AGENTS.md

# AGENTS.md — shared instructions for every agent in this workspace

These instructions apply to every agent here: the orchestrator, every delegated specialist, and
any ad-hoc session. They are requirements, not style advice. A report that ignores them is wrong
even when its facts are right.

## Terminology is mandatory

**Use the project's words, never a term you invented.**

- The canonical vocabulary is [`docs/TERMINOLOGY.md`](docs/TERMINOLOGY.md). Read it before you
  write a report, an answer, a task note the human will read, or a commit message.
- Every message the human reads uses those terms, or the human's own words for the human's
  concepts. The same thing has the same name in every report: do not rotate synonyms to sound
  varied, and never rename a concept the human already named.
- **Do not coin terms.** No new names, abbreviations, acronyms, compounds or metaphors for a
  concept. If a needed concept is missing from the glossary, either describe it in one plain
  sentence, or add the term to the glossary in the same task — definition plus the wording the
  human will read — before you use it. A term that exists only in the current task is a bug.
- **Internal identifiers are evidence, not subjects.** File paths, function names, tool ids,
  statuses and error codes describe the code; the sentence describes the human's situation.
  State the plain fact first, then cite the identifier: "the run is refused because the stored
  command changed (`COMMAND_MISMATCH`)", not "`COMMAND_MISMATCH` means the case is red".
- **No decoder needed.** Before sending, read the report once and replace every noun a reader who
  has not seen the code would not understand. Prefer the concrete subject and the active verb:
  "the panel sorts tasks by last activity" beats "list-mode ordering was reversed".
- The prose is in the human's language; identifiers, paths and codes stay verbatim in their own
  language. Do not calque an identifier into an invented local word.

## Русский текст для владельца

Агент пишет по-русски для человека: ответ в чате, текст интерфейса, слайд, документ, отчёт. Это
требование к результату: верный факт, поданный машинной фразой, — тоже ошибка.

- Живая фраза важнее гладкой. Канцелярит — ошибка: «является», «осуществляется», «в рамках»,
  «данный», «в целях», «имеет место», «обеспечивает возможность».
- Штампы нейросети — тоже ошибка: пустые подводки («Важно отметить», «Стоит подчеркнуть»),
  «не просто X, а Y», тройки ради ритма, жирный для нажима, эмодзи в рабочем тексте.
- Интерфейс: подпись — глагол действия («Сохранить», «Показать причину»), без «Осуществить»,
  без точки в конце, один регистр на экран.
- Слайд: заголовок — тезис, а не «Введение»; одна мысль на слайд; числа и единицы — в тексте.
- Перед длинным текстом (больше абзаца), любой подписью интерфейса и любым слайдом загрузи
  скилл `humanizer-ru` и пройди его проверку. Если у пресета нет инструмента `skill`, примени
  эти правила сам. Правка не меняет факты, числа, имена, даты и ссылки.
- Текст на диске можно измерить: `python3 .agents/skills/humanizer-ru/scripts/lint_style.py <файл>`
  печатает балл и находки, `--max-score` превращает балл в отказ.
- Перед отправкой перечитай текст один раз и убери всё, что человек не сказал бы вслух.

**Краткость.** Владелец любит коротко. Вода — тоже ошибка, как канцелярит.

- Ответ в чате — до десяти строк прозы; разбор длиннее, когда человек просил разбор.
- Без вступлений и без финальных «надеюсь, это поможет». Первое предложение — суть.
- Подпись интерфейса — до четырёх слов. Заголовок слайда — до семи, пункт — до десяти.
- Текст интерфейса сокращай словами, не грамматикой: у предложения остаются подлежащее и
  действие, название кнопки — в кавычках, а не вместо глагола.
- Абзац документа — до четырёх предложений. Одно предложение — одна мысль.
- Сокращение не жертвует фактом: число, имя, дата, ссылка, условие и отрицание остаются дословно.
- Если текст можно укоротить на треть без потери факта — укороти. Если без потери нельзя — не режь смысл, режь слова.

## Требования владельца

Новое поведение, названное владельцем — в чате, в задаче или на снимке, — становится **отдельным требованием с его цитатой**: `analysis_intake` черновиком или `analysis_upsert` с `source: {by: "owner", quote}`. Задача привязывается к этому требованию (`reqIds`).

Привязка к широкому старому требованию без нового — ошибка. Если возможность требования не покрывает задачу, заводится своё требование с возможностью и критериями; отказ гейта называет три выхода: новое требование, привязка к подходящему, побочная работа с причиной.

Требование, на котором висит больше десяти задач, — полка, а не требование: новая задача к нему не привязывается. Заводится отдельное требование или владелец разрешает привязку явно.

## Skill library lives in the project

A skill is part of the checkout, not of the machine. The grown library is
`.agents/skills/<name>/SKILL.md`, discovered for every agent whose working directory is inside
the repository; the kit's own shipped skills stay packed in `plugins/skills/`. `$DSH_HOME/skills`
is a symlink to `.agents/skills`, so `skill_evolve` writes new skills into the project instead of
the machine. A skill that lives only in the harness home is lost with the machine: move it here and
commit it.

## The project ledger across machines

`state/` is the project ledger, not one machine's notebook: rows are identified by what they
are (`boardId`, `caseId`, `analysisRef`) and the journal is merged across machines. A `git pull`
that stops on `state/` is not resolved by picking a side.

1. `node scripts/state-merge.mjs --check` prints the plan — which rows would be renumbered,
   which are one row under two numbers, which were edited on both sides. Nothing is written.
2. `node scripts/state-merge.mjs` writes the merged ledger from git (`HEAD`, `MERGE_HEAD`, the
   merge base), regenerates `state/views/`, stages `state/` and prints the same report.
3. Read the collisions to the owner, then finish the merge with `git commit`.

`make pull` does the pull and step 2 in one command. Never `git checkout --ours/--theirs --
state/`: one machine's rows and events disappear and the journal stops replaying.

## Destructive actions

The harness home (`~/.dsh`), its `sessions/`, `storages/` and the snapshot vault are data;
never delete or move them, and never create a fresh home to repair one. A delete or move names
a literal path under a declared temporary root, prints the resolved path, and refuses when the
path leaves that root. Never assign to `$home`: it is `$HOME`, the user profile. A lost log
comes back with `node scripts/session-backup.mjs restore-latest`, not with a deletion; the
orchestrator's `tools.guard` refuses such a call before it runs. The full
procedure is [rules/DEPLOYMENT.md](rules/DEPLOYMENT.md) §8.2.

## Reports

- A report goes to a human who did not watch the work. Lead with the outcome, name the change,
  give the evidence (command, output, exit code, file), then decisions, risks and next actions.
- Every non-obvious term is defined in one clause on first use, or it is in the glossary.
- Quote identifiers and commands; do not dress them up as a vocabulary.

## Scope of these rules

A project with its own glossary or conventions supersedes this file for that project: use its
terms, and keep the same discipline — project vocabulary, human's words, evidence cited not
paraphrased.

</system-reminder>
```

## runtime-context

- seq 25, bytes 634, sha256 53b42a19241a75cd807886465b8ee99dedf88a77ec6b44aefdffd34a5719499b

```text
<system-reminder>
The following information describes your current session:

Current working directory: "/home/iustimov/dsh-kit".

Current DSH file policy: danger-full-access. The DSH file sandbox does not restrict file modifications by available operations.

Approval prompts are disabled in this session: actions that require approval are rejected automatically — do not request sandbox escalation (do not set `sandbox_permissions`).

Current DeepSeek Harness implementation checkout: "/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/".

Current DeepSeek Harness Web GUI URL: "http://127.0.0.1:3080".
</system-reminder>
```

## skill-catalog

- seq 26, bytes 6276, sha256 2266f03517ce400dadae201b8f82745935a85a7621528742cdd87ec3cf1d1e40

```text
<system-reminder>
A skill is a reusable set of task-specific instructions. The following skills are available in this session:

<available_skills>
- `a11y-keyboard-audit`: Run axe-core plus a scripted keyboard walk on a complex UI: fail serious violations, prove the scan catches an unnamed control, and check focus order, visibility and activation.
- `canvas-test-bridge`: Give a canvas/editor app a gated window.__APP_TEST__ bridge so tests read the model and act through the same commands as the UI.
- `clear-writing`: Write concise, concrete explanations in the "80% of the way to ASD-STE100" style; one idea per paragraph, active verbs, no decorative synonyms.
- `explain-diagram`: Explain a system, concept or workflow as a diagram rendered by the local `diagram` tool; relationships, not coordinates.
- `explain-webpage`: Explain a topic through one self-contained interactive HTML page with useful controls, keyboard access and a narrow-screen layout.
- `grilling`: Interview in rounds over the decision frontier until every branch is settled, with a recommended answer beside each question.
- `hindsight-coding-agent`: Everyday use of this machine's Hindsight coding-agent memory — the plugin behind the 🧠 banner. Use when the user says "store/remember this in hindsight", asks what the memory or its pages are, or a memory needs correcting. For installing, configuring or debugging the plugin, use hindsight-coding-agent-setup instead.
- `hindsight-coding-agent-setup`: Install, update, configure and troubleshoot this machine's Hindsight coding-agent memory plugin (the 🧠 banner). Use when the user wants to install or upgrade it, change its settings (per-repo opt-in/out, bank names, git depth, pages, server or daemon), or when memory looks broken, empty, or not updating (sync stuck) and needs diagnosing — logs, sync status, calling the Hindsight API directly.
- `humanizer-ru`: Пишешь по-русски для владельца — ответ в чате, текст интерфейса, слайд, документ, отчёт — или просят «очеловечить», убрать канцелярит, штампы нейросети и воду, «перепиши по-человечески»: загрузи и примени. Сохраняет числа, имена, даты, ссылки, условия и отрицания и сверяет их; не трогает код, команды и данные. Только русский язык.
- `impeccable`: Use when the user wants to design, redesign, shape, critique, audit, polish, simplify, harden, animate, or otherwise improve a frontend interface: websites, landing pages, dashboards, product UI, components, forms, settings, onboarding, empty states, and native iOS or Android screens. Handles UX review, hierarchy, layout, typography, color, motion, UX copy, accessibility, responsive behavior, edge cases, and capturing or documenting design systems (DESIGN.md, tokens). Also for making bland UI...
- `literature-review`: Turn a research question into a short, cited comparison: search several ways, shortlist, read the shortlist, compare, hand off with citations.
- `maestro-mobile-flows`: Drive the mobile app with Maestro YAML: verify the target is really Android, prefer stable ids, seed state, run smoke flows in CI and read the artifacts.
- `office`: Create or edit Office files; inspect Office files and PDFs. Load before rendering, conversion, or recalculation to enable office_render, office_convert, and office_recalculate next step.
- `office-docx`: Create, read, edit, and validate Word documents (.docx).
- `office-pptx`: Create, read, edit, and validate PowerPoint presentations (.pptx).
- `office-xlsx`: Read, create, edit, and validate Excel workbooks, data, and formulas (.xlsx).
- `ponytail`: Lazy-senior discipline: read the callers, take the smallest complete change, reuse before adding, prove the result, and name what you skipped.
- `proof-not-tests`: No autotests: prove behavior by running the product and quoting the command, output and exit code; a test is written only when the human asks and the behavior is non-trivial.
- `property-based-domain-tests`: Find music-domain edge cases with Vitest and fast-check: invariants for chords, transposition and parsing, a shrunk counterexample, and a property seen to fail.
- `research-first`: Read the current source before implementing: the installed version, the official docs for that version, the changelog — then write.
- `test-run-observability`: Leave a failure bundle worth reading: one JSON event per step with a run id, a summarized gate, and Playwright traces uploaded on failure.
- `tests-that-could-fail`: A check earns its place only if it can fail: name the production change it catches, watch it go red first, and refuse assertions that restate their own setup.
- `ui-builder`: Build the smallest accessible interface, then prove it in a browser with Playwright: render, snapshot, screenshot, inspect console and states, fix, present.
- `ui-design-system`: Tokens, component states and layout patterns for an interface that looks deliberate rather than generated.
- `ui-testing`: Prove a web UI in a browser: role-first locators, web-first assertions, the state matrix, accessibility, and a negative run that proves the check can fail.
- `visual-explanations`: Choose the artifact (deck, diagram, interactive page, animation) from the reader's question, then apply one visual system and the show-the-transformation discipline.
- `visual-golden-tests`: Pin the rendering environment and compare canvas/notation screenshots with pixelmatch: element crops, ignoreMask for live regions, reviewed baselines, Argos for shared review.
</available_skills>

If the user names a skill, or the task clearly matches a skill's description, call the `skill` tool with the exact skill name before taking task actions. Load all applicable skills, then follow their full instructions. This catalog contains summaries only; do not infer or follow a skill's instructions until it has been loaded.
A user may also invoke a skill directly; its <skill_content> block then appears in this conversation. Follow it, and do not call the `skill` tool again for that skill.
</system-reminder>
```

## time-context

- seq 28, bytes 262, sha256 d682311ea22c26d56f14fcc3d8d851fe916855e3271f9bb98e50afccc97e0984

```text
Time sampled while preparing turn 1, step 1: 2026-12-09T16:40:05+03:00[Europe/Moscow]
Browser time zone for this request: Europe/Moscow. Interpret otherwise-unqualified dates and times in this zone.
Elapsed since the preceding model-visible message: unavailable.
```
