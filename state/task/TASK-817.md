---
id: TASK-817
kind: task
title: "Ожидание без ошибки формата, компактная заметка и бриф с фактическими изменениями"
status: done
revision: 9
createdAt: 2026-12-06T10:37:52.405Z
updatedAt: 2026-12-06T14:39:02.359Z
acceptance:
  - text: "task_wait больше не возвращает значение с undefined: тест проверяет, что ответ проходит JSON-кругооборот без потерь (JSON.parse(JSON.stringify(x)) глубоко равен x) и что в нём нет undefined ни на одном уровне"
    done: false
  - text: "Законченная задача отдаёт result и evidence за один вызов; тайм-аут отдаёт текущее состояние и timedOut без ошибки; тест падает на прежней форме (result: undefined / note: undefined)"
    done: false
  - text: "task_note возвращает компактное подтверждение (id, revision, status, updatedAt, текст заметки) и не содержит полной задачи, истории и baseline; на строке с историей 5000 записей размер ответа остаётся килобайтным; task_get по-прежнему отдаёт полную задачу"
    done: false
  - text: "Бриф не теряет контракт при сокращении: тест с очень длинными inputs и acceptance проверяет, что каждая строка inputs и каждый критерий присутствуют в дошедшем брифе, либо бриф возвращает названный отказ вместо молчаливого среза"
    done: false
  - text: "Блок ревьюера называет базовую версию задачи и команду открыть изменённые пути; при отсутствии baseCommit это сказано явно"
    done: false
  - text: "ARCH-гейт при architectureImpact требует решения, называющего хотя бы одно требование делегирования (requirementIds), а не любое решение с префиксом ARCH-"
    done: false
  - text: "Приведены команды и коды возврата; прежние тесты оркестратора и таскборда не ослаблены"
    done: false
boardId: task-mxbpixn8-pcwhum
nonScope: ["plugins/analysis/, plugins/test-cases/ — только что изменены другим исполнителем", "plugins/project-state-panel/, plugins/project-state/ — панель и проекции", "docs/ARCHITECTURE.md — им владеет архитектор", "Развёртывание, перезапуск, установка пакетов"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-348, REQ-349]
resultEvidence: ["case_run r-3-odnim-progonom-brif-tselikom-lokalnaya-pravka-bez-konsul, run mxbxlrv7-39f4h-1: exit 0, CASE_SUMMARY R3-AC-1..3, verified", "case_run delegirovanie-ozhidanie-odnim-vyzovom-kompaktnaya-zametka-i, run mxbxlftz-tbjow-1: exit 0, CASE_SUMMARY R4-AC-1..3, verified", "Живой task_wait по завершённой задаче вернул {state:'done', result, evidence} без undefined; task_note вернул {ok,id,revision,status,updatedAt,note}"]
resultSummary: "Ожидание, заметка и бриф реализованы и приняты независимыми прогонами: task_wait без undefined, компактная заметка, бриф с сохранённым контрактом; R-3 и R-4 покрыты составными кейсами."
role: BACKEND
scope: [plugins/orchestrator/, plugins/taskboard/taskboard.mjs]
---

Закрыть §3 и §4 ревью в коде. (1) task_wait возвращает пригодный результат без ошибки формата: причина установлена — undefined-свойства не проходят lossless-JSON проверку харнесса; убрать их и покрыть тестом, который падает на прежней форме. (2) task_note отвечает подтверждением (id, revision, status, заметка), а не всей задачей с историей и baseline; полная задача остаётся доступной через task_get, task_batch продолжает работать. (3) Бриф различает то, что разрешено менять, и то, что дано для чтения, и сокращение не вырезает объективную часть контракта: длинный бриф либо сохраняет все inputs и критерии, либо возвращает названный отказ. (4) Блок ревьюера называет базовую версию задачи и велит открыть фактические изменения, а не только отчёт исполнителя. (5) ARCH-гейт связывает решение с затронутым требованием, а не с любым решением по префиксу.
