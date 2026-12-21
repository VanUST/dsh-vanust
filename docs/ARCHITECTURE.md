# Архитектура DSH kit

Дата проверки: 2026-12-14


## 1. Границы подсистем

| Подсистема | Владеет | Не владеет |
|---|---|---|
| Харнесс | сессиями, шагом модели, инструментами, субагентами | требованиями, критериями, статусом задач |
| Профиль, пресеты, установщик | ролями, подключением плагинов, закреплённой версией и переходом | правилами задач, реализацией шага модели |
| Плагины кита | записью анализа, таскбордом, кейсами, журналом; каждый - только своё состояние | форматом запроса провайдера; приёмкой |
| Оркестратор | приоритетом, объёмом, порядком задач, ролями, приёмкой | записью результата вместо исполнителя |
| Провайдер модели | сериализацией у себя, префиксом, счётчиками токенов | правилами кита о составе запроса |

Правила и проверки плагинов принимают данные кита и не импортируют модули харнесса; `ctx`, события и вызовы сессий - на входе плагина.

## 2. Компоненты, владельцы, контракты

| Компонент и путь | Что держит -> кому отдаёт |
|---|---|
| Шов харнесса `plugins/orchestrator/harness-seam.mjs` | формы запуска -> оркестратор |
| Оркестратор `plugins/orchestrator/` | делегирование, приёмка, персоны, явный маршрут без молчаливой подмены и отделённый таймаут проверки от отказа авторизации (H13, целевой контракт) -> субагенты |
| Ядро состояния `plugins/project-state/` | журнал, записи, `state/views/` -> таскборд, анализ |
| Панель состояния `plugins/project-state-panel/` | экран и его состояние; читает проекции `state/views/` и записи для карточек -> показывает владельцу, своих данных не отдаёт; изменения передаёт службам `/analysis`, `/taskboard`, `/state` |
| Таскборд `plugins/taskboard/` | строки задач, закрытие, сверка по триггеру и `blocked` исчезнувшего исполнителя с причиной и сессией (H13, целевой контракт) -> журнал, приёмка |
| Запись анализа `plugins/analysis/` | запись анализа, трассировка с доказательством, долг -> оркестратор, таскборд, лента, панель |
| Кейсы `plugins/test-cases/`, `docs/cases/` | запись, прогон, проверка расхождения -> таскборд, тестировщик |
| Выдача состояния `plugins/state-feed/` | изменение состояния сообщением -> сессии корня |
| Карта дизайна `plugins/designmap/` | страницы-рисунки -> панель; рисует только владелец в Excalidraw, у агента нет инструмента рисования или правки |
| Презентации `plugins/presentation/` | колода и дашборд -> панель |
| Профиль `profile/cordis.patch.yml`, `install.sh`, `install.ps1` | роли, инструменты, маршруты, версия -> харнесс |
| Инструменты кита `scripts/` - владелец кит | проверки, генераторы, прогоны, упаковка -> `make`, роли |
| Развёртывание `profile/` - владелец установщик | состав профиля и патчи харнесса -> харнесс при запуске; адрес машины для `trustedHosts` - из локального Tailscale (целевой контракт CT-PHONE) |

`proof-guard` намеренно убрал `DOCS_SURFACE`/`DOCS_DATA_ROOTS`: допуск `docs` preset - из реестра (`registeredDocuments` по `docs/INDEX.md`), документ пишет только его пресет-владелец; жёсткий список врал.

Восстановление (CT-RESTORE). Загрузка добавляет только отсутствующий TASK в открытом статусе (`open`, `active`, `review`, `blocked`, `needs-rebrief`), не воскрешает закрытый и TASK без `boardId`, существующую строку не перезаписывает и в журнал не пишет; удаление строки сначала закрывает её TASK. Сверка доски (`reconcile`) идёт по триггеру, а не только при загрузке; исчезнувший исполнитель получает `blocked` с причиной и идентификатором сессии (R-H52, целевой контракт H13).

