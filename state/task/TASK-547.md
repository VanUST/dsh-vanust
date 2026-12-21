---
id: TASK-547
kind: task
title: "Зафиксировать архитектурное решение H07/H08 как ARCH-H-21"
status: done
revision: 7
createdAt: 2026-12-21T10:25:27.320Z
updatedAt: 2026-12-21T10:30:51.600Z
acceptance:
  - text: "ARCH-H-21 присутствует в docs/analysis/harness-evolution.json с decision, rationale, alternatives, requirementIds; analysis_read/meta показывает запись ready и check ok; прежние решения и история сохранены."
    done: false
boardId: task-mxx4plge-2iavma
chore: true
choreReason: "Запись архитектурного решения Astra в Analysis Record; подготовка контракта для реализации H07/H08."
nonScope: ["Не менять код plugins/ и profile/", "Не перезапускать :3080; не менять state/, план, требования и историю"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["validateStrict(record) → {\"ok\":true,\"findings\":[]}; checkRecord fingerprintMatches true → {\"ok\":true,\"errors\":0}", "analysis_read/meta → rev 88, status ready, check errors 0, fingerprint 54dc2eb62f96a285a5c0571da6462fedfadaa5ad694913a46259615ad6a59802 matches true", "docs/analysis/harness-evolution.json: ARCH-H-21 с decision, rationale, 7 alternatives, 10 requirementIds; ARCH-H-20 и история сохранены"]
resultSummary: "В запись анализа добавлено ARCH-H-21 — архитектурное решение H07/H08 по проекту Astra: история из events.jsonl и history.json; ревью через recordReview и reviews.json; eid/operationId; list-rule.mjs; правая панель пяти разделов; шапка и палитра; служба /docs clipboard/overview с серверной проверкой и sandbox; подтверждение удаления. Запись rev 88, check ok, fingerprint matches."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

Внести в docs/analysis/harness-evolution.json решение ARCH-H-21 по проекту архитектора Astra (H07/H08): (1) история требований и плана из существующего журнала events.jsonl с причиной и прежним содержанием, проекция state/views/history.json, без второго журнала; (2) ревью через taskboard recordReview в общий журнал, проекции index.review и state/views/reviews.json, доля просмотра по уникальным файлам текущей версии, eid вместо seq, operationId для связи удаления; (3) общий модуль сортировки представления list-rule.mjs, сортировка не меняет исполнение плана; (4) одна правая панель подробностей для пяти разделов; (5) компактная шапка и одна отметка расхождения сборок; (6) единая палитра разделов; (7) служба документов /docs с операциями clipboard и overview; серверная проверка путей и секретов, sandbox iframe без скриптов/сети/хранилища, старые карты не удаляются; (8) подтверждение удаления с причиной и operationId. Приведи rationale, отвергнутые альтернативы (второй журнал, отдельная база панели, обязательный редактор карты, произвольный исполняемый HTML, seq как постоянный id), requirementIds R-H33–R-H40 и R-H11/R-H23; сохрани историю и fingerprint; analysis_read/meta. Только docs/analysis/harness-evolution.json; не менять код, план, state, :3080.
