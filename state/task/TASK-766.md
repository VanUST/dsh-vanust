---
id: TASK-766
kind: task
title: "Кейс приёмки R-1: корень проекта и запускатор"
status: done
revision: 4
createdAt: 2026-12-04T19:35:24.593Z
updatedAt: 2026-12-04T19:37:25.571Z
acceptance:
  - text: "Кейс R-1 записан с драйвером и командой, покрывает три критерия, привязан к TASK-153."
    done: false
  - text: "Красный снят на копии коммита 8bac98d (до правки), зелёный — на текущем дереве; кейс verified."
    done: false
  - text: "case_gate по TASK-153 без блокеров."
    done: false
boardId: task-mx9dvd5c-dlpn5g
nonScope: ["Не перезапускать сервер", "Не менять код, тесты и профиль", "Не закрывать задачи"]
owner:
  kind: agent
  label: TESTER
  sessionId: 2afdea39-da30-456b-9370-7588f948b694
preset: tester
reqIds: [REQ-343]
resultEvidence: ["Кейс r-1-zapusk-iz-lyubogo-kataloga-koren-proekta-i-ustanovlennyy (TEST-074) rev 3: verified, lastVerified mx9dx966-x3074-1, exit 0, 2/2, покрытие R-1-C01…C03", "Красный mx9dx6r7-iwrmk-1 на дереве до правки (d83fa9be): 6 тестов корня падают, start.sh берёт $HOME/.npm/dsh — exit 1", "Драйвер docs/cases/drivers/t-live-project-root.mjs: 2 проверки (tests/b22 + start.sh и запускатор), testHash f9316fe2…", "case_gate по TASK-153: blockers [], errors [], кейс в evidence"]
resultSummary: "Кейс R-1 записан и измерен: красный на дереве до правки (exit 1, 0/2), зелёный на текущем (exit 0, 2/2, три критерия). Драйвер проверяет и резолв корня тестами, и то, что start.sh запускает установленный запускатор."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: 2afdea39-da30-456b-9370-7588f948b694
    label: TESTER
    role: TESTER
    status: sleeping
---

Записать кейс приёмки R-1 и измерить его: красный на копии до правки, зелёный на текущем дереве.

1. Драйвер `docs/cases/drivers/t-live-project-root.mjs`: запускает `node --test tests/b22/project-root.test.mjs` и проверяет `start.sh` (DSH_HOME по умолчанию ~/.dsh, DSH_BIN из него, запускатор существует и исполняем); печатает `CASE_SUMMARY` с покрытием R-1-C01…C03.
2. Красный: `git archive 8bac98d | tar -x -C /tmp/r1-old`, туда драйвер и `tests/b22/` — ожидается exit 1 (нет projectRoot в сервисе, start.sh берёт dsh из PATH).
3. Зелёный: драйвер на текущем дереве — exit 0, все три критерия названы.
4. `case_record`: testPath `docs/cases/drivers/t-live-project-root.mjs`, runCommand `node docs/cases/drivers/t-live-project-root.mjs`, reqId REQ-022, criterionId R-1-C01, coveredCriterionIds R-1-C01…C03, linkedTaskId task-mx8r2k7r-uicu28 НЕ использовать — привяжи к TASK-153 (`task-mx8k9q2w-1h3vz` уточни через task_list), realismReviewedBy "orchestrator", realismReviewedAt — сейчас.
5. `case_gate` по TASK-153.

Верни: id кейса, id прогонов, CASE_SUMMARY, вывод case_gate, что не проверено.
