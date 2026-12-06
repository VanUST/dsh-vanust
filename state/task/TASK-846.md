---
id: TASK-846
kind: task
title: "Кейс приёмки: сходимость пишет адрес tailnet (PA-AC-1..4)"
status: cancelled
revision: 4
createdAt: 2026-12-06T16:19:30.421Z
updatedAt: 2026-12-06T17:31:53.680Z
boardId: task-mxc1r1xf-ikchij
nonScope: ["Живой дом C:\\Users\\1\\.dsh — только чтение", "Перезапуск и перезагрузка", "Продуктовый код и установщики", "Автозапуск", "Другие кейсы и драйверы"]
owner:
  kind: agent
  label: TESTER
  sessionId: 4787194e-3ae6-4cf9-838d-a02afbe41544
preset: tester
reqIds: [REQ-352]
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: 4787194e-3ae6-4cf9-838d-a02afbe41544
    label: TESTER
    role: TESTER
    status: sleeping
---

Написать и измерить независимый кейс приёмки ARCH-PHONE-1 для REQ-352: сходимость кита пишет адрес tailnet в trustedHosts установленного профиля идемпотентно, а без tailscale не падает и не портит профиль. Один драйвер на временном доме с шимом tailscale: два apply → одна строка с адресом без точки, остальные строки и настройки сохранены; apply без tailscale → exit 0, профиль идентичен каноническому. Красный — тот же драйвер с scripts/kit-update.mjs из коммита dab9b36. PA-AC-4 измерить без перезагрузки: tailscale serve status и cookie SameSite=Lax.
