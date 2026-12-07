---
id: TASK-583
kind: task
title: "Живая проверка 0.1.63 после перезапуска"
status: done
revision: 5
createdAt: 2026-11-30T07:43:57.870Z
updatedAt: 2026-11-30T08:07:03.716Z
boardId: task-mx2yp329-e2esgw
chore: true
choreReason: "Владелец перезапустил сервер после трёх раундов правок панели: нужно подтвердить, что встала 0.1.63 и что на живой поверхности новый интерфейс, а не старая сборка."
nonScope: ["Не менять код, пакеты и состояние.", "Сервер не останавливать и не перезапускать."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --check: drift null, plan [], appliedHead c95e448 = HEAD; в профиле web project-state 0.1.30, project-state-panel 0.1.63, analysis 0.1.22.", "Установленный client.js: C:\\Users\\1\\.dsh\\profiles\\web\\node_modules\\@cc\\dsh-project-state-panel\\client.js, sha256 EABB72F9…, 248196 B, совпадает с sha256 исходника plugins/project-state-panel/client.js.", "Маркеры новой сборки в установленном файле: «не начато» :2039 и легенда шести стадий :2302; «В этой инициативе пока нет требований.» :2132; «по активности» :2094; «проверено … из …» :2396, :2280, :2426.", "Старое отсутствует: «No requirement in this index names this initiative» 0 совпадений; в прежней сборке 9d32e70 подсказки «проверено … из …» не было вовсе.", "Виды свежие: state {op:regenerate} → ok true, fresh true, wrote false, seq 4311; 3080 слушает один процесс (pid 51568), GET / → 401."]
resultSummary: "Перезапуск применил 0.1.63: дрейфа нет, установленный client.js совпадает с исходником по sha256, все четыре новых маркера на месте, старых формулировок нет, виды свежие, 3080 отвечает."
role: DEVOPS
scope: [state/views/]
---

Подтверди живое состояние после перезапуска. Проверь kit-update (drift и версии), установленную версию панели и её client.js, докажи наличие новых маркеров и отсутствие старых, проверь свежесть видов и ответ 3080. Верни: drift, версии, путь и sha256 установленного client.js, строки с маркерами, ответ перегенерации, код ответа сервера.
