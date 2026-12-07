---
id: TASK-839
kind: task
title: "Сходимость пишет адрес tailnet в trustedHosts профиля"
status: cancelled
revision: 6
createdAt: 2026-12-06T14:59:18.967Z
updatedAt: 2026-12-06T17:34:56.927Z
acceptance:
  - text: "На временном доме два apply подряд: exit 0, строка connection ровно одна, адрес из tailscale status --json (Self.DNSName без точки)"
    done: false
  - text: "Без tailscale на PATH: exit 0, профиль валиден, причина названа, строка не добавлена"
    done: false
  - text: "Существующие настройки строки connection сохраняются; другие строки профиля не меняются"
    done: false
  - text: "Тест на функцию подготовки профиля падает до правки (строки нет) и проходит после; installer-steps-proof и проверки сходимости зелёные"
    done: false
  - text: "Живой сервер и установленный профиль не тронуты; перезапуска нет"
    done: false
boardId: task-mxbyvyi9-ru9ksi
nonScope: ["Установленный профиль C:\\Users\\1\\.dsh и живой сервер: не трогать", "Перезапуск, kit-update --apply на живом доме", "Автозапуск", plugins/]
owner:
  kind: agent
  label: BACKEND
  sessionId: 05b805e0-2a17-44d0-a28f-b9959e4f85f0
preset: backend
reqId: REQ-352
reqIds: [REQ-352]
role: BACKEND
scope: [scripts/kit-update.mjs, install.ps1, install.sh, scripts/test/, tests/]
sessions:
  - sessionId: 05b805e0-2a17-44d0-a28f-b9959e4f85f0
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Реализовать ARCH-PHONE-1: сходимость кита (scripts/kit-update.mjs) и установщик (install.ps1, install.sh) после установки профиля вычисляют адрес tailnet из `tailscale status --json` (Self.DNSName без завершающей точки) и идемпотентно записывают его в trustedHosts строки connection установленного профиля того дома, который читает харнесс; остальные настройки строки сохраняются; без проверенного имени профиль остаётся валидным и причина названа. Доказать двумя apply на временном доме и отсутствием tailscale.
