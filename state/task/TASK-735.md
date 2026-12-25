---
id: TASK-735
kind: task
title: "Астра 6.3: контекст 1M и граница компакции 0.4"
status: done
revision: 5
createdAt: 2026-12-24T10:33:28.660Z
updatedAt: 2026-12-24T10:58:35.013Z
acceptance:
  - text: "В profile/cordis.patch.yml у gpt-6.3-astra contextWindow 1000000, а во всех пресетах его modelPolicy thresholdRatio 0.4."
    done: false
  - text: "scripts/context-bounds-proof.mjs проверяет новые значения (окно 1M, порог 0.4 → 400000) и не содержит старых ожиданий 272000/0.8 для Astra 6.3."
    done: false
  - text: "Кейс компакции приведён к новому поведению."
    done: false
boardId: task-my1fbfqf-clb6na
inline: true
nonScope: ["Не менять установленный профиль и не перезапускать :3080 — это задача DEVOPS", "Не менять ядро DSH и маршруты других моделей"]
reqId: R-COMPACT-ASTRA
reqIds: [R-COMPACT-ASTRA]
resultEvidence: ["profile/cordis.patch.yml: gpt-6.3-astra contextWindow 1000000, thresholdRatio 0.4 ×10", "node scripts/context-bounds-proof.mjs → context-bounds proof: PASS (26 checks), exit 0 (DEVOPS TASK-736)", "node scripts/check-preset-configs.mjs --profile ... → exit 0, 140 validated, 5 unverifiable, 0 refused", "case vse-presety-... revision 12, verified, linkedTaskId task-my1fbfqf-clb6na; red run my1g3xmp-dizh7-1 exit 1, green run my1g4lg1-ucrym-1 exit 0"]
resultSummary: "profile/cordis.patch.yml: gpt-6.3-astra contextWindow 1000000; во всех 10 tool-пресетах его policy thresholdRatio 0.4; tail-pruner без openai-codex override; scripts/context-bounds-proof.mjs приведён к 18 политикам и новым порогам; кейс обновлён TESTER."
scope: [profile/cordis.patch.yml, scripts/context-bounds-proof.mjs]
---

Профиль объявляет для openai-codex/gpt-6.3-astra контекстное окно 1 000 000 токенов, компакция всех пресетов срабатывает на 0.4, а доказательства и кейс проверяют новое поведение вместо старых 272K/0.8.
