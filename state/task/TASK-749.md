---
id: TASK-749
kind: task
title: "Полный make test: долг human в proof-скриптах"
status: done
revision: 5
createdAt: 2026-12-04T18:36:00.183Z
updatedAt: 2026-12-04T18:47:44.305Z
acceptance:
  - text: "Все proof-скрипты с фикстурой без human дополнены полем; ассерты и проверяемое поведение не ослаблены."
    done: false
  - text: "Полный `make test` зелёный (142/142) или назван следующий шаг с причиной, не связанной с human."
    done: false
  - text: "make verify зелёный; перечень затронутых скриптов."
    done: false
boardId: task-mx9bqz0r-adck15
chore: true
choreReason: "Тот же долг B14 в proof-скриптах: они создают кейс без обязательного human и останавливают полный make test на шаге 128/142."
nonScope: ["Не менять проверяемое поведение и продуктовый код", "Не перезапускать сервер", "Не трогать кейсы и записи анализа"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-338]
resultEvidence: ["scripts/independent-verification-proof.mjs: human в recordCase, anonymousPreset, authorRewritesExpected, automationSwitchedOff; 29/29 проверок, красный human_required до", "scripts/waiver-proof.mjs: human в baseCase; 17/17 проверок", "Полный make test: 142/142 passed (94 plugin, 31 acceptance, 17 proof, 6 quarantined из 148) exit 0", "make verify 22/22 exit 0; grep по scripts/ и tests/ не нашёл других case_record/case_update без human"]
resultSummary: "Долг B14 закрыт полностью: два proof-скрипта создавали или меняли кейс без обязательного human, фикстуры дополнены, ассерты не тронуты. Полный make test впервые зелёный целиком — 142/142, make verify 22/22."
role: BACKEND
scope: [scripts/, tests/]
---

Довести полный `make test` до зелёного, закрывая остатки долга B14 в proof-скриптах: они создают кейс без обязательного `human`.

1. Прогони `make test` и иди по остановкам: каждая — proof-скрипт или тест с фикстурой без `human`.
2. Дополни фикстуру полем `human` (четыре непустые части); проверяемое поведение и ассерты не менять. Если падение по другой причине — остановись и назови её.
3. Повторяй, пока `make test` не дойдёт до конца или не упрётся в дефект другой природы.
4. `make verify` — код.

Верни: список затронутых скриптов/тестов, что в каждом изменено, итоговый шаг и код `make test`, код `make verify`, что не проверено.
