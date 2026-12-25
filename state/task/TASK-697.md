---
id: TASK-697
kind: task
title: "R-H63 — DEVOPS: инструменты веб-поиска через VPN, прокси остаётся выборным"
status: done
revision: 8
createdAt: 2026-12-23T11:22:00.052Z
updatedAt: 2026-12-23T13:20:23.356Z
acceptance:
  - text: "Названы diff, проверка временного прокси (via vpn для хостов поиска, direct для не-списочного), журнал после перезапуска, вызов web_search, состояние :3080 и что не проверено."
    done: false
boardId: task-my01lzxh-dfvxm6
nonScope: ["Не использовать '*' и не переводить весь трафик; не менять ядро и маршруты машины", "Не перезапускать :3080 и не менять текущую сессию; не выводить секреты", "Не менять kit-файлы, profile, state, docs и analysis"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqId: R-H63
reqIds: [R-H63]
resultEvidence: ["R-H63 green my05sp1y-83n5s-1; case verified; case_gate ok", "analysis proof R-H63 rev 263", "unit hosts: 9 hosts, no *"]
resultSummary: "R-H63 проверен: поисковые хосты и Codex через VPN, обычный хост напрямую, wildcard * не установлен; кейс и вердикт записаны."
role: DEVOPS
scope: [/home/iustimov/.config/redshield-egress/, /home/iustimov/.config/systemd/user/redshield-proxy.service]
---

Владелец уточнил: VPN-прокси для маршрута Codex как раньше и ТОЛЬКО для инструментов веб-поиска; не гнать через VPN все интернет-запросы. Сделать выборный список хостов в host-proxy.mjs (REDSHIELD_VPN_HOSTS), который по умолчанию остаётся OpenAI/ChatGPT, а в установленном redshield-proxy.service добавить только хосты инструментов поиска: api.deepseek.com (web_search, deepseek-search-api), arxiv.org, export.arxiv.org, huggingface.co (papers_search, papers_trending, papers_download). Не использовать '*' и не переводить весь трафик. Сначала проверить на отдельном временном экземпляре host-proxy на свободном порту (не 18080, не :3080; тот же egress unix socket): через временный прокси запросы к api.deepseek.com, export.arxiv.org, huggingface.co, arxiv.org должны установить соединение и вернуть не 000 (ожидаемо 200/301/401/404 в зависимости от URL), журнал должен показывать via vpn; запрос к не-списочному хосту (например ifconfig.me) через тот же временный прокси должен идти via direct и возвращать прямой адрес. Только после успешной проверки обновить Environment=REDSHIELD_VPN_HOSTS в ~/.config/systemd/user/redshield-proxy.service (список OpenAI-хостов + перечисленные хосты поиска), обновить комментарий/README (~/.config/redshield-egress/README.md) — описать выборный список для Codex и веб-поиска; не менять ядро/маршруты машины и не включать '*'. Перезапустить только redshield-proxy.service; :3080 не перезапускать. Проверить после перезапуска: proxy.ready, журнал прокси показывает via vpn для api.deepseek.com и papers-хостов, direct для не-списочного; вызвать web_search (у devops есть инструмент) и по журналу подтвердить api.deepseek.com via vpn; web_fetch к ifconfig.me должен остаться direct. Учесть, что api.deepseek.com общий с DeepSeek-моделью: честно указать это в отчёте и README; если это меняет маршрут модели — сообщить, не скрывать. Вернуть diff, команды/вывод/коды, журнал, состояние :3080 и что не проверено; не выводить секреты. Не менять kit-файлы, state, docs и analysis.
