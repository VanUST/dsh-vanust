---
id: TASK-494
kind: task
title: "H04 — Постоянный архитектор и прямой диалог владельца"
status: done
revision: 44
createdAt: 2026-12-18T15:07:31.312Z
updatedAt: 2026-12-22T17:08:52.418Z
acceptance:
  - text: "Архитектор постоянен на чат; возражение и блокер возвращаются тому же архитектору; ответ к устаревшей версии отклонён; бриф содержит результат, границы, отрицательный пример, проверку и возврат."
    done: false
  - text: "В одном чате владелец выбирает адресата; вопрос и ответ архитектору идут без пересказа и фильтрации; тихая подмена модели невозможна; маршрут по умолчанию openai-codex/gpt-6.3-astra xhigh."
    done: false
boardId: task-mxt4gsg2-3nin3y
nonScope: ["Не менять docs/, docs/cases/, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–11; не перезапускать :3080; не выводить секреты", "Не начинать H06–H10; не менять plugins/analysis, plugins/test-cases"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H03, R-H08, R-H09, R-H10, R-H11, R-H26]
resultEvidence: ["Кейс h04-polnaya-priemka-postoyannogo-arkhitektora-brifa-ask-repl: red /tmp/h04-red-architect runId mxu5xquu-myihk-1 exit 1; green runId mxu5xv7q-6wb0o-1 exit 0; три дочерних драйвера permanent/ask-reply/route-panels exit 0", "case_gate task-mxt4gsg2-3nin3y → ok true, blockers [], drift null, checked 71", "Запись анализа rev 67: ARCH-H-8…10 и R-H26 подтверждены; тесты taskboard 147/147, panel+role-model+orchestrator 238/238, orchestrator 127/127", "docs/cases/h04-architect/{acceptance,permanent,ask-reply,route-panels}.mjs; :3080 не перезапускался"]
resultSummary: "H04 реализован и принят независимой приёмкой: постоянный архитектор Astra xhigh без fallback; две переключаемые панели оркестратор/архитектор; /architect ask/read и ask/reply; обязательный бриф; waitUntil и ленивая просрочка; снимок вопроса и architect_answer_stale; architect_route_mismatch; architect_busy; политика возврата к тому же архитектору. Агрегирующий кейс полной приёмки одним зелёным прогоном покрыл все требования задачи R-H03/R-H08/R-H09/R-H10/R-H11/R-H26."
role: BACKEND
scope: [plugins/orchestrator/, plugins/role-model/, plugins/project-state-panel/, plugins/taskboard/]
---

Выполнить H04: сделать архитектора постоянным на чат; возврат к нему при несогласии, блокере и в назначенных точках ревью; внешнему архитектору передавать вопрос, версию, варианты и проверяемые ссылки, ответ на устаревшую версию не принимать; бриф содержит результат, границы свободного решения, что не дублировать, отрицательный пример, проверку и возврат; исполнение автономное без микроделегирования, ожидание ограничено по прогрессу и времени без произвольного автоотказа; смена архитектора только явным решением владельца. Дополнительно по R-H26: в одном чате владелец выбирает адресата сообщения (оркестратор или назначенный архитектор); вопрос и ответ передаются без пересказа и фильтрации оркестратором; архитектор аргументированно возражает владельцу; тихая подмена модели недопустима; оркестратор сохраняет ответственность за исполнение; маршрут архитектора по умолчанию openai-codex/gpt-6.3-astra с xhigh (не high). Ревью проверяет смысл и стоимость следующего изменения. Не менять требования R-H01–R-H27; не перезапускать :3080; :3080 не трогать.
