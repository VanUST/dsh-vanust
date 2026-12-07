---
id: TASK-847
kind: task
title: "Кейс приёмки: сходимость держит адрес tailnet в профиле (PA-AC-1..4)"
status: done
revision: 6
createdAt: 2026-12-06T17:32:18.140Z
updatedAt: 2026-12-06T19:30:56.566Z
acceptance:
  - text: "Кейс записан в библиотеку: case_record с reqId REQ-352, criterionId/coveredCriterionIds PA-AC-1..4, testPath и runCommand драйвера."
    done: false
  - text: "Зелёный прогон на текущем дереве: exit 0, строка connection ровно одна, адрес без точки, остальные строки и настройки сохранены."
    done: false
  - text: "Красный прогон на копии dab9b36: тот же драйвер падает именно потому, что строка не появляется; причина отказа названа и это не поломка фикстуры."
    done: false
  - text: "PA-AC-4 измерен без перезагрузки: `tailscale serve status` показывает https=443 → 127.0.0.1:3080, cookie входа SameSite=Lax; если что-то из этого измерить нельзя — названо что и почему."
    done: false
  - text: "Живой дом и сервер не тронуты; после работы в C:\\Users\\1\\.dsh нет новых записей от прогона."
    done: false
boardId: task-mxc4cke5-bp5agi
nonScope: ["Продуктовый код и установщики: scripts/, install*, plugins/ — править нельзя; дефект возвращается оркестратору с командой и выводом", "Живой дом C:\\Users\\1\\.dsh — только чтение; никаких kit-update --apply, --tailnet-row по нему", "Перезапуск сервера и перезагрузка ПК", "Настройка Tailscale и автозапуска", "Создание и закрытие задач доски"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-352]
resultEvidence: ["Кейс skhodimost-derzhit-adres-tailnet-v-stroke-connection-profily: перепрогон mxc8ag3m-pyl5b-1, 25/25, exit 0, verified", "Запись phone-access rev 12: R-1 proven, evidence mxc8ag3m-pyl5b-1 exit 0", "Красный wrong-product в истории кейса на dab9b36: 11 проходов / 14 провалов, причина — unknown argument: --tailnet-row"]
resultSummary: "Кейс телефона написан, измерен и перепрогнан на текущем дереве (25/25, exit 0); строка connection одна, повторная сходимость не дублирует, без tailscale профиль не меняется. Требование подтверждено прогоном."
role: TESTER
scope: [docs/cases/]
---

Написать и измерить один независимый кейс приёмки для требования R-1 (REQ-352): сходимость кита держит адрес tailnet этой машины в строке connection установленного профиля, повторная сходимость не дублирует строку и не портит остальные настройки, а без tailscale сходимость завершается кодом 0 и не меняет профиль. Кейс обязан упасть на прежней реализации (копия scripts/kit-update.mjs из коммита dab9b36) и пройти на текущем дереве. Две предыдущие попытки тестировщика (сессии 4924daf3 и 4787194e) завершились ошибкой, ничего не записав: кейса в библиотеке нет.

методика, которую ожидаю: временный дом в .tmp (не C:\Users\1\.dsh), шим `tailscale` в отдельном временном каталоге в PATH, который печатает JSON {"BackendState":"Running","Self":{"DNSName":"host.tailnet.ts.net."}}; два прогона `node scripts/kit-update.mjs --tailnet-row --home <tmp> --profile web` подряд; затем тот же вызов без шима в PATH. Красный — та же проверка с копией scripts/kit-update.mjs из dab9b36.
