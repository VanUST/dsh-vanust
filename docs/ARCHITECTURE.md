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
| Оркестратор `plugins/orchestrator/` | делегирование, приёмка, персоны -> субагенты |
| Ядро состояния `plugins/project-state/` | журнал, записи, `state/views/` -> таскборд, анализ |
| Панель состояния `plugins/project-state-panel/` | экран и его состояние; читает проекции `state/views/` и записи для карточек -> показывает владельцу, своих данных не отдаёт; изменения передаёт службам `/analysis`, `/taskboard`, `/state` |
| Таскборд `plugins/taskboard/` | строки задач, закрытие -> журнал, приёмка |
| Запись анализа `plugins/analysis/` | запись анализа, трассировка с доказательством, долг -> оркестратор, таскборд, лента, панель |
| Кейсы `plugins/test-cases/`, `docs/cases/` | запись, прогон, проверка расхождения -> таскборд, тестировщик |
| Выдача состояния `plugins/state-feed/` | изменение состояния сообщением -> сессии корня |
| Карта дизайна `plugins/designmap/` | страницы-рисунки -> панель; рисует только владелец в Excalidraw, у агента нет инструмента рисования или правки |
| Презентации `plugins/presentation/` | колода и дашборд -> панель |
| Профиль `profile/cordis.patch.yml`, `install.sh`, `install.ps1` | роли, инструменты, маршруты, версия -> харнесс |
| Инструменты кита `scripts/` - владелец кит | проверки, генераторы, прогоны, упаковка -> `make`, роли |
| Развёртывание `profile/` - владелец установщик | состав профиля и патчи харнесса -> харнесс при запуске; адрес машины для `trustedHosts` - из локального Tailscale (целевой контракт CT-PHONE) |

`proof-guard` намеренно убрал `DOCS_SURFACE`/`DOCS_DATA_ROOTS`: допуск `docs` preset - из реестра (`registeredDocuments` по `docs/INDEX.md`), документ пишет только его пресет-владелец; жёсткий список врал.

Восстановление (CT-RESTORE). Загрузка добавляет только отсутствующий TASK в открытом статусе (`open`, `active`, `review`, `blocked`, `needs-rebrief`), не воскрешает закрытый и TASK без `boardId`, существующую строку не перезаписывает и в журнал не пишет; удаление строки сначала закрывает её TASK.

Долг (CT-DEBT). Долг - число требований в `unverified`, `planned`, `violated`, `deferred` с наступившим или неизвестным `expiresAt`, без `tier: backlog` и `draft` (автоархив статус не меняет - считается). Считает только запись анализа; новая задача L1/L2 получает `debt_limit`, пока долг выше `DEBT_THRESHOLD = 10` и последнее закрытие не подтвердило требование. Отсрочку и замену делает владелец, `must` откладывает он.

Требование (CT-REQUIREMENT). Требование - возможность, а не файл, команда или инструмент: новое требование или правка текста требуют `capability`, добавление к непустой записи - `newRequirementWhy`. Для задачи выбирают новое требование, связь с существующим или побочную работу (`req_required`); запись без возможности читается с предупреждением (`capability_missing`), ручную правку ловит `fingerprint_mismatch`; кто что пишет - в §7.

