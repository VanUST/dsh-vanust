---
id: TASK-707
kind: task
title: "R-H63 — TESTER: независимый кейс VPN для инструментов веб-поиска"
status: done
revision: 7
createdAt: 2026-12-23T13:17:20.583Z
updatedAt: 2026-12-23T13:49:51.205Z
acceptance:
  - text: "Названы red/green runId, команды/вывод/коды, revision/status, вердикт R-H63 и case_gate, либо точный пробел."
    done: false
boardId: task-my05qbbn-rozjld
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не менять системные файлы; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H63
reqIds: [R-H63]
resultEvidence: ["red my05snbn-ocvk2-1; green my05sp1y-83n5s-1", "case gate ok; proof rev 263"]
resultSummary: "Кейс R-H63 написан, красный на прежнем списке хостов, зелёный на текущем; вердикт записан."
role: TESTER
scope: [docs/cases/]
---

Написать независимый кейс R-H63 и проверить наблюдаемое поведение: только инструменты веб-поиска и поиска научных статей (а также маршрут Codex, как раньше) идут через VPN-прокси; остальные интернет-запросы не переводятся на VPN; прокси остаётся выборным, откат возвращает прежний список. Проверить реальный установленный список хостов в ~/.config/systemd/user/redshield-proxy.service и работу прокси на временном порту/копии (не :3080), не только чтение файла: web_search-хосты идут через VPN, обычный хост — напрямую; проверить, что wildcard * не установлен. Красный — на прошлой конфигурации (копия юнита без поисковых хостов/с прежним списком) по поведению, не по импорту; зелёный — на текущей. Записать кейс в docs/cases/h25-r63/ через case_record, reqId R-H63, linkedTaskId task-my01lzxh-dfvxm6 (DEVOPS), covered AC-1,AC-2,AC-3; после green записать вердикт R-H63 с taskId task-my01lzxh-dfvxm6, проверить case_gate. Не менять продукт, профиль, state, analysis и :3080; временные файлы только /tmp; не выводить секреты. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикт и что не проверено.
