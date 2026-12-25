---
id: TASK-549
kind: task
title: "H07 — ревью конкретной версии: журнал, проекции и доля просмотра"
status: done
revision: 10
createdAt: 2026-12-21T10:30:21.788Z
updatedAt: 2026-12-24T10:23:34.036Z
acceptance:
  - text: "После проверки ответа архитектора в журнал пишется одно событие review с basis/requirements/changed/reviewed/remarks/replies; повтор с тем же messageId идемпотентен; версии файлов — SHA-256."
    done: false
  - text: "Проекции reviews.json и index.review показывают ревью, замечания, ответы и долю по уникальным файлам текущей версии; старые версии не подтверждают текущую; формат валидируется; тесты проходят."
    done: false
  - text: "Изменение версии файла вызывает пересчёт даже без нового события; нет измерения/файлов — доля не показывается; :3080 и panel не затронуты; названо что не проверено."
    done: false
boardId: task-mxx4vwi3-a4s7z4
nonScope: ["Не менять plugins/project-state-panel/, plugins/analysis/, profile/, docs/, state/", "Не перезапускать :3080; не вводить новый ARCH и второй журнал; не принимать измерение от отвечающего"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H11, R-H23]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/taskboard/, plugins/project-state/lib/]
---

По ARCH-H-21 и проекту Архитектора Astra реализовать R-H11/R-H23: после успешной проверки ответа назначенного архитектора таскборд вызывает метод ядра recordReview; ядро пишет в общий журнал событие review {op:'review', questionId, messageId, at, basis:{questionRev, briefHash, initiative, analysisRev, planRevisions, workHash}, requirements:[{id,version}], changed:[{path,version}], reviewed:[{path,version}], remarks:[{id,text,path?,version?}], replies:[{remarkId,messageId,authorRole,text,at}], measured, missingReason?}. Версия файла — SHA-256 содержимого; повторный ответ с тем же messageId не создаёт второе ревью; ответ на замечание — отдельное событие со ссылкой; переписку целиком в журнал не переносить. Список изменённых файлов — фактическая разница от baseCommit по области работы существующим механизмом объёма, не expectedFiles. Проекции: index.review {measured,missingReason,reviewVersion,changed,reviewed} и state/views/reviews.json по версиям требований/пунктов плана, замечания, ответы, основания, перечни файлов; при пересчёте проверять актуальность версий файлов, даже если lastSeq журнала не менялся; повторный просмотр не увеличивает числитель; изменённые после ревью файлы показываются отдельно; нет измерения — нет процента, нет изменённых файлов — не показывать 100%. Сохранить совместимость старых проекций. Тесты taskboard/project-state; файлы: plugins/taskboard/, plugins/project-state/lib/ (review-* / views). Не менять panel (там UX), analysis/, profile, docs, state/, :3080. Вернуть команды/вывод/коды и что не проверено.
