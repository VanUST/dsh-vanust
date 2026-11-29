---
id: TASK-563
kind: task
title: "Кейс приёмки: предупреждение о решении без альтернативы"
status: done
revision: 5
createdAt: 2026-11-29T16:54:03.863Z
updatedAt: 2026-11-29T16:55:01.849Z
boardId: task-mx22wnvx-56shuf
chore: true
choreReason: "Требование R4 не может считаться доказанным без кейса с парой красный-зелёный на REQ-315."
nonScope: ["Не менять продуктовый код.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: TESTER
  sessionId: e3081072-4b62-40c3-857f-01ec790401ac
preset: tester
resultEvidence: ["Кейс TEST-139 a-decision-without-a-rejected-alternative-warns-but-stays-re: verified, reqId REQ-315, criterionId R4, purpose acceptance, redFirst.", "Зелёный: node --test plugins/analysis/test/decision-form.test.mjs → 1 pass, exit 0 (mx22x8gc-i969h-1).", "Красный на дереве db2313c: 0 pass, 1 fail, exit 1 (mx22x6ka-37hma-1).", "Ожидание из REQ-315 AC-2 и строки анализа R4: предупреждать, но не блокировать."]
resultSummary: "Кейс приёмки для предупреждения о решении без альтернативы записан и измерен: красный до правки, зелёный после, запись остаётся готовой."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: e3081072-4b62-40c3-857f-01ec790401ac
    label: TESTER
    role: TESTER
    status: sleeping
---

Запиши и измерь кейс приёмки для REQ-315: решение без отвергнутой альтернативы даёт предупреждение, но запись остаётся готовой. Поведение реализовано и покрыто тестом; нужен кейс с парой красный-зелёный. Сделай: (1) драйвер plugins/analysis/test/decision-form.test.mjs; (2) красный на дереве до правки — предупреждения нет; (3) зелёный на текущем — предупреждение есть, запись остаётся ready; (4) запиши кейс приёмки. Верни: id кейса, оба прогона с кодами, статус.
