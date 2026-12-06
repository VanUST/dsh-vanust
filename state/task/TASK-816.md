---
id: TASK-816
kind: task
title: "ARCH-HARNESS-1: основание требования и независимое подтверждение в коде"
status: done
revision: 10
createdAt: 2026-12-06T10:27:44.885Z
updatedAt: 2026-12-06T14:40:41.060Z
acceptance:
  - text: "analysis_read harness-review показывает decisions[] с ARCH-HARNESS-1; запись остаётся ready до и после правок кода"
    done: false
  - text: "Тест падает до правки и проходит после: самопроверка (автор кейса и/или прогонщик = исполнитель продукта) при уровнях proof и case НЕ ставит требованию proven и не пишет новое доказательство в трассировку"
    done: false
  - text: "Тест: независимый прогон с контрольным отказом на неверном продукте ставит proven, и в трассировке виден именно этот runId"
    done: false
  - text: "Тест: analysis_upsert со status proven без proofRuns отклоняется independent_evidence_required и ничего не пишет; с допустимыми proofRuns — пишет доказательство и статус в одной ревизии"
    done: false
  - text: "Тест: источник трёх видов (сообщение, документ с версией и разделом, предложение агента без одобрения) различим при чтении; предложение без одобрения не подтверждается, confirm возвращает authority_required"
    done: false
  - text: "Тест: старая запись без kind читается как раньше, авторство остаётся неизвестным, подтверждённые требования и история не переписаны"
    done: false
  - text: "Приведены команды и коды возврата прогонов; затронутые тестовые файлы названы"
    done: false
boardId: task-mxbp642f-wv7n9y
nonScope: ["plugins/orchestrator/ — бриф и ожидание делает другой исполнитель", "plugins/project-state-panel/ и plugins/project-state/ — панель и проекции", "docs/ARCHITECTURE.md — им владеет архитектор; если решение требует правки контракта, верни это, а не правь файл", "Развёртывание, перезапуск, установка пакетов"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-346, REQ-347]
resultEvidence: ["case_run osnovanie-trebovaniya-tri-vida-predlozhenie-bez-odobreniya-i, run mxby6rh4-79l6e-1: exit 0, 13/13, R1-AC-1..3, verified rev 7", "case_run nezavisimyy-progon-podtverzhdaet-trebovanie-samoproverka-i-p, run mxby6vxq-w7ie7-1: exit 0, 10/10, R2-AC-1..4 и R5-AC-2, verified rev 7", "Живое закрытие task-mxbpixn8-pcwhum подтвердило R-3 и R-4 тем же механизмом"]
resultSummary: "ARCH-HARNESS-1 реализован в коде: основание требования трёх видов, публичная запись документа, независимое подтверждение через вердикт библиотеки кейсов, прямой переход только по proofRuns. R-1 и R-2 подтверждены прогонами на текущем дереве."
role: BACKEND
scope: [plugins/analysis/, plugins/test-cases/, plugins/taskboard/taskboard.mjs]
---

Реализовать ARCH-HARNESS-1 в коде: (1) основание требования по CT-AUTHORITY — в requirements[].source хранится вид основания (исходное сообщение владельца, указанный им документ с SHA-256 и разделом, либо предложение агента с отдельным одобрением, привязанным к точному тексту и критериям); предложение без разрешимого одобрения читается как предложенное и не может быть подтверждено, приём черновика возвращает authority_required; старые записи без основания читаются как раньше. (2) Точка подтверждения по CT-INDEPENDENCE — таскборд отдаёт исполнителя задачи реализации, библиотека кейсов возвращает вердикт о происхождении конкретного прогона, запись анализа требует этот вердикт и одна присваивает proven; самопроверка и неизвестное происхождение не дают доказательства и не меняют статус, задача при этом не обязана отказывать в закрытии; прямой analysis_upsert в proven без proofRuns отклоняется independent_evidence_required без записи. Уровни проверки задач не повышаются.
