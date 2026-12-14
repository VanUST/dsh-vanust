# Архитектура DSH kit

Дата проверки: 2026-12-11

Границы, компоненты, контракты, инварианты с проверкой, путь запроса, правила реализации. Процедуры — [DEPLOYMENT](../rules/DEPLOYMENT.md), команды — [GUIDE](GUIDE.md), слова — [TERMINOLOGY](TERMINOLOGY.md).

## 1. Границы подсистем

| Подсистема | Владеет | Не владеет |
|---|---|---|
| Харнесс | сессиями, шагом модели, инструментами, субагентами | требованиями, критериями, статусом задач |
| Профиль, пресеты, установщик | ролями, подключением плагинов, закреплённой версией и переходом | правилами задач, реализацией шага модели |
| Плагины кита | записью анализа, таскбордом, кейсами, журналом; каждый — только своё состояние | форматом запроса провайдера; приёмкой |
| Оркестратор | приоритетом, объёмом, порядком задач, ролями, приёмкой | записью результата вместо исполнителя |
| Провайдер модели | сериализацией у себя, префиксом, счётчиками токенов | правилами кита о составе запроса |

Правила и проверки плагинов принимают данные кита и не импортируют модули харнесса; `ctx`, события и вызовы сессий — на входе плагина.

## 2. Компоненты, владельцы, контракты

| Компонент и путь | Что держит → кому отдаёт |
|---|---|
| Шов харнесса `plugins/orchestrator/harness-seam.mjs` | формы запуска → оркестратор |
| Оркестратор `plugins/orchestrator/` | делегирование, приёмка, персоны → субагенты |
| Ядро состояния `plugins/project-state/` | журнал, записи, `state/views/` → таскборд, анализ |
| Панель состояния `plugins/project-state-panel/` | экран и его состояние; читает проекции `state/views/` и записи для карточек → показывает владельцу, своих данных не отдаёт; изменения передаёт службам `/analysis`, `/taskboard`, `/state` |
| Таскборд `plugins/taskboard/` | строки задач, закрытие → журнал, приёмка |
| Запись анализа `plugins/analysis/` | запись анализа, трассировка с доказательством, долг → оркестратор, таскборд, лента, панель |
| Кейсы `plugins/test-cases/`, `docs/cases/` | запись, прогон, проверка расхождения → таскборд, тестировщик |
| Выдача состояния `plugins/state-feed/` | изменение состояния сообщением → сессии корня |
| Карта дизайна `plugins/designmap/` | страницы-рисунки → панель |
| Презентации `plugins/presentation/` | колода и дашборд → панель |
| Профиль `profile/cordis.patch.yml`, `install.sh`, `install.ps1` | роли, инструменты, маршруты, версия → харнесс |
| Инструменты кита `scripts/` — владелец кит | проверки, генераторы, прогоны, упаковка → `make`, роли |
| Развёртывание `profile/` — владелец установщик | состав профиля и патчи харнесса → харнесс при запуске; адрес машины для `trustedHosts` — из локального Tailscale (целевой контракт CT-PHONE) |

**Контракт восстановления (CT-RESTORE).** Загрузка добавляет только отсутствующий TASK в открытом статусе (`open`, `active`, `review`, `blocked`, `needs-rebrief`), не воскрешает закрытый и TASK без `boardId`, существующую строку не перезаписывает и в журнал не пишет; удаление строки сначала закрывает её TASK.

**Контракт долга доказательств (CT-DEBT).** Долг — число требований в `unverified`, прежнем `planned`, `violated` и `deferred` с наступившим или неизвестным `expiresAt`, кроме `tier: backlog` и черновика (`draft`; автоархив статус не меняет и потому считается); считает только запись анализа, новая задача L1/L2 получает `debt_limit`, пока долг выше `DEBT_THRESHOLD = 10` и последнее закрытие не подтвердило требование, а отсрочку и замену делает владелец, `must` откладывает только он.

**Контракт требования и задачи (CT-REQUIREMENT).** Требование — возможность, а не файл, команда или инструмент: запись нового требования или правка текста требует `capability`, добавление к непустой записи — `newRequirementWhy`, для задачи выбирают новое требование, связь с существующим или побочную работу (`req_required`), старую запись без возможности читают с предупреждением (`capability_missing`), ручную правку ловит `fingerprint_mismatch`; кто что пишет — в §7.