Основание (CT-AUTHORITY). Основание - в `requirements[].source`: `owner` - дословная цитата владельца, sha256 её байтов и момент записи; хеш пересчитывается при чтении, изменённая цитата - `authority_quote_changed`. Пишет только владелец (`by: 'human'`), посылка агента - `proposal` с `draft`; ссылки `document`, `message` и `approval` внутри `owner` отказаны (`authority_source_foreign`), без основания `confirm` отказывает (`authority_required`), виды `message`, `document` и `proposal` читаются по-старому; подробности - [запись анализа](../plugins/analysis/store.mjs#L654-L709).

Подтверждение (CT-INDEPENDENCE). `proven` - только на проверяемой сборке с основанием CT-AUTHORITY, независимым прогоном на действующие критерии и измеренным контрольным отказом. Уровни и закрытие - у таскборда; покрытие - из кейса, не запроса; закрытие передаёт ссылки на прогоны, пакет - его прогоны; предпроверка читает ту же пару «задача -> её прогоны»; чужой прогон не подтверждает; доказательство хранится без файла вывода. Вердикт требования - `tester` (`case_verify`, запись наблюдения); `verdict.role` проверяется на обоих путях до согласия/возражения: чужое - `verdict_role_required`, `tester` - `verdict_objection`. Вердикт плана - архитектор (`architect_verdict_role_required` под `completion_blocked`); роль из сессии харнесса, не патча, чужая сессия - тот же отказ.

Связь решения с требованием (CT-DECISION). Решение в `decisions[]` может назвать `requirementIds` той же записи; отдельного хранилища связи нет, id вне записи отклоняются (`invalid_record`), матрица показывает решение в строке требования, удаление требования его не удаляет.

Бриф (CT-BRIEF): владелец данных, точка вызова и пример; сообщение между агентами доставляется целиком или отказ: поле, фактический размер, лимит; таскборд не обрезает constraints/scope/results/acceptance/criteria/notes/history; бриф (`maxBriefChars` по умолчанию 20000) отклоняется до создания задачи; все причины отказа - одним ответом; архитектурное изменение - `ARCH-` со ссылкой на требование делегирования, пакетное ревью - diff в области; бюджет области (ARCH-SCOPE-1): архитектор до старта задаёт `expectedFiles`/`expectedNetLines`, бриф печатает бюджет, закрытие - `scopeUsage` без блокировки (diff от `baseCommit`); превышение - `delegate_review economy:true`, закрытая задача - только при `scopeUsage.excess`; `proofRuns` пишет оркестратор (`analysis_intake` `prove`/`resultRuns`), архитектор - решения и вердикт плана; владельцы - `budget.mjs`, `orch-scope-budget.mjs`.

Расхождение (CT-DRIFT). `scripts/dsh-wrapper.sh` измеряет профиль и версии плагинов до `exec`; при расхождении со свободным портом сначала идёт сходимость. `in-sync` - только когда обе стороны измерены и изменений нет, иначе `behind` (изменения есть) или `unknown` (`count: null`); событие старта не означает `live-verified`; проекция и проверка - `state/views/index.json` и `tests/b2/drift.test.mjs`.

Матрица покрытия. Ядро собирает `state/views/coverage.json` из записей анализа, зеркал REQ и библиотеки кейсов: у каждого требования строка, покрытие критериев - из `coveredCriterionIds` кейса и принятого доказательства пары; общий `AC-n` связью не служит; прогонами и отпечатком владеет библиотека кейсов (проверка - `plugins/project-state/test/coverage.test.mjs`).

Поверхность (CT-SURFACE, решение ARCH-SURFACE-1). `surfaceFiles` называет публичную поверхность - компонент §2 (каталог = весь компонент), инструмент профиля, команду [GUIDE](GUIDE.md) или файл вне компонента; файл реализации отклоняется при записи (`surface_internal`); старые имена в кейсах не переписываются; правило - `resolveSurface` в `plugins/test-cases/lib/surface.mjs`, проверка - `tests/w3/surface.test.mjs` и `scripts/lint-case-surfaces.mjs`.

Приём: черновик - признак `draft`, а не статус: в план и долг не входит; подтверждение по CT-AUTHORITY обновляет зеркало, автоархив отмечает `planned` старше 30 дней, не меняя статус; ясность пишет только `state/clarity.ndjson` (`tests/b13/intake.test.mjs`, `tests/b16/clarity.test.mjs`).

Корень проекта. Ядро берёт `DSH_PROJECT_ROOT`, ближайшего предка с `state/` и `profile/` или `projectRoot` установщика; при неверном пути журнал недоступен и в каталог запуска не пишет.

План (CT-PLAN). Ядро состояния хранит пункты плана с условиями исполнения и связями; архитектор предлагает, владелец подтверждает ревизией; приём передаёт их, требования и кейсы службам; отсутствие не удаляет; проекция - пункты и связи; id записи анализа внутренний.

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
| Старая запись читается без ревизии: отсутствие возможности - предупреждение | `plugins/analysis/test/*` (`capability_missing`) |

## 5. Путь запроса

1. Входящие сообщения, инструменты шага и разделы промпта (персона, инструкции, правила роли).
2. `agent/pre-step`: маршрут и контекст шага; выбранные инструменты задним числом не меняются.
3. Видимые разделы и история; запрос собирает адаптер, измерение - после сериализации, не в плагине.
4. Ответ модели, следующий шаг; после компакции состояние берётся из записи анализа и доски.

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
| S-9 | Маска условий исполнения - у ядра состояния; у записи анализа плана нет | `plugins/project-state/lib/plan-fields.mjs` | `state-service-edit.mjs` | `plan-entity.test.mjs` |

