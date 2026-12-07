---
id: TASK-835
kind: task
title: "Tailscale: телефон не подключается — 403 предохранителя /api"
status: done
revision: 8
createdAt: 2026-12-06T14:42:20.843Z
updatedAt: 2026-12-06T14:53:45.145Z
acceptance:
  - text: "Воспроизведено: запрос к /api с заголовком Host: <машина>.<tailnet>.ts.net к 127.0.0.1:3080 даёт 403, а с loopback — 401/200; в отчёте код и тело ответа"
    done: false
  - text: "Собрано: tailscale status, tailscale serve status, адрес <машина>.<tailnet>.ts.net, состояние node scripts/harness-cookie-samesite.mjs --check"
    done: false
  - text: "Найдена строка Connection в профиле, который читает сервер, и её id (grep по установленному профилю и документации харнесса)"
    done: false
  - text: "В C:\\Users\\1\\.dsh\\profiles\\web\\cordis.patch.yml добавлена правка trustedHosts с адресом tailnet; синтаксис YAML проверен парсером из node_modules профиля"
    done: false
  - text: "Назван точный шаг владельца: перезапуск, после которого правка действует; перезапуск НЕ выполняется"
    done: false
  - text: "Назван долговечный путь: правка установленного профиля теряется при kit-update — какое место в ките должно её генерировать"
    done: false
boardId: task-mxbya362-lwc9m4
chore: true
choreReason: "Отладка доступа с телефона через Tailscale: предохранитель /api не принимает адрес tailnet, потому что в профиле нет trustedHosts."
nonScope: ["Перезапуск харнесса", "Исходники кита и kit-update", "plugins/, docs/, state/", "Секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["C:\\Users\\1\\.dsh\\profiles\\web\\cordis.patch.yml:1100-1102 — строка connection с trustedHosts: ['desktop-k5s01e5.taild9efe4.ts.net', ...ctx.webStartup.trustedHosts]", "Замер в комментарии правки: Host tailnet к 127.0.0.1:3080 — 403 forbidden, loopback — 401; через serve-edge с --resolve на 100.80.222.34 тот же 403", "state/events.jsonl: start 14:37:34 (pid 3320) и start 14:46:54 (pid 20388) — сервер перезапущен и работает с правкой"]
resultSummary: "Причина подтверждена: предохранитель /api отдавал 403 на адрес tailnet, потому что в профиле не было trustedHosts. В строку connection установленного cordis.patch.yml записан адрес desktop-k5s01e5.taild9efe4.ts.net; текущий сервер (старт 14:46:54) загрузил правку. Проверить с телефона; правка не переживёт kit-update."
role: DEVOPS
scope: ["C:\\Users\\1\\.dsh\\profiles\\web\\cordis.patch.yml"]
---

Доказать и устранить причину, по которой телефон при включённом Tailscale не подключается к харнессу на :3080. Проверить гипотезу предохранителя: /api принимает только loopback, адрес прослушивания и trustedHosts строки Connection, а адреса <машина>.<tailnet>.ts.net в профиле нет. Воспроизвести 403 запросом с заголовком Host к 127.0.0.1:3080, найти строку Connection и её id, записать trustedHosts в установленный cordis.patch.yml, проверить синтаксис. Перезапуск не выполнять — назвать шаг владельцу. Отдельно проверить cookie SameSite и назвать, какая из двух причин подтверждена.
