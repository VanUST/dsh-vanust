---
id: TASK-137
kind: task
title: "Установка гейта приёмки: taskboard 0.1.125 и test-cases 0.1.59"
status: done
revision: 5
createdAt: 2026-12-04T18:15:32.656Z
updatedAt: 2026-12-04T18:25:10.157Z
acceptance:
  - text: "taskboard 0.1.125 и test-cases 0.1.59 установлены в профиль web; sha256 совпадают; версии резолвятся снаружи."
    done: false
  - text: "Живой task_close после перезапуска принимает кейс-автора (проверяется владельцем/следующим шагом), а до перезапуска сервер не тронут."
    done: false
  - text: "Названы команда перезапуска и что проверить после."
    done: false
boardId: task-mx9b0oe8-30r2e6
nonScope: ["Не перезапускать и не останавливать сервер", "Не править исходники и документы", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [EX-4]
resultEvidence: ["sha256 совпали: taskboard 0.1.125 084a12ab…, test-cases 0.1.59 3b29a4b4…", "Версии из профиля (cwd=/home/omega-luler/.dsh/profiles/web): 0.1.125 и 0.1.59, exit 0", "grep -c caseAuthorOnly в установленном коде: taskboard.mjs 3, test-cases.mjs 1", "node scripts/audit-preset-composition.mjs --profile <профиль> — orchestrator 52 granted, 100.0%, gaps none, exit 0; таблица побайтово совпала с аудитом волны 4", "make verify exit 0; сервер не тронут: PID 581502, старт 21:08:52, curl 401; бэкап reports/deploy-12-04d/backup/"]
resultSummary: "Гейт приёмки установлен в профиль без перезапуска: taskboard 0.1.125 и test-cases 0.1.59 резолвятся из профиля, в установленном коде есть caseAuthorOnly, аудит пресетов даёт 52 granted и покрытие 100%, make verify зелёный. Сервер не тронут — PID 581502 жив, новые версии вступят в силу после перезапуска."
role: DEVOPS
scope: [plugins/cc-dsh-taskboard-0.1.125.tgz, plugins/cc-dsh-test-cases-0.1.59.tgz]
---

Поставить taskboard 0.1.125 и test-cases 0.1.59 в профиль, не трогая сервер.

1. Сверить sha256 двух архивов.
2. Установить в профиль web, обновить `file:`-ссылки профиля.
3. Проверить снаружи: версии 0.1.125 и 0.1.59 резолвятся из профиля; `node scripts/audit-preset-composition.mjs --profile <профиль>` без новых пробелов; `make verify` не требуется (исходники не меняются), но назвать код, если прогонишь.
4. Не перезапускать. Назвать команду перезапуска (`./start.sh`) и что проверить: TASK-085 закрывается своим кейсом, продуктовая задача по-прежнему требует независимости.
5. Вернуть: версии, sha, бэкап откатa, коды команд, что не проверено.