Долг (CT-DEBT). Долг - число требований в `unverified`, `planned`, `violated`, `deferred` с наступившим или неизвестным `expiresAt`, без `tier: backlog` и `draft` (автоархив статус не меняет - считается). Считает только запись анализа; новая задача L1/L2 получает `debt_limit`, пока долг выше `DEBT_THRESHOLD = 10` и последнее закрытие не подтвердило требование. Отсрочку и замену делает владелец, `must` откладывает он.

Требование (CT-REQUIREMENT). Требование - возможность, а не файл, команда или инструмент: новое требование или правка текста требуют `capability`, добавление к непустой записи - `newRequirementWhy`. Для задачи выбирают новое требование, связь с существующим или побочную работу (`req_required`); запись без возможности читается с предупреждением (`capability_missing`), ручную правку ловит `fingerprint_mismatch`; кто что пишет - в §7.

Основание (CT-AUTHORITY). Основание - в `requirements[].source`: `owner` - дословная цитата владельца, sha256 её байтов и момент записи; хеш пересчитывается при чтении, изменённая цитата - `authority_quote_changed`; у `document` сверяются хеш байтов и наличие раздела (`authority_document_version`, `authority_document_section`). Пишет только владелец (`by: 'human'`), посылка агента - `proposal` с `draft`; ссылки `document`, `message` и `approval` внутри `owner` отказаны (`authority_source_foreign`), без основания `confirm` отказывает (`authority_required`), виды `message`, `document` и `proposal` читаются по-старому. Авторство не даёт согласия: `approvals[]` - отдельная запись владельца (`proposed`, `approved`, `rejected`) по требованию или выбору архитектуры; агент её не пишет (`owner_only_field`), отклонённое не оживает (`approval_rejected_locked`), отсутствие не удаляет. Требование без owner-основания видно, но не принимается (`acceptance_requires_owner_basis`). Версия требования - `requirements[].version`: с 1, растёт при изменении `kind`, `text`, `capability` или критериев; статус, прогоны и соседние требования её не меняют; старые записи без поля читаются как 1. Изменение записи требует `expectedRev` (`needs_revision` без него, `stale` при расхождении); приём документа требует `documentHash` (`document_hash_required` без него) и сверяет его с текстом (`document_changed`). Приём документа сохраняет его источник (`kind: 'document'`, путь `pasted:<documentHash>#<sha256(section)>`, sha256 и раздел) и не подменяет цитатой владельца; у `pasted:` встроенные sha256 и раздел проверяются без чтения файла (`authority_document_version`, `authority_document_section`). Новые требования пишутся черновиками; подтверждение (`draft: false` и, когда запись готова, `status: ready`) идёт последним upsert после кейсов и пунктов. Повтор приёма сверяет `document.sha256`, `section` и путь, подтверждает ранее изменённое требование-черновик один раз, снимает собственные незакрытые `pendingImpacts` и возвращает запись в `ready`; отказанные разбором требования не подтверждаются. Отказ подтверждения оставляет требования в `refused`; повтор по `operationId` возвращает сохранённое без записи, другой документ под тем же id — `operation_id_conflict`. Подробности - [analysis-basis.mjs](../plugins/analysis/lib/analysis-basis.mjs#L65).

Подтверждение (CT-INDEPENDENCE). `proven` - только на проверяемой сборке с основанием CT-AUTHORITY, независимым прогоном на действующие критерии и измеренным контрольным отказом. Уровни и закрытие - у таскборда; покрытие - из кейса, не запроса; закрытие передаёт ссылки на прогоны, пакет - его прогоны; предпроверка читает ту же пару «задача -> её прогоны»; чужой прогон не подтверждает; доказательство хранится без файла вывода. Вердикт требования - `tester` (`case_verify`, запись наблюдения); `verdict.role` проверяется на обоих путях до согласия/возражения: чужое - `verdict_role_required`, `tester` - `verdict_objection`. Вердикт плана - архитектор (`architect_verdict_role_required` под `completion_blocked`); роль из сессии харнесса, не патча, чужая сессия - тот же отказ. Приёмка продукта - только владелец: `productAcceptances[]` в записи анализа - отдельная неизменяемая запись с `version`, `buildHash`, объёмом требований с версиями, `runs`, `verdict`, `limitations` и `returnTo`; прогон и вердикт архитектора её не создают, агент и автор её не пишут (`owner_only_field`), другая сборка или объём - новая приёмка, старая остаётся (`product_acceptance_immutable`). Приёмка называет `scope[].version`: версия требования сверяется с текущей (`acceptance_scope_version_mismatch`); хеши решений - `decisionVersions` (`acceptance_decision_version_mismatch`), ревизии пунктов - `planRevisions` (`acceptance_plan_revision_mismatch`); расхождение - отказ без записи.

Связь решения с требованием (CT-DECISION). Решение в `decisions[]` может назвать `requirementIds` той же записи; отдельного хранилища связи нет, id вне записи отклоняются (`invalid_record`), матрица показывает решение в строке требования, удаление требования его не удаляет. Выбор архитектуры - отдельное решение владельца в `approvals[]`; до выбора предложение остаётся `proposed`, зависимая работа не начата, согласованное предложение не выдаётся за реализованное и не заменяет действующее описание до реализации. `decisionVersions` - снимок `{decisionId, hash}` решений записи; приёмка называет тот же хеш. Допуск зависимой работы: у каждого решения, названного её требованиями, нужны `decisionVersions` и `approvals[]` с `kind: 'architecture'`, `decision: 'approved'`, `by: 'owner'`, тем же `decisionId` и совпадающим хешем действующего решения, иначе `delegate_task` отказывает `analysis_decision_required`. `productAcceptances` здесь не проверяются; задачи и исследование без связанного решения не блокируются, а старое решение без подтверждения останавливает только связанную с ним работу.

Бриф (CT-BRIEF): владелец данных, точка вызова и пример; сообщение между агентами доставляется целиком или отказ: поле, фактический размер, лимит; таскборд не обрезает constraints/scope/results/acceptance/criteria/notes/history; бриф (`maxBriefChars` по умолчанию 20000) отклоняется до создания задачи; все причины отказа - одним ответом; архитектурное изменение - `ARCH-` со ссылкой на требование делегирования, пакетное ревью - diff в области; бюджет области (ARCH-SCOPE-1): архитектор до старта задаёт `expectedFiles`/`expectedNetLines`, бриф печатает бюджет, закрытие - `scopeUsage` без блокировки (diff от `baseCommit`); превышение - `delegate_review economy:true`, закрытая задача - только при `scopeUsage.excess`; `proofRuns` пишет оркестратор (`analysis_intake` `prove`/`resultRuns`), архитектор - решения и вердикт плана; владельцы - `budget.mjs`, `orch-scope-budget.mjs`. Для вопроса архитектору бриф состоит из десяти полей; неполный не отправляется (`architect_brief_incomplete`).

Расхождение (CT-DRIFT). `scripts/dsh-wrapper.sh` измеряет профиль и версии плагинов до `exec`; при расхождении со свободным портом сначала идёт сходимость. `in-sync` - только когда обе стороны измерены и изменений нет, иначе `behind` (изменения есть) или `unknown` (`count: null`); событие старта не означает `live-verified`; проекция и проверка - `state/views/index.json` и `tests/b2/drift.test.mjs`. Согласие владельца тоже держится за увиденную версию: запись сверяет обязательный `expectedRev`, объём с версиями требований, хеши решений и ревизии пунктов; `buildHash` - только sha256 канонического JSON `{profileHash, plugins}` из `drift.running` с устойчивой сортировкой. Без измерения или `drift` приёмка отказывает `build_measurement_unknown`; `behind` или `unknown` - `build_not_in_sync`, другое значение - `build_hash_mismatch`; принимается только `in-sync`. Хеш покрывает профиль и плагины, но не `node_modules`, pnpm и git HEAD; расширение измерения - к финальной приёмке H10. `runFingerprint` описывает тест и поверхность кейса, а не окружение, и `buildHash` его не заменяет. Уже записанные приёмки не пересверяются после роста версии требования, решения или ревизии пункта; новую приёмку сверяют с текущими. Устаревший просмотр (`stale`, `stale_consent`), другая сборка или объём (`product_acceptance_immutable`) - отказ без записи, прежняя запись остаётся. Сбой посередине не оставляет частичного согласия; повтор с тем же `operationId` возвращает сохранённое без записи, тот же id с другим содержимым - `operation_id_conflict`.

Матрица покрытия. Ядро собирает `state/views/coverage.json` из записей анализа, зеркал REQ и библиотеки кейсов: у каждого требования строка, покрытие критериев - из `coveredCriterionIds` кейса и принятого доказательства пары; общий `AC-n` связью не служит; прогонами и отпечатком владеет библиотека кейсов (проверка - `plugins/project-state/test/coverage.test.mjs`).

Поверхность (CT-SURFACE, решение ARCH-SURFACE-1). `surfaceFiles` называет публичную поверхность - компонент §2 (каталог = весь компонент), инструмент профиля, команду [GUIDE](GUIDE.md) или файл вне компонента; файл реализации отклоняется при записи (`surface_internal`); старые имена в кейсах не переписываются; правило - `resolveSurface` в `plugins/test-cases/lib/surface.mjs`, проверка - `tests/w3/surface.test.mjs` и `scripts/lint-case-surfaces.mjs`.

Приём: черновик - признак `draft`, а не статус: в план и долг не входит; подтверждение по CT-AUTHORITY обновляет зеркало, автоархив отмечает `planned` старше 30 дней, не меняя статус; ясность пишет только `state/clarity.ndjson` (`tests/b13/intake.test.mjs`, `tests/b16/clarity.test.mjs`).

Корень проекта. Ядро берёт `DSH_PROJECT_ROOT`, ближайшего предка с `state/` и `profile/` или `projectRoot` установщика; при неверном пути журнал недоступен и в каталог запуска не пишет.

План (CT-PLAN). Ядро состояния хранит пункты плана с условиями исполнения и связями; у пункта необязательные `section` и `dependsOn` (id пунктов). Раздел плана - производное объединение пунктов инициативы по `section`, без отдельной записи, статуса и истории; `order` задаёт порядок отдельно от зависимостей; проекция показывает `sections`, `cycles` и `unresolvedDependencies`, пустой план остаётся `items: []` и не подменяется инициативой. Архитектор предлагает, владелец подтверждает ревизией; приём передаёт пункты, требования и кейсы службам, повтор без изменений ничего не пишет, возврат восстанавливает прежние файлы; пропущенный пункт не удаляется, пропущенное поле не очищает сохранённое, пункт без поля `status` не одобряется, отклонённый не оживает; история - в журнале, задачи - в таскборде, прогноз вычисляется; id записи анализа внутренний. Приёмка владельца относится к названной версии и объёму и не делает пункт выполненным, а требование `proven`; согласование пункта ревизией и итог владельца различны. Приёмка называет `planRevisions` [{planId, revision}]; при наличии `state/plan` сверяются все живые пункты: пропущенный пункт или изменённая ревизия - `acceptance_plan_revision_mismatch`, ошибка чтения - `acceptance_plan_revision_unknown`; снимок не заменяет живой план при ошибке и используется только когда `state/plan` нет. История требований и плана - из `state/events.jsonl` с причиной и прежним содержанием, проецируется в `state/views/history.json`; `eid` - постоянный идентификатор события, удаление связано `operationId`, `seq` не постоянный.

Диалог (CT-SESSION; ARCH-H-8, ARCH-H-10). В заголовке чата две переключаемые панели - «Оркестратор» и «Архитектор»; они открывают родные ленты сессий, своих данных и управления исполнением не дают, в журнал родителя не пишут. Вопрос и ответ идут через `ask`/`reply` дословным текстом; переписку хранит таскборд в строке чата. У чата один постоянный архитектор - `qwen-plus/qwen4-max` на `high` (ARCH-H-22). При недоступности Qwen он переходит на Astra `openai-codex/gpt-6.3-astra` на `xhigh`, при недоступности Astra - обратно на `qwen-plus/qwen4-max` на `high`; сессия остаётся той же, меняются главный архитектор и главный чат сессии, владелец видит модель и причину смены. Выбор маршрута и смену модели ведут оркестратор и `role-model`. Оркестратор и архитектор равны как собеседники; архитектор - дочерняя сессия без управления исполнением. Один открытый вопрос на чат; `waitUntil` - отметка просрочки, вопрос не закрывает. Ответ сверяется со снимком вопроса (`questionRev`, `briefHash`, `initiative`, `analysisRev`, `planRevisions`, `workHash`, `taskId`, `baseCommit`, `scopeHash`, `diffHash`); изменение работы - `architect_answer_stale`. Измерение изменённых файлов (`changed`, `measured`) делает таскборд, не отвечающий: `ask` называет `taskId`, `reply` возвращает `reviewed` и `remarks`. Запись `review` идёт через `recordReview` в общий журнал `state/events.jsonl`, проекции `index.review` и `state/views/reviews.json` ведёт ядро состояния; доля просмотра = R/D: R - уникальные просмотренные файлы текущей версии, D - уникальные изменённые файлы; версии SHA-256, повторы и устаревшие версии не считаются, удалённые файлы (`deleted`) идут отдельно. H12 (корневой архитектор и дочерний оркестратор) не включён: новый режим требует согласования R-H26 AC1, H04 rev 6, ARCH-H-8 и ARCH-H-10; R-H41–R-H47 остаются предложением и не добавляют поля CT-BRIEF/CT-PLAN; до согласования действует эта схема, старые чаты и откат сохраняют её.

Надёжность исполнения (CT-RELIABILITY, H13/R-H52–R-H55; согласованный целевой контракт). Сверка доски (`reconcile`) идёт по триггеру, а не только при загрузке; доказанно исчезнувший исполнитель получает `blocked` с причиной и идентификатором сессии и не остаётся `active` без объяснения. Результат ребёнка сохраняется до завершения, прерванный `task_wait` возвращает последнее сохранённое состояние или результат, потеря wait не удаляет полученный результат. Явно заданный маршрут не подменяется молча; таймаут проверки отличается от отказа авторизации, владелец видит результат и причину. Механическая правка только scope сохраняет существующий human-слой или отказ называет идентификатор и способ исправления. Пакеты не пересобраны и не установлены, независимых кейсов нет; статус H13 - в анализе и `state/views/plan.md`.

Документы (ARCH-H-21). Служба `/docs` принадлежит ядру состояния (`docs-handoff.mjs`): операции `clipboard` и `overview` только читают; пути проверяются с `realpath`, секреты скрываются, `Overview` открывается в sandbox iframe без скриптов, сети, хранилища и команд; старые карты дизайна не удаляются.

Подготовка и повтор проверок (ARCH-H-9, ARCH-H-11, R-H27). Подготовку и повтор ведёт библиотека кейсов (`plugins/test-cases/lib/runner.mjs`): `preparationId` выводится из `groupKey` и `attemptNo`, совместимые кейсы делят одну подготовку, но не результаты, запись подготовки неизменяема. `causeId` появляется только когда упали и подготовка, и `probe`; без обоих причина не подтверждена. Неудачная общая подготовка пишет `affected[]` с `caseId`, `caseVersion`, `checkId` и `runId: null`; строка открыта, пока нет более позднего успешного прогона того же `causeId`, кейса, версии и `checkId`. Повтор по `causeId` снова выполняет подготовку и измеряет только открытые строки; изменившаяся версия кейса идёт полным набором, старые строки остаются с `runId: null`, успех снимает только измеренные `checkId`. Одно расследование на `causeId` ведёт таскборд - задача доски, в том числе закрытая. Сценарный кейс (`kind: 'scenario'`) требует промежуточные `steps` и `checks`; без них отказ (`SCENARIO_INTERMEDIATE_REQUIRED`, `SCENARIO_CHECKS_REQUIRED`); неверное промежуточное состояние не проходит при верном конечном результате. Целевой контракт H05: идемпотентность повтора и подготовка ещё исправляются.

CT-INLINE (Y-C1). Один модульный блок `PURPOSE`/`INPUTS`/`OUTPUTS`/`KEYWORDS` над точкой входа модуля и однострочные why-комментарии внутри; владельцы - `plugins/outline/outline.mjs` (`PURPOSE_SECTIONS`) и `scripts/check-inline-docs.mjs`; блок над каждым символом снят.

## 3. Шов харнесса

`ctx.subagents.startActivation(spec)` - единственный вызов, зависящий от версии харнесса. Форму задаёт `harness-seam.mjs` (`activationSpec`, `ACTIVATION_FORMS`), запуск - `orch-delegate-phase-c.mjs:145`; вложенная (`parent`, `maxDepth`, `outputSchema`) и плоская (`parent`, `prompt`, `agentPreset`, `cwd`), обе по умолчанию; новая версия - правка `harness-seam.mjs`.

Остальные вызовы - в `plugins/orchestrator/lib/`: `getProvider`, `sendMessage`, `interrupt`, `ctx.on('agent/created')`, `session/event`, `ctx.get(...)` - проверяются тестами делегирования, `test/board-limit.test.mjs` и `scripts/taskboard-close-stop-proof.mjs`; новый вызов - сюда же.

## 4. Инварианты и их проверка

| Инвариант | Чем проверяется |
|---|---|
| Запуск субагента - одна форма в одном месте; неизвестная - отказ | `plugins/orchestrator/test/harness-seam.test.mjs`, `scripts/dsh-migration-proof.mjs` |
| Кейс говорит о поведении через публичную поверхность; файл реализации отклоняется при записи | `tests/w3/surface.test.mjs`; `node scripts/lint-case-surfaces.mjs`; `make cases` |
| Исполнитель приёмки не прогоняет кейс; совпадение автора с исполнителем допустимо только у задачи-автора кейса (вся её область под `docs/cases/`, `caseAuthorOnly`), исполнитель прогона - нет | `case_gate`, `plugins/taskboard/test/case-gate-preset.test.mjs` |
| Класс задачи сверяется с измеренным при закрытии (`class_mismatch`) | `tests/w2/class-close.test.mjs` |
| `human` проверяется при записи по словарю; в плане идёт перед идентификатором | `tests/b14/human.test.mjs`, `node scripts/check-glossary.mjs` |
| Текст результата - не доказательство (`INV-4`): закрытие передаёт ссылки на прогоны | `tests/b1/ac1-evidence-on-close.test.mjs`, `tests/b1/ac2-inadmissible-runs.test.mjs`, `tests/b1/ac4-deferral-and-criterion-link.test.mjs`, `make test` |
| Ложная запись проверки снимается владельцем области с причиной | `plugins/taskboard/test/verification-contract.test.mjs` |
| Запись доски атомарна: строка и сведения проверки вместе | `plugins/taskboard/test/journal.test.mjs`, `plugins/taskboard/test/board-lock.test.mjs` |
| Проекции `state/views/` собираются из исходных записей и руками не правятся | `plugins/project-state/test/views.test.mjs` |
| Матрица показывает последний измеренный прогон, покрытие по явным ids и решения; доказательство не проверяет, требование без кейса не скрывает, общий `AC-n` связью не служит | `plugins/project-state/test/coverage.test.mjs` |
| Документ не повторяет состояние: версию, номер задачи, счётчик | `node scripts/check-documentation.mjs` |
| В журнал не попадают тела запросов, ключи, заголовки | `make test` |
| Замер запроса - после сериализации, с одним изменённым фактором | проверки нет: запись `analysis/request-cache.json` удалена |
| Рисунок карты - не состояние проекта | проверки нет: запись `analysis/designmap-pages.json` удалена |
| Пресет знает приёмку заранее | персоны, `CHILD_POLICY` |
| Восстановление добавляет только отсутствующую строку открытого TASK | проверки нет: запись `analysis/taskboard-restore-from-ledger.json` удалена, теста нет |
| Удаление строки - событие журнала: TASK закрывается первым | проверки нет: тот же удалённый кейс |
| Долг считает только запись анализа; оркестратор, лента, панель читают число | `tests/b1/ac3-debt-statuses.test.mjs`, `plugins/analysis/test/debt.test.mjs`, `make test` |
| Проекция долга не хранит возраст | `plugins/project-state/test/views.test.mjs` |
| Событие старта не утверждает непроверенного состава (`plugins` - измеренный список или `null`; `in-sync` только при обеих сторонах) | `tests/b2/drift.test.mjs`, `make test` |
| Новое требование и правка текста требуют `capability`, добавление к непустой записи - `newRequirementWhy`; черновик исключён | `plugins/analysis/test/capability.test.mjs` |
| Принятие черновика сохраняет цитату; автоархив оставляет требование в истории; замечание о ясности не меняет запись | `tests/b13/intake.test.mjs`, `tests/b16/clarity.test.mjs` |
| Владелец одобряет конкретный текст и критерии; старое неизвестное авторство остаётся неизвестным (`INV-AUTH-1`) | `node --test tests/b13/intake.test.mjs` |
| Подтверждение не зависит от уровня задачи и не меняет прежнюю историю (`INV-EVID-1`) | `node --test tests/b1/ac1-evidence-on-close.test.mjs plugins/analysis/test/evidence-gate.test.mjs` |
| Бриф не теряет действующий путь при сокращении; консультация выводится из области: флаг, архитектура/контракты/данные - да, локальная правка - нет (G1, `INV-BRIEF-1`) | `node --test plugins/orchestrator/test/{contract-brief,batch-review-brief,architect-consult-gate}.test.mjs` |
| План: пункты и связи | `plugins/project-state/test/plan-entity.test.mjs` |
| Сверка доски по триггеру; исчезнувший исполнитель - `blocked` с причиной и сессией (H13, R-H52; целевой контракт) | `plugins/taskboard/test/child-end-rule.test.mjs`, `dead-child-close.test.mjs`; независимых кейсов H13 нет |
| Результат ребёнка сохраняется до завершения, прерванный `task_wait` возвращает последнее сохранённое (H13, R-H53; целевой контракт) | `plugins/orchestrator/test/child-wait.test.mjs`; независимых кейсов H13 нет |
| Явный маршрут не подменяется молча; таймаут проверки отделён от отказа авторизации (H13, R-H54; целевой контракт) | `plugins/orchestrator/test/delegation-route.test.mjs`; независимых кейсов H13 нет |
| Механическая правка scope сохраняет human-слой или называет исправление (H13, R-H55; целевой контракт) | `plugins/taskboard/test/human-mechanical-update.test.mjs`; независимых кейсов H13 нет |
| Старая запись читается без ревизии: отсутствие возможности - предупреждение | `plugins/analysis/test/*` (`capability_missing`) |

## 5. Путь запроса

1. Входящие сообщения, инструменты шага и разделы промпта (персона, инструкции, правила роли).
2. `agent/pre-step`: маршрут и контекст шага; выбранные инструменты задним числом не меняются.
3. Видимые разделы и история; запрос собирает адаптер, измерение - после сериализации, не в плагине.
4. Ответ модели, следующий шаг; после компакции состояние берётся из записи анализа и доски.

Порог компакции контекста для `qwen4-max`, `qwen3.8-max` и `qwen3.8-flash` задан в профиле `0.5` (на окне 1M около 500 тыс. токенов) - R-H51, предложено; пакеты не установлены, порог не проверен.

## 6. Изменение и инвалидация

Решение - архитектора, исполнение - оркестратора. Новый компонент - строка §2 (`node scripts/check-boundaries.mjs --list`); смена контракта - его строка и инвариант; владелец данных - одна запись §2 (`I-ONE-WRITER`); внешняя зависимость - §2/§3, выход за шов - только исключение в `scripts/check-boundaries.mjs`; невписывающееся требование - решение архитектора или отказ.

Реестр документов. Срок и зависимости документа - в его строке [реестра](INDEX.md); устаревание считает ядро (`state/views/docs.json`) и `node scripts/check-documentation.mjs`, который также находит битые ссылки и незарегистрированные документы. Упоминание файла зависимости не создаёт, проекции источником не считаются.

## 7. Правила реализации

§7 - один носитель правил реализации: у каждого правила один владелец; строки называют его, вызывающих и проверку.

| № | Правило | Владелец | Вызывающие | Проверка |
|---|---|---|---|---|
| S-1 | Разрешение места - одна реализация | `plugins/host-kit/index.mjs` (`presetOf`) | role-model, rtk, proof-guard, outline, godot-mcp, delegation-brief, test-cases, orchestrator | `variants` |
| S-2 | Гейт инструментов по пресету - одна реализация | `plugins/host-kit/index.mjs` (`installPresetGate`) | papers, codex-signin | `variants` |
| S-3 | Рабочий каталог - одна реализация | `plugins/host-kit/index.mjs` (`workingDir`) | presentation, outline, delegation-brief, test-cases, orchestrator | `variants` |
| S-4 | Допуск поверхности - одна реализация | `plugins/host-kit/index.mjs` (`surfaceAllows`) | rtk, outline, godot-mcp, delegation-brief, test-cases | `variants` |
| S-5 | У отказа одна формулировка - у библиотеки кейсов | `plugins/test-cases/lib/acceptance.mjs` (`REASONS`) | таскборд, `case_gate`, CLI | `tests/w2/refusal-prose.mjs` |
| S-6 | Маска записи агента - у записи анализа | `plugins/analysis/lib/analysis-mask.mjs` (`PATCHABLE`, `SEMANTIC_FIELDS`, `AGENT_REQUIREMENT_KEYS`, `AGENT_PROPOSAL_KEYS`) | `analysis.mjs` строит схему | `plugins/analysis/test/patch-merge.test.mjs` |
| S-7 | Правило поставки - одно | `scripts/lib/shipping-rule.mjs` (`SHIPPING_RULE`, `shippingProblems`) | `scripts/check-portability.mjs` | `node scripts/check-portability.mjs` |
| S-8 | Маршрут ребёнка - у оркестратора | `plugins/orchestrator/orchestrator.mjs` (`childRouteFor`) | харнесс, `delegate_task` | `plugins/orchestrator/test/delegation-route.test.mjs`, `scripts/role-route-proof.mjs` |
| S-9 | Поля пункта плана правит только ядро состояния (`HUMAN_EDITABLE.plan`, `planApplyUpdate`): `order`, `verification`, `completionCondition`, `stopReasons`, `batchId`, `section`, `dependsOn`; у записи анализа плана нет | `plugins/project-state/lib/plan-fields.mjs`, `plugins/project-state/lib/state-base.mjs` | `state-service-edit.mjs`, `scripts/lib/plan/intake-plan.mjs` | `plugins/project-state/test/plan-entity.test.mjs`, `docs/cases/h02-model/compat.mjs`, `docs/cases/h02-model/model.mjs`, `docs/cases/h02-model/transition.mjs` |
| S-10 | Сверка доски по триггеру и конечное состояние исчезнувшего исполнителя | `plugins/taskboard/lib/maintenance.mjs` (`reconcileTasks`) | `plugins/taskboard/lib/service-restore.mjs`, `plugins/taskboard/lib/service-lifecycle.mjs`, `plugins/taskboard/taskboard.mjs` | `plugins/taskboard/test/child-end-rule.test.mjs`, `plugins/taskboard/test/dead-child-close.test.mjs`; независимых кейсов H13 нет |
| S-11 | Результат ребёнка сохраняется до завершения; прерванный wait возвращает последнее сохранённое | `plugins/orchestrator/lib/child-wait.mjs` (`waitForTask`, `waitValue`, `deliverWaitMessage`) | `plugins/orchestrator/lib/orch-apply-handlers.mjs` (`task_wait`) | `plugins/orchestrator/test/child-wait.test.mjs`; независимых кейсов H13 нет |
| S-12 | Явный маршрут не подменяется молча; таймаут проверки отделён от отказа авторизации | `plugins/orchestrator/lib/orch-route.mjs` (`probeModelRoute`, `withProbe`) | `plugins/orchestrator/orchestrator.mjs` | `plugins/orchestrator/test/delegation-route.test.mjs`; независимых кейсов H13 нет |
| S-13 | Механическая правка scope сохраняет human-слой или называет исправление | `plugins/taskboard/lib/apply-tools.mjs` (`task_update`) | `plugins/taskboard/lib/model.mjs` (`humanFieldProblem`) | `plugins/taskboard/test/human-mechanical-update.test.mjs`; независимых кейсов H13 нет |

