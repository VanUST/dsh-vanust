---
id: TASK-159
kind: task
title: "Уборка второго артефакта и полный прогон"
status: done
revision: 5
createdAt: 2026-12-04T19:00:57.890Z
updatedAt: 2026-12-04T19:17:50.689Z
acceptance:
  - text: "state/req/REQ-024.md удалён с той же причиной, что и остальные артефакты; проекции перегенерированы; в digest.md нет строки REQ-024."
    done: false
  - text: "Полный make test зелёный; make verify зелёный; список удалённого назван."
    done: false
boardId: task-mx9cn2s8-ziqkyc
chore: true
choreReason: "Второй артефакт того же прогона proof: REQ-024 «Base requirement» остался сиротой после удаления TASK-155 и виден в дайджесте."
nonScope: ["Не удалять другие строки и события", "Не менять код", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["state/req/REQ-024.md удалён: title «Base requirement», status proposed, source agent, создан тем же прогоном state-merge-proof.mjs", "Проекции перегенерированы (ok:true, wrote:true, seq 1600); в state/views/digest.md строки REQ-024 нет; state/req/*.md — 22", "Полный make test 143/143 (94 plugin, 32 acceptance, 17 proof, 6 quarantined из 149) exit 0", "make verify 22/22 exit 0; события state/events.jsonl не переписывались"]
resultSummary: "Второй артефакт прогона убран: REQ-024 удалён, дайджест чист, 22 требования. Полный make test 143/143 и make verify 22/22 — удаление строк из живого журнала ничего не сломало."
role: BACKEND
scope: [state/req/REQ-024.md]
---

Довести уборку до конца: удалить второй артефакт прогона и подтвердить, что ничего не сломалось.

1. Удали `state/req/REQ-024.md` (та же причина: строка создана прогоном proof, задачи у неё больше нет).
2. Перегенерируй проекции и проверь, что в `state/views/digest.md` строки `REQ-024` нет.
3. Прогони полный `make test` — он не запускался после предыдущего удаления, надо убедиться, что приёмочные тесты не ссылались на удалённые строки. Назови шаг и код.
4. `make verify` — код.

Верни: что удалено, состояние digest после, коды make test и make verify, что не проверено.
