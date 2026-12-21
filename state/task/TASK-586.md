---
id: TASK-586
kind: task
title: "Qwen-архитектор — согласовать обновление документации H13 и Qwen"
status: review
revision: 5
createdAt: 2026-12-21T13:31:11.764Z
updatedAt: 2026-12-21T13:34:28.231Z
acceptance:
  - text: "Архитектор Qwen дал точный согласованный список правок документации и предупреждения, ничего не изменено."
    done: false
boardId: task-mxxbcftn-e8tz63
chore: true
choreReason: "Согласование обновления документации с архитектором по прямому запросу владельца."
nonScope: ["Не менять файлы; не перезапускать :3080; без секретов"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 288ab808-b2bb-4e0d-9ffb-37abf4adf210
preset: architect
role: ARCHITECT
scope: ["docs/ARCHITECTURE.md — только чтение", "docs/GUIDE.md — только чтение", "docs/TERMINOLOGY.md — только чтение", "docs/INDEX.md — только чтение", "HARNESS-PLAN.md — только чтение", "rules/DEPLOYMENT.md — только чтение", "state/views/plan.md — только чтение"]
sessions:
  - sessionId: 288ab808-b2bb-4e0d-9ffb-37abf4adf210
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
    createdAt: 2026-12-16T14:32:19.912Z
---

По просьбе владельца согласовать обновление документации по ревизии: HARNESS-PLAN.md остаётся исторической ревизией 1 (24 требования/10 пунктов) — предложи явную пометку и ссылку на state/views/plan.md и docs/analysis/harness-evolution.json (55 требований/13 пунктов, H12/H13); что добавить в docs/ARCHITECTURE.md (владельцы и границы H13/R-H52–R-H55: reconcile исчезнувшего исполнителя, сохранение результата task_wait, явный маршрут и probe, механическая правка scope; Qwen-маршрут qwen-plus/qwen4-max и порог компакции R-H51 0.5); что добавить в docs/GUIDE.md и docs/TERMINOLOGY.md (термины исчезнувший исполнитель, reconcile, человеческая формулировка? — не изобретай, опирайся на существующий глоссарий); какие даты/ссылки обновить в docs/INDEX.md и rules/DEPLOYMENT.md; как честно отразить: H13 proposed, независимых кейсов нет, пакеты не пересобраны/не установлены, H12 proposed, H07 red не получен. Только чтение, ничего не меняй; верни точный список правок с file:line и предупреждениями.
