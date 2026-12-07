---
id: TASK-840
kind: task
title: "Приёмка: сходимость пишет адрес tailnet (PA-AC-1..4)"
status: cancelled
revision: 7
createdAt: 2026-12-06T15:05:55.889Z
updatedAt: 2026-12-06T17:31:56.015Z
acceptance:
  - text: "Кейс назван критериями PA-AC-1..4 и связан с task-mxbyvyi9-ru9ksi и REQ-352"
    done: false
  - text: "Зелёный прогон на текущем дереве: два apply на временном доме с шимом tailscale → exit 0, строка connection ровно одна, адрес без точки, остальные строки и настройки сохранены; apply без tailscale → exit 0, профиль идентичен каноническому"
    done: false
  - text: "Красный на прежней сходимости: тот же драйвер с scripts/kit-update.mjs из коммита dab9b36 (копия) → строка не появляется, проверка падает"
    done: false
  - text: "PA-AC-4 измерен без перезагрузки: tailscale serve status показывает https=443 → 127.0.0.1:3080, cookie SameSite=Lax присутствует; перезагрузка не выполнялась и это названо"
    done: false
  - text: "Живой дом C:\\Users\\1\\.dsh и сервер не тронуты; перезапуска нет"
    done: false
boardId: task-mxbz4fnu-ao4aqy
nonScope: ["Установленный дом и живой сервер", "Перезапуск и перезагрузка", "Продуктовый код и установщики"]
owner:
  kind: agent
  label: TESTER
  sessionId: 4924daf3-0fd2-425d-80df-2bb41c107128
preset: tester
reqIds: [REQ-352]
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: 4924daf3-0fd2-425d-80df-2bb41c107128
    label: TESTER
    role: TESTER
    status: sleeping
---

Написать и измерить независимый кейс приёмки для ARCH-PHONE-1: сходимость кита пишет адрес tailnet в trustedHosts установленного профиля идемпотентно и не портит профиль без tailscale. Один драйвер на временном доме с шимом tailscale: два apply → одна строка с адресом без точки; apply без tailscale → exit 0 и профиль идентичен каноническому. Красный — та же проверка на scripts/kit-update.mjs из dab9b36 (строки нет). PA-AC-4 измерить без перезагрузки: serve status и cookie Lax. Кейс связать с task-mxbyvyi9-ru9ksi, REQ-352, покрыть PA-AC-1..4.
