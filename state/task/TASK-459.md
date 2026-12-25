---
id: TASK-459
kind: task
title: "H07 — Панель, регистрация и видимые задержки"
status: done
revision: 12
createdAt: 2026-12-16T15:14:34.243Z
updatedAt: 2026-12-21T17:50:37.482Z
acceptance:
  - text: "Экраны осмотрены до правок; правки панели H07 выполнены; порядок плана и события разделены; 5 и 50 требований читаются; регистрация упрощена; метрика просмотра показывает версии и не блокирует; причина задержки подтверждена и замер повторён; DSH не тронут; R-H27 проверен на работающем интерфейсе с промежуточными состояниями или названо что не проверено; девять ответов R-H30 вычисляются из существующих проекций, отсутствие данных явно."
    done: false
boardId: task-mxq9u54e-8ycncz
nonScope: ["Не менять основной DSH, профиль и :3080", "Не менять требования R-H01–R-H32 и решения ARCH-H-1–16; не менять docs/ARCHITECTURE.md, docs/GUIDE.md, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Удаление связанных записей не уничтожает историю; не начинать H08–H11"]
owner:
  kind: agent
  label: UX/UI
preset: ux
reqIds: [R-H07, R-H11, R-H18, R-H19, R-H21, R-H23, R-H27, R-H30]
resultEvidence: ["case_get h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne: status verified, rev 15, lastVerified mxxkjff6-7kxs1-1, redFirst mxxkiese-axrf8-1", "case_gate task-mxq9u54e-8ycncz: ok true, blockers [], implementerPreset ux, testHashOk true, redSource wrong-product", "node docs/cases/h07-panel/live.mjs -> exit 0; intermediate [panel-open, plan-order-and-events, owner-status-nine, requirements-content, tasks-right-switch, documents-register, cases-right, return, axe-keyboard-narrow]; axe violations 0 serious 0; narrow scroll 390 width 390", "node --test plugins/project-state-panel/test/*.test.mjs -> tests 104 pass 104 fail 0; build-client.mjs -> client.js 520.0 KiB", "DEVOPS: installed client.js sha256 0c3b561e17b08ec369cc91194736274a2d835b13847acdcd262031d92c44af9f совпадает с plugins/project-state-panel/client.js; :3080 отдаёт новый бандл rev ebc23f143a1a; PID 7025 не перезапускался"]
resultSummary: "H07 принят на живом :3080: панель исправлена (Requirements Edit/Change status без падения, Case details в правой колонке #ps-rail), client.js пересобран и доставлен в работающий сервер; живой кейс h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne подтверждён: status verified rev 15, lastVerified mxxkjff6-7kxs1-1 (exit 0, 9 промежуточных состояний, axe 0, narrow 390=390), redFirst mxxkiese-axrf8-1 (wrong-product на изолированной Git-копии 24b1d004, exit 1 по реальному дефекту Requirements quick action); case_gate по task-mxq9u54e-8ycncz ok true, blockers []."
role: UX/UI
scope: [plugins/project-state-panel/, plugins/project-state/, docs/cases/]
---

Выполни H07 по HARNESS-PLAN.md: сначала осмотри текущие экраны/панель, затем выполни правки панели из раздела «Правки панели для H07» (notes/TODO.md:29). Порядок плана и фактические события показывать отдельно; выдержать 5 и 50 требований; упростить регистрацию документов. Показывать долю просмотренных архитектором уникальных файлов текущей версии среди изменённых, устаревшие — отдельно; не принуждать к 100%. Править только подтверждённую причину задержки, затем повторить замер. Ограничение: основной DSH не трогать; удаление связанных записей не уничтожает историю; клавиатура и узкий экран поддержаны. Проверка R-H27: видимое поведение интерфейса проверяется независимым непрерывным сценарием на работающем интерфейсе с существенными промежуточными состояниями и проверкой содержимого; снимков без проверки содержимого недостаточно; кейс обнаруживает неверное промежуточное состояние даже при верном конечном результате. Дополнительно по R-H30: панель отвечает на девять вопросов владельца из существующих проекций — что работает, что сейчас, что осталось, сколько потрачено, когда закончим, почему срок изменился, что мешает, что будет при остановке, когда нужен владелец; отсутствие данных показывается явно; подробности и доказательства — по запросу. Не перезапускай :3080 и не меняй DSH; если живая проверка требует перезапуска/свежей сборки, назови это и сделай доступную часть. Верни изменённые файлы, проверки/вывод/коды и что не проверено.
