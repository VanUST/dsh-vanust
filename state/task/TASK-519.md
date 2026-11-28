---
id: TASK-519
kind: task
title: "Кейс архитектуры: перепривязать и подтвердить"
status: done
revision: 4
createdAt: 2026-11-28T21:07:52.513Z
updatedAt: 2026-11-28T21:09:19.540Z
boardId: task-mx0wj84e-h7porr
chore: true
choreReason: "Кейс архитектуры в первом сообщении остался stale только потому, что тест менялся после записи, а перепривязать может лишь его автор."
nonScope: ["Не трогать другие кейсы.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: BACKEND
  sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
preset: backend
resultEvidence: ["node --test plugins/state-feed/test/feed.test.mjs → 25 тестов, pass 25, fail 0, exit 0; хеш теста 11250613…", "case_update → ревизия 5, testHash 11250613…; негативный контроль architecture-section → прогон mx0wkft6-jewle-1, exit 1 с двумя ожидаемыми падениями.", "Зелёный прогон mx0wkiad-l63aq-1 → exit 0, статус verified, needsRed false; хеш поверхности обновился до 2DC6878C…", "Ожидание кейса сверено с продуктом: ARCHITECTURE_LIMIT_BYTES = 12288, порядок Plan → Architecture → snapshot, отсутствие названо, правка входит в хеш."]
resultSummary: "Кейс архитектуры в первом сообщении вернулся в строй: перепривязан к текущему тесту, негативный контроль exit 1 и зелёный прогон exit 0 записаны, статус verified."
role: BACKEND
scope: [docs/cases/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Верни в строй кейс arkhitektura-prikhodit-v-pervom-soobshchenii-sessii. Он stale: тест plugins/state-feed/test/feed.test.mjs менялся после записи (хеш 28f1403a… → 11250613…), прогон отказывает TEST_CHANGED, а перепривязку может сделать только автор — ты. Ожидание кейса соответствует действующему правилу (бюджет 12 288, раздел после плана, маркер при превышении, отсутствие файла названо, хеш включает содержимое). Сделай: (1) прогони тест и приложи код; (2) перепривяжи кейс к текущему тесту; (3) прогони зелёный и приложи код; (4) если статус требует и красного — приложи негативный контроль. Верни: статус кейса, коды, что осталось.
