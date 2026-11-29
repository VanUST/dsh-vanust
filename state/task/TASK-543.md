---
id: TASK-543
kind: task
title: "Виды восстанавливаются сами, без открытия панели"
status: done
revision: 6
createdAt: 2026-11-29T12:44:32.347Z
updatedAt: 2026-11-29T12:49:08.615Z
boardId: task-mx1tzs4s-hlhpem
chore: true
choreReason: "После снятия видов с версионирования свежий клон показывает пустую панель, пока её не откроют: гарантии «виды есть сразу» нет."
owner:
  kind: agent
  label: BACKEND
  sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
preset: backend
resultEvidence: ["service.ready в createStateService запускает ту же перегенерацию, что команда: нет видов или отстают → пишет; свежие → fresh true, wrote false, files [].", "Красный на прежнем коде: exit 1 (typeof service.ready.then = undefined; второй тест ENOENT на index.json); зелёный после: 2/2, TEST_EXIT=0.", "Чистый клон без видов: первый сервис записал 311 файлов на ревизии 3963, index и cases появились; второй сервис — fresh без записи, PROOF_EXIT=0.", "Рабочее пространство: init fresh true, wrote false, seq 4021, files 0; набор project-state 52/52, exit 0.", "Кейс vidy-sostoyaniya-poyavlyayutsya-pri-initsializatsii-servisa verified: красный mx1u48ts-8ka0k-1 exit 1, зелёный mx1u4cut-d2l2r-1 exit 0."]
resultSummary: "Виды состояния восстанавливаются сами при инициализации сервиса: пустой клон получает 311 файлов и рабочий индекс, повторная инициализация при свежих видах ничего не пишет."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/test/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Восстанавливай виды состояния автоматически, когда их нет. Сейчас виды сняты с git, и в чистом клоне сервер их не пишет: панель шлёт команду перегенерации при открытии, но до открытия данных нет, а первый читатель видит пустоту. Сделай так, чтобы виды появлялись без ручного шага: при инициализации сервиса состояния, если файлов видов нет или они отстают от журнала, выполнить ту же перегенерацию, что делает команда. Покрой тестом: пустой рабочий каталог без видов → после инициализации виды есть; повторная инициализация при свежих видах ничего не пишет. Приложи прогон на чистом клоне. Верни: где стоит автогенерация, коды тестов, доказательство на клоне.
