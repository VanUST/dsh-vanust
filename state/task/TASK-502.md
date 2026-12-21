---
id: TASK-502
kind: task
title: "Запись анализа — подтвердить R-H26/R-H27 и внести ARCH-H-8…11 задним числом"
status: done
revision: 7
createdAt: 2026-12-19T08:27:18.757Z
updatedAt: 2026-12-19T09:10:18.277Z
acceptance:
  - text: "R-H26/R-H27 подтверждены (draft:false, source.kind owner с quoteHash/capturedAt, status planned); ARCH-H-8…11 добавлены в decisions[] с rationale, alternatives, requirementIds; rev увеличен, fingerprint пересчитан, analysis_read/meta показывают fingerprintMatches true и check errors 0."
    done: false
boardId: task-mxu5lyik-xouchd
chore: true
choreReason: "Владелец прямым распоряжением велел внести подтверждённые решения и требования задним числом; штатные агентские инструменты отклоняют owner-only поля."
nonScope: ["Не менять требования R-H01–R-H25, код, плагины, state/, docs/cases/; не перезапускать :3080"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["validateStrict(record) → ok true, findings [], exit 0; analysis_read/meta rev 67 fingerprintMatches true", "R-H26/R-H27 draft false, source owner с quoteHash/capturedAt; ARCH-H-8…11 в decisions[]", "Запись анализа docs/analysis/harness-evolution.json"]
resultSummary: "R-H26 и R-H27 подтверждены задним числом, ARCH-H-8…11 внесены в запись анализа; rev 67, fingerprint пересчитан, проверка ok."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

По прямому распоряжению владельца внеси в docs/analysis/harness-evolution.json задним числом: (1) подтверди R-H26 и R-H27 — draft:false, source.kind:'owner', by:'owner', сохрани точные цитаты, посчитай quoteHash=SHA-256 цитаты, capturedAt текущий, status:'planned', updatedAt новый; (2) добавь в decisions[] четыре решения: ARCH-H-8 (постоянный архитектор на чат, прямой диалог владельца, запрет тихой смены модели и устаревшего ответа, возврат к тому же архитектору; rationale: пересказ через task_wait теряет исходный текст и новый чат теряет контекст, одна ревизия записи не обнаруживает изменение работы; alternatives: пересказ через wait — теряет дословность; ответ только в общей ленте — требует API DSH; автоматический fallback — тихая подмена модели; requirementIds R-H26,R-H08,R-H09,R-H10,R-H11), ARCH-H-9 (подготовка кейсов по preparationId, causeId для подтверждённого сбоя среды, needsReverification с версией и прогоном, повтор только affected[], одно расследование на causeId; rationale: общий успех скрывает дефект, одинаковый текст ошибки не доказывает причину; alternatives: объединение по отпечатку прогона — не описывает окружение; любой сбой подготовки — без probe; снятие всех отметок одним успехом — скрывает незавершённое; requirementIds R-H12,R-H13,R-H14,R-H27), ARCH-H-10 (две переключаемые панели в заголовке чата оркестратор/архитектор, родные ленты, вопрос прямо участнику, явный ответ архитектора reply с автором/версией/маршрутом, снимок вопроса и architect_answer_stale, waitUntil — отметка, оркестратор и архитектор равны как собеседники, архитектор дочерняя сессия без управления исполнением, тихая подмена модели запрещена; rationale: публичного чтения ответа дочерней сессии нет, явный ответ даёт дословный текст без обхода DSH, переключение использует существующий uiWorkspace.openSession; alternatives: запись ответа в журнал родителя — обход DSH; пересказ оркестратором — теряет дословность; автоматический fallback — подмена модели; два равноправных корневых участника — требует изменения DSH; requirementIds R-H26,R-H03,R-H08,R-H09,R-H10,R-H11), ARCH-H-11 (измеренная версия сборки buildHash = sha256 канонического JSON {profileHash,plugins} из drift.running при in-sync, для локального дерева отдельный вид tree и SHA-256 файлов продукта; preparationId из groupKey и attemptNo; affected[] с caseId/caseVersion/checkId/runId:null для пропуска; case_retry/case-retry по causeId; причина только при подтверждённой probe; неизменяемая запись подготовки по preparationId; rationale: один buildHash не гарантирует одинаковых условий подготовки, run-fingerprint описывает только тест и поверхность, версия определения проверки отделена от ревизии; alternatives: общий commit/имя окружения — недостаточно; хеш прогона вместо подготовки — не различает окружение; имя проверки без кейса — неоднозначно; причина по любому сбою подготовки — без проверки доступности; requirementIds R-H12,R-H13,R-H14,R-H27); (3) увеличь rev на 1, обнови updatedAt/updatedBy, добавь запись истории (revision, at, editedBy:'human', action:'owner-retroactive', status, summary) и пересчитай fingerprint штатной функцией fingerprintOf из plugins/analysis/store.mjs; проверь analysis_read/meta — fingerprintMatches true, check errors 0. Не меняй другие требования, плагины, state/; :3080 не перезапускай. Верни команды/вывод/коды возврата и что не проверено.
