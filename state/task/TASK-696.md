---
id: TASK-696
kind: task
title: "R-H62 — DEVOPS: все интернет-запросы харнесса через VPN маршрута Codex"
status: cancelled
revision: 7
createdAt: 2026-12-23T10:57:37.529Z
updatedAt: 2026-12-23T11:22:32.088Z
acceptance:
  - text: "Названы diff, команды/вывод/коды, журнал via vpn для не-OpenAI хостов, проверка окружения :3080, список инструментов веб-поиска и что не проверено."
    done: false
boardId: task-my00qlyh-3qxb8z
nonScope: ["Не перезапускать :3080 и не менять текущую сессию; не выводить секреты", "Не менять ядро и маршруты всей машины; только egress прокси харнесса", "Не менять kit-файлы, state, docs и analysis"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqId: R-H62
reqIds: [R-H62]
role: DEVOPS
scope: [/home/iustimov/.config/redshield-egress/, /home/iustimov/.config/systemd/user/redshield-proxy.service, /home/iustimov/.config/systemd/user/redshield-egress.service]
---

По прямому запросу владельца направить все интернет-запросы харнесса через тот же VPN, который использует маршрут Codex, и учесть все инструменты веб-поиска харнесса. Сейчас host-proxy.mjs на 127.0.0.1:18080 отправляет через RedShield VPN только OpenAI/ChatGPT-хосты, остальное идёт напрямую. Сделать так, чтобы хост-прокси, который получает HTTP_PROXY/HTTPS_PROXY из ~/.config/dsh/egress.env, отправлял через VPN-сокет egress-agent (unix /run/user/1000/redshield/egress.sock) ЛЮБОЙ пункт назначения, а не только OpenAI. Минимальная форма: поддержать REDSHIELD_VPN_HOSTS=* в host-proxy.mjs (или явный флаг) и выставить это в ~/.config/systemd/user/redshield-proxy.service; обновить описание сервиса и ~/.config/redshield-egress/README.md (новое требование владельца; остальная машина не меняет маршрут; откат — вернуть список OpenAI-хостов/убрать *). Перезапустить только redshield-proxy.service (egress-сервис при необходимости проверить; не трогать :3080 и текущую сессию). Проверить: (1) curl -x http://127.0.0.1:18080 к не-OpenAI хостам (например ifconfig.me/ip, api.github.com, export.arxiv.org, huggingface.co) возвращает VPN-адрес/локацию и журнал прокси показывает via vpn; (2) у процесса :3080 в окружении есть HTTP_PROXY/HTTPS_PROXY/NODE_USE_ENV_PROXY (проверить только имена, значения не печатать) — если их нет, не перезапускать :3080, а вернуть факт; (3) проверить, что все инструменты веб-поиска и загрузок харнесса используют сетевой путь, наследующий эти переменные: web_search/web_fetch из tool-web, papers_search/papers_trending/papers_download (papers.mjs использует глобальный fetch), при необходимости перечислить остальные; для каждого сообщить, доказано ли наблюдением или только по коду. Вернуть diff, команды/вывод/коды, журнал via vpn, состояние :3080 и что не проверено; не выводить секреты и не менять kit-файлы без необходимости (машинные файлы ~/.config/redshield-egress и systemd-юнит — можно).