**Контракт основания требования (CT-AUTHORITY, ARCH-HARNESS-1).** Запись анализа хранит основание в `requirements[].source`: основной вид `owner` — дословная цитата владельца, sha256 по её байтам и момент записи, хеш пересчитывается при чтении, поэтому изменённая цитата читается как `authority_quote_changed`; основание выдаётся только правке с происхождением владельца (`by: 'human'`), посылка агента сохраняется как `proposal` плюс `draft`, ссылки `document`, `message` и `approval` внутри `owner` отказаны (`authority_source_foreign`), без проверяемого основания `confirm` отказывает (`authority_required`), а виды `message`, `document` и `proposal` читаются по-старому; подробности — в [записи анализа](../plugins/analysis/store.mjs#L654-L709).

**Контракт подтверждения требования (CT-INDEPENDENCE, ARCH-HARNESS-1).** Требование становится `proven` только на проверяемой сборке с основанием по CT-AUTHORITY и одним независимым успешным прогоном, покрывающим все действующие критерии, при измеренном контрольном отказе (`acceptanceOf`, `independent_evidence_required`); уровни проверки и условия закрытия — у таскборда, покрытие берётся из кейса, а не из запроса, закрытие передаёт ссылки на прогоны, пакет — прогоны каждой задачи из её записи, и предварительная проверка читает ту же пару «задача → её прогоны», поэтому прогон соседа требование не подтверждает, а принятое доказательство сохраняется и при недоступном файле вывода.

**Связь решения с требованием (CT-DECISION).** Решение в `decisions[]` может назвать `requirementIds` той же записи, отдельного хранилища связи нет, ids вне записи отклоняются (`invalid_record`), а матрица показывает решение в строке требования; удаление требования решение не удаляет.

**Контракт брифа делегирования (CT-BRIEF, ARCH-HARNESS-1).** Бриф передаёт владельца данных, публичную точку вызова и работающий пример во входных материалах, сокращает пояснения с пометкой, но при нехватке места отказывает (`brief_too_long`), не обрезая контракт; изменение архитектуры требует решения `ARCH-` со ссылкой на требование делегирования, а пакетное ревью берёт `baseCommit` из задачи и ограничивает сравнение её областью (проверки — `plugins/orchestrator/test/contract-brief.test.mjs`, `batch-review-brief.test.mjs`, `architect-consult-gate.test.mjs`).

**Контракт расхождения сборки (CT-DRIFT).** Запускающий скрипт (`scripts/dsh-wrapper.sh`) измеряет профиль и версии плагинов до `exec` и при расхождении со свободным портом сначала выполняет сходимость; `in-sync` возможен только когда обе стороны измерены и изменений нет, иначе `behind` (изменения есть) или `unknown` (`count: null`), событие старта не означает `live-verified`, а проекция и проверка — `state/views/index.json` и `tests/b2/drift.test.mjs`.

**Матрица покрытия.** Ядро собирает `state/views/coverage.json` из записей анализа, зеркал REQ и библиотеки кейсов: у каждого требования есть строка, покрытие критериев читается из `coveredCriterionIds` кейса и принятого доказательства пары, общий `AC-n` связью не служит, прогонами и отпечатком владеет библиотека кейсов (проверка — `plugins/project-state/test/coverage.test.mjs`).

**Контракт поверхности кейса (CT-SURFACE, решение ARCH-SURFACE-1).** `surfaceFiles` называет публичную поверхность — компонент §2 (каталог означает весь компонент), инструмент профиля, команду [GUIDE](GUIDE.md) или файл репозитория вне компонента, — а файл реализации отклоняется при записи (`surface_internal`); исторические имена в старых кейсах не переписываются; правило одно — `resolveSurface` в `plugins/test-cases/lib/surface.mjs`, проверка — `tests/w3/surface.test.mjs` и `scripts/lint-case-surfaces.mjs`.

**Приём требования.** Черновик — признак `draft`, а не статус: он не входит в план и долг, подтверждение по CT-AUTHORITY обновляет зеркало, автоархив отмечает прежние `planned` без изменений дольше 30 дней, не меняя статус, а замечание о ясности пишет только `state/clarity.ndjson` (`tests/b13/intake.test.mjs`, `tests/b16/clarity.test.mjs`).

**Корень проекта для журнала.** Ядро выбирает `DSH_PROJECT_ROOT`, ближайшего предка с `state/` и `profile/` или `projectRoot` установщика; при неверном пути журнал недоступен и в каталог запуска не пишет.

## 3. Шов харнесса

`ctx.subagents.startActivation(spec)` — единственный вызов, чья форма зависит от версии харнесса. Владелец формы — `harness-seam.mjs` (`activationSpec`, `ACTIVATION_FORMS`); в `orchestrator.mjs` полей спеки нет. Формы: вложенная (`spec.request.parent`, `maxDepth`, `outputSchema`) и плоская (`spec.parent`, `spec.prompt`, `spec.agentPreset`, `spec.cwd`), по умолчанию обе. Новая версия — правка только `harness-seam.mjs`; проверки — `test/harness-seam.test.mjs`, `scripts/dsh-migration-proof.mjs`.

Остальные вызовы, все из `orchestrator.mjs`: `getProvider`, `sendMessage`, `interrupt`, `ctx.on('agent/created')`, `session/event`, `ctx.get(...)` — проверяются тестами делегирования, `test/board-limit.test.mjs` и `scripts/taskboard-close-stop-proof.mjs`. Новый вызов — сюда же.

## 4. Инварианты и их проверка

| Инвариант | Чем проверяется |
|---|---|
| Запуск субагента — одна форма в одном месте; неизвестная — отказ | `plugins/orchestrator/test/harness-seam.test.mjs`, `scripts/dsh-migration-proof.mjs` |
| Кейс говорит о поведении через публичную поверхность; файл реализации отклоняется при записи | `tests/w3/surface.test.mjs`; `node scripts/lint-case-surfaces.mjs`; `make cases` |
| Исполнитель независимой приёмки не прогоняет и не пишет кейс; совпадение автора допустимо, исполнителя прогона — нет | `case_gate`, `plugins/taskboard/test/case-gate-preset.test.mjs` |
| Класс задачи сверяется с измеренным при закрытии (`class_mismatch`) | `tests/w2/class-close.test.mjs` |
| `human` проверяется при записи по словарю; в плане идёт перед идентификатором | `tests/b14/human.test.mjs`, `node scripts/check-glossary.mjs` |
| Текст результата — не доказательство (`INV-4`): закрытие передаёт ссылки на прогоны | `tests/b1/ac1-evidence-on-close.test.mjs`, `tests/b1/ac2-inadmissible-runs.test.mjs`, `tests/b1/ac4-deferral-and-criterion-link.test.mjs`, `make test` |
| Ложная запись проверки снимается владельцем области с причиной | `plugins/taskboard/test/verification-contract.test.mjs` |
| Запись доски атомарна: строка и сведения проверки вместе | `plugins/taskboard/test/journal.test.mjs`, `plugins/taskboard/test/board-lock.test.mjs` |
| Проекции `state/views/` собираются из исходных записей и руками не правятся | `plugins/project-state/test/views.test.mjs` |
| Матрица показывает последний измеренный прогон, покрытие по явным ids и решения; доказательство не проверяет, требование без кейса не скрывает, общий `AC-n` связью не служит | `plugins/project-state/test/coverage.test.mjs` |
| Документ не повторяет состояние: версию, номер задачи, счётчик | `node scripts/check-documentation.mjs` |
| В журнал не попадают тела запросов, ключи, заголовки | `make test` |
| Замер запроса — после сериализации, с одним изменённым фактором | проверки нет: запись `analysis/request-cache.json` удалена |
| Рисунок карты не является состоянием проекта | проверки нет: запись `analysis/designmap-pages.json` удалена |
| Пресет знает приёмку заранее | персоны, `CHILD_POLICY` |
| Восстановление добавляет только отсутствующую строку открытого TASK | проверки нет: запись `analysis/taskboard-restore-from-ledger.json` удалена, теста нет |
| Удаление строки — событие журнала: TASK закрывается раньше строки | проверки нет: тот же удалённый кейс |
| Долг считает только запись анализа; оркестратор, лента и панель читают число | `tests/b1/ac3-debt-statuses.test.mjs`, `plugins/analysis/test/debt.test.mjs`, `make test` |
| Проекция долга не хранит возраст | `plugins/project-state/test/views.test.mjs` |
| Событие старта не утверждает непроверенного состава (`plugins` — измеренный список или `null`; `in-sync` только при обеих сторонах) | `tests/b2/drift.test.mjs`, `make test` |
| Новое требование и правка текста требуют `capability`, добавление к непустой записи — `newRequirementWhy`; черновик исключён | `plugins/analysis/test/capability.test.mjs` |
| Принятие черновика сохраняет цитату; автоархив оставляет требование в истории; замечание о ясности не меняет запись | `tests/b13/intake.test.mjs`, `tests/b16/clarity.test.mjs` |
| Владелец одобряет конкретный текст и критерии; старое неизвестное авторство остаётся неизвестным (`INV-AUTH-1`) | `node --test tests/b13/intake.test.mjs` |
| Подтверждение не зависит от уровня задачи и не меняет прежнюю историю (`INV-EVID-1`) | `node --test tests/b1/ac1-evidence-on-close.test.mjs plugins/analysis/test/evidence-gate.test.mjs` |
| Бриф не теряет действующий путь при сокращении и не требует консультации для локальной правки (`INV-BRIEF-1`) | `node --test plugins/orchestrator/test/contract-brief.test.mjs plugins/orchestrator/test/batch-review-brief.test.mjs plugins/orchestrator/test/architect-consult-gate.test.mjs` |
| План считает подтверждёнными требования с возможностью и статусом `proven` | `plugins/project-state/test/views.test.mjs` |
| Старая запись читается без ревизии: отсутствие возможности — предупреждение | `plugins/analysis/test/*` (`capability_missing`) |

## 5. Путь запроса

1. Входящие сообщения, инструменты шага и разделы промпта (персона, инструкции, правила роли).
2. `agent/pre-step`: маршрут и контекст шага; выбранные инструменты задним числом не меняются.
3. Видимые разделы и история; запрос собирает адаптер, измерение — **после сериализации**, не в плагине.
4. Ответ модели, следующий шаг; после компакции состояние берётся из записи анализа и доски.

## 6. Изменение и инвалидация

Решение — архитектора, исполнение — оркестратора. Новый компонент — строка в §2 с путём и владельцем (`node scripts/check-boundaries.mjs --list`); смена контракта — его строка и инвариант; смена владельца данных — одна запись в §2 (`I-ONE-WRITER`); внешняя зависимость — §2 или §3, выход за шов — только исключением в `scripts/check-boundaries.mjs`; невписывающееся требование — решение архитектора или отказ.

**Реестр документов.** Срок и зависимости живого документа объявлены в его строке [реестра](INDEX.md); устаревание считает ядро (`state/views/docs.json`), тот же ответ даёт `node scripts/check-documentation.mjs`, который отдельно находит битые ссылки и незарегистрированные документы. Упоминание файла в тексте зависимости не создаёт, проекции источником не считаются.

## 7. Правила реализации

§7 — один носитель правил реализации: у каждого правила один владелец, строки называют владельца, вызывающих и проверку.

| № | Правило | Владелец | Вызывающие | Проверка |
|---|---|---|---|---|
| S-1 | Разрешение места — одна реализация | `plugins/host-kit/index.mjs` (`presetOf`) | role-model, rtk, proof-guard, outline, godot-mcp, delegation-brief, test-cases, orchestrator | `variants` |
| S-2 | Гейт инструментов по пресету — одна реализация | `plugins/host-kit/index.mjs` (`installPresetGate`) | papers, codex-signin | `variants` |
| S-3 | Рабочий каталог — одна реализация | `plugins/host-kit/index.mjs` (`workingDir`) | presentation, outline, diagrams, delegation-brief, test-cases, orchestrator | `variants` |
| S-4 | Допуск поверхности — одна реализация | `plugins/host-kit/index.mjs` (`surfaceAllows`) | rtk, outline, godot-mcp, delegation-brief, test-cases | `variants` |
| S-5 | У отказа одна формулировка — у библиотеки кейсов | `plugins/test-cases/lib/acceptance.mjs` (`REASONS`) | таскборд, `case_gate`, CLI | `tests/w2/refusal-prose.mjs` |
| S-6 | Маска записи агента — у записи анализа | `plugins/analysis/store.mjs` (`PATCHABLE`, `SEMANTIC_FIELDS`, `AGENT_REQUIREMENT_KEYS`) | `analysis.mjs` строит из них схему | `plugins/analysis/test/patch-merge.test.mjs` |
| S-7 | Правило поставки — одно | `scripts/lib/shipping-rule.mjs` (`SHIPPING_RULE`, `shippingProblems`) | `scripts/check-portability.mjs` | `node scripts/check-portability.mjs` |
| S-8 | Маршрут ребёнка — у оркестратора | `plugins/orchestrator/orchestrator.mjs` (`childRouteFor`) | харнесс, `delegate_task` | `plugins/orchestrator/test/delegation-route.test.mjs`, `scripts/role-route-proof.mjs` |

`variants` — счётчик вариантов в гейте; пока его нет, копии `presetOf`, `surfaceAllows` и `workingDir` в `plugins/analysis`, `plugins/taskboard`, `plugins/project-state` и `designmap/dist` — долг, а не разрешение.
